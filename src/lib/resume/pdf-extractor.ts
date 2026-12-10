import { extractLinks, extractText, getDocumentProxy } from "unpdf";

export const MAX_RESUME_BYTES = 10 * 1024 * 1024; // 10 MB

export class PdfValidationError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 400
  ) {
    super(message);
    this.name = "PdfValidationError";
  }
}

export class PdfExtractionError extends Error {
  constructor(
    message: string,
    public readonly statusCode: number = 422
  ) {
    super(message);
    this.name = "PdfExtractionError";
  }
}

export function validatePdfUpload(
  fileName: string,
  mimeType: string,
  buffer: Buffer
): void {
  if (!fileName.toLowerCase().endsWith(".pdf")) {
    throw new PdfValidationError("Only PDF (.pdf) resume files are supported.");
  }

  const allowedMimes = new Set([
    "application/pdf",
    "application/x-pdf",
    "application/octet-stream",
    "",
  ]);
  if (!allowedMimes.has(mimeType.toLowerCase())) {
    throw new PdfValidationError(
      `Unsupported file type (${mimeType}). Please upload a valid PDF document.`
    );
  }

  if (buffer.byteLength === 0) {
    throw new PdfValidationError("The uploaded PDF file is empty.");
  }

  if (buffer.byteLength > MAX_RESUME_BYTES) {
    throw new PdfValidationError(
      "Resume exceeds the 10 MB size limit. Please upload a smaller PDF."
    );
  }

  const headerSlice = buffer.subarray(0, 1024).toString("latin1");
  if (!headerSlice.includes("%PDF-")) {
    throw new PdfValidationError(
      "File does not appear to be a valid PDF document (missing %PDF header)."
    );
  }
}

interface PositionedSpan {
  str: string;
  x: number;
  y: number;
  width: number;
  fontSize: number;
}

async function extractStructuredTextFromPages(
  pdf: Awaited<ReturnType<typeof getDocumentProxy>>
): Promise<string> {
  const pageTexts: string[] = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    const spans: PositionedSpan[] = [];
    for (const item of content.items) {
      if ("str" in item && typeof item.str === "string" && item.str.length > 0) {
        const transform = Array.isArray(item.transform) ? item.transform : [];
        const x = typeof transform[4] === "number" ? transform[4] : 0;
        const y = typeof transform[5] === "number" ? transform[5] : 0;
        const fontSize =
          typeof transform[0] === "number" ? Math.abs(transform[0]) : 10;
        spans.push({
          str: item.str,
          x,
          y,
          width: typeof item.width === "number" ? item.width : 0,
          fontSize: fontSize || 10,
        });
      }
    }

    const lines: Array<{ y: number; spans: PositionedSpan[] }> = [];
    for (const span of spans) {
      const existing = lines.find((line) => Math.abs(line.y - span.y) <= 3);
      if (existing) {
        existing.spans.push(span);
      } else {
        lines.push({ y: span.y, spans: [span] });
      }
    }

    lines.sort((a, b) => b.y - a.y);

    const formatted = lines
      .map((line) => {
        const sorted = [...line.spans].sort((a, b) => a.x - b.x);
        let joined = "";
        let prevEnd = 0;

        for (const span of sorted) {
          if (!joined) {
            joined = span.str;
          } else {
            const gap = span.x - prevEnd;
            const needsSpace =
              gap > Math.max(span.fontSize * 0.18, 1.5) &&
              !joined.endsWith(" ") &&
              !span.str.startsWith(" ");
            joined += (needsSpace ? " " : "") + span.str;
          }
          prevEnd = span.x + span.width;
        }
        return joined.replace(/\s+/g, " ").trim();
      })
      .filter(Boolean);

    if (formatted.length > 0) {
      pageTexts.push(formatted.join("\n"));
    }
  }

  return pageTexts.join("\n\n");
}

export interface ExtractedPdfContent {
  pageCount: number;
  text: string;
  links: string[];
}

export async function extractPdfContent(
  buffer: Buffer
): Promise<ExtractedPdfContent> {
  const data = new Uint8Array(buffer);
  let pdf: Awaited<ReturnType<typeof getDocumentProxy>>;

  try {
    pdf = await getDocumentProxy(data);
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    if (msg.toLowerCase().includes("password")) {
      throw new PdfExtractionError(
        "This PDF is password-protected. Please upload an unlocked PDF resume."
      );
    }
    throw new PdfExtractionError(
      "Could not open this PDF document. The file may be corrupted or unsupported."
    );
  }

  try {
    const [structuredText, fallbackTextResult, linksResult] = await Promise.all([
      extractStructuredTextFromPages(pdf).catch(() => ""),
      extractText(pdf, { mergePages: true }).catch(() => null),
      extractLinks(pdf).catch(() => null),
    ]);

    const fallbackText =
      typeof fallbackTextResult?.text === "string"
        ? fallbackTextResult.text.trim()
        : "";

    const combinedText =
      structuredText.length >= fallbackText.length * 0.7 &&
      structuredText.length > 0
        ? structuredText
        : fallbackText || structuredText;

    const cleanText = combinedText.trim();

    if (cleanText.length < 25) {
      throw new PdfExtractionError(
        "No readable text was found in this PDF. It may be a scanned image-only document or empty file. Please upload a searchable, text-based PDF."
      );
    }

    const linkSet = new Set<string>();
    if (linksResult && Array.isArray(linksResult.links)) {
      for (const link of linksResult.links) {
        if (typeof link === "string" && /^https?:\/\//i.test(link)) {
          linkSet.add(link);
        }
      }
    }

    return {
      pageCount: pdf.numPages,
      text: cleanText,
      links: Array.from(linkSet),
    };
  } catch (err) {
    if (err instanceof PdfExtractionError) throw err;
    throw new PdfExtractionError(
      "Failed to extract readable text from the PDF. Please try re-exporting your resume as a standard PDF."
    );
  } finally {
    await pdf.cleanup().catch(() => {});
  }
}

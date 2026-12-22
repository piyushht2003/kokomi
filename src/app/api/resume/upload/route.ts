import { NextResponse } from "next/server";
import { parseResumeText } from "@/lib/ai/resume-parser";
import { handleApiError, jsonError } from "@/lib/api-utils";
import {
  applyParsedResumeToDatabase,
  buildConfirmedCandidateSnapshot,
} from "@/lib/profile-service";
import {
  extractPdfContent,
  PdfExtractionError,
  PdfValidationError,
  validatePdfUpload,
} from "@/lib/resume/pdf-extractor";
import { extractDocxText } from "@/lib/resume/docx-extractor";
import { deleteResumeFile, ResumeStorageError, saveResumeFile } from "@/lib/resume/storage";

export async function POST(request: Request) {
  let savedFileName: string | null = null;

  try {
    const formData = await request.formData();
    const fileEntry = formData.get("file");

    if (!fileEntry || !(fileEntry instanceof File)) {
      return jsonError("Please select a PDF or DOCX resume file to upload.", 400);
    }

    const arrayBuffer = await fileEntry.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    const isPdf = fileEntry.name.toLowerCase().endsWith(".pdf");
    const extracted = isPdf
      ? (() => {
          validatePdfUpload(fileEntry.name, fileEntry.type || "", buffer);
          return extractPdfContent(buffer);
        })()
      : null;
    const pdfContent = extracted ? await extracted : null;
    const extractedText = pdfContent?.text ?? extractDocxText(fileEntry.name, fileEntry.type || "", buffer);
    const extractedLinks = pdfContent?.links ?? [];
    const parseOutcome = await parseResumeText(extractedText, extractedLinks);

    const saved = await saveResumeFile(buffer);
    savedFileName = saved.storedName;

    const profile = await applyParsedResumeToDatabase({
      parsed: parseOutcome.data,
      resume: {
        originalName: fileEntry.name,
        storedName: saved.storedName,
        storagePath: saved.storagePath,
        mimeType: fileEntry.type || (isPdf ? "application/pdf" : "application/vnd.openxmlformats-officedocument.wordprocessingml.document"),
        sizeBytes: buffer.byteLength,
        sha256: saved.sha256,
        pageCount: pdfContent?.pageCount ?? 0,
        extractedText,
        parserProvider: parseOutcome.parserProvider,
        aiConfigured: parseOutcome.aiConfigured,
      },
    });

    return NextResponse.json({
      profile,
      confirmedSnapshot: buildConfirmedCandidateSnapshot(profile),
      parserProvider: parseOutcome.parserProvider,
      aiConfigured: parseOutcome.aiConfigured,
      warnings: parseOutcome.warnings,
      pageCount: pdfContent?.pageCount ?? 0,
      extractedCharacterCount: extractedText.length,
    });
  } catch (err) {
    if (savedFileName) {
      await deleteResumeFile(savedFileName).catch(() => undefined);
    }
    if (err instanceof PdfValidationError || err instanceof PdfExtractionError) {
      return jsonError(err.message, err.statusCode);
    }
    if (err instanceof ResumeStorageError) return jsonError(err.message, 503);
    return handleApiError(err);
  }
}

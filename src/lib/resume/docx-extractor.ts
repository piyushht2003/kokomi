import { inflateRawSync } from "node:zlib";
import { MAX_RESUME_BYTES, PdfExtractionError, PdfValidationError } from "./pdf-extractor";

const MAX_DOCUMENT_XML_BYTES = 20 * 1024 * 1024;
const DOCX_MIME = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function findCentralDirectory(buffer: Buffer): number {
  const floor = Math.max(0, buffer.length - 65_557);
  for (let i = buffer.length - 22; i >= floor; i--) {
    if (buffer.readUInt32LE(i) === 0x06054b50) return i;
  }
  throw new PdfExtractionError("This DOCX file is incomplete or invalid.");
}

function extractDocumentXml(buffer: Buffer): Buffer {
  const end = findCentralDirectory(buffer);
  const entries = buffer.readUInt16LE(end + 10);
  const directoryOffset = buffer.readUInt32LE(end + 16);
  let cursor = directoryOffset;
  for (let index = 0; index < entries; index++) {
    if (cursor + 46 > buffer.length || buffer.readUInt32LE(cursor) !== 0x02014b50) {
      throw new PdfExtractionError("This DOCX file contains an invalid document index.");
    }
    const method = buffer.readUInt16LE(cursor + 10);
    const compressedSize = buffer.readUInt32LE(cursor + 20);
    const uncompressedSize = buffer.readUInt32LE(cursor + 24);
    const nameLength = buffer.readUInt16LE(cursor + 28);
    const extraLength = buffer.readUInt16LE(cursor + 30);
    const commentLength = buffer.readUInt16LE(cursor + 32);
    const localOffset = buffer.readUInt32LE(cursor + 42);
    const name = buffer.toString("utf8", cursor + 46, cursor + 46 + nameLength);
    if (name === "word/document.xml") {
      if (uncompressedSize > MAX_DOCUMENT_XML_BYTES) throw new PdfValidationError("The DOCX document expands beyond the 20 MB text limit.", 413);
      if (localOffset + 30 > buffer.length || buffer.readUInt32LE(localOffset) !== 0x04034b50) {
        throw new PdfExtractionError("The DOCX document body is invalid.");
      }
      const localNameLength = buffer.readUInt16LE(localOffset + 26);
      const localExtraLength = buffer.readUInt16LE(localOffset + 28);
      const start = localOffset + 30 + localNameLength + localExtraLength;
      const compressed = buffer.subarray(start, start + compressedSize);
      if (compressed.length !== compressedSize) throw new PdfExtractionError("The DOCX document body is truncated.");
      try {
        const xml = method === 0 ? Buffer.from(compressed) : method === 8 ? inflateRawSync(compressed, { maxOutputLength: MAX_DOCUMENT_XML_BYTES }) : null;
        if (!xml || xml.length > MAX_DOCUMENT_XML_BYTES) throw new Error("Unsupported document compression.");
        return xml;
      } catch {
        throw new PdfExtractionError("Could not decompress the DOCX document body.");
      }
    }
    cursor += 46 + nameLength + extraLength + commentLength;
  }
  throw new PdfExtractionError("This DOCX file has no Word document body.");
}

function decodeXmlText(value: string): string {
  return value
    .replace(/&#x([\da-f]+);/gi, (_, hex: string) => String.fromCodePoint(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec: string) => String.fromCodePoint(Number(dec)))
    .replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'").replace(/&amp;/g, "&");
}

export function extractDocxText(fileName: string, mimeType: string, buffer: Buffer): string {
  if (!fileName.toLowerCase().endsWith(".docx")) throw new PdfValidationError("Only PDF or DOCX resume files are supported.");
  if (mimeType && mimeType.toLowerCase() !== DOCX_MIME && mimeType.toLowerCase() !== "application/octet-stream") {
    throw new PdfValidationError("Unsupported DOCX file type (" + mimeType + ").");
  }
  if (!buffer.length) throw new PdfValidationError("The uploaded DOCX file is empty.");
  if (buffer.length > MAX_RESUME_BYTES) throw new PdfValidationError("Resume exceeds the 10 MB size limit.", 413);
  if (buffer[0] !== 0x50 || buffer[1] !== 0x4b) throw new PdfValidationError("File does not appear to be a valid DOCX document.");

  const xml = extractDocumentXml(buffer).toString("utf8");
  const paragraphs = xml.match(/<w:p(?:\s[^>]*)?>[\s\S]*?<\/w:p>/g) ?? [];
  const text = paragraphs.map((paragraph) => {
    const values: string[] = [];
    for (const match of paragraph.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)) values.push(decodeXmlText(match[1]));
    return values.join("").trim();
  }).filter(Boolean).join("\n");
  if (!text.trim()) throw new PdfExtractionError("No readable text was found in this DOCX file.");
  return text;
}

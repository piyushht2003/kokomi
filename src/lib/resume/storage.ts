import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";

const RESUME_STORAGE_DIR = path.resolve(process.cwd(), "storage", "resumes");

export async function saveResumeFile(buffer: Buffer): Promise<{
  storedName: string;
  storagePath: string;
  sha256: string;
}> {
  await fs.mkdir(RESUME_STORAGE_DIR, { recursive: true });
  const storedName = `${crypto.randomUUID()}.pdf`;
  const storagePath = path.join(RESUME_STORAGE_DIR, storedName);
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");

  await fs.writeFile(storagePath, buffer);
  return { storedName, storagePath, sha256 };
}

export async function readResumeFile(storedName: string): Promise<Buffer | null> {
  const safeName = path.basename(storedName);
  if (!safeName || safeName !== storedName) {
    return null;
  }
  const fullPath = path.join(RESUME_STORAGE_DIR, safeName);
  if (!fullPath.startsWith(RESUME_STORAGE_DIR)) {
    return null;
  }
  try {
    return await fs.readFile(fullPath);
  } catch {
    return null;
  }
}

export async function deleteResumeFile(storedName: string): Promise<void> {
  const safeName = path.basename(storedName);
  if (!safeName || safeName !== storedName) return;
  const fullPath = path.join(RESUME_STORAGE_DIR, safeName);
  if (!fullPath.startsWith(RESUME_STORAGE_DIR)) return;
  try {
    await fs.unlink(fullPath);
  } catch {
    // Ignore missing file on disk
  }
}

import crypto from "node:crypto";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export const RESUME_BUCKET = "kokomi-resumes";
let client: S3Client | undefined;

function storageClient(): S3Client {
  const endpoint = process.env.AWS_ENDPOINT_URL_S3;
  const region = process.env.AWS_REGION;
  if (!endpoint || !region || !process.env.AWS_ACCESS_KEY_ID || !process.env.AWS_SECRET_ACCESS_KEY) {
    throw new Error("Neon Object Storage is not configured.");
  }
  return client ??= new S3Client({ endpoint, region, forcePathStyle: true });
}

function validName(name: string): boolean {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.pdf$/i.test(name);
}

export async function saveResumeFile(buffer: Buffer): Promise<{
  storedName: string;
  storagePath: string;
  sha256: string;
}> {
  const storedName = `${crypto.randomUUID()}.pdf`;
  const sha256 = crypto.createHash("sha256").update(buffer).digest("hex");
  await storageClient().send(new PutObjectCommand({
    Bucket: RESUME_BUCKET, Key: storedName, Body: buffer, ContentType: "application/pdf",
  }));
  return { storedName, storagePath: `neon://${RESUME_BUCKET}/${storedName}`, sha256 };
}

export async function readResumeFile(storedName: string): Promise<Buffer | null> {
  if (!validName(storedName)) return null;
  try {
    const result = await storageClient().send(new GetObjectCommand({ Bucket: RESUME_BUCKET, Key: storedName }));
    return result.Body ? Buffer.from(await result.Body.transformToByteArray()) : null;
  } catch (error) {
    if (error && typeof error === "object" && "name" in error && error.name === "NoSuchKey") return null;
    throw error;
  }
}

export async function deleteResumeFile(storedName: string): Promise<void> {
  if (!validName(storedName)) return;
  await storageClient().send(new DeleteObjectCommand({ Bucket: RESUME_BUCKET, Key: storedName }));
}

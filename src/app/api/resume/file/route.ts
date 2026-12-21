import { NextResponse } from "next/server";
import { DEFAULT_PROFILE_ID, prisma } from "@/lib/db";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { deleteResumeFile, readResumeFile } from "@/lib/resume/storage";

export async function GET() {
  try {
    const active = await prisma.resumeDocument.findFirst({
      where: { profileId: DEFAULT_PROFILE_ID, isActive: true },
      orderBy: { uploadedAt: "desc" },
    });

    if (!active) {
      return jsonError("No active resume file found.", 404);
    }

    const buffer = await readResumeFile(active.storedName, active.storagePath);
    if (!buffer) {
      return jsonError("Stored PDF file is missing on disk.", 404);
    }

    const safeFileName = active.originalName.replace(/["\r\n]/g, "_");
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `inline; filename="${safeFileName}"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE() {
  try {
    const activeDocs = await prisma.resumeDocument.findMany({
      where: { profileId: DEFAULT_PROFILE_ID, isActive: true },
      select: { id: true, storedName: true, storagePath: true },
    });

    if (activeDocs.length === 0) {
      return jsonError("No active resume to remove.", 404);
    }

    await prisma.resumeDocument.updateMany({
      where: { profileId: DEFAULT_PROFILE_ID, isActive: true },
      data: { isActive: false },
    });

    await Promise.all(activeDocs.map((d) => deleteResumeFile(d.storedName, d.storagePath)));
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

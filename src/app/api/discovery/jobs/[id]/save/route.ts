import { NextResponse } from "next/server";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.discoveredJob.findUnique({ where: { id } });
    if (!existing) return jsonError("Opportunity not found.", 404);

    const nextSaved = !existing.isSaved;
    const updated = await prisma.discoveredJob.update({
      where: { id },
      data: {
        isSaved: nextSaved,
        savedAt: nextSaved ? new Date() : null,
      },
    });

    return NextResponse.json({
      id: updated.id,
      isSaved: updated.isSaved,
      savedAt: updated.savedAt ? updated.savedAt.toISOString() : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

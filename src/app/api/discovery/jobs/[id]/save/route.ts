import { NextResponse } from "next/server";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";

export async function PATCH(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.discoveredJob.findUnique({ where: { id } });
    if (!existing) return jsonError("Opportunity not found.", 404);

    const userId = await getCurrentUserId();
    const current = await prisma.userSavedOpportunity.findUnique({
      where: { userId_jobId: { userId, jobId: id } },
    });
    const nextSaved = !current;
    if (current) await prisma.userSavedOpportunity.delete({ where: { id: current.id } });
    else await prisma.userSavedOpportunity.create({ data: { userId, jobId: id } });

    return NextResponse.json({
      id: existing.id,
      isSaved: nextSaved,
      savedAt: nextSaved ? new Date().toISOString() : null,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { getCurrentProfileId } from "@/lib/current-user";

const EducationPatchSchema = z.object({
  institution: z.string().trim().min(1).max(160).optional(),
  degree: z.string().trim().min(1).max(160).optional(),
  graduationYear: z.string().trim().max(40).optional(),
  gradeOrCgpa: z.string().trim().max(40).optional(),
  confirmed: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const profileId = await getCurrentProfileId();
    const parsed = EducationPatchSchema.parse(await request.json());

    const existing = await prisma.candidateEducation.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Education record not found.", 404);

    await prisma.candidateEducation.update({
      where: { id },
      data: parsed,
    });

    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const profileId = await getCurrentProfileId();
    const existing = await prisma.candidateEducation.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Education record not found.", 404);

    await prisma.candidateEducation.delete({ where: { id } });
    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

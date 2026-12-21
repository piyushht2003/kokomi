import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { getCurrentProfileId } from "@/lib/current-user";

const ExperiencePatchSchema = z.object({
  company: z.string().trim().min(1).max(160).optional(),
  jobTitle: z.string().trim().min(1).max(160).optional(),
  employmentType: z.string().trim().max(60).optional(),
  duration: z.string().trim().max(80).optional(),
  responsibilities: z.array(z.string().trim().min(1)).optional(),
  confirmed: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const profileId = await getCurrentProfileId();
    const parsed = ExperiencePatchSchema.parse(await request.json());

    const existing = await prisma.candidateExperience.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Experience entry not found.", 404);

    await prisma.candidateExperience.update({
      where: { id },
      data: {
        ...(parsed.company !== undefined && { company: parsed.company }),
        ...(parsed.jobTitle !== undefined && { jobTitle: parsed.jobTitle }),
        ...(parsed.employmentType !== undefined && {
          employmentType: parsed.employmentType,
        }),
        ...(parsed.duration !== undefined && { duration: parsed.duration }),
        ...(parsed.responsibilities !== undefined && {
          responsibilitiesJson: JSON.stringify(parsed.responsibilities),
        }),
        ...(parsed.confirmed !== undefined && { confirmed: parsed.confirmed }),
      },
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
    const existing = await prisma.candidateExperience.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Experience entry not found.", 404);

    await prisma.candidateExperience.delete({ where: { id } });
    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

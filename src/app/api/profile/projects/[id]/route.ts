import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { getCurrentProfileId } from "@/lib/current-user";

const ProjectPatchSchema = z.object({
  name: z.string().trim().min(1).max(160).optional(),
  description: z.string().trim().max(1500).optional(),
  technologies: z.array(z.string().trim().min(1)).optional(),
  githubUrl: z.string().trim().max(240).optional(),
  liveUrl: z.string().trim().max(240).optional(),
  confirmed: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const profileId = await getCurrentProfileId();
    const parsed = ProjectPatchSchema.parse(await request.json());

    const existing = await prisma.candidateProject.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Project not found.", 404);

    await prisma.candidateProject.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined && { name: parsed.name }),
        ...(parsed.description !== undefined && {
          description: parsed.description,
        }),
        ...(parsed.technologies !== undefined && {
          technologiesJson: JSON.stringify(parsed.technologies),
        }),
        ...(parsed.githubUrl !== undefined && { githubUrl: parsed.githubUrl }),
        ...(parsed.liveUrl !== undefined && { liveUrl: parsed.liveUrl }),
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
    const existing = await prisma.candidateProject.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Project not found.", 404);

    await prisma.candidateProject.delete({ where: { id } });
    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

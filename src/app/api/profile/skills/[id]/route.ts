import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getFullCandidateProfile } from "@/lib/profile-service";
import { getCurrentProfileId } from "@/lib/current-user";

const SkillPatchSchema = z.object({
  name: z.string().trim().min(1).max(60).optional(),
  category: z
    .enum([
      "programming_language",
      "framework",
      "library",
      "database",
      "developer_tool",
      "other",
    ])
    .optional(),
  proficiency: z
    .enum(["Beginner", "Intermediate", "Advanced"])
    .nullable()
    .optional(),
  confirmed: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const profileId = await getCurrentProfileId();
    const parsed = SkillPatchSchema.parse(await request.json());

    const existing = await prisma.candidateSkill.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Skill not found.", 404);

    await prisma.candidateSkill.update({
      where: { id },
      data: {
        ...(parsed.name !== undefined && { name: parsed.name }),
        ...(parsed.category !== undefined && { category: parsed.category }),
        ...(parsed.proficiency !== undefined && {
          proficiency: parsed.proficiency,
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
    const existing = await prisma.candidateSkill.findFirst({ where: { id, profileId } });
    if (!existing) return jsonError("Skill not found.", 404);

    await prisma.candidateSkill.delete({ where: { id } });
    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getCurrentProfileId } from "@/lib/current-user";
import { getFullCandidateProfile } from "@/lib/profile-service";

const SkillCreateSchema = z.object({
  name: z.string().trim().min(1).max(60),
  category: z
    .enum([
      "programming_language",
      "framework",
      "library",
      "database",
      "developer_tool",
      "other",
    ])
    .default("other"),
  proficiency: z
    .enum(["Beginner", "Intermediate", "Advanced"])
    .nullable()
    .optional(),
  confirmed: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const profileId = await getCurrentProfileId();
    const parsed = SkillCreateSchema.parse(await request.json());

    const existingSkills = await prisma.candidateSkill.findMany({
      where: { profileId: profileId },
      select: { name: true },
    });
    if (
      existingSkills.some(
        (s) => s.name.toLowerCase() === parsed.name.toLowerCase()
      )
    ) {
      return jsonError(`"${parsed.name}" is already listed in your skills.`, 409);
    }

    await prisma.candidateSkill.create({
      data: {
        profileId: profileId,
        name: parsed.name,
        category: parsed.category,
        proficiency: parsed.proficiency ?? null,
        source: "manual",
        confirmed: parsed.confirmed ?? true,
      },
    });

    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

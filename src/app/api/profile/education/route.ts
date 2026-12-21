import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getCurrentProfileId } from "@/lib/current-user";
import { getFullCandidateProfile } from "@/lib/profile-service";

const EducationCreateSchema = z.object({
  institution: z.string().trim().min(1).max(160),
  degree: z.string().trim().min(1).max(160),
  graduationYear: z.string().trim().max(40).default(""),
  gradeOrCgpa: z.string().trim().max(40).default(""),
  confirmed: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const profileId = await getCurrentProfileId();
    const parsed = EducationCreateSchema.parse(await request.json());

    await prisma.candidateEducation.create({
      data: {
        profileId: profileId,
        institution: parsed.institution,
        degree: parsed.degree,
        graduationYear: parsed.graduationYear,
        gradeOrCgpa: parsed.gradeOrCgpa,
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

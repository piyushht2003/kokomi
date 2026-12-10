import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { DEFAULT_PROFILE_ID, ensureCandidateProfile, prisma } from "@/lib/db";
import { getFullCandidateProfile } from "@/lib/profile-service";

const ExperienceCreateSchema = z.object({
  company: z.string().trim().min(1).max(160),
  jobTitle: z.string().trim().min(1).max(160),
  employmentType: z.string().trim().max(60).default(""),
  duration: z.string().trim().max(80).default(""),
  responsibilities: z.array(z.string().trim().min(1)).default([]),
  confirmed: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    await ensureCandidateProfile();
    const parsed = ExperienceCreateSchema.parse(await request.json());

    await prisma.candidateExperience.create({
      data: {
        profileId: DEFAULT_PROFILE_ID,
        company: parsed.company,
        jobTitle: parsed.jobTitle,
        employmentType: parsed.employmentType,
        duration: parsed.duration,
        responsibilitiesJson: JSON.stringify(parsed.responsibilities),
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

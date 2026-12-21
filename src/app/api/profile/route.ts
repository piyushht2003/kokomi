import { NextResponse } from "next/server";
import { z } from "zod";
import { getAiConfigurationStatus } from "@/lib/ai/resume-parser";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getCurrentProfileId } from "@/lib/current-user";
import {
  buildConfirmedCandidateSnapshot,
  getFullCandidateProfile,
} from "@/lib/profile-service";

const UpdatePersonalSchema = z.object({
  fullName: z.string().max(120).optional(),
  headline: z.string().max(160).optional(),
  email: z
    .string()
    .max(160)
    .refine((v) => v === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v), {
      message: "Must be a valid email address",
    })
    .optional(),
  phone: z.string().max(40).optional(),
  currentLocation: z.string().max(120).optional(),
  portfolioUrl: z.string().max(240).optional(),
  githubUrl: z.string().max(240).optional(),
  linkedinUrl: z.string().max(240).optional(),
  yearsExperience: z.number().int().min(0).max(60).nullable().optional(),
  identifiesAsFresher: z.boolean().nullable().optional(),
  experienceConfirmed: z.boolean().optional(),
  summary: z.string().max(2000).optional(),
  personalConfirmed: z.boolean().optional(),
});

export async function GET() {
  try {
    const profile = await getFullCandidateProfile();
    return NextResponse.json({
      profile,
      confirmedSnapshot: buildConfirmedCandidateSnapshot(profile),
      aiStatus: getAiConfigurationStatus(),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PUT(request: Request) {
  try {
    const profileId = await getCurrentProfileId();
    const body = await request.json();
    const parsed = UpdatePersonalSchema.parse(body);

    await prisma.candidateProfile.update({
      where: { id: profileId },
      data: {
        ...(parsed.fullName !== undefined && { fullName: parsed.fullName.trim() }),
        ...(parsed.headline !== undefined && { headline: parsed.headline.trim() }),
        ...(parsed.email !== undefined && { email: parsed.email.trim() }),
        ...(parsed.phone !== undefined && { phone: parsed.phone.trim() }),
        ...(parsed.currentLocation !== undefined && {
          currentLocation: parsed.currentLocation.trim(),
        }),
        ...(parsed.portfolioUrl !== undefined && {
          portfolioUrl: parsed.portfolioUrl.trim(),
        }),
        ...(parsed.githubUrl !== undefined && { githubUrl: parsed.githubUrl.trim() }),
        ...(parsed.linkedinUrl !== undefined && {
          linkedinUrl: parsed.linkedinUrl.trim(),
        }),
        ...(parsed.yearsExperience !== undefined && {
          yearsExperience: parsed.yearsExperience,
        }),
        ...(parsed.identifiesAsFresher !== undefined && {
          identifiesAsFresher: parsed.identifiesAsFresher,
        }),
        ...(parsed.experienceConfirmed !== undefined && {
          experienceConfirmed: parsed.experienceConfirmed,
        }),
        ...(parsed.summary !== undefined && { summary: parsed.summary.trim() }),
        ...(parsed.personalConfirmed !== undefined && {
          personalConfirmed: parsed.personalConfirmed,
        }),
        ...(parsed.personalConfirmed ? { reviewedAt: new Date() } : {}),
      },
    });

    const profile = await getFullCandidateProfile();
    return NextResponse.json({
      profile,
      confirmedSnapshot: buildConfirmedCandidateSnapshot(profile),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

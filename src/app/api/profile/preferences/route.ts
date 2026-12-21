import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getCurrentProfileId } from "@/lib/current-user";
import { getFullCandidateProfile } from "@/lib/profile-service";

const PreferencesSchema = z.object({
  preferredTitles: z.array(z.string().trim().min(1)).default([]),
  preferredLocations: z.array(z.string().trim().min(1)).default([]),
  workModes: z.array(z.enum(["Remote", "Hybrid", "On-site"])).default([]),
  experienceLevel: z.enum(["", "Entry", "Mid", "Senior", "Staff+"]).default(""),
  employmentTypes: z.array(z.string().trim().min(1)).default([]),
  minExpectedSalary: z.number().int().min(0).max(5000000).nullable().default(null),
  salaryCurrency: z.string().trim().min(1).max(8).default("USD"),
  confirmed: z.boolean().default(true),
});

export async function PUT(request: Request) {
  try {
    const profileId = await getCurrentProfileId();
    const parsed = PreferencesSchema.parse(await request.json());

    await prisma.jobPreferences.upsert({
      where: { profileId: profileId },
      create: {
        profileId: profileId,
        preferredTitlesJson: JSON.stringify(parsed.preferredTitles),
        preferredLocationsJson: JSON.stringify(parsed.preferredLocations),
        workModesJson: JSON.stringify(parsed.workModes),
        experienceLevel: parsed.experienceLevel,
        employmentTypesJson: JSON.stringify(parsed.employmentTypes),
        minExpectedSalary: parsed.minExpectedSalary,
        salaryCurrency: parsed.salaryCurrency,
        confirmed: parsed.confirmed,
      },
      update: {
        preferredTitlesJson: JSON.stringify(parsed.preferredTitles),
        preferredLocationsJson: JSON.stringify(parsed.preferredLocations),
        workModesJson: JSON.stringify(parsed.workModes),
        experienceLevel: parsed.experienceLevel,
        employmentTypesJson: JSON.stringify(parsed.employmentTypes),
        minExpectedSalary: parsed.minExpectedSalary,
        salaryCurrency: parsed.salaryCurrency,
        confirmed: parsed.confirmed,
      },
    });

    const profile = await getFullCandidateProfile();
    return NextResponse.json({ profile });
  } catch (err) {
    return handleApiError(err);
  }
}

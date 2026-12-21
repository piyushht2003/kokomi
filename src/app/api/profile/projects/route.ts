import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { getCurrentProfileId } from "@/lib/current-user";
import { getFullCandidateProfile } from "@/lib/profile-service";

const ProjectCreateSchema = z.object({
  name: z.string().trim().min(1).max(160),
  description: z.string().trim().max(1500).default(""),
  technologies: z.array(z.string().trim().min(1)).default([]),
  githubUrl: z.string().trim().max(240).default(""),
  liveUrl: z.string().trim().max(240).default(""),
  confirmed: z.boolean().optional(),
});

export async function POST(request: Request) {
  try {
    const profileId = await getCurrentProfileId();
    const parsed = ProjectCreateSchema.parse(await request.json());

    await prisma.candidateProject.create({
      data: {
        profileId: profileId,
        name: parsed.name,
        description: parsed.description,
        technologiesJson: JSON.stringify(parsed.technologies),
        githubUrl: parsed.githubUrl,
        liveUrl: parsed.liveUrl,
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

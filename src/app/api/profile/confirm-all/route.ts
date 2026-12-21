import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { ensureCandidateProfile, prisma } from "@/lib/db";
import { getCurrentUserId } from "@/lib/current-user";
import {
  buildConfirmedCandidateSnapshot,
  getFullCandidateProfile,
} from "@/lib/profile-service";

export async function POST() {
  try {
    const profileRow = await ensureCandidateProfile(await getCurrentUserId());
    const profileId = profileRow.id;
    const canConfirmExp =
      profileRow.yearsExperience !== null &&
      (profileRow.yearsExperience >= 1 || profileRow.identifiesAsFresher !== null);

    await prisma.$transaction(async (tx) => {
      await tx.candidateProfile.update({
        where: { id: profileId },
        data: {
          personalConfirmed: true,
          ...(canConfirmExp ? { experienceConfirmed: true } : {}),
          reviewedAt: new Date(),
        },
      });
      await tx.candidateSkill.updateMany({
        where: { profileId: profileId },
        data: { confirmed: true },
      });
      await tx.candidateEducation.updateMany({
        where: { profileId: profileId },
        data: { confirmed: true },
      });
      await tx.candidateExperience.updateMany({
        where: { profileId: profileId },
        data: { confirmed: true },
      });
      await tx.candidateProject.updateMany({
        where: { profileId: profileId },
        data: { confirmed: true },
      });
      await tx.jobPreferences.updateMany({
        where: { profileId: profileId },
        data: { confirmed: true },
      });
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

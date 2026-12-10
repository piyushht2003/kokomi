import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { evaluateFresherRadarVisibility } from "@/lib/discovery/eligibility";
import { hydrateOpportunity } from "@/lib/discovery/query-service";
import { getFullCandidateProfile } from "@/lib/profile-service";

/**
 * Dedicated Fresher Hiring Radar endpoint enforcing candidate experience visibility rules:
 * - Visible ONLY when confirmed professional experience === 0 AND identifiesAsFresher === true.
 * - Normal radar feed enforces the strict backend qualification gate.
 * - Never deletes fresher jobs from SQLite when hidden.
 */
export async function GET() {
  try {
    const profile = await getFullCandidateProfile();
    const visibility = evaluateFresherRadarVisibility(profile);

    if (!visibility.visible) {
      return NextResponse.json({
        visibility,
        opportunities: [],
      });
    }

    const rows = await prisma.discoveredJob.findMany({
      where: { isFresherDrive: true },
      include: { companyTrust: true },
      orderBy: [{ discoveredAt: "desc" }],
      take: 150,
    });

    const opportunities = rows
      .map((r) => hydrateOpportunity(r, profile))
      .filter((o) => o.qualificationPassed);

    return NextResponse.json({
      visibility,
      opportunities,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

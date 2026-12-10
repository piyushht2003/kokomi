import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import {
  reverifyDueOpportunities,
  reverifyOpportunityById,
} from "@/lib/discovery/reverify";

const bodySchema = z
  .object({
    jobId: z.string().optional(),
    limit: z.number().int().min(1).max(20).optional(),
  })
  .optional();

export async function POST(request: Request) {
  try {
    let jobId: string | undefined;
    let limit = 10;
    const rawText = await request.text();
    if (rawText.trim()) {
      const parsed = bodySchema.parse(JSON.parse(rawText));
      jobId = parsed?.jobId;
      if (parsed?.limit) limit = parsed.limit;
    }

    if (jobId) {
      const outcome = await reverifyOpportunityById(jobId);
      return NextResponse.json({
        checkedCount: outcome ? 1 : 0,
        outcomes: outcome ? [outcome] : [],
      });
    }

    const outcomes = await reverifyDueOpportunities(limit);
    return NextResponse.json({
      checkedCount: outcomes.length,
      outcomes,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

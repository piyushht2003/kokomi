import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { getDiscoveryWorkspaceData } from "@/lib/discovery/query-service";
import { runMultiSourceDiscoverySync } from "@/lib/discovery/sync-engine";

const SyncBodySchema = z
  .object({
    force: z.boolean().optional(),
    sources: z.array(z.string()).optional(),
  })
  .optional();

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const parsed = SyncBodySchema.parse(body);

    const report = await runMultiSourceDiscoverySync({
      force: parsed?.force ?? true,
      sourceFilter: parsed?.sources,
    });
    const workspace = await getDiscoveryWorkspaceData();

    return NextResponse.json({ report, workspace });
  } catch (err) {
    return handleApiError(err);
  }
}

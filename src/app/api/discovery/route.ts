import { NextResponse } from "next/server";
import { handleApiError } from "@/lib/api-utils";
import { getDiscoveryWorkspaceData } from "@/lib/discovery/query-service";
import { syncSchedulerFromConfig } from "@/lib/discovery/scheduler";

export async function GET() {
  try {
    await syncSchedulerFromConfig();
    const data = await getDiscoveryWorkspaceData();
    return NextResponse.json(data);
  } catch (err) {
    return handleApiError(err);
  }
}

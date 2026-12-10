import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { getDiscoveryWorkspaceData } from "@/lib/discovery/query-service";
import { inspectAndSaveJobUrl } from "@/lib/discovery/url-inspector";

const SubmitUrlSchema = z.object({
  url: z.string().trim().url("Please enter a valid http/https URL."),
  title: z.string().trim().max(180).optional(),
  company: z.string().trim().max(120).optional(),
  location: z.string().trim().max(120).optional(),
  notes: z.string().trim().max(8000).optional(),
  officialApplicationUrl: z
    .string()
    .trim()
    .refine((v) => v === "" || /^https?:\/\//i.test(v), {
      message: "Must be a valid http/https URL",
    })
    .optional(),
});

export async function POST(request: Request) {
  try {
    const parsed = SubmitUrlSchema.parse(await request.json());
    if (!/^https?:\/\//i.test(parsed.url)) {
      return jsonError("Only http/https URLs are supported.", 400);
    }

    const inspection = await inspectAndSaveJobUrl({
      url: parsed.url,
      title: parsed.title,
      company: parsed.company,
      location: parsed.location,
      manualDescription: parsed.notes,
      officialApplicationUrl: parsed.officialApplicationUrl,
    });

    const workspace = await getDiscoveryWorkspaceData();
    return NextResponse.json(
      {
        jobId: inspection.opportunity?.id ?? null,
        needsManualDescription: inspection.needsManualDescription,
        verificationStatus:
          inspection.opportunity?.verificationStatus ?? "NEEDS_VERIFICATION",
        inspectionNotice: inspection.accessNote,
        inspection,
        workspace,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

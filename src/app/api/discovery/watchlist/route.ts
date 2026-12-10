import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { ensureDiscoverySetup } from "@/lib/discovery/sync-engine";

const CreateWatchlistSchema = z.object({
  name: z.string().trim().min(1).max(120),
  careerUrl: z.string().trim().url("Please enter a valid http/https career URL."),
  atsProvider: z
    .enum(["greenhouse", "lever", "ashby", "amazon_jobs", "company_career"])
    .default("company_career"),
  atsBoardToken: z.string().trim().max(120).default(""),
  programmes: z.array(z.string().trim().min(1)).default([]),
  isFresherTarget: z.boolean().default(true),
});

function toSlug(name: string): string {
  return name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
}

export async function GET() {
  try {
    await ensureDiscoverySetup();
    const rows = await prisma.watchlistCompany.findMany({
      orderBy: [{ isFresherTarget: "desc" }, { name: "asc" }],
    });
    return NextResponse.json({
      watchlist: rows.map((w) => ({
        id: w.id,
        name: w.name,
        slug: w.slug,
        careerUrl: w.careerUrl,
        atsProvider: w.atsProvider,
        atsBoardToken: w.atsBoardToken,
        programmes: JSON.parse(w.programmesJson || "[]") as string[],
        isFresherTarget: w.isFresherTarget,
        enabled: w.enabled,
        lastCheckedAt: w.lastCheckedAt ? w.lastCheckedAt.toISOString() : null,
        lastStatus: w.lastStatus,
        lastNote: w.lastNote,
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    await ensureDiscoverySetup();
    const parsed = CreateWatchlistSchema.parse(await request.json());
    const slug = toSlug(parsed.name) || `company-${Date.now()}`;

    const duplicate = await prisma.watchlistCompany.findUnique({
      where: { slug },
    });
    if (duplicate) {
      return jsonError(`"${parsed.name}" is already on your watchlist.`, 409);
    }

    const created = await prisma.watchlistCompany.create({
      data: {
        name: parsed.name,
        slug,
        careerUrl: parsed.careerUrl,
        atsProvider: parsed.atsProvider,
        atsBoardToken: parsed.atsBoardToken,
        programmesJson: JSON.stringify(parsed.programmes),
        isFresherTarget: parsed.isFresherTarget,
        enabled: true,
      },
    });

    return NextResponse.json(
      {
        company: {
          id: created.id,
          name: created.name,
          slug: created.slug,
          careerUrl: created.careerUrl,
          atsProvider: created.atsProvider,
          atsBoardToken: created.atsBoardToken,
          programmes: parsed.programmes,
          isFresherTarget: created.isFresherTarget,
          enabled: created.enabled,
          lastCheckedAt: null,
          lastStatus: created.lastStatus,
          lastNote: created.lastNote,
        },
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}

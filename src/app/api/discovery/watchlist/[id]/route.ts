import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";

const PatchWatchlistSchema = z.object({
  enabled: z.boolean().optional(),
  careerUrl: z.string().trim().url().optional(),
  atsProvider: z
    .enum(["greenhouse", "lever", "ashby", "amazon_jobs", "company_career"])
    .optional(),
  atsBoardToken: z.string().trim().max(120).optional(),
  programmes: z.array(z.string().trim().min(1)).optional(),
  isFresherTarget: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = PatchWatchlistSchema.parse(await request.json());

    const existing = await prisma.watchlistCompany.findUnique({ where: { id } });
    if (!existing) return jsonError("Watchlist company not found.", 404);

    const updated = await prisma.watchlistCompany.update({
      where: { id },
      data: {
        ...(parsed.enabled !== undefined && { enabled: parsed.enabled }),
        ...(parsed.careerUrl !== undefined && { careerUrl: parsed.careerUrl }),
        ...(parsed.atsProvider !== undefined && {
          atsProvider: parsed.atsProvider,
        }),
        ...(parsed.atsBoardToken !== undefined && {
          atsBoardToken: parsed.atsBoardToken,
        }),
        ...(parsed.programmes !== undefined && {
          programmesJson: JSON.stringify(parsed.programmes),
        }),
        ...(parsed.isFresherTarget !== undefined && {
          isFresherTarget: parsed.isFresherTarget,
        }),
      },
    });

    return NextResponse.json({
      company: {
        id: updated.id,
        name: updated.name,
        slug: updated.slug,
        careerUrl: updated.careerUrl,
        atsProvider: updated.atsProvider,
        atsBoardToken: updated.atsBoardToken,
        programmes: JSON.parse(updated.programmesJson || "[]") as string[],
        isFresherTarget: updated.isFresherTarget,
        enabled: updated.enabled,
        lastCheckedAt: updated.lastCheckedAt
          ? updated.lastCheckedAt.toISOString()
          : null,
        lastStatus: updated.lastStatus,
        lastNote: updated.lastNote,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const existing = await prisma.watchlistCompany.findUnique({ where: { id } });
    if (!existing) return jsonError("Watchlist company not found.", 404);

    await prisma.watchlistCompany.delete({ where: { id } });
    return NextResponse.json({ ok: true });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";

const AlertPatchSchema = z.object({
  id: z.string().optional(),
  markAllRead: z.boolean().optional(),
});

export async function PATCH(request: Request) {
  try {
    const parsed = AlertPatchSchema.parse(await request.json());
    if (parsed.markAllRead) {
      await prisma.discoveryAlert.updateMany({
        where: { isRead: false },
        data: { isRead: true },
      });
    } else if (parsed.id) {
      await prisma.discoveryAlert.update({
        where: { id: parsed.id },
        data: { isRead: true },
      });
    }

    const alerts = await prisma.discoveryAlert.findMany({
      orderBy: { createdAt: "desc" },
      take: 40,
    });

    return NextResponse.json({
      alerts: alerts.map((a) => ({
        id: a.id,
        type: a.type,
        title: a.title,
        message: a.message,
        jobId: a.jobId ?? null,
        isRead: a.isRead,
        createdAt: a.createdAt.toISOString(),
      })),
    });
  } catch (err) {
    return handleApiError(err);
  }
}

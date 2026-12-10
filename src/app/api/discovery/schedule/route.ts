import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";
import { syncSchedulerFromConfig } from "@/lib/discovery/scheduler";

const ScheduleSchema = z.object({
  scheduleEnabled: z.boolean(),
  intervalMinutes: z.number().int().min(15).max(1440),
});

export async function PUT(request: Request) {
  try {
    const parsed = ScheduleSchema.parse(await request.json());
    const updated = await prisma.discoveryConfig.upsert({
      where: { id: "default" },
      create: {
        id: "default",
        scheduleEnabled: parsed.scheduleEnabled,
        intervalMinutes: parsed.intervalMinutes,
      },
      update: {
        scheduleEnabled: parsed.scheduleEnabled,
        intervalMinutes: parsed.intervalMinutes,
      },
    });

    await syncSchedulerFromConfig();

    return NextResponse.json({
      schedule: {
        scheduleEnabled: updated.scheduleEnabled,
        intervalMinutes: updated.intervalMinutes,
        lastRunAt: updated.lastRunAt ? updated.lastRunAt.toISOString() : null,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { handleApiError, jsonError } from "@/lib/api-utils";
import { prisma } from "@/lib/db";

const PatchSourceSchema = z.object({
  enabled: z.boolean(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await context.params;
    const parsed = PatchSourceSchema.parse(await request.json());

    const existing = await prisma.discoverySourceState.findUnique({
      where: { id },
    });
    if (!existing) return jsonError("Source not found.", 404);

    const updated = await prisma.discoverySourceState.update({
      where: { id },
      data: { enabled: parsed.enabled },
    });

    return NextResponse.json({ source: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

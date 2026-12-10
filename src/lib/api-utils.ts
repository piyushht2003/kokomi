import { NextResponse } from "next/server";
import { ZodError } from "zod";

export function jsonError(message: string, status = 400) {
  return NextResponse.json({ error: message }, { status });
}

export function handleApiError(err: unknown) {
  if (err instanceof ZodError) {
    const first = err.issues[0];
    const field = first?.path.join(".") || "input";
    return jsonError(`Invalid ${field}: ${first?.message || "validation failed"}`, 400);
  }
  if (err instanceof Error) {
    return jsonError(err.message, 500);
  }
  return jsonError("Unexpected server error.", 500);
}

import { NextResponse } from "next/server";
import { z } from "zod";
import { prisma } from "@/lib/db";
import { hashPassword } from "@/lib/password.mjs";

const schema = z.object({
  name: z.string().trim().min(2).max(100),
  email: z.string().trim().email().max(254),
  password: z.string().min(12).max(128),
});

export async function POST(request: Request) {
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Enter a name, valid email, and password of at least 12 characters." }, { status: 400 });

  const email = parsed.data.email.toLowerCase();
  try {
    await prisma.user.create({
      data: {
        name: parsed.data.name,
        email,
        passwordHash: await hashPassword(parsed.data.password),
        profile: {
          create: {
            fullName: parsed.data.name,
            email,
            jobPreferences: { create: {} },
          },
        },
      },
    });
    return NextResponse.json({ created: true }, { status: 201 });
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "P2002") {
      // Keep duplicate-account responses intentionally generic.
      return NextResponse.json({ error: "Unable to create an account with those details." }, { status: 409 });
    }
    console.error("Account registration failed", error);
    return NextResponse.json({ error: "Account creation is temporarily unavailable." }, { status: 503 });
  }
}

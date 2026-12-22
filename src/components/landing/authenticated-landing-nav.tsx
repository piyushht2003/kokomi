import { auth } from "@/auth";
import { SakuraLandingNav } from "@/components/landing/landing-chrome";
import { io } from "next/cache";

export async function AuthenticatedLandingNav() {
  await io();
  const session = await auth();
  return <SakuraLandingNav isAuthenticated={Boolean(session?.user)} />;
}

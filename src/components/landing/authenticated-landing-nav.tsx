import { auth } from "@/auth";
import { SakuraLandingNav } from "@/components/landing/landing-chrome";

export async function AuthenticatedLandingNav() {
  const session = await auth();
  return <SakuraLandingNav isAuthenticated={Boolean(session?.user)} />;
}

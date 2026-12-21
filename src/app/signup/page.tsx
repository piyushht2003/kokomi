import type { Metadata } from "next";
import { AccountScreen } from "@/components/brand/account-screen";

export const metadata: Metadata = { title: "Create account — KOKOMI" };

export default function SignupPage() {
  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  return <AccountScreen mode="signup" googleEnabled={googleEnabled} />;
}

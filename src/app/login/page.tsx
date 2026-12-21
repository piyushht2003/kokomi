import type { Metadata } from "next";
import { AccountScreen } from "@/components/brand/account-screen";

export const metadata: Metadata = { title: "Sign in — KOKOMI" };

export default function LoginPage() {
  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  return <AccountScreen mode="login" googleEnabled={googleEnabled} />;
}

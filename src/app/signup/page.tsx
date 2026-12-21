import type { Metadata } from "next";
import { AccountScreen } from "@/components/brand/account-screen";

export const metadata: Metadata = { title: "Create account — KOKOMI" };

export default function SignupPage() {
  return <AccountScreen mode="signup" />;
}

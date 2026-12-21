import type { Metadata } from "next";
import { AccountScreen } from "@/components/brand/account-screen";

export const metadata: Metadata = { title: "Sign in — KOKOMI" };

export default function LoginPage() {
  return <AccountScreen mode="login" />;
}

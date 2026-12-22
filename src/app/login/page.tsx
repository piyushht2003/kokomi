import type { Metadata } from "next";
import { Suspense } from "react";
import { io } from "next/cache";
import { redirect } from "next/navigation";
import { auth } from "@/auth";
import { AccountScreen } from "@/components/brand/account-screen";

export const metadata: Metadata = { title: "Sign in — KOKOMI" };

async function LoginContent({ googleEnabled }: { googleEnabled: boolean }) {
  await io();
  const session = await auth();
  if (session?.user) redirect("/assistant");
  return <AccountScreen mode="login" googleEnabled={googleEnabled} />;
}

export default function LoginPage() {
  const googleEnabled = Boolean(process.env.AUTH_GOOGLE_ID && process.env.AUTH_GOOGLE_SECRET);
  return (
    <Suspense
      fallback={
        <main className="account-page flex min-h-screen items-center justify-center" aria-busy="true">
          <p className="text-sm text-[var(--fg-secondary)]">Checking your session…</p>
        </main>
      }
    >
      <LoginContent googleEnabled={googleEnabled} />
    </Suspense>
  );
}

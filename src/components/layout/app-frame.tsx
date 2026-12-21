"use client";

import { usePathname } from "next/navigation";
import { KokomiProvider } from "@/context/kokomi-context";
import { AppShell } from "@/components/layout/app-shell";

export function AppFrame({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/login" || pathname === "/signup") return <>{children}</>;
  return <KokomiProvider><AppShell>{children}</AppShell></KokomiProvider>;
}

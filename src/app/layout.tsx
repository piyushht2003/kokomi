import type { Metadata } from "next";
import localFont from "next/font/local";
import { Suspense } from "react";
import "./globals.css";
import { AppFrame } from "@/components/layout/app-frame";

const geistSans = localFont({
  src: "./fonts/geist-latin.woff2",
  variable: "--font-geist-sans",
  weight: "100 900",
});

const geistMono = localFont({
  src: "./fonts/geist-mono-latin.woff2",
  variable: "--font-geist-mono",
  weight: "100 900",
});

export const metadata: Metadata = {
  title: "kokomi. — Your next opportunity starts here.",
  description:
    "Discover the right opportunities, connect with recruiters, and move your career forward — all in one place.",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <body className="min-h-full bg-[var(--bg-primary)] text-[var(--fg-primary)]" suppressHydrationWarning>
        <Suspense fallback={<div className="flex min-h-dvh items-center justify-center text-sm text-[var(--fg-secondary)]">Loading KOKOMI…</div>}>
          <AppFrame>{children}</AppFrame>
        </Suspense>
      </body>
    </html>
  );
}

import type { Metadata, Viewport } from "next";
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

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      suppressHydrationWarning
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=JSON.parse(localStorage.getItem("kokomi.workspace.v2")||"{}");var t=s&&s.settings&&s.settings.theme;var d=t==="dark"||(t==="system"&&window.matchMedia("(prefers-color-scheme: dark)").matches);document.documentElement.classList.toggle("dark",Boolean(d));}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-full overflow-x-clip bg-[var(--bg-primary)] text-[var(--fg-primary)]" suppressHydrationWarning>
        <Suspense fallback={<div className="flex min-h-dvh items-center justify-center text-sm text-[var(--fg-secondary)]">Loading KOKOMI…</div>}>
          <AppFrame>{children}</AppFrame>
        </Suspense>
      </body>
    </html>
  );
}

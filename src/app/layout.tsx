import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { KokomiProvider } from "@/context/kokomi-context";
import { AppShell } from "@/components/layout/app-shell";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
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
        <KokomiProvider>
          <AppShell>{children}</AppShell>
        </KokomiProvider>
      </body>
    </html>
  );
}

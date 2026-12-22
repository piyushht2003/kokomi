"use client";

import React, { useState } from "react";
import {
  Mail,
  Monitor,
  Moon,
  Palette,
  RotateCcw,
  Settings as SettingsIcon,
  Sun,
} from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { KokomiMark, KokomiWordmark } from "@/components/brand/kokomi-logo";
import { KOKOMI_BRAND, KOKOMI_PALETTE } from "@/lib/design-tokens";
import { useGmailConnection } from "@/components/outreach/use-gmail-connection";
import { useKokomi } from "@/context/kokomi-context";
import type { ThemeMode } from "@/types/kokomi";

export default function SettingsPage() {
  const { settings, updateSettings, resetSampleWorkspace } = useKokomi();
  const [tab, setTab] = useState<"workspace" | "brand">("workspace");
  const gmail = useGmailConnection();

  const [signature, setSignature] = useState(settings.emailSignature);
  const [followUpDays, setFollowUpDays] = useState(
    String(settings.defaultFollowUpDays)
  );

  const saveOutreachDefaults = (e: React.FormEvent) => {
    e.preventDefault();
    updateSettings({
      emailSignature: signature,
      defaultFollowUpDays: Math.max(1, Math.min(30, Number(followUpDays) || 5)),
    });
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <Badge tone="muted" mono>
            Workspace & brand
          </Badge>
        }
        title="Settings"
        subtitle="Configure appearance, Gmail preview integration, follow-up cadence, and inspect KOKOMI's brand system."
      />

      {/* Tabs */}
      <div className="inline-flex items-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-0.5">
        <button
          type="button"
          onClick={() => setTab("workspace")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            tab === "workspace"
              ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
              : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          }`}
        >
          <SettingsIcon className="h-3.5 w-3.5" />
          Workspace & integrations
        </button>
        <button
          type="button"
          onClick={() => setTab("brand")}
          className={`inline-flex items-center gap-2 rounded-md px-3.5 py-1.5 text-xs font-medium transition-colors ${
            tab === "brand"
              ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
              : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
          }`}
        >
          <Palette className="h-3.5 w-3.5" />
          Brand identity & tokens
        </button>
      </div>

      {tab === "workspace" ? (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
          {/* Appearance */}
          <Card className="space-y-5 p-6">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                Appearance
              </h2>
              <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                Warm ivory default with obsidian sidebar, or full dark mode.
              </p>
            </div>

            <div className="grid grid-cols-3 gap-2.5">
              {(
                [
                  { value: "light", label: "Light", icon: Sun },
                  { value: "dark", label: "Dark", icon: Moon },
                  { value: "system", label: "System", icon: Monitor },
                ] as Array<{
                  value: ThemeMode;
                  label: string;
                  icon: React.ComponentType<{ className?: string }>;
                }>
              ).map((option) => {
                const Icon = option.icon;
                const active = settings.theme === option.value;
                return (
                  <button
                    key={option.value}
                    type="button"
                    onClick={() => updateSettings({ theme: option.value })}
                    className={`flex flex-col items-center gap-2 rounded-xl border p-3.5 text-xs font-medium transition-colors ${
                      active
                        ? "border-[var(--fg-primary)] bg-[var(--bg-primary)] text-[var(--fg-primary)]"
                        : "border-[var(--border-primary)] bg-[var(--bg-secondary)] text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                    <span>{option.label}</span>
                  </button>
                );
              })}
            </div>
          </Card>

          {/* Gmail Integration */}
          <Card className="space-y-5 p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                  Gmail outreach connection
                </h2>
                <p className="mt-1 text-xs text-[var(--fg-secondary)]">
                  Outreach always requires your explicit approval before
                  sending.
                </p>
              </div>
              <Badge tone={gmail.connected ? "success" : "warning"}>
                {gmail.loading ? "Checking…" : gmail.connected ? "Connected" : "Not connected"}
              </Badge>
            </div>

            <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
              {gmail.connected
                ? `Gmail is connected${gmail.email ? ` as ${gmail.email}` : ""}. KOKOMI sends only after you review the recipient and approve the draft.`
                : "Connect the Google account that matches your KOKOMI sign-in. Gmail access is used only to send messages you explicitly approve."}
            </div>

            {gmail.connected ? (
              <button type="button" onClick={() => void gmail.disconnect()} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]">
                <Mail className="h-3.5 w-3.5" />Disconnect Gmail
              </button>
            ) : (
              <button type="button" disabled={gmail.loading} onClick={gmail.connect} className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)] disabled:opacity-50">
                <Mail className="h-3.5 w-3.5" />Connect Gmail
              </button>
            )}
          </Card>

          {/* Outreach & Follow-up Defaults */}
          <Card className="p-6">
            <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
              Follow-up & email defaults
            </h2>
            <form onSubmit={saveOutreachDefaults} className="mt-4 space-y-4">
              <label className="block space-y-2 text-xs">
                <span className="block font-medium text-[var(--fg-secondary)]">
                  Default follow-up reminder (days after applying)
                </span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={followUpDays}
                  onChange={(e) => setFollowUpDays(e.target.value)}
                  className="h-9 w-32 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3 font-mono text-xs text-[var(--fg-primary)]"
                />
              </label>

              <label className="block space-y-2 text-xs">
                <span className="block font-medium text-[var(--fg-secondary)]">
                  Default email signature
                </span>
                <textarea
                  rows={3}
                  value={signature}
                  onChange={(e) => setSignature(e.target.value)}
                  className="w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5 text-xs text-[var(--fg-primary)]"
                />
              </label>

              <button
                type="submit"
                className="rounded-lg bg-[var(--fg-primary)] px-4 py-2 text-xs font-medium text-[var(--bg-primary)]"
              >
                Save defaults
              </button>
            </form>
          </Card>

          {/* Sample Data Reset */}
          <Card className="flex flex-col justify-between space-y-4 p-6">
            <div>
              <h2 className="text-base font-semibold tracking-tight text-[var(--fg-primary)]">
                Sample workspace data
              </h2>
              <p className="mt-1.5 text-xs leading-relaxed text-[var(--fg-secondary)]">
                Changes made across saved jobs, skills, pipeline stages, and
                outreach drafts persist locally in your browser. Reset anytime
                to restore the curated initial KOKOMI dataset.
              </p>
            </div>
            <div>
              <button
                type="button"
                onClick={resetSampleWorkspace}
                className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] hover:border-[var(--border-strong)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                Reset sample workspace
              </button>
            </div>
          </Card>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Logo Lockups */}
          <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
            <Card className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--fg-secondary)]">
                  Deep Brown on Warm Cream
                </span>
                <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                  #493333 / #FFF9F5
                </span>
              </div>
              <div className="flex h-36 items-center justify-center rounded-xl border border-[#F3DCE0] bg-[#FFF9F5]">
                <KokomiWordmark size="lg" tone="obsidian-on-ivory" />
              </div>
              <p className="text-xs text-[var(--fg-secondary)]">
                {KOKOMI_BRAND.tagline}
              </p>
            </Card>

            <Card className="space-y-4 p-6">
              <div className="flex items-center justify-between">
                <span className="text-xs font-medium text-[var(--fg-secondary)]">
                  Sakura on Cocoa Dark
                </span>
                <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                  #FFF9F5 / #241A1C
                </span>
              </div>
              <div className="flex h-36 items-center justify-center rounded-xl border border-[#3A2A2E] bg-[#241A1C]">
                <KokomiWordmark size="lg" tone="ivory-on-obsidian" />
              </div>
              <p className="text-xs text-[var(--fg-secondary)]">
                Dark surface lockup pairing warm cream typography with cherry blossom pink.
              </p>
            </Card>
          </div>

          {/* Favicon & Small Scale Legibility */}
          <Card className="p-6">
            <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
              Sakura blossom mark &amp; favicon scale
            </h2>
            <p className="mt-1 text-xs text-[var(--fg-secondary)]">
              Minimal 5-petal sakura mark crafted to stay crisp from 16px favicons up to hero headers.
            </p>
            <div className="mt-5 flex flex-wrap items-end gap-8">
              {([16, 24, 32, 48] as const).map((sz) => (
                <div key={sz} className="flex flex-col items-center gap-2">
                  <KokomiMark size={sz} framed tone="ivory-on-obsidian" />
                  <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                    {sz}px
                  </span>
                </div>
              ))}
              {([16, 24, 32, 48] as const).map((sz) => (
                <div key={`inv-${sz}`} className="flex flex-col items-center gap-2">
                  <KokomiMark size={sz} framed tone="obsidian-on-ivory" />
                  <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                    {sz}px light
                  </span>
                </div>
              ))}
            </div>
          </Card>

          {/* Core Monochrome Palette & Typography */}
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
            <Card className="p-6">
              <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                Sakura blossom palette
              </h2>
              <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3">
                {[
                  {
                    name: "Primary BG",
                    hex: KOKOMI_PALETTE.light.primaryBackground,
                  },
                  {
                    name: "Sidebar Blush",
                    hex: KOKOMI_PALETTE.light.sidebarBlush,
                  },
                  {
                    name: "Cherry Accent",
                    hex: KOKOMI_PALETTE.light.primaryAccent,
                  },
                  {
                    name: "Card Surface",
                    hex: KOKOMI_PALETTE.light.secondaryBackground,
                  },
                  {
                    name: "Main Text",
                    hex: KOKOMI_PALETTE.light.mainForeground,
                  },
                  {
                    name: "Secondary Text",
                    hex: KOKOMI_PALETTE.light.secondaryText,
                  },
                  {
                    name: "Pale Border",
                    hex: KOKOMI_PALETTE.light.border,
                  },
                ].map((swatch) => (
                  <div
                    key={swatch.name}
                    className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-2.5"
                  >
                    <div
                      className="h-9 w-full rounded-md border border-[var(--border-primary)]"
                      style={{ backgroundColor: swatch.hex }}
                    />
                    <p className="mt-2 text-xs font-medium text-[var(--fg-primary)]">
                      {swatch.name}
                    </p>
                    <p className="font-mono text-[11px] text-[var(--fg-secondary)]">
                      {swatch.hex}
                    </p>
                  </div>
                ))}
              </div>
            </Card>

            <Card className="space-y-4 p-6">
              <h2 className="text-sm font-semibold text-[var(--fg-primary)]">
                Typography — Geist Sans & Geist Mono
              </h2>
              <div className="space-y-3 border-t border-[var(--border-primary)] pt-4">
                <div>
                  <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                    Page Heading · Geist Sans 600 · -0.025em
                  </span>
                  <p className="mt-1 text-2xl font-semibold tracking-[-0.025em] text-[var(--fg-primary)]">
                    Your next opportunity starts here.
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                    Body Copy · Geist Sans 400 · 14px
                  </span>
                  <p className="mt-1 text-sm leading-relaxed text-[var(--fg-secondary)]">
                    {KOKOMI_BRAND.description}
                  </p>
                </div>
                <div>
                  <span className="font-mono text-[11px] text-[var(--fg-secondary)]">
                    Technical Metadata · Geist Mono 500
                  </span>
                  <p className="mt-1 font-mono text-xs tabular-nums text-[var(--fg-primary)]">
                    92% MATCH · $185k – $220k · ASHBY · 2026-12-09
                  </p>
                </div>
              </div>
            </Card>
          </div>
        </div>
      )}
    </div>
  );
}

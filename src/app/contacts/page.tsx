"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  Copy,
  ExternalLink,
  Mail,
  Search,
  ShieldCheck,
  Users,
} from "lucide-react";
import { Card, PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { useKokomi } from "@/context/kokomi-context";
import type { VerificationStatus } from "@/types/kokomi";

export default function RecruiterContactsPage() {
  const router = useRouter();
  const { recruiters, jobs, createOrOpenDraft, notify } = useKokomi();

  const [query, setQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"all" | VerificationStatus>(
    "all"
  );

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return recruiters.filter((rec) => {
      if (statusFilter !== "all" && rec.verificationStatus !== statusFilter) {
        return false;
      }
      if (!q) return true;
      return [rec.name, rec.role, rec.company, rec.email, rec.source]
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [query, recruiters, statusFilter]);

  const copyEmail = async (email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      notify(`Copied ${email}`, "success");
    } catch {
      notify("Clipboard unavailable in this browser context", "warning");
    }
  };

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <Badge tone="muted" mono>
            {recruiters.length} public contacts
          </Badge>
        }
        title="Recruiter Contacts"
        subtitle="Publicly discoverable recruiters and hiring leads linked to their source URL and verification status."
      />

      {/* Search & Status Filter */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[var(--fg-secondary)]" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search name, company, role, or source..."
              aria-label="Search recruiter contacts"
              className="h-10 w-full rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] pl-9 pr-3 text-sm text-[var(--fg-primary)] placeholder:text-[var(--fg-secondary)] focus:border-[var(--fg-primary)] focus:outline-none"
            />
          </div>

          <div className="inline-flex items-center rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-0.5">
            {(
              [
                { value: "all", label: "All" },
                { value: "verified_public", label: "Verified public" },
                { value: "needs_review", label: "Needs review" },
              ] as const
            ).map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setStatusFilter(opt.value)}
                className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors ${
                  statusFilter === opt.value
                    ? "bg-[var(--fg-primary)] text-[var(--bg-primary)]"
                    : "text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </Card>

      {filtered.length === 0 ? (
        <EmptyState
          icon={Users}
          title="No matching contacts"
          description="Adjust your search query or verification filter to view saved recruiter contacts."
          actionLabel="Clear filters"
          onAction={() => {
            setQuery("");
            setStatusFilter("all");
          }}
        />
      ) : (
        <>
          {/* Desktop Table */}
          <Card className="hidden overflow-hidden md:block">
            <div className="overflow-x-auto">
              <table className="w-full border-collapse text-left">
                <thead>
                  <tr className="border-b border-[var(--border-primary)] bg-[var(--bg-muted)]/50 text-[11px] font-medium uppercase tracking-wider text-[var(--fg-secondary)]">
                    <th className="px-5 py-3">Contact</th>
                    <th className="px-5 py-3">Company & role</th>
                    <th className="px-5 py-3">Public email / profile</th>
                    <th className="px-5 py-3">Source & status</th>
                    <th className="px-5 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-primary)] text-sm">
                  {filtered.map((rec) => {
                    const matchedJob = jobs.find(
                      (j) => j.recruiterId === rec.id
                    );
                    return (
                      <tr
                        key={rec.id}
                        className="transition-colors hover:bg-[var(--bg-primary)]/70"
                      >
                        <td className="px-5 py-4 align-top">
                          <p className="font-medium text-[var(--fg-primary)]">
                            {rec.name}
                          </p>
                          <p className="text-xs text-[var(--fg-secondary)]">
                            {rec.role}
                          </p>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <p className="font-medium text-[var(--fg-primary)]">
                            {rec.company}
                          </p>
                          {matchedJob && (
                            <Link
                              href={`/jobs/${matchedJob.id}`}
                              className="mt-0.5 block text-xs text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
                            >
                              {matchedJob.title}
                            </Link>
                          )}
                        </td>
                        <td className="px-5 py-4 align-top">
                          <div className="flex items-center gap-2">
                            <span className="font-mono text-xs text-[var(--fg-primary)]">
                              {rec.email}
                            </span>
                            <button
                              type="button"
                              onClick={() => copyEmail(rec.email)}
                              aria-label={`Copy ${rec.email}`}
                              className="rounded p-1 text-[var(--fg-secondary)] hover:bg-[var(--bg-muted)] hover:text-[var(--fg-primary)]"
                            >
                              <Copy className="h-3.5 w-3.5" />
                            </button>
                          </div>
                          <a
                            href={rec.profileUrl}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-1 inline-flex items-center gap-1 text-xs text-[var(--fg-secondary)] hover:text-[var(--fg-primary)] hover:underline"
                          >
                            Public profile
                            <ExternalLink className="h-3 w-3" />
                          </a>
                        </td>
                        <td className="px-5 py-4 align-top">
                          <div className="space-y-1.5">
                            <Badge
                              tone={
                                rec.verificationStatus === "verified_public"
                                  ? "success"
                                  : "warning"
                              }
                            >
                              {rec.verificationStatus === "verified_public" ? (
                                <ShieldCheck className="h-3 w-3" />
                              ) : (
                                <AlertCircle className="h-3 w-3" />
                              )}
                              {rec.verificationStatus === "verified_public"
                                ? "Verified public"
                                : "Needs review"}
                            </Badge>
                            <p className="text-xs text-[var(--fg-secondary)]">
                              {rec.source} ·{" "}
                              <span className="font-mono">{rec.lastVerified}</span>
                            </p>
                          </div>
                        </td>
                        <td className="px-5 py-4 text-right align-top whitespace-nowrap">
                          {matchedJob && (
                            <button
                              type="button"
                              onClick={() => {
                                const draftId = createOrOpenDraft(
                                  matchedJob.id,
                                  rec.id
                                );
                                if (draftId) router.push(`/outreach?draft=${draftId}`);
                              }}
                              className="inline-flex items-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3 py-1.5 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
                            >
                              <Mail className="h-3.5 w-3.5 shrink-0" />
                              Draft email
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </Card>

          {/* Mobile Card Layout */}
          <div className="space-y-3 md:hidden">
            {filtered.map((rec) => {
              const matchedJob = jobs.find((j) => j.recruiterId === rec.id);
              return (
                <Card key={rec.id} className="space-y-3 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="text-sm font-semibold text-[var(--fg-primary)]">
                        {rec.name}
                      </p>
                      <p className="text-xs text-[var(--fg-secondary)]">
                        {rec.role} · {rec.company}
                      </p>
                    </div>
                    <Badge
                      tone={
                        rec.verificationStatus === "verified_public"
                          ? "success"
                          : "warning"
                      }
                    >
                      {rec.verificationStatus === "verified_public"
                        ? "Verified"
                        : "Review"}
                    </Badge>
                  </div>

                  <div className="rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] p-3 text-xs">
                    <div className="flex items-center justify-between gap-2">
                      <span className="min-w-0 flex-1 break-all font-mono text-[var(--fg-primary)]">
                        {rec.email}
                      </span>
                      <button
                        type="button"
                        onClick={() => copyEmail(rec.email)}
                        className="rounded p-1 text-[var(--fg-secondary)]"
                        aria-label={`Copy ${rec.email}`}
                      >
                        <Copy className="h-3.5 w-3.5" />
                      </button>
                    </div>
                    <p className="mt-1.5 text-[11px] text-[var(--fg-secondary)]">
                      Source: {rec.source} ({rec.lastVerified})
                    </p>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <a
                      href={rec.profileUrl}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-medium text-[var(--fg-secondary)] hover:text-[var(--fg-primary)]"
                    >
                      Public profile
                      <ExternalLink className="h-3 w-3" />
                    </a>
                    {matchedJob && (
                      <button
                        type="button"
                        onClick={() => {
                          const draftId = createOrOpenDraft(
                            matchedJob.id,
                            rec.id
                          );
                          if (draftId) router.push(`/outreach?draft=${draftId}`);
                        }}
                        className="inline-flex items-center gap-1.5 rounded-lg bg-[var(--fg-primary)] px-3 py-1.5 text-xs font-medium text-[var(--bg-primary)]"
                      >
                        <Mail className="h-3.5 w-3.5" />
                        Draft email
                      </button>
                    )}
                  </div>
                </Card>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

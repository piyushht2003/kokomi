"use client";

import React from "react";
import Link from "next/link";
import { Bookmark, Compass } from "lucide-react";
import { PageHeader } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";
import { JobCardSkeleton } from "@/components/ui/skeleton";
import { OpportunityCard } from "@/components/discovery/opportunity-card";
import { useKokomi } from "@/context/kokomi-context";

export default function SavedJobsPage() {
  const { discoveryData, discoveryLoaded } = useKokomi();
  const savedOpportunities = discoveryData?.savedOpportunities ?? [];

  return (
    <div className="space-y-6">
      <PageHeader
        meta={
          <Badge tone="muted" mono>
            {savedOpportunities.length} saved
          </Badge>
        }
        title="Saved Jobs"
        subtitle="Bookmarked opportunities persisted in your local database with verification status and eligibility notes."
        actions={
          <Link
            href="/discover"
            className="inline-flex items-center gap-2 rounded-lg border border-[var(--border-primary)] bg-[var(--bg-secondary)] px-3.5 py-2 text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)]"
          >
            <Compass className="h-3.5 w-3.5" />
            Discover more roles
          </Link>
        }
      />

      {!discoveryLoaded ? (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          <JobCardSkeleton />
          <JobCardSkeleton />
        </div>
      ) : savedOpportunities.length === 0 ? (
        <EmptyState
          icon={Bookmark}
          title="No saved opportunities yet"
          description="Bookmark discovered jobs from Discover Jobs or Fresher Hiring Radar to keep track of official links and eligibility details."
          actionLabel="Browse Discover Jobs"
          actionHref="/discover"
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 xl:grid-cols-2">
          {savedOpportunities.map((opp) => (
            <OpportunityCard key={opp.id} opportunity={opp} />
          ))}
        </div>
      )}
    </div>
  );
}

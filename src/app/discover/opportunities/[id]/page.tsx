"use client";

import React, { Suspense } from "react";
import { useParams } from "next/navigation";
import { OpportunityDetailPanel } from "@/components/discovery/opportunity-detail-panel";
import { Skeleton } from "@/components/ui/skeleton";

function OpportunityDetailPageBody() {
  const params = useParams<{ id: string }>();
  return <OpportunityDetailPanel opportunityId={params.id} />;
}

export default function OpportunityDetailPage() {
  return (
    <Suspense
      fallback={
        <div className="min-w-0 space-y-6">
          <Skeleton className="h-6 w-40" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <Skeleton className="h-96 w-full rounded-xl" />
        </div>
      }
    >
      <OpportunityDetailPageBody />
    </Suspense>
  );
}

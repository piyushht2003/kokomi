import React, { Suspense } from "react";
import { INITIAL_JOBS } from "@/data/sample-data";
import { JobDetailsClient } from "@/components/jobs/job-details-client";
import { Skeleton } from "@/components/ui/skeleton";

export function generateStaticParams() {
  return INITIAL_JOBS.map((job) => ({ id: job.id }));
}

export default function JobDetailsPage() {
  return (
    <Suspense
      fallback={
        <div className="space-y-6">
          <Skeleton className="h-5 w-36" />
          <Skeleton className="h-44 w-full rounded-xl" />
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,1.55fr)_minmax(0,1fr)]">
            <Skeleton className="h-96 w-full rounded-xl" />
            <Skeleton className="h-72 w-full rounded-xl" />
          </div>
        </div>
      }
    >
      <JobDetailsClient />
    </Suspense>
  );
}

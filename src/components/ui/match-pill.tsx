import React from "react";
import { Badge } from "@/components/ui/badge";

interface MatchPillProps {
  score: number;
  hasProfileSkills?: boolean;
  compact?: boolean;
}

export function MatchPill({
  score,
  hasProfileSkills = true,
  compact = false,
}: MatchPillProps) {
  if (!hasProfileSkills || score === 0) {
    return (
      <Badge tone="muted" mono>
        {compact ? "—" : "Needs skills"}
      </Badge>
    );
  }

  const tone = score >= 82 ? "success" : score >= 68 ? "neutral" : "warning";
  return (
    <Badge tone={tone} mono>
      <span
        className={`h-1.5 w-1.5 rounded-full ${
          score >= 82
            ? "bg-[var(--status-success-fg)]"
            : score >= 68
              ? "bg-[var(--fg-secondary)]"
              : "bg-[var(--status-warning-fg)]"
        }`}
        aria-hidden="true"
      />
      {compact ? `${score}%` : `${score}% match`}
    </Badge>
  );
}

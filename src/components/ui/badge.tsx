import React from "react";

export type BadgeTone = "neutral" | "muted" | "success" | "warning" | "danger" | "info" | "solid";

interface BadgeProps {
  children: React.ReactNode;
  tone?: BadgeTone;
  mono?: boolean;
  className?: string;
}

const TONE_CLASSES: Record<BadgeTone, string> = {
  neutral:
    "bg-[var(--bg-secondary)] text-[var(--fg-primary)] border-[var(--border-primary)]",
  muted:
    "bg-[var(--bg-muted)] text-[var(--fg-secondary)] border-transparent",
  solid:
    "bg-[var(--accent-primary)] text-[var(--accent-fg)] border-transparent",
  success:
    "bg-[var(--status-success-bg)] text-[var(--status-success-fg)] border-[var(--status-success-border)]",
  warning:
    "bg-[var(--status-warning-bg)] text-[var(--status-warning-fg)] border-[var(--status-warning-border)]",
  danger:
    "bg-[var(--status-danger-bg)] text-[var(--status-danger-fg)] border-[var(--status-danger-border)]",
  info:
    "bg-[var(--status-info-bg)] text-[var(--status-info-fg)] border-[var(--status-info-border)]",
};

export function Badge({
  children,
  tone = "neutral",
  mono = false,
  className = "",
}: BadgeProps) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11.5px] font-medium leading-5 transition-colors ${
        mono ? "font-mono tabular-nums tracking-tight" : ""
      } ${TONE_CLASSES[tone]} ${className}`}
    >
      {children}
    </span>
  );
}

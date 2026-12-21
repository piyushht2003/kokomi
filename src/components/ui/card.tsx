import React from "react";

interface CardProps {
  children: React.ReactNode;
  className?: string;
  interactive?: boolean;
}

export function Card({
  children,
  className = "",
  interactive = false,
}: CardProps) {
  return (
    <div
      className={`glass-panel min-w-0 rounded-xl border border-[var(--border-primary)] bg-[var(--glass-surface)] ${
        interactive
          ? "transition-[border-color,transform] duration-150 hover:border-[var(--border-strong)]"
          : ""
      } ${className}`}
    >
      {children}
    </div>
  );
}

interface PageHeaderProps {
  title: string;
  subtitle?: string;
  meta?: React.ReactNode;
  actions?: React.ReactNode;
}

export function PageHeader({ title, subtitle, meta, actions }: PageHeaderProps) {
  return (
    <header className="flex flex-col gap-4 border-b border-[var(--border-primary)] pb-6 sm:flex-row sm:items-end sm:justify-between">
      <div className="space-y-1.5">
        {meta && <div className="flex flex-wrap items-center gap-2">{meta}</div>}
        <h1 className="text-2xl font-semibold tracking-[-0.025em] text-[var(--fg-primary)] sm:text-[28px]">
          {title}
        </h1>
        {subtitle && (
          <p className="max-w-2xl text-sm leading-relaxed text-[var(--fg-secondary)]">
            {subtitle}
          </p>
        )}
      </div>
      {actions && (
        <div className="flex flex-wrap items-center gap-2.5">{actions}</div>
      )}
    </header>
  );
}

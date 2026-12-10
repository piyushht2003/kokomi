"use client";

import React, { useEffect, useRef, useState } from "react";
import { Check, ChevronDown } from "lucide-react";

export interface SelectOption<T extends string> {
  value: T;
  label: string;
}

interface FilterSelectProps<T extends string> {
  value: T;
  onChange: (value: T) => void;
  options: Array<SelectOption<T>>;
  ariaLabel: string;
  leadingIcon?: React.ComponentType<{ className?: string }>;
  size?: "sm" | "md";
  fullWidth?: boolean;
  align?: "left" | "right";
}

export function FilterSelect<T extends string>({
  value,
  onChange,
  options,
  ariaLabel,
  leadingIcon: LeadingIcon,
  size = "md",
  fullWidth = false,
  align = "left",
}: FilterSelectProps<T>) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);

  const selected = options.find((opt) => opt.value === value) ?? options[0];

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: MouseEvent) => {
      if (!rootRef.current?.contains(event.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    document.addEventListener("mousedown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("mousedown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div
      ref={rootRef}
      className={`relative inline-block ${fullWidth ? "w-full" : ""}`}
    >
      <button
        type="button"
        aria-label={ariaLabel}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={() => setOpen((prev) => !prev)}
        className={`inline-flex items-center justify-between gap-2 whitespace-nowrap rounded-lg border border-[var(--border-primary)] bg-[var(--bg-primary)] text-xs font-medium text-[var(--fg-primary)] transition-colors hover:border-[var(--border-strong)] ${
          size === "sm" ? "h-8 px-2.5" : "h-9 px-3"
        } ${fullWidth ? "w-full" : ""}`}
      >
        <span className="inline-flex items-center gap-1.5">
          {LeadingIcon && (
            <LeadingIcon className="h-3.5 w-3.5 shrink-0 text-[var(--fg-secondary)]" />
          )}
          <span>{selected?.label}</span>
        </span>
        <ChevronDown
          className={`h-3.5 w-3.5 shrink-0 text-[var(--fg-secondary)] transition-transform duration-150 ${
            open ? "rotate-180" : ""
          }`}
        />
      </button>

      {open && (
        <div
          role="listbox"
          aria-label={ariaLabel}
          className={`absolute z-40 mt-1.5 min-w-[168px] rounded-xl border border-[var(--border-primary)] bg-[var(--bg-secondary)] p-1 shadow-md ${
            align === "right" ? "right-0" : "left-0"
          } ${fullWidth ? "w-full" : ""}`}
        >
          {options.map((opt) => {
            const isSelected = opt.value === value;
            return (
              <button
                key={opt.value}
                type="button"
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors ${
                  isSelected
                    ? "bg-[var(--bg-muted)] font-medium text-[var(--fg-primary)]"
                    : "text-[var(--fg-secondary)] hover:bg-[var(--bg-primary)] hover:text-[var(--fg-primary)]"
                }`}
              >
                <span className="whitespace-nowrap">{opt.label}</span>
                {isSelected && (
                  <Check className="h-3.5 w-3.5 shrink-0 text-[var(--fg-primary)]" />
                )}
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

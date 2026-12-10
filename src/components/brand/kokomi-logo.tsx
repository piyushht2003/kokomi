import React from "react";

interface KokomiMarkProps {
  size?: number;
  framed?: boolean;
  tone?: "auto" | "obsidian-on-ivory" | "ivory-on-obsidian";
  className?: string;
}

/**
 * Custom geometric brand mark combining lowercase `k`, `o`, and an upward
 * opportunity dot. Crisp from 16px favicons up to large brand headers.
 */
export function KokomiMark({
  size = 24,
  framed = false,
  tone = "auto",
  className = "",
}: KokomiMarkProps) {
  const frameFill =
    tone === "ivory-on-obsidian"
      ? "#111111"
      : tone === "obsidian-on-ivory"
        ? "#F7F6F2"
        : "var(--fg-primary)";

  const strokeAndFill =
    tone === "ivory-on-obsidian"
      ? framed
        ? "#F7F6F2"
        : "#F7F6F2"
      : tone === "obsidian-on-ivory"
        ? framed
          ? "#171717"
          : "#171717"
        : framed
          ? "var(--bg-primary)"
          : "currentColor";

  if (framed) {
    return (
      <svg
        width={size}
        height={size}
        viewBox="0 0 32 32"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className={className}
        aria-hidden="true"
      >
        <rect
          width="32"
          height="32"
          rx="8"
          fill={tone === "obsidian-on-ivory" ? "#F7F6F2" : frameFill}
          stroke={tone === "obsidian-on-ivory" ? "#E8E6E0" : "none"}
        />
        <rect
          x="4.5"
          y="7"
          width="3.4"
          height="18"
          rx="1.7"
          fill={strokeAndFill}
        />
        <path
          d="M12.8 13.4L8.3 18L13 23.4"
          stroke={strokeAndFill}
          strokeWidth="3.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle
          cx="21.4"
          cy="19"
          r="4.2"
          stroke={strokeAndFill}
          strokeWidth="3.3"
        />
        <circle cx="24.8" cy="9.6" r="1.9" fill={strokeAndFill} />
      </svg>
    );
  }

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 32 32"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <rect x="3.5" y="6" width="3.6" height="20" rx="1.8" fill={strokeAndFill} />
      <path
        d="M12.6 13L7.6 18.2L12.8 24.2"
        stroke={strokeAndFill}
        strokeWidth="3.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle
        cx="22.1"
        cy="19.5"
        r="4.6"
        stroke={strokeAndFill}
        strokeWidth="3.5"
      />
      <circle cx="25.6" cy="9.1" r="2.1" fill={strokeAndFill} />
    </svg>
  );
}

interface KokomiWordmarkProps {
  showMark?: boolean;
  framedMark?: boolean;
  size?: "sm" | "md" | "lg";
  tone?: "auto" | "obsidian-on-ivory" | "ivory-on-obsidian";
  className?: string;
}

const SIZE_CONFIG = {
  sm: { mark: 18, text: "text-[17px]", gap: "gap-2" },
  md: { mark: 22, text: "text-[20px]", gap: "gap-2.5" },
  lg: { mark: 28, text: "text-[26px]", gap: "gap-3" },
} as const;

/**
 * Primary lowercase `kokomi.` lockup with subtle rounded tracking and
 * balanced geometric symbol.
 */
export function KokomiWordmark({
  showMark = true,
  framedMark = false,
  size = "md",
  tone = "auto",
  className = "",
}: KokomiWordmarkProps) {
  const cfg = SIZE_CONFIG[size];
  const textColor =
    tone === "ivory-on-obsidian"
      ? "text-[#F7F6F2]"
      : tone === "obsidian-on-ivory"
        ? "text-[#171717]"
        : "text-current";

  return (
    <span
      className={`inline-flex items-center select-none ${cfg.gap} ${textColor} ${className}`}
      aria-label="kokomi."
    >
      {showMark && (
        <KokomiMark size={cfg.mark} framed={framedMark} tone={tone} />
      )}
      <span
        className={`${cfg.text} font-semibold leading-none tracking-[-0.045em] font-sans`}
      >
        kokomi
        <span className="opacity-70">.</span>
      </span>
    </span>
  );
}

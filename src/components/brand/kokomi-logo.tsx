import React from "react";

interface KokomiMarkProps {
  size?: number;
  framed?: boolean;
  tone?: "auto" | "obsidian-on-ivory" | "ivory-on-obsidian" | "sakura";
  className?: string;
}

const PETAL_PATH =
  "M0 -2.1 C-2.8 -4.8 -4.2 -8.6 -2.5 -11.4 C-1.6 -12.3 -0.7 -11.5 0 -10.1 C0.7 -11.5 1.6 -12.3 2.5 -11.4 C4.2 -8.6 2.8 -4.8 0 -2.1 Z";

/**
 * Custom minimalist cherry-blossom brand mark crafted to stay crisp from
 * 16px favicons up to large brand headers.
 */
export function KokomiMark({
  size = 24,
  framed = false,
  tone = "sakura",
  className = "",
}: KokomiMarkProps) {
  const frameFill =
    tone === "ivory-on-obsidian"
      ? "#241A1C"
      : tone === "obsidian-on-ivory"
        ? "#FFF9F5"
        : "#FCE8EB";

  const frameStroke =
    tone === "ivory-on-obsidian" ? "#3A2A2E" : "#F3D1D8";

  const petalColor =
    tone === "ivory-on-obsidian"
      ? "#F5A4B8"
      : tone === "obsidian-on-ivory"
        ? "#E87591"
        : tone === "auto"
          ? "#E87591"
          : "#E87591";

  const centerKnockout = framed ? frameFill : "var(--bg-primary)";
  const centerDot =
    tone === "ivory-on-obsidian" ? "#FFF9F5" : "#B54360";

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
      {framed && (
        <rect
          x="0.5"
          y="0.5"
          width="31"
          height="31"
          rx="7.5"
          fill={frameFill}
          stroke={frameStroke}
        />
      )}
      <g transform="translate(16 16)">
        <g fill={petalColor}>
          <path d={PETAL_PATH} transform="rotate(0)" />
          <path d={PETAL_PATH} transform="rotate(72)" />
          <path d={PETAL_PATH} transform="rotate(144)" />
          <path d={PETAL_PATH} transform="rotate(216)" />
          <path d={PETAL_PATH} transform="rotate(288)" />
        </g>
        <circle r="2.7" fill={centerKnockout} />
        <circle r="1.25" fill={centerDot} />
      </g>
    </svg>
  );
}

interface KokomiWordmarkProps {
  showMark?: boolean;
  framedMark?: boolean;
  size?: "sm" | "md" | "lg";
  tone?: "auto" | "obsidian-on-ivory" | "ivory-on-obsidian" | "sakura";
  className?: string;
}

const SIZE_CONFIG = {
  sm: { mark: 18, text: "text-[17px]", gap: "gap-2" },
  md: { mark: 22, text: "text-[20px]", gap: "gap-2.5" },
  lg: { mark: 28, text: "text-[26px]", gap: "gap-3" },
} as const;

/**
 * Primary lowercase `kokomi.` lockup pairing the sakura blossom emblem with
 * deep espresso-brown typography.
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
      ? "text-[#FFF9F5]"
      : tone === "obsidian-on-ivory"
        ? "text-[#493333]"
        : "text-[var(--fg-primary)]";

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
        <span className="text-[var(--accent-primary)]">.</span>
      </span>
    </span>
  );
}

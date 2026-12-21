"use client";

import React from "react";

interface FallingPetalSpec {
  id: number;
  left: string;
  size: number;
  duration: string;
  delay: string;
  opacity: number;
  rotateStart: number;
}

const FALLING_PETALS: FallingPetalSpec[] = [
  { id: 1, left: "14%", size: 13, duration: "21s", delay: "-3s", opacity: 0.62, rotateStart: 15 },
  { id: 2, left: "34%", size: 11, duration: "26s", delay: "-11s", opacity: 0.48, rotateStart: -22 },
  { id: 3, left: "61%", size: 12, duration: "23s", delay: "-7s", opacity: 0.54, rotateStart: 36 },
  { id: 4, left: "82%", size: 14, duration: "24s", delay: "-15s", opacity: 0.60, rotateStart: -14 },
  { id: 5, left: "93%", size: 13, duration: "20s", delay: "-9s", opacity: 0.64, rotateStart: 28 },
];

function BlossomCluster({
  cx,
  cy,
  scale = 1,
  rotation = 0,
}: {
  cx: number;
  cy: number;
  scale?: number;
  rotation?: number;
}) {
  const petal =
    "M0 -2.4 C-5.5 -6.2 -7.4 -14.2 -4 -18.5 C-2.4 -20 -0.9 -18.6 0 -16.4 C0.9 -18.6 2.4 -20 4 -18.5 C7.4 -14.2 5.5 -6.2 0 -2.4 Z";

  return (
    <g transform={`translate(${cx} ${cy}) rotate(${rotation}) scale(${scale})`}>
      <g fill="url(#sakuraPetalGrad)">
        <path d={petal} transform="rotate(0)" />
        <path d={petal} transform="rotate(72)" />
        <path d={petal} transform="rotate(144)" />
        <path d={petal} transform="rotate(216)" />
        <path d={petal} transform="rotate(288)" />
      </g>
      <g stroke="#B8536E" strokeWidth="0.9" strokeLinecap="round" opacity="0.62">
        <line x1="0" y1="0" x2="0" y2="-5.6" transform="rotate(12)" />
        <line x1="0" y1="0" x2="0" y2="-5.2" transform="rotate(74)" />
        <line x1="0" y1="0" x2="0" y2="-5.6" transform="rotate(138)" />
        <line x1="0" y1="0" x2="0" y2="-5" transform="rotate(205)" />
        <line x1="0" y1="0" x2="0" y2="-5.4" transform="rotate(278)" />
      </g>
      <circle cx="0" cy="0" r="2.1" fill="#E87591" opacity="0.68" />
    </g>
  );
}

/**
 * Compact cherry-blossom sprays tucked cleanly into the extreme workspace
 * corners alongside subtle slow-drifting petals.
 */
export function SakuraDecor({
  subtle = false,
  collapsed = false,
  landing = false,
}: {
  subtle?: boolean;
  collapsed?: boolean;
  landing?: boolean;
}) {
  return (
    <div
      aria-hidden="true"
      className={`pointer-events-none fixed inset-y-0 left-0 right-0 overflow-hidden select-none transition-[opacity,left] duration-200 ease-out ${
        landing ? "landing-sakura z-0" : `top-14 z-0 lg:top-0 ${collapsed ? "lg:left-[60px]" : "lg:left-[248px]"}`
      } ${subtle ? "opacity-50 dark:opacity-28" : "opacity-100 dark:opacity-55"}`}
    >
      {/* Top-left corner spray tucked snugly at the very edge */}
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="absolute left-0 top-0 h-24 w-36 sm:h-28 sm:w-44"
      >
        <defs>
          <radialGradient id="sakuraPetalGrad" cx="50%" cy="35%" r="65%">
            <stop offset="0%" stopColor="var(--sakura-petal-start, #FAD5E0)" />
            <stop offset="55%" stopColor="var(--sakura-petal-middle, #F19AB4)" />
            <stop offset="100%" stopColor="var(--sakura-petal-end, #C75A7E)" />
          </radialGradient>
        </defs>

        <path
          d="M-6 8 C24 18, 58 22, 102 10 C120 5, 134 0, 146 -4"
          stroke="#7A5656"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.32"
        />
        <path
          d="M20 14 C36 32, 50 48, 70 58"
          stroke="#7A5656"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.26"
        />

        <BlossomCluster cx={18} cy={18} scale={0.95} rotation={-12} />
        <BlossomCluster cx={56} cy={26} scale={0.96} rotation={18} />
        <BlossomCluster cx={98} cy={12} scale={0.74} rotation={8} />
        <BlossomCluster cx={58} cy={54} scale={0.62} rotation={32} />
      </svg>

      {/* Bottom-right corner spray tucked snugly at the very edge */}
      <svg
        viewBox="0 0 180 120"
        fill="none"
        className="absolute bottom-0 right-0 h-24 w-36 rotate-180 sm:h-28 sm:w-44"
      >
        <path
          d="M-6 8 C24 18, 58 22, 102 10 C120 5, 134 0, 146 -4"
          stroke="#7A5656"
          strokeWidth="2"
          strokeLinecap="round"
          opacity="0.32"
        />
        <path
          d="M20 14 C36 32, 50 48, 70 58"
          stroke="#7A5656"
          strokeWidth="1.4"
          strokeLinecap="round"
          opacity="0.26"
        />

        <BlossomCluster cx={18} cy={18} scale={0.95} rotation={12} />
        <BlossomCluster cx={56} cy={26} scale={0.96} rotation={-18} />
        <BlossomCluster cx={98} cy={12} scale={0.74} rotation={22} />
        <BlossomCluster cx={58} cy={54} scale={0.62} rotation={-28} />
      </svg>

      {/* Gentle slow falling sakura petals */}
      {FALLING_PETALS.map((p) => (
        <span
          key={p.id}
          className="sakura-petal absolute -top-6 block"
          style={{
            left: p.left,
            opacity: p.opacity,
            animationDuration: p.duration,
            animationDelay: p.delay,
          }}
        >
          <svg
            width={p.size}
            height={p.size}
            viewBox="0 0 16 16"
            fill="none"
            style={{ transform: `rotate(${p.rotateStart}deg)` }}
          >
            <path
              d="M8 1.5 C10.8 2.2, 13 5.2, 12.2 8.8 C11.4 12.1, 8.6 14.5, 6.2 13.6 C3.8 12.7, 3.2 9.4, 4.4 6.2 C5.2 4.1, 6.6 2.8, 8 1.5 Z"
              fill="#DB789A"
            />
          </svg>
        </span>
      ))}
    </div>
  );
}

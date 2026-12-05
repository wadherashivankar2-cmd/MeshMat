import React from "react";

export function PitchPatternSvg({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 800 520"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
      className={className}
    >
      <defs>
        <linearGradient id="meshmat-cover-grad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#064e3b" stopOpacity="0.85" />
          <stop offset="50%" stopColor="#0f172a" stopOpacity="0.95" />
          <stop offset="100%" stopColor="#020617" stopOpacity="1" />
        </linearGradient>
      </defs>
      <rect width="800" height="520" fill="url(#meshmat-cover-grad)" />
      <g
        fill="none"
        stroke="#34d399"
        strokeOpacity="0.45"
        strokeWidth="2"
      >
        {/* Outer touchlines */}
        <rect x="40" y="30" width="720" height="460" rx="4" />
        {/* Halfway line & centre circle */}
        <line x1="400" y1="30" x2="400" y2="490" />
        <circle cx="400" cy="260" r="68" />
        <circle cx="400" cy="260" r="3" fill="#34d399" />
        {/* Left penalty & 6-yard box */}
        <rect x="40" y="130" width="115" height="260" />
        <rect x="40" y="195" width="42" height="130" />
        <path d="M 155 205 A 68 68 0 0 1 155 315" />
        {/* Right penalty & 6-yard box */}
        <rect x="645" y="130" width="115" height="260" />
        <rect x="718" y="195" width="42" height="130" />
        <path d="M 645 205 A 68 68 0 0 0 645 315" />
        {/* Corner arcs */}
        <path d="M 40 46 A 16 16 0 0 0 56 30" />
        <path d="M 744 30 A 16 16 0 0 0 760 46" />
        <path d="M 56 490 A 16 16 0 0 0 40 474" />
        <path d="M 760 474 A 16 16 0 0 0 744 490" />
      </g>
    </svg>
  );
}

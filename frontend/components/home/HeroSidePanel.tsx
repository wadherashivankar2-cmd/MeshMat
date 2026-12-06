"use client";

import React from "react";

/**
 * HeroSidePanel — Standalone generated-art panel for the Home bottom-right column.
 * Designed as its own component so a photo can replace it later.
 */
export function HeroSidePanel() {
  return (
    <div
      data-testid="hero-side-panel"
      className="relative w-full h-full min-h-[240px] lg:min-h-[500px] rounded-2xl border border-white/15 bg-gradient-to-br from-[#101822] via-[#0B1118] to-[#070B10] overflow-hidden flex items-center justify-center p-8"
    >
      {/* Fine hexagon lattice */}
      <svg
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 w-full h-full opacity-30"
      >
        <defs>
          <pattern
            id="hero-hex-lattice"
            width="48"
            height="41.57"
            patternUnits="userSpaceOnUse"
          >
            <path
              d="M24 0 L48 13.86 L48 27.71 L24 41.57 L0 27.71 L0 13.86 Z"
              fill="none"
              stroke="rgba(45, 212, 191, 0.24)"
              strokeWidth="0.8"
            />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#hero-hex-lattice)" />
      </svg>

      {/* One teal glow ring */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 flex items-center justify-center"
      >
        <div className="w-56 h-56 sm:w-64 sm:h-64 rounded-full border border-teal-400/35 bg-[radial-gradient(circle_at_center,rgba(45,212,191,0.16)_0%,rgba(20,184,166,0.05)_52%,transparent_72%)] flex items-center justify-center">
          <div className="w-40 h-40 sm:w-48 sm:h-48 rounded-full border border-teal-300/20" />
        </div>
      </div>

      {/* Centered tagline */}
      <p className="relative z-10 max-w-xs text-center text-sm sm:text-base font-medium tracking-tight text-slate-200/90 px-4 py-2 rounded-xl bg-[#0B1118]/75 border border-white/10">
        Tactical intelligence for football squads.
      </p>
    </div>
  );
}

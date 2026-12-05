"use client";

import React, { useEffect, useState } from "react";

/**
 * HeroFootball — Lightweight, GPU-composited inline SVG football.
 * - Single inline SVG (< 12 KB), no filters, no canvas, no external images.
 * - Truncated-icosahedron pentagon/hexagon pattern with radial shading & ground shadow.
 * - Animates via transform only (6s float + 40s spin), pauses on hidden tab & reduced motion.
 */
export function HeroFootball() {
  const [hidden, setHidden] = useState(false);

  useEffect(() => {
    const onVisibilityChange = () => {
      setHidden(document.hidden);
    };
    onVisibilityChange();
    document.addEventListener("visibilitychange", onVisibilityChange);
    return () => document.removeEventListener("visibilitychange", onVisibilityChange);
  }, []);

  return (
    <div
      data-testid="hero-football"
      aria-hidden="true"
      className={`hero-football-float pointer-events-none select-none w-[84vw] lg:w-[46vw] max-w-none shrink-0 ${
        hidden ? "hero-football-paused" : ""
      }`}
    >
      <svg
        viewBox="0 0 400 420"
        className="w-full h-auto block"
        role="presentation"
      >
        <defs>
          <radialGradient id="hf-sphere" cx="34%" cy="28%" r="68%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="48%" stopColor="#eef2f6" />
            <stop offset="80%" stopColor="#cbd5e1" />
            <stop offset="100%" stopColor="#64748b" />
          </radialGradient>
          <radialGradient id="hf-pent" cx="35%" cy="30%" r="70%">
            <stop offset="0%" stopColor="#334155" />
            <stop offset="65%" stopColor="#111827" />
            <stop offset="100%" stopColor="#030712" />
          </radialGradient>
          <radialGradient id="hf-vignette" cx="34%" cy="28%" r="70%">
            <stop offset="0%" stopColor="rgba(255,255,255,0)" />
            <stop offset="72%" stopColor="rgba(15,23,42,0.14)" />
            <stop offset="100%" stopColor="rgba(2,6,23,0.52)" />
          </radialGradient>
          <radialGradient id="hf-highlight" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(255,255,255,0.68)" />
            <stop offset="55%" stopColor="rgba(255,255,255,0.18)" />
            <stop offset="100%" stopColor="rgba(255,255,255,0)" />
          </radialGradient>
          <radialGradient id="hf-shadow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="rgba(0,0,0,0.52)" />
            <stop offset="55%" stopColor="rgba(0,0,0,0.2)" />
            <stop offset="100%" stopColor="rgba(0,0,0,0)" />
          </radialGradient>
          <clipPath id="hf-clip">
            <circle cx="200" cy="195" r="175" />
          </clipPath>
        </defs>

        {/* Flattened ground shadow underneath */}
        <ellipse cx="200" cy="396" rx="134" ry="16" fill="url(#hf-shadow)" />

        {/* Clipped 3D football sphere */}
        <g clipPath="url(#hf-clip)">
          <circle cx="200" cy="195" r="175" fill="url(#hf-sphere)" />

          {/* Slowly rotating truncated-icosahedron panels & seams */}
          <g className="hero-football-spin" style={{ transformOrigin: "200px 195px" }}>
            <g
              fill="none"
              stroke="#1e293b"
              strokeWidth="2.4"
              strokeLinecap="round"
              strokeLinejoin="round"
              opacity="0.72"
            >
              <path d="M178.1,290.7Q181.3,317.3 185.2,339.2 M210.1,182.3Q229.3,154.8 247.4,128.9 M138.8,182.3Q122.4,154.8 108.9,128.9 M234.4,249.3Q265.7,255.2 294.5,258.9 M119,249.3Q92.7,255.2 70.5,258.9 M237,366Q258.9,357.4 278.6,342.7 M165.6,366Q152,357.4 140.1,342.7 M249.1,349.5Q277,332.6 302.1,310.5 M133.6,349.5Q104,332.6 78,310.5 M234.4,24Q248,32.6 259.9,47.3 M163,24Q141.1,32.6 121.4,47.3 M215.6,72.2Q181.7,69.8 148.5,72.2 M311.3,139.1Q325.1,170.2 334.1,202.2 M319,88.7Q336.6,94.6 349.1,104.3 M57.4,139.1Q45.1,170.2 38.7,202.2 M65.1,88.7Q56.7,94.6 53.7,104.3 M334.9,301.3Q343.3,295.4 346.3,285.7 M81,301.3Q63.4,295.4 50.9,285.7 M366.1,218.7Q373,195 373.4,171.3 M26.6,218.7Q27,195 33.9,171.3" />
            </g>
            <g fill="url(#hf-pent)" stroke="#0f172a" strokeWidth="1.8" strokeLinejoin="round">
              <path d="M119,249.3L178.1,290.7L234.4,249.3L210.1,182.3L138.8,182.3Z" />
              <path d="M249.1,349.5L185.2,339.2L133.6,349.5L165.6,366L237,366Z" />
              <path d="M266.4,40.5L214.8,50.8L150.9,40.5L163,24L234.4,24Z" />
              <path d="M215.6,72.2L247.4,128.9L311.3,139.1L319,88.7L259.9,47.3Z" />
              <path d="M57.4,139.1L108.9,128.9L148.5,72.2L121.4,47.3L65.1,88.7Z" />
              <path d="M334.1,202.2L294.5,258.9L302.1,310.5L346.3,285.7L366.1,218.7Z" />
              <path d="M78,310.5L70.5,258.9L38.7,202.2L26.6,218.7L50.9,285.7Z" />
              <path d="M329.5,131.1L322,79.5L349.1,104.3L373.4,171.3L361.3,187.8Z" />
            </g>
          </g>

          {/* Fixed spherical shading & soft specular highlight */}
          <circle cx="200" cy="195" r="175" fill="url(#hf-vignette)" />
          <ellipse
            cx="144"
            cy="126"
            rx="66"
            ry="42"
            transform="rotate(-24 144 126)"
            fill="url(#hf-highlight)"
          />
          <circle
            cx="200"
            cy="195"
            r="174.2"
            fill="none"
            stroke="rgba(15,23,42,0.45)"
            strokeWidth="1.6"
          />
        </g>
      </svg>
    </div>
  );
}

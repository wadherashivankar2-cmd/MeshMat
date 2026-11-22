"use client";

import React, { memo } from "react";

interface DrillDiagramProps {
  drillId: string;
  title: string;
  setup: string;
  className?: string;
}

/**
 * Mini Pitch SVG Diagram for Practice Drills
 * Renders tactical setup with cones, attacking/defending player tokens, and passing pathways.
 */
export const DrillDiagram = memo(function DrillDiagram({ drillId, title, setup, className }: DrillDiagramProps) {
  // Deterministic layout variations based on drill type
  const isRondo = drillId.includes("rondo") || drillId.includes("3v2") || drillId.includes("4v3");
  const isFinishing = drillId.includes("box") || drillId.includes("cross") || drillId.includes("finish");
  const isSwitch = drillId.includes("switch") || drillId.includes("wide");

  return (
    <div className="relative w-full h-36 rounded-xl overflow-hidden border border-border/80 bg-slate-950 flex items-center justify-center select-none">
      <svg
        viewBox="0 0 240 140"
        className="w-full h-full"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
      >
        {/* Pitch Green Grass Background with Grass Stripes */}
        <rect width="240" height="140" fill="var(--pitch-a, #14532d)" />
        <rect x="0" y="28" width="240" height="28" fill="var(--pitch-b, #166534)" opacity="0.6" />
        <rect x="0" y="84" width="240" height="28" fill="var(--pitch-b, #166534)" opacity="0.6" />

        {/* Outer Boundary Line */}
        <rect
          x="10"
          y="10"
          width="220"
          height="120"
          stroke="var(--pitch-line, rgba(255,255,255,0.4))"
          strokeWidth="1.5"
          rx="4"
        />

        {/* Grid Area Markers / Cones (Amber Triangles) */}
        <polygon points="40,24 44,32 36,32" fill="#f59e0b" />
        <polygon points="200,24 204,32 196,32" fill="#f59e0b" />
        <polygon points="40,116 44,124 36,124" fill="#f59e0b" />
        <polygon points="200,116 204,124 196,124" fill="#f59e0b" />

        {/* Center Grid Line */}
        <line
          x1="120"
          y1="10"
          x2="120"
          y2="130"
          stroke="rgba(255,255,255,0.2)"
          strokeWidth="1"
          strokeDasharray="4,4"
        />

        {/* Drill Specific Diagrams */}
        {isRondo && (
          <g>
            {/* 4 Attackers (Blue/Cyan) on Perimeter */}
            <circle cx="50" cy="70" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <text x="50" y="73" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">CB</text>

            <circle cx="120" cy="28" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <text x="120" y="31" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">DM</text>

            <circle cx="190" cy="70" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <text x="190" y="73" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">CB</text>

            <circle cx="120" cy="112" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <text x="120" y="115" textAnchor="middle" fill="#0f172a" fontSize="7" fontWeight="bold">GK</text>

            {/* 2 Pressing Defenders (Rose/Red) Inside */}
            <circle cx="95" cy="70" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="145" cy="70" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />

            {/* Passing Lane Arrows */}
            <line x1="58" y1="66" x2="112" y2="34" stroke="#10b981" strokeWidth="2" strokeDasharray="3,3" />
            <line x1="128" y1="34" x2="182" y2="66" stroke="#10b981" strokeWidth="2" strokeDasharray="3,3" />
            <line x1="184" y1="78" x2="128" y2="108" stroke="#10b981" strokeWidth="2" />

            {/* Ball */}
            <circle cx="62" cy="62" r="3" fill="#ffffff" stroke="#000000" strokeWidth="1" />
          </g>
        )}

        {isFinishing && (
          <g>
            {/* Goal area at bottom */}
            <rect x="90" y="10" width="60" height="20" stroke="rgba(255,255,255,0.6)" strokeWidth="1.5" />
            <rect x="105" y="10" width="30" height="8" stroke="rgba(255,255,255,0.8)" strokeWidth="1.5" />

            {/* Goalkeeper */}
            <circle cx="120" cy="18" r="6" fill="#f59e0b" stroke="#ffffff" strokeWidth="1.5" />

            {/* 2 Wide Servers */}
            <circle cx="35" cy="45" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="205" cy="45" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

            {/* 2 Central Runners */}
            <circle cx="100" cy="85" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="140" cy="95" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

            {/* Defenders */}
            <circle cx="115" cy="50" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="130" cy="55" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />

            {/* Curved Cross Trajectory */}
            <path d="M 42 48 Q 90 35 110 32" stroke="#10b981" strokeWidth="2" strokeDasharray="4,3" fill="none" />
            <circle cx="44" cy="48" r="3" fill="#ffffff" stroke="#000000" strokeWidth="1" />
          </g>
        )}

        {isSwitch && (
          <g>
            {/* Left flank overload */}
            <circle cx="45" cy="40" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="65" cy="65" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="45" cy="90" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

            {/* Central pivot */}
            <circle cx="110" cy="65" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

            {/* Isolated Far-side Winger */}
            <circle cx="195" cy="40" r="7" fill="#10b981" stroke="#ffffff" strokeWidth="1.5" />

            {/* Compact opposing block */}
            <circle cx="75" cy="50" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="90" cy="70" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />

            {/* Long diagonal switch pass line */}
            <path d="M 118 62 Q 155 35 186 38" stroke="#f59e0b" strokeWidth="2.5" strokeDasharray="5,4" fill="none" />
            <circle cx="114" cy="63" r="3" fill="#ffffff" stroke="#000000" strokeWidth="1" />
          </g>
        )}

        {!isRondo && !isFinishing && !isSwitch && (
          <g>
            {/* Standard positional transition drill */}
            <circle cx="50" cy="70" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="100" cy="45" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="100" cy="95" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="160" cy="70" r="7" fill="#06b6d4" stroke="#ffffff" strokeWidth="1.5" />

            <circle cx="95" cy="70" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />
            <circle cx="130" cy="70" r="6" fill="#f43f5e" stroke="#ffffff" strokeWidth="1.5" />

            <line x1="58" y1="70" x2="92" y2="48" stroke="#10b981" strokeWidth="2" strokeDasharray="3,3" />
            <line x1="108" y1="48" x2="152" y2="68" stroke="#10b981" strokeWidth="2" />
            <circle cx="56" cy="70" r="3" fill="#ffffff" stroke="#000000" strokeWidth="1" />
          </g>
        )}

        {/* Small setup dimension tag */}
        <rect x="14" y="112" width="60" height="14" rx="3" fill="#000000" opacity="0.7" />
        <text x="44" y="122" textAnchor="middle" fill="#ffffff" fontSize="8" fontFamily="monospace">
          {setup.split(" ")[0] || "20x25m"}
        </text>
      </svg>
    </div>
  );
});

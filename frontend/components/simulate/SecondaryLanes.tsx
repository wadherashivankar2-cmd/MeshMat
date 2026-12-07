"use client";

import React from "react";
import type { SecondaryLaneOption } from "@/lib/simulate/secondaryLanes";
import { computeSvgLaneArrow } from "@/lib/simulate/arrowGeometry";
import { placePillWithoutOverlap } from "@/lib/sync-movement";

export interface SecondaryLaneTierColor {
  stroke: string;
  marker: string;
  text: string;
  bg: string;
}

export interface SecondaryLanesProps {
  lanes: SecondaryLaneOption[];
  fromPlayer: { id: string; x: number; y: number };
  userPlayers: Array<{ id: string; x: number; y: number }>;
  allTokens: Array<{ x: number; y: number }>;
  initialPlacedPills: Array<{ x: number; y: number }>;
  isPortrait: boolean;
  pitchWidthPx?: number;
  pitchHeightPx?: number;
  prefersReducedMotion?: boolean;
  tierColors: Record<"defensive" | "fair" | "risky" | "super_risky", SecondaryLaneTierColor>;
  riskTierToLevel: Record<string, "defensive" | "fair" | "risky" | "super_risky">;
  onSelectLane: (fromId: string, toId: string) => void;
}

export function SecondaryLanes({
  lanes,
  fromPlayer,
  userPlayers,
  allTokens,
  initialPlacedPills,
  isPortrait,
  pitchWidthPx = 821,
  pitchHeightPx = 531,
  prefersReducedMotion = false,
  tierColors,
  riskTierToLevel,
  onSelectLane,
}: SecondaryLanesProps) {
  if (lanes.length === 0) return null;

  const placedPills = [...initialPlacedPills];

  return (
    <g data-testid="secondary-lanes-layer">
      {lanes.map((lane, idx) => {
        const target = userPlayers.find((p) => p.id === lane.targetId);
        if (!target) return null;

        const dx = target.x - fromPlayer.x;
        const dy = target.y - fromPlayer.y;
        const dist = Math.hypot(dx, dy);
        if (dist < 2.0) return null;

        const arrow = computeSvgLaneArrow({
          fromPct: fromPlayer,
          targetPct: target,
          pitchWidthPx,
          pitchHeightPx,
          isPortrait,
          kind: "secondary",
        });
        if (!arrow.visible) return null;

        const { x1, y1, x2, y2, shaftEndX, shaftEndY, strokeWidth, polygonPoints } = arrow;
        const ux = dx / dist;
        const uy = dy / dist;

        const level = riskTierToLevel[lane.evaluation.riskTier] ?? "fair";
        const c = tierColors[level] ?? tierColors.fair;

        const sign = idx % 2 === 0 ? 1 : -1;
        let pillPos = placePillWithoutOverlap(x1, y1, x2, y2, allTokens, placedPills, sign);
        const overlapsExisting = (px: number, py: number) =>
          placedPills.some((p) => Math.abs(px - p.x) < 6.4 && Math.abs(py - p.y) < 3.0) ||
          allTokens.some((t) => Math.hypot(px - t.x, py - t.y) < 5.0);
        if (overlapsExisting(pillPos.x, pillPos.y)) {
          const perpX = -uy;
          const perpY = ux;
          let found = false;
          for (const t of [0.35, 0.65, 0.25, 0.75, 0.5]) {
            for (const offset of [2.6 * sign, -2.6 * sign, 4.8 * sign, -4.8 * sign]) {
              const cx = Math.max(6, Math.min(94, x1 + (x2 - x1) * t + perpX * offset));
              const cy = Math.max(6, Math.min(94, y1 + (y2 - y1) * t + perpY * offset));
              if (!overlapsExisting(cx, cy)) {
                pillPos = { x: cx, y: cy };
                found = true;
                break;
              }
            }
            if (found) break;
          }
        }
        placedPills.push({ x: pillPos.x, y: pillPos.y });

        const pillW = 5.4;
        const pillH = 2.2;
        const actionPrefix = lane.passMode === "through_ball" ? "Through ball to" : "Pass to";

        return (
          <g
            key={`secondary_${lane.fromId}_${lane.targetId}`}
            role="button"
            tabIndex={0}
            aria-label={`${actionPrefix} ${lane.targetName}, ${lane.chancePct}%, ${lane.evaluation.riskTier}`}
            data-testid={`secondary-lane-${lane.targetId}`}
            data-from-id={lane.fromId}
            data-delivery={lane.passMode}
            data-chance={lane.chancePct}
            className={
              prefersReducedMotion
                ? "group/sec-lane cursor-pointer outline-none focus-visible:outline-none"
                : "group/sec-lane cursor-pointer outline-none focus-visible:outline-none transition-opacity duration-150"
            }
            onClick={(e) => {
              e.stopPropagation();
              onSelectLane(lane.fromId, lane.targetId);
            }}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                e.stopPropagation();
                onSelectLane(lane.fromId, lane.targetId);
              }
            }}
            style={{ cursor: "pointer", scrollMarginBottom: "84px" }}
          >
            {/* Invisible hit target for easy click/tap */}
            <line
              x1={x1}
              y1={y1}
              x2={x2}
              y2={y2}
              stroke="transparent"
              strokeWidth="4.5"
              aria-hidden="true"
            />
            <line
              x1={x1}
              y1={y1}
              x2={shaftEndX}
              y2={shaftEndY}
              stroke={c.stroke}
              strokeWidth={strokeWidth}
              vectorEffect="non-scaling-stroke"
              strokeDasharray={lane.passMode === "through_ball" ? "3 2.5" : undefined}
              opacity={0.55}
              aria-hidden="true"
              className={
                prefersReducedMotion
                  ? undefined
                  : "transition-opacity duration-150 group-hover/sec-lane:opacity-90 group-focus-visible/sec-lane:opacity-95"
              }
            />
            {polygonPoints && (
              <polygon
                data-testid={`secondary-lane-head-${lane.targetId}`}
                points={polygonPoints}
                fill={c.stroke}
                stroke="none"
                opacity={0.55}
                aria-hidden="true"
              />
            )}
            <g
              data-testid={`secondary-lane-pill-${lane.targetId}`}
              transform={isPortrait ? `rotate(90 ${pillPos.x} ${pillPos.y})` : undefined}
              aria-hidden="true"
            >
              <rect
                x={pillPos.x - 5.5}
                y={pillPos.y - 5}
                width={11}
                height={10}
                fill="transparent"
              />
              <rect
                x={pillPos.x - pillW / 2}
                y={pillPos.y - pillH / 2}
                width={pillW}
                height={pillH}
                rx={pillH / 2}
                ry={pillH / 2}
                fill={c.bg}
                stroke={c.stroke}
                strokeWidth="0.25"
                opacity={0.92}
              />
              <text
                x={pillPos.x}
                y={pillPos.y + 0.5}
                fill={c.text}
                fontSize="1.35"
                fontWeight="bold"
                textAnchor="middle"
                className="font-mono select-none"
              >
                {lane.chancePct}%
              </text>
            </g>
          </g>
        );
      })}
    </g>
  );
}

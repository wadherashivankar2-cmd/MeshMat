"use client";

import React from "react";
import type { GraphNode } from "@/lib/graph/client";
import { GRAPH_STRINGS, type GraphNodeType } from "@/lib/graph/strings";
import { FX_STRINGS } from "./strings";

export interface ExplodedLayerInfo {
  type: GraphNodeType;
  layerIdx: number;
  y: number;
  offsetX: number;
  width: number;
  height: number;
}

export interface ExplodedLayout {
  positions: Record<string, { x: number; y: number }>;
  layers: ExplodedLayerInfo[];
  svgWidth: number;
  svgHeight: number;
}

const NODE_W = 136;
const NODE_H = 48;
const RAIL_X = 16;
const RAIL_W = 148;
const LAYER_GAP = 102;
const LAYER_H = 74;
const PERSPECTIVE_STEP_X = 22;
const LAYER_PAD_X = 16;
const NODE_GAP_X = 16;
const PAD_TOP = 24;
const PAD_BOTTOM = 24;

export function computeExplodedLayout(
  nodes: GraphNode[],
  columns: GraphNodeType[]
): ExplodedLayout {
  const byType: Record<GraphNodeType, GraphNode[]> = {
    player: [],
    report: [],
    symptom: [],
    pattern: [],
    adjustment: [],
    principle: [],
    drill: [],
  };

  for (const node of nodes) {
    if (byType[node.type]) {
      byType[node.type].push(node);
    }
  }

  const positions: Record<string, { x: number; y: number }> = {};
  const layers: ExplodedLayerInfo[] = [];
  let maxRight = RAIL_X + RAIL_W + 320;

  columns.forEach((type, layerIdx) => {
    const layerNodes = byType[type] ?? [];
    const y = PAD_TOP + layerIdx * LAYER_GAP;
    const offsetX = RAIL_X + RAIL_W + 16 + layerIdx * PERSPECTIVE_STEP_X;
    const contentWidth = Math.max(
      NODE_W + LAYER_PAD_X * 2,
      layerNodes.length * NODE_W +
        Math.max(0, layerNodes.length - 1) * NODE_GAP_X +
        LAYER_PAD_X * 2
    );

    layerNodes.forEach((node, idx) => {
      positions[node.key] = {
        x: offsetX + LAYER_PAD_X + idx * (NODE_W + NODE_GAP_X),
        y: y + (LAYER_H - NODE_H) / 2,
      };
    });

    layers.push({
      type,
      layerIdx,
      y,
      offsetX,
      width: contentWidth,
      height: LAYER_H,
    });

    maxRight = Math.max(maxRight, offsetX + contentWidth + 24);
  });

  const svgHeight = PAD_TOP + columns.length * LAYER_GAP + PAD_BOTTOM;

  return {
    positions,
    layers,
    svgWidth: maxRight,
    svgHeight,
  };
}

interface ExplodedLayerBackdropsProps {
  layers: ExplodedLayerInfo[];
  nodeColors: Record<
    GraphNodeType,
    { fill: string; stroke: string; text: string }
  >;
}

export function ExplodedLayerBackdrops({
  layers,
  nodeColors,
}: ExplodedLayerBackdropsProps) {
  return (
    <g data-testid="exploded-layer-rail" aria-label={FX_STRINGS.explodedView.railHeading}>
      {layers.map((layer) => {
        const c = nodeColors[layer.type];
        const skew = 10;
        const x0 = layer.offsetX;
        const y0 = layer.y;
        const w = layer.width;
        const h = layer.height;
        const points = `${x0 + skew},${y0} ${x0 + w + skew},${y0} ${x0 + w},${y0 + h} ${x0},${y0 + h}`;

        return (
          <g key={layer.type} data-testid={`exploded-layer-${layer.type}`}>
            {/* Labelled layer rail item */}
            <rect
              x={RAIL_X}
              y={y0 + 8}
              width={RAIL_W}
              height={h - 16}
              rx={10}
              fill={c.fill}
              fillOpacity={0.75}
              stroke={c.stroke}
              strokeOpacity={0.65}
              strokeWidth={1.2}
            />
            <text
              x={RAIL_X + 12}
              y={y0 + 30}
              fill={c.text}
              fontSize={12}
              fontWeight={700}
              fontFamily="monospace"
            >
              {`${FX_STRINGS.explodedView.layerPrefix} ${layer.layerIdx + 1}`}
            </text>
            <text
              x={RAIL_X + 12}
              y={y0 + 48}
              fill="#f8fafc"
              fontSize={12}
              fontWeight={700}
              fontFamily="sans-serif"
            >
              {GRAPH_STRINGS.nodeTypeLabels[layer.type]}
            </text>

            {/* Perspective layer plate */}
            <polygon
              points={points}
              fill={c.fill}
              fillOpacity={0.28}
              stroke={c.stroke}
              strokeOpacity={0.45}
              strokeWidth={1.2}
            />
          </g>
        );
      })}
    </g>
  );
}

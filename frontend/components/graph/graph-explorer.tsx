"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import dynamic from "next/dynamic";
import {
  buildGraphModel,
  filterGraphSnapshotByFormat,
  type EvidenceReport,
  type GraphEdge,
  type GraphNode,
  type GraphSnapshot,
} from "@/lib/graph/client";
import { MATCH_FORMATS, type MatchFormat } from "@/lib/formats";
import { GRAPH_STRINGS, type GraphNodeType } from "@/lib/graph/strings";
import { cn } from "@/lib/utils";
import { Layers } from "lucide-react";
import {
  SearchAutocomplete,
  type SearchAutocompleteOption,
} from "@/components/ui/SearchAutocomplete";
import { computeExplodedLayout } from "@/components/fx/exploded-graph-view";
import { FX_STRINGS } from "@/components/fx/strings";
import { prefersReducedMotion } from "@/components/fx/reduced-motion";

const ExplodedLayerBackdrops = dynamic(
  () => import("@/components/fx/exploded-graph-view").then((m) => m.ExplodedLayerBackdrops),
  { ssr: false }
);

const NODE_COLORS: Record<
  GraphNodeType,
  { fill: string; stroke: string; badge: string; text: string }
> = {
  player: {
    fill: "#0f293a",
    stroke: "#38bdf8",
    badge: "bg-sky-500/20 text-sky-300 border-sky-400/40",
    text: "#bae6fd",
  },
  report: {
    fill: "#2e1a12",
    stroke: "#fb923c",
    badge: "bg-orange-500/20 text-orange-300 border-orange-400/40",
    text: "#fed7aa",
  },
  symptom: {
    fill: "#311524",
    stroke: "#f472b6",
    badge: "bg-pink-500/20 text-pink-300 border-pink-400/40",
    text: "#fbcfe8",
  },
  pattern: {
    fill: "#2c220c",
    stroke: "#facc15",
    badge: "bg-amber-500/20 text-amber-300 border-amber-400/40",
    text: "#fef08a",
  },
  adjustment: {
    fill: "#0d2b22",
    stroke: "#34d399",
    badge: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40",
    text: "#a7f3d0",
  },
  principle: {
    fill: "#1f1838",
    stroke: "#a78bfa",
    badge: "bg-violet-500/20 text-violet-300 border-violet-400/40",
    text: "#ddd6fe",
  },
  drill: {
    fill: "#0f2e2b",
    stroke: "#2dd4bf",
    badge: "bg-teal-500/20 text-teal-300 border-teal-400/40",
    text: "#99f6e4",
  },
};

const COLUMNS: GraphNodeType[] = [
  "player",
  "report",
  "symptom",
  "pattern",
  "adjustment",
  "principle",
  "drill",
];

const NODE_W = 136;
const NODE_H = 48;
const COL_GAP = 168;
const ROW_GAP = 64;
const PAD_X = 20;
const PAD_TOP = 44;
const PAD_BOTTOM = 24;

function truncateLabel(text: string, max = 18): string {
  if (text.length <= max) return text;
  return `${text.slice(0, max - 1)}…`;
}

function getEvidenceForNode(
  node: GraphNode,
  snapshot: GraphSnapshot
): EvidenceReport[] {
  const reports = [
    ...(snapshot.evidence?.reports ?? []),
    ...(snapshot.struggles?.reports ?? []),
  ];
  const seen = new Set<string>();
  const unique = reports.filter((r) => {
    const id = r.id || r.reportId || "";
    if (!id || seen.has(id)) return false;
    seen.add(id);
    return true;
  });

  if (node.type === "report") {
    return unique.filter((r) => (r.id || r.reportId) === node.id);
  }
  if (node.type === "player") {
    return unique.filter(
      (r) => (r.playerName || r.player_name) === node.label
    );
  }
  if (node.type === "symptom") {
    return unique.filter(
      (r) =>
        Array.isArray(r.symptoms) &&
        r.symptoms.some((s) => s === node.id || s === node.label)
    );
  }
  return snapshot.evidence?.reports ?? [];
}

export interface GraphExplorerProps {
  mode: "live" | "snapshot";
  snapshot: GraphSnapshot;
}

export function GraphExplorer({ mode, snapshot }: GraphExplorerProps) {
  const [formatFilter, setFormatFilter] = useState<MatchFormat | "all">("all");
  const filteredSnapshot = useMemo(
    () => filterGraphSnapshotByFormat(snapshot, formatFilter),
    [snapshot, formatFilter]
  );
  const model = useMemo(() => buildGraphModel(filteredSnapshot), [filteredSnapshot]);

  const defaultSelectedKey = useMemo(() => {
    const pat = model.nodes.find((n) => n.type === "pattern");
    return pat?.key ?? model.nodes[0]?.key ?? null;
  }, [model]);

  const [selectedKey, setSelectedKey] = useState<string | null>(
    defaultSelectedKey
  );
  const [nodeSearchQuery, setNodeSearchQuery] = useState("");
  const [exploded, setExploded] = useState(false);

  const searchOptions = useMemo<SearchAutocompleteOption<GraphNode>[]>(() => {
    const typeToCategory: Record<GraphNodeType, string> = {
      player: "Player",
      report: "Report",
      symptom: "Symptom",
      pattern: "Pattern",
      adjustment: "Adjustment",
      principle: "Principle",
      drill: "Drill",
    };
    return model.nodes.map((node) => ({
      id: node.key,
      label: node.label,
      subtitle: node.subtitle || node.description,
      category: typeToCategory[node.type] || "Skill",
      secondaryChips: Array.isArray(node.formats) ? node.formats : undefined,
      keywords: [node.id, node.type, node.description || "", node.subtitle || ""],
      data: node,
    }));
  }, [model.nodes]);
  const demoTimersRef = useRef<number[]>([]);

  useEffect(() => {
    if (typeof window === "undefined" || prefersReducedMotion()) return;
    try {
      if (window.sessionStorage.getItem(FX_STRINGS.explodedView.demoSessionKey) === "1") {
        return;
      }
      window.sessionStorage.setItem(FX_STRINGS.explodedView.demoSessionKey, "1");
    } catch {
      return;
    }

    const t1 = window.setTimeout(() => setExploded(true), 150);
    const t2 = window.setTimeout(() => setExploded(false), 1500);
    demoTimersRef.current = [t1, t2];

    return () => {
      demoTimersRef.current.forEach((id) => window.clearTimeout(id));
      demoTimersRef.current = [];
    };
  }, []);

  const activeKey =
    selectedKey && model.nodesByKey[selectedKey]
      ? selectedKey
      : defaultSelectedKey;
  const selectedNode = activeKey ? model.nodesByKey[activeKey] : null;

  const { positions, svgWidth, svgHeight } = useMemo(() => {
    const byCol: GraphNode[][] = COLUMNS.map(() => []);
    for (const n of model.nodes) {
      if (byCol[n.column]) byCol[n.column].push(n);
    }
    const maxRows = Math.max(1, ...byCol.map((c) => c.length));
    const width = PAD_X * 2 + (COLUMNS.length - 1) * COL_GAP + NODE_W;
    const height = PAD_TOP + maxRows * ROW_GAP + PAD_BOTTOM;

    const pos: Record<string, { x: number; y: number }> = {};
    byCol.forEach((colNodes, colIdx) => {
      const colHeight = colNodes.length * ROW_GAP;
      const startY = PAD_TOP + (maxRows * ROW_GAP - colHeight) / 2;
      colNodes.forEach((node, rowIdx) => {
        pos[node.key] = {
          x: PAD_X + colIdx * COL_GAP,
          y: startY + rowIdx * ROW_GAP,
        };
      });
    });

    return { positions: pos, svgWidth: width, svgHeight: height };
  }, [model]);

  const explodedLayout = useMemo(
    () => (exploded ? computeExplodedLayout(model.nodes, COLUMNS) : null),
    [exploded, model.nodes]
  );

  const activePositions = explodedLayout ? explodedLayout.positions : positions;
  const activeWidth = explodedLayout ? explodedLayout.svgWidth : svgWidth;
  const activeHeight = explodedLayout ? explodedLayout.svgHeight : svgHeight;

  const connectedEdges = useMemo(() => {
    if (!selectedNode) return [];
    return model.edges.filter(
      (e) => e.fromKey === selectedNode.key || e.toKey === selectedNode.key
    );
  }, [model.edges, selectedNode]);

  const connectedEdgeKeys = useMemo(
    () => new Set(connectedEdges.map((e) => e.key)),
    [connectedEdges]
  );

  const connectedNodeKeys = useMemo(() => {
    const set = new Set<string>();
    if (!selectedNode) return set;
    set.add(selectedNode.key);
    for (const e of connectedEdges) {
      set.add(e.fromKey);
      set.add(e.toKey);
    }
    return set;
  }, [connectedEdges, selectedNode]);

  const nodeEvidence = useMemo(() => {
    if (!selectedNode) return [];
    return getEvidenceForNode(selectedNode, filteredSnapshot);
  }, [selectedNode, filteredSnapshot]);

  const patternMeta =
    filteredSnapshot.patterns?.patterns?.[0] ?? filteredSnapshot.patterns?.candidatePatterns?.[0];

  return (
    <div className="w-full max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-6 space-y-5 overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-border/60">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
              {GRAPH_STRINGS.pageTitle}
            </h1>
            <span
              data-testid="graph-source-badge"
              className={cn(
                "px-2.5 py-0.5 rounded-badge text-xs font-mono font-bold border",
                mode === "live"
                  ? "bg-primary/15 text-primary border-primary/40"
                  : "bg-accent/15 text-accent border-accent/40"
              )}
            >
              {mode === "live"
                ? GRAPH_STRINGS.badgeLive
                : GRAPH_STRINGS.badgeOffline}
            </span>
          </div>
          <p className="text-sm text-muted copy-clamp">
            {GRAPH_STRINGS.pageSubtitle}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs font-mono text-muted">
          <button
            type="button"
            data-testid="exploded-view-toggle"
            aria-pressed={exploded}
            aria-label={FX_STRINGS.explodedView.toggleAriaLabel}
            onClick={() => {
              demoTimersRef.current.forEach((id) => window.clearTimeout(id));
              demoTimersRef.current = [];
              setExploded((prev) => !prev);
            }}
            className={cn(
              "min-h-[44px] px-3 py-1.5 rounded-control border text-sm font-mono font-bold inline-flex items-center gap-1.5 transition-colors motion-reduce:transition-none cursor-pointer focus:outline-none focus-visible:ring-2 focus-visible:ring-primary touch-manipulation",
              exploded
                ? "bg-primary/15 text-primary border-primary/50"
                : "bg-surface-2 text-foreground border-border hover:bg-surface-hover"
            )}
          >
            <Layers className="w-4 h-4" />
            <span>{FX_STRINGS.explodedView.toggleLabel}</span>
          </button>
          <span className="px-2.5 py-1 rounded-lg bg-surface-2 border border-border text-muted">
            {GRAPH_STRINGS.sourceLabel}:{" "}
            <strong className="text-foreground">{snapshot.source}</strong>
          </span>
          {(patternMeta?.pattern_name || patternMeta?.name) && (
            <span className="px-2.5 py-1 rounded-lg bg-surface-2 border border-warn/40 text-warn font-semibold">
              {GRAPH_STRINGS.patternLabel}: {patternMeta.pattern_name || patternMeta.name}
            </span>
          )}
        </div>
      </div>

      {/* Summary & Legend + Format Filter Bar + Node/Symptom/Pattern Search */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 pb-4 border-b border-border/60 text-xs font-mono">
        <div className="flex flex-wrap items-center gap-2">
          {COLUMNS.map((type) => {
            const c = NODE_COLORS[type];
            return (
              <span
                key={type}
                className="px-2 py-0.5 rounded-md border border-border bg-surface-2 font-bold text-foreground inline-flex items-center gap-1.5"
              >
                <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: c.stroke }} />
                <span>{GRAPH_STRINGS.nodeTypeLabels[type]}</span>
              </span>
            );
          })}
        </div>
        <div className="w-full sm:w-72">
          <SearchAutocomplete
            testId="intelligence-graph-search"
            ariaLabel="Search Cypher nodes, symptoms, patterns, and drills"
            placeholder="Search node, symptom, pattern..."
            value={nodeSearchQuery}
            onValueChange={setNodeSearchQuery}
            options={searchOptions}
            onSelect={(opt) => {
              setSelectedKey(opt.id);
              setNodeSearchQuery(opt.label);
            }}
            inputClassName="min-h-[44px] sm:min-h-0 sm:h-9 text-sm font-sans"
          />
        </div>
        <div
          role="group"
          aria-label="Filter graph by match format"
          data-testid="intelligence-format-filter"
          className="flex flex-wrap items-center gap-1.5"
        >
          {(["all", ...MATCH_FORMATS] as const).map((fmt) => {
            const active = formatFilter === fmt;
            return (
              <button
                key={fmt}
                type="button"
                data-testid={`intelligence-format-filter-${fmt}`}
                aria-pressed={active}
                onClick={() => setFormatFilter(fmt)}
                className={cn(
                  "min-h-[44px] min-w-[44px] px-2.5 py-1 rounded-control text-sm font-mono font-bold border transition-colors touch-manipulation cursor-pointer flex items-center justify-center",
                  active
                    ? "bg-primary text-[var(--on-primary)] border-primary"
                    : "bg-surface-2 text-muted border-border hover:text-foreground hover:border-primary/50"
                )}
              >
                {fmt === "all" ? "All" : fmt}
              </button>
            );
          })}
        </div>
        <div className="flex flex-wrap items-center gap-3 text-muted tabular-metric">
          <span>
            {GRAPH_STRINGS.statsNodes}:{" "}
            <strong className="text-foreground tabular-metric">{model.nodes.length}</strong>
          </span>
          <span>
            {GRAPH_STRINGS.statsEdges}:{" "}
            <strong className="text-foreground tabular-metric">{model.edges.length}</strong>
          </span>
          <span>
            {GRAPH_STRINGS.statsDrills}:{" "}
            <strong className="text-foreground tabular-metric">
              {filteredSnapshot.drills?.drills?.length ?? 0}
            </strong>
          </span>
          <span>
            {GRAPH_STRINGS.statsReports}:{" "}
            <strong className="text-foreground tabular-metric">
              {filteredSnapshot.struggles?.reports?.length ?? 0}
            </strong>
          </span>
        </div>
      </div>

      {/* Plain SVG Graph Canvas (scrolls internally on narrow viewports so page never overflows) */}
      <div className="rounded-card bg-[#0B1117] border border-white/10 shadow-2xl overflow-x-auto p-1">
        <svg
          data-testid="relate-graph-svg"
          data-exploded={exploded ? "true" : "false"}
          width={activeWidth}
          height={activeHeight}
          viewBox={`0 0 ${activeWidth} ${activeHeight}`}
          role="img"
          aria-label="Relate 7-hop tactical intelligence graph"
          className="block select-none"
        >
          {/* Column headers or Exploded Layer Rail & Plates */}
          {!exploded &&
            COLUMNS.map((type, idx) => (
              <text
                key={type}
                x={PAD_X + idx * COL_GAP + NODE_W / 2}
                y={24}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize={12}
                fontWeight={700}
                fontFamily="monospace"
              >
                {GRAPH_STRINGS.nodeTypeLabels[type].toUpperCase()}
              </text>
            ))}

          {exploded && explodedLayout && (
            <ExplodedLayerBackdrops
              layers={explodedLayout.layers}
              nodeColors={NODE_COLORS}
            />
          )}

          {/* Edges */}
          {model.edges.map((edge: GraphEdge) => {
            const fromPos = activePositions[edge.fromKey];
            const toPos = activePositions[edge.toKey];
            if (!fromPos || !toPos) return null;

            const x1 = exploded ? fromPos.x + NODE_W / 2 : fromPos.x + NODE_W;
            const y1 = exploded ? fromPos.y + NODE_H : fromPos.y + NODE_H / 2;
            const x2 = exploded ? toPos.x + NODE_W / 2 : toPos.x;
            const y2 = exploded ? toPos.y : toPos.y + NODE_H / 2;
            const mx = (x1 + x2) / 2;
            const my = (y1 + y2) / 2;
            const edgePath = exploded
              ? `M ${x1} ${y1} C ${x1} ${my}, ${x2} ${my}, ${x2} ${y2}`
              : `M ${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
            const isHighlighted = connectedEdgeKeys.has(edge.key);
            const dimmed = Boolean(selectedNode && !isHighlighted);

            return (
              <g
                key={edge.key}
                data-testid={`graph-edge-${edge.label}`}
                opacity={dimmed ? 0.18 : 1}
                className="transition-opacity duration-150 motion-reduce:transition-none"
              >
                <title>{`${edge.fromKey} —[${edge.label}]→ ${edge.toKey}`}</title>
                <path
                  d={edgePath}
                  fill="none"
                  stroke={isHighlighted ? "#34d399" : "#475569"}
                  strokeWidth={isHighlighted ? 2.2 : 1.2}
                />
                {isHighlighted && (
                  <g transform={`translate(${mx}, ${my})`}>
                    <rect
                      x={-36}
                      y={-9}
                      width={72}
                      height={18}
                      rx={4}
                      fill="#0f172a"
                      stroke="#34d399"
                      strokeWidth={0.8}
                    />
                    <text
                      x={0}
                      y={4}
                      textAnchor="middle"
                      fill="#a7f3d0"
                      fontSize={9}
                      fontWeight={700}
                      fontFamily="monospace"
                    >
                      {truncateLabel(edge.label, 12)}
                    </text>
                  </g>
                )}
              </g>
            );
          })}

          {/* Nodes */}
          {model.nodes.map((node) => {
            const pos = activePositions[node.key];
            if (!pos) return null;
            const c = NODE_COLORS[node.type];
            const isSelected = selectedNode?.key === node.key;
            const isConnected = connectedNodeKeys.has(node.key);
            const dimmed = Boolean(selectedNode && !isConnected);

            return (
              <g
                key={node.key}
                role="button"
                tabIndex={0}
                data-testid={`graph-node-${node.type}-${node.id}`}
                aria-label={`${GRAPH_STRINGS.nodeTypeLabels[node.type]}: ${node.label}`}
                aria-pressed={isSelected}
                opacity={dimmed ? 0.4 : 1}
                style={{ transform: `translate(${pos.x}px, ${pos.y}px)` }}
                className="cursor-pointer focus:outline-none transition-[transform,opacity] duration-300 ease-out motion-reduce:transition-none"
                onClick={() => setSelectedKey(node.key)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setSelectedKey(node.key);
                  }
                }}
              >
                <rect
                  x={0}
                  y={0}
                  width={NODE_W}
                  height={NODE_H}
                  rx={10}
                  fill={c.fill}
                  stroke={isSelected ? "#ffffff" : c.stroke}
                  strokeWidth={isSelected ? 2.5 : 1.5}
                />
                <text
                  x={10}
                  y={18}
                  fill={c.text}
                  fontSize={10}
                  fontWeight={700}
                  fontFamily="monospace"
                >
                  {GRAPH_STRINGS.nodeTypeLabels[node.type].toUpperCase()}
                </text>
                <text
                  x={10}
                  y={36}
                  fill="#f8fafc"
                  fontSize={12}
                  fontWeight={700}
                  fontFamily="sans-serif"
                >
                  {truncateLabel(node.label, 16)}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      {/* Selected Node Details: Connected Edges & Evidence */}
      <div
        data-testid="graph-node-details"
        className="pt-4 border-t border-border/60 space-y-4"
      >
        {selectedNode ? (
          <>
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 pb-3">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span
                    className="px-2 py-0.5 rounded-md text-xs font-mono font-bold border border-border bg-surface-2 text-foreground inline-flex items-center gap-1.5"
                  >
                    <span className="w-2 h-2 rounded-full shrink-0" style={{ backgroundColor: NODE_COLORS[selectedNode.type].stroke }} />
                    <span>{GRAPH_STRINGS.nodeTypeLabels[selectedNode.type]}</span>
                  </span>
                  <h2
                    data-testid="selected-node-label"
                    className="text-base font-black text-foreground"
                  >
                    {selectedNode.label}
                  </h2>
                  {Array.isArray(selectedNode.formats) && selectedNode.formats.length > 0 && (
                    <div className="flex flex-wrap items-center gap-1">
                      {selectedNode.formats.map((fmt) => (
                        <span
                          key={fmt}
                          className="px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold bg-primary/15 text-primary border border-primary/35"
                        >
                          {fmt}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
                {(selectedNode.subtitle || selectedNode.description) && (
                  <p className="text-sm text-muted copy-clamp">
                    {selectedNode.subtitle}
                    {selectedNode.subtitle && selectedNode.description ? " — " : ""}
                    {selectedNode.description}
                  </p>
                )}
              </div>
              <span className="text-xs font-mono text-muted">
                ID: {selectedNode.id}
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Connected Edges */}
              <div data-testid="selected-node-edges" className="space-y-2">
                <h3 className="text-sm font-mono font-bold text-primary tabular-metric">
                  {GRAPH_STRINGS.connectedEdgesTitle} ({connectedEdges.length})
                </h3>
                <ul className="divide-y divide-border/60 text-sm">
                  {connectedEdges.map((edge) => {
                    const isOutgoing = edge.fromKey === selectedNode.key;
                    const other = isOutgoing
                      ? model.nodesByKey[edge.toKey]
                      : model.nodesByKey[edge.fromKey];
                    return (
                      <li
                        key={edge.key}
                        className="flex flex-wrap items-center justify-between gap-2 py-2"
                      >
                        <span className="font-mono text-primary font-bold">
                          {isOutgoing
                            ? `${GRAPH_STRINGS.outgoingEdgePrefix} ${edge.label}`
                            : `${GRAPH_STRINGS.incomingEdgePrefix} ${edge.label}`}
                        </span>
                        {other && (
                          <button
                            type="button"
                            onClick={() => setSelectedKey(other.key)}
                            className="min-h-[44px] sm:min-h-0 px-2.5 py-1 rounded-md bg-surface-2 hover:bg-surface-hover border border-border text-foreground text-sm font-bold text-left transition-colors motion-reduce:transition-none touch-manipulation cursor-pointer"
                          >
                            {GRAPH_STRINGS.nodeTypeLabels[other.type]}:{" "}
                            {other.label}
                          </button>
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>

              {/* Supporting Evidence */}
              <div data-testid="selected-node-evidence" className="space-y-2">
                <h3 className="text-sm font-mono font-bold text-warn tabular-metric">
                  {GRAPH_STRINGS.evidenceTitle} ({nodeEvidence.length})
                </h3>
                {nodeEvidence.length > 0 ? (
                  <ul className="divide-y divide-border/60 text-sm">
                    {nodeEvidence.map((rep, idx) => (
                      <li
                        key={rep.id || rep.reportId || idx}
                        className="py-2.5 space-y-1"
                      >
                        <div className="flex items-center justify-between gap-2 font-mono text-foreground font-bold">
                          <span>
                            {rep.playerName || rep.player_name || "Player"} (
                            {rep.playerPosition || rep.player_position || "POS"})
                          </span>
                          <span className="text-muted">
                            {rep.situation || "Match"}
                          </span>
                        </div>
                        {(rep.rawText || rep.raw_text) && (
                          <p className="text-sm text-muted">
                            {rep.rawText || rep.raw_text}
                          </p>
                        )}
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="text-sm text-muted copy-clamp">
                    {GRAPH_STRINGS.noEvidenceForNode}
                  </p>
                )}
              </div>
            </div>
          </>
        ) : (
          <p className="text-sm text-muted copy-clamp">{GRAPH_STRINGS.noNodeSelected}</p>
        )}
      </div>
    </div>
  );
}

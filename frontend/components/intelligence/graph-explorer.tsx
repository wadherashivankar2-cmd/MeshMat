"use client";

import React, { useState } from "react";
import { GraphPathHopItem } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CypherDrawer } from "./cypher-drawer";
import {
  GitFork,
  Code2,
  User,
  AlertTriangle,
  Flame,
  Compass,
  Repeat,
  Target,
  Dumbbell,
  ArrowRight,
  Info,
  CheckCircle2,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface GraphExplorerProps {
  hops: GraphPathHopItem[];
  cypherQuery: string;
  patternName: string;
}

// 7 Node Tiers
type NodeType = "player" | "report" | "symptom" | "pattern" | "adjustment" | "principle" | "drill";

interface GraphNode {
  id: string;
  type: NodeType;
  label: string;
  sublabel?: string;
  color: string;
  data: any;
}

export function GraphExplorer({ hops, cypherQuery, patternName }: GraphExplorerProps) {
  const [cypherOpen, setCypherOpen] = useState(false);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  // Group unique nodes by hop tier from hops data
  const playerNodes: GraphNode[] = [];
  const reportNodes: GraphNode[] = [];
  const symptomNodes: GraphNode[] = [];
  let patternNode: GraphNode | null = null;
  let adjustmentNode: GraphNode | null = null;
  let principleNode: GraphNode | null = null;
  let drillNode: GraphNode | null = null;

  const seenPlayers = new Set<string>();
  const seenReports = new Set<string>();
  const seenSymptoms = new Set<string>();

  for (const h of hops) {
    if (!seenPlayers.has(h.player_id)) {
      seenPlayers.add(h.player_id);
      playerNodes.push({
        id: h.player_id,
        type: "player",
        label: h.player_name,
        sublabel: h.player_position,
        color: "#3B82F6", // electric blue
        data: { name: h.player_name, position: h.player_position, id: h.player_id },
      });
    }

    if (!seenReports.has(h.report_id)) {
      seenReports.add(h.report_id);
      reportNodes.push({
        id: h.report_id,
        type: "report",
        label: h.situation,
        sublabel: "Report",
        color: "#F59E0B", // amber
        data: { situation: h.situation, id: h.report_id, date: h.report_created_at },
      });
    }

    if (!seenSymptoms.has(h.symptom_id)) {
      seenSymptoms.add(h.symptom_id);
      symptomNodes.push({
        id: h.symptom_id,
        type: "symptom",
        label: h.symptom_name,
        sublabel: h.symptom_category,
        color: "#EF4444", // crimson
        data: { name: h.symptom_name, category: h.symptom_category, id: h.symptom_id },
      });
    }

    if (!patternNode && h.pattern_id) {
      patternNode = {
        id: h.pattern_id,
        type: "pattern",
        label: h.pattern_name,
        sublabel: "Team Pattern",
        color: "#10B981", // emerald green
        data: { name: h.pattern_name, description: h.pattern_description, id: h.pattern_id },
      };
    }

    if (!adjustmentNode && h.adjustment_id) {
      adjustmentNode = {
        id: h.adjustment_id,
        type: "adjustment",
        label: h.adjustment_title,
        sublabel: `${h.formation_before} -> ${h.formation_after}`,
        color: "#8B5CF6", // purple
        data: {
          title: h.adjustment_title,
          description: h.adjustment_description,
          formationBefore: h.formation_before,
          formationAfter: h.formation_after,
          id: h.adjustment_id,
        },
      };
    }

    if (!principleNode && h.principle_id) {
      principleNode = {
        id: h.principle_id,
        type: "principle",
        label: h.principle_title,
        sublabel: "Principle",
        color: "#6366F1", // indigo
        data: { title: h.principle_title, description: h.principle_description, id: h.principle_id },
      };
    }

    if (!drillNode && h.drill_id) {
      drillNode = {
        id: h.drill_id,
        type: "drill",
        label: h.drill_title,
        sublabel: `${h.drill_duration} min`,
        color: "#14B8A6", // teal
        data: {
          title: h.drill_title,
          setup: h.drill_setup,
          duration: h.drill_duration,
          id: h.drill_id,
        },
      };
    }
  }

  // Active default selected node
  const activeNode = selectedNode || patternNode || (playerNodes.length > 0 ? playerNodes[0] : null);

  const TIERS = [
    { title: "1. Player", color: "#3B82F6", nodes: playerNodes },
    { title: "2. Report", color: "#F59E0B", nodes: reportNodes },
    { title: "3. Symptom", color: "#EF4444", nodes: symptomNodes },
    { title: "4. Pattern", color: "#10B981", nodes: patternNode ? [patternNode] : [] },
    { title: "5. Adjustment", color: "#8B5CF6", nodes: adjustmentNode ? [adjustmentNode] : [] },
    { title: "6. Principle", color: "#6366F1", nodes: principleNode ? [principleNode] : [] },
    { title: "7. Drill", color: "#14B8A6", nodes: drillNode ? [drillNode] : [] },
  ];

  return (
    <Card className="border-accent/30 p-2 space-y-4">
      <CardHeader className="p-0 pb-1">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-accent-subtle text-accent border border-accent/20 flex items-center justify-center shrink-0">
              <GitFork className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-accent font-bold">
                7-HOP GRAPH PATH EXPLORER
              </span>
              <CardTitle className="text-xl font-bold text-foreground">
                Path: Report &rarr; Symptom &rarr; Pattern &rarr; Drill
              </CardTitle>
            </div>
          </div>

          <div className="flex items-center gap-2 self-start sm:self-auto">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCypherOpen(true)}
              className="gap-1.5 text-xs h-9 font-semibold hover:text-foreground"
            >
              <Code2 className="w-3.5 h-3.5 text-amber-400" />
              <span>Judge Cypher Inspection</span>
            </Button>
          </div>
        </div>

        <CardDescription className="text-xs sm:text-sm text-muted">
          Click any node along the 7-hop path to inspect its graph properties. The actual Cypher traversal query is
          transparent and auditable.
        </CardDescription>
      </CardHeader>

      <CardContent className="p-0 space-y-4">
        {/* Interactive 7-Tier Node Pipeline */}
        <div className="rounded-xl border border-border bg-slate-950/70 p-4 overflow-x-auto shadow-inner">
          <div className="min-w-[840px] flex items-start justify-between gap-3 relative py-2">
            {TIERS.map((tier, idx) => (
              <div key={tier.title} className="flex-1 flex flex-col items-center space-y-2.5 relative">
                {/* Tier Header Label */}
                <span
                  style={{ color: tier.color }}
                  className="text-[10px] font-mono font-bold uppercase tracking-wider text-center"
                >
                  {tier.title}
                </span>

                {/* Nodes inside this tier */}
                <div className="w-full flex flex-col items-center space-y-2">
                  {tier.nodes.map((node) => {
                    const isSelected = activeNode?.id === node.id;
                    return (
                      <button
                        key={node.id}
                        type="button"
                        onClick={() => setSelectedNode(node)}
                        style={{
                          borderColor: isSelected ? node.color : "rgba(255, 255, 255, 0.15)",
                          backgroundColor: isSelected ? `${node.color}20` : "rgba(15, 23, 42, 0.8)",
                          boxShadow: isSelected ? `0 0 16px -2px ${node.color}80` : undefined,
                        }}
                        className={cn(
                          "w-full max-w-[130px] p-2 rounded-xl border text-center transition-all duration-200 cursor-pointer select-none",
                          "hover:scale-105 active:scale-95 focus:outline-none",
                          isSelected ? "ring-2 ring-offset-1 ring-offset-slate-950 scale-102" : "opacity-90 hover:opacity-100"
                        )}
                      >
                        <div
                          style={{ color: isSelected ? "#FFFFFF" : node.color }}
                          className="font-bold text-xs truncate"
                        >
                          {node.label}
                        </div>
                        {node.sublabel && (
                          <div className="text-[10px] font-mono text-slate-400 truncate mt-0.5">
                            {node.sublabel}
                          </div>
                        )}
                      </button>
                    );
                  })}
                </div>

                {/* Connector Arrow to next tier */}
                {idx < TIERS.length - 1 && (
                  <div className="hidden sm:block absolute -right-2 top-1/2 -translate-y-1/2 text-slate-600 font-mono text-xs pointer-events-none">
                    &rarr;
                  </div>
                )}
              </div>
            ))}
          </div>
        </div>

        {/* Selected Node Details Inspector Card */}
        {activeNode && (
          <div className="p-3.5 rounded-xl border border-border bg-surface-2/80 space-y-2 text-xs animate-in fade-in-0 duration-150">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <span
                  style={{ backgroundColor: activeNode.color }}
                  className="w-3 h-3 rounded-full shrink-0"
                />
                <span className="font-mono text-[10px] uppercase font-bold text-muted">
                  Node Inspector: {activeNode.type}
                </span>
                <span className="font-bold text-foreground">{activeNode.label}</span>
              </div>
              <Badge variant="outline" size="sm">
                ID: {activeNode.id}
              </Badge>
            </div>

            {/* Custom attributes based on node type */}
            <div className="p-2.5 rounded-lg bg-surface border border-border text-[11px] text-muted space-y-1">
              {activeNode.type === "player" && (
                <>
                  <div>
                    <strong>Player Name:</strong> {activeNode.data.name}
                  </div>
                  <div>
                    <strong>Position:</strong> {activeNode.data.position}
                  </div>
                </>
              )}

              {activeNode.type === "report" && (
                <>
                  <div>
                    <strong>Match Situation:</strong> {activeNode.data.situation}
                  </div>
                  <div>
                    <strong>Timestamp:</strong> {new Date(activeNode.data.date).toLocaleString()}
                  </div>
                </>
              )}

              {activeNode.type === "symptom" && (
                <>
                  <div>
                    <strong>Tactical Symptom:</strong> {activeNode.data.name}
                  </div>
                  <div>
                    <strong>Category:</strong> {activeNode.data.category}
                  </div>
                </>
              )}

              {activeNode.type === "pattern" && (
                <>
                  <div>
                    <strong>Pattern:</strong> {activeNode.data.name}
                  </div>
                  <div>
                    <strong>Description:</strong> {activeNode.data.description}
                  </div>
                </>
              )}

              {activeNode.type === "adjustment" && (
                <>
                  <div>
                    <strong>Recommended Adjustment:</strong> {activeNode.data.title}
                  </div>
                  <div>
                    <strong>Formation Transition:</strong> {activeNode.data.formationBefore} &rarr;{" "}
                    {activeNode.data.formationAfter}
                  </div>
                  <div>
                    <strong>Details:</strong> {activeNode.data.description}
                  </div>
                </>
              )}

              {activeNode.type === "principle" && (
                <>
                  <div>
                    <strong>Coaching Principle:</strong> {activeNode.data.title}
                  </div>
                  <div>
                    <strong>Concept:</strong> {activeNode.data.description}
                  </div>
                </>
              )}

              {activeNode.type === "drill" && (
                <>
                  <div>
                    <strong>Practice Drill:</strong> {activeNode.data.title}
                  </div>
                  <div>
                    <strong>Duration:</strong> {activeNode.data.duration} Minutes
                  </div>
                  <div>
                    <strong>Setup:</strong> {activeNode.data.setup}
                  </div>
                </>
              )}
            </div>
          </div>
        )}
      </CardContent>

      {/* Cypher Transparency Drawer */}
      <CypherDrawer
        isOpen={cypherOpen}
        onClose={() => setCypherOpen(false)}
        cypherQuery={cypherQuery}
        title="7-Hop Graph Traversal Cypher"
        description="The Cypher query that traverses Player -> Report -> Symptom -> Pattern -> Adjustment -> Principle -> Drill."
      />
    </Card>
  );
}

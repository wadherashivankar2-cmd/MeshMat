"use client";

import React from "react";
import { PatternEvidenceReportItem } from "@/lib/api";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Badge } from "@/components/ui/badge";
import { ShieldCheck, User, AlertTriangle, FileText, CheckCircle2 } from "lucide-react";
import { cn } from "@/lib/utils";

interface EvidenceDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  patternName: string;
  distinctPlayers: number;
  evidenceStrength: "strong" | "moderate" | "insufficient";
  symptoms: string[];
  reports: PatternEvidenceReportItem[];
}

export function EvidenceDrawer({
  isOpen,
  onClose,
  patternName,
  distinctPlayers,
  evidenceStrength,
  symptoms,
  reports,
}: EvidenceDrawerProps) {
  const strengthColor = {
    strong: "text-good",
    moderate: "text-warn",
    insufficient: "text-bad",
  }[evidenceStrength];

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Graph Evidence Audit"
      description={`Concrete facts from Relate graph supporting '${patternName}'.`}
    >
      <div className="space-y-4 pt-1">
        {/* Metric Summary */}
        <div className="grid grid-cols-2 gap-2 text-xs">
          <div className="p-3 rounded-xl border border-border bg-surface-2">
            <span className="text-[10px] font-mono uppercase text-muted block">Distinct Contributors</span>
            <span className="text-xl font-bold text-foreground mt-0.5 block">
              {distinctPlayers} Players
            </span>
            <span className="text-[10px] text-muted">No single-player duplicate inflation</span>
          </div>

          <div className="p-3 rounded-xl border border-border bg-surface-2">
            <span className="text-[10px] font-mono uppercase text-muted block">Evidence Strength</span>
            <span className={cn("text-xl font-bold uppercase mt-0.5 block", strengthColor)}>
              {evidenceStrength}
            </span>
            <span className="text-[10px] text-muted">
              {distinctPlayers >= 5 ? "&ge; 5 Players (Strong)" : "3-4 Players (Moderate)"}
            </span>
          </div>
        </div>

        {/* Symptoms Covered */}
        <div className="space-y-1.5">
          <span className="text-xs font-semibold text-foreground block">
            Supporting Tactical Symptoms ({symptoms.length})
          </span>
          <div className="flex flex-wrap gap-1.5">
            {symptoms.map((s, i) => (
              <span
                key={i}
                className="px-2 py-0.5 rounded-md text-xs bg-primary-subtle text-primary border border-primary/20 font-mono font-medium"
              >
                {s}
              </span>
            ))}
          </div>
        </div>

        {/* Explicit Fact vs Interpretation Boundary */}
        <div className="p-2.5 rounded-xl border border-primary/30 bg-primary/5 text-[11px] text-muted">
          <strong className="text-foreground">Fact vs Interpretation Separation:</strong> The items below are raw
          unaltered struggle submissions stored as graph nodes. The tactical recommendation is derived deterministically
          by Cypher graph path traversal, never fabricated.
        </div>

        {/* Contributing Reports Feed */}
        <div className="space-y-2">
          <span className="text-xs font-semibold text-foreground block">
            Raw Struggle Submissions ({reports.length})
          </span>

          <div className="space-y-2 max-h-72 overflow-y-auto pr-1">
            {reports.map((r) => (
              <div
                key={r.report_id}
                className="p-3 rounded-xl border border-border bg-surface-2 text-xs space-y-1.5"
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-1.5 font-semibold text-foreground">
                    <span className="w-5 h-5 rounded-full bg-surface border border-border flex items-center justify-center font-mono text-[10px] text-primary">
                      {r.player_number > 0 ? `#${r.player_number}` : "?"}
                    </span>
                    <span>{r.player_name}</span>
                    <Badge variant="outline" size="sm">
                      {r.player_position}
                    </Badge>
                  </div>
                  <Badge variant="default" size="sm">
                    {r.visibility}
                  </Badge>
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-muted">
                  <span className="font-semibold text-primary">{r.symptom_name}</span>
                  <span>in</span>
                  <span className="font-medium text-foreground">{r.situation}</span>
                </div>

                {r.comment && (
                  <p className="text-[11px] text-muted/90 italic pl-1 border-l-2 border-primary/40">
                    "{r.comment}"
                  </p>
                )}

                <div className="text-[9px] font-mono text-muted/60 pt-0.5">
                  Report Node: {r.report_id} &bull; {new Date(r.created_at).toLocaleDateString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </BottomSheet>
  );
}

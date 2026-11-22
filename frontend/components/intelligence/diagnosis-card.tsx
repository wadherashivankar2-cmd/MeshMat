"use client";

import React, { useState } from "react";
import Link from "next/link";
import { CandidatePatternItem, PatternDiagnosisItem, PatternEvidenceResult } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { CypherDrawer } from "./cypher-drawer";
import { EvidenceDrawer } from "./evidence-drawer";
import {
  Compass,
  Code2,
  HelpCircle,
  Users,
  Sparkles,
  ArrowRight,
  ShieldAlert,
  Dumbbell,
  Target,
  PlusCircle,
  GitFork,
  ArrowUpRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DiagnosisCardProps {
  diagnosis?: PatternDiagnosisItem | null;
  evidence?: PatternEvidenceResult | null;
  insufficientInfo?: {
    message: string;
    candidatePatterns: CandidatePatternItem[];
    cypherQuery?: string | null;
  } | null;
  onSelectCandidate?: (candidate: CandidatePatternItem) => void;
}

export function DiagnosisCard({
  diagnosis,
  evidence,
  insufficientInfo,
  onSelectCandidate,
}: DiagnosisCardProps) {
  const [cypherOpen, setCypherOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  // INSUFFICIENT EVIDENCE STATE
  if (insufficientInfo || !diagnosis) {
    return (
      <>
        <Card withTopBand bandColor="var(--warn)" withSheen className="border-warn/40">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2 text-warn">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <CardTitle className="text-lg">Insufficient Evidence</CardTitle>
              </div>
              <Badge variant="warn">Threshold Not Met</Badge>
            </div>
            <CardDescription className="text-xs">
              {insufficientInfo?.message || "Not enough shared reports to establish a valid pattern (needs &ge;3 distinct players and &ge;2 symptoms)."}
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Candidate sub-threshold patterns */}
            {insufficientInfo?.candidatePatterns && insufficientInfo.candidatePatterns.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-foreground block">
                  Emerging Candidate Patterns:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {insufficientInfo.candidatePatterns.map((c) => (
                    <div
                      key={c.pattern_id}
                      className="p-3 rounded-xl border border-border bg-surface-2/60 text-xs space-y-1"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-semibold text-foreground">{c.pattern_name}</span>
                        <span className="text-[10px] font-mono text-warn">
                          {c.distinct_players}/3 Players
                        </span>
                      </div>
                      <p className="text-[11px] text-muted">{c.reason}</p>
                      <div className="pt-1 flex items-center gap-1.5 text-[10px] font-mono text-muted/80">
                        <span>Need +{c.missing_players} players</span>
                        <span>&bull;</span>
                        <span>Need +{c.missing_symptoms} symptoms</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Zero hallucination guarantee callout */}
            <div className="p-3 rounded-xl border border-border bg-surface text-xs text-muted">
              <strong className="text-foreground">Honest Zero-Fabrication Rule:</strong> MeshMat never guesses,
              hallucinates, or fabricates patterns when evidence is below threshold.
            </div>
          </CardContent>

          <CardFooter className="flex flex-wrap items-center justify-between gap-2 pt-2">
            <Link href="/struggles">
              <Button variant="primary" size="sm" className="gap-1.5 text-xs">
                <PlusCircle className="w-4 h-4" />
                <span>Submit More Reports to Unlock Pattern</span>
              </Button>
            </Link>

            {insufficientInfo?.cypherQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCypherOpen(true)}
                className="gap-1.5 text-xs text-muted"
              >
                <Code2 className="w-3.5 h-3.5" />
                <span>Show Detection Cypher</span>
              </Button>
            )}
          </CardFooter>
        </Card>

        {insufficientInfo?.cypherQuery && (
          <CypherDrawer
            isOpen={cypherOpen}
            onClose={() => setCypherOpen(false)}
            cypherQuery={insufficientInfo.cypherQuery}
            title="Candidate Detection Cypher"
            description="Multi-hop query executed to scan for emerging patterns."
          />
        )}
      </>
    );
  }

  // DETECTED PATTERN STATE
  const strength = diagnosis.evidence_strength || "moderate";
  const strengthBadge = {
    strong: <Badge variant="good">Strong Evidence (&ge;5 Players)</Badge>,
    moderate: <Badge variant="primary">Moderate Evidence ({diagnosis.distinct_players} Players)</Badge>,
    insufficient: <Badge variant="warn">Insufficient</Badge>,
  }[strength];

  return (
    <>
      <Card withTopBand bandColor="var(--chart-1)" withSheen className="border-primary/30">
        <CardHeader>
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-1">
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary border border-primary/20 flex items-center justify-center shrink-0">
                <Compass className="w-4 h-4" />
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase tracking-wider text-primary font-bold">
                  DETECTED TEAM PATTERN
                </span>
                <CardTitle className="text-lg sm:text-xl font-bold text-foreground">
                  {diagnosis.pattern_name}
                </CardTitle>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {strengthBadge}
            </div>
          </div>

          <CardDescription className="text-xs text-muted mt-1 leading-relaxed">
            {diagnosis.pattern_description ||
              "Multi-hop Cypher traversal detected shared build-up connectivity breakdowns across your starting players."}
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-4">
          {/* Contributor Avatars & Evidence Banner */}
          <div className="p-3.5 rounded-xl border border-border bg-surface-2/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1">
              <span className="text-[10px] font-mono uppercase text-muted block flex items-center gap-1">
                <Users className="w-3.5 h-3.5 text-primary" />
                <span>Contributing Teammates ({diagnosis.distinct_players} Distinct Players)</span>
              </span>

              {/* Player Avatars */}
              <div className="flex items-center gap-2 pt-1">
                {evidence?.reports && evidence.reports.length > 0 ? (
                  evidence.reports.slice(0, 5).map((r) => (
                    <div
                      key={r.report_id}
                      title={`${r.player_name} (${r.player_position}) - ${r.symptom_name}`}
                      className="flex items-center gap-1.5 px-2 py-1 rounded-lg bg-surface border border-border text-xs shadow-xs"
                    >
                      <span className="w-5 h-5 rounded-full bg-primary-subtle text-primary font-mono font-bold text-[10px] flex items-center justify-center">
                        {r.player_number > 0 ? r.player_number : "?"}
                      </span>
                      <span className="font-medium text-foreground text-[11px]">{r.player_name.split(" ")[0]}</span>
                      <span className="text-[10px] font-mono text-muted">{r.player_position}</span>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center gap-1 text-xs text-muted">
                    <span>{diagnosis.distinct_players} players contributing reports</span>
                  </div>
                )}
              </div>
            </div>

            {/* "Why?" Button */}
            <Button
              variant="outline"
              size="sm"
              onClick={() => setEvidenceOpen(true)}
              className="gap-1.5 text-xs h-9 self-start sm:self-auto"
            >
              <HelpCircle className="w-3.5 h-3.5 text-primary" />
              <span>Why? (Evidence)</span>
            </Button>
          </div>

          {/* Connected Graph Action Summary (Adjustment, Principle, Drill) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {/* 1. Tactical Adjustment */}
            <div className="p-3 rounded-xl border border-border bg-surface-2 text-xs space-y-1">
              <span className="text-[10px] font-mono uppercase text-muted flex items-center gap-1">
                <GitFork className="w-3 h-3 text-purple-400" />
                <span>Tactical Adjustment</span>
              </span>
              <span className="font-bold text-foreground block truncate">
                {diagnosis.adjustment_title || "DM Drops Between CBs"}
              </span>
              <p className="text-[11px] text-muted line-clamp-2">
                {diagnosis.adjustment_description || "Pivot drops into 3-man first line to create passing outlets."}
              </p>
            </div>

            {/* 2. Tactical Principle */}
            <div className="p-3 rounded-xl border border-border bg-surface-2 text-xs space-y-1">
              <span className="text-[10px] font-mono uppercase text-muted flex items-center gap-1">
                <Target className="w-3 h-3 text-indigo-400" />
                <span>Tactical Principle</span>
              </span>
              <span className="font-bold text-foreground block truncate">
                {diagnosis.principle_title || "Numerical Superiority in Build-up"}
              </span>
              <p className="text-[11px] text-muted line-clamp-2">
                Always maintain +1 player advantage against the opposition first pressing line.
              </p>
            </div>

            {/* 3. Practice Drill */}
            <div className="p-3 rounded-xl border border-border bg-surface-2 text-xs space-y-1">
              <span className="text-[10px] font-mono uppercase text-muted flex items-center gap-1">
                <Dumbbell className="w-3 h-3 text-teal-400" />
                <span>Practice Drill</span>
              </span>
              <span className="font-bold text-foreground block truncate">
                {diagnosis.drill_title || "4v2 Build-up Rondo"}
              </span>
              <p className="text-[11px] text-muted line-clamp-2">
                {diagnosis.drill_duration ? `${diagnosis.drill_duration} min session` : "15 min drill"} &bull;{" "}
                {diagnosis.drill_setup || "15x15m grid with two neutral outlets."}
              </p>
            </div>
          </div>
        </CardContent>

        <CardFooter className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60">
          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              size="sm"
              onClick={() => setCypherOpen(true)}
              className="gap-1.5 text-xs"
            >
              <Code2 className="w-3.5 h-3.5 text-primary" />
              <span>Show Cypher</span>
            </Button>

            <span className="text-[11px] font-mono text-muted hidden sm:inline">
              Cypher 25 &bull; Relate Graph Engine
            </span>
          </div>

          <Link href="/training">
            <Button variant="primary" size="sm" className="gap-1.5 text-xs">
              <span>Go to Training Drills</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </CardFooter>
      </Card>

      {/* Cypher Drawer */}
      <CypherDrawer
        isOpen={cypherOpen}
        onClose={() => setCypherOpen(false)}
        cypherQuery={diagnosis.cypher_query || ""}
        title="Pattern Detection Cypher"
        description="The multi-hop traversal query executed in Relate to detect this pattern."
      />

      {/* Evidence Drawer */}
      {evidence && (
        <EvidenceDrawer
          isOpen={evidenceOpen}
          onClose={() => setEvidenceOpen(false)}
          patternName={diagnosis.pattern_name}
          distinctPlayers={diagnosis.distinct_players}
          evidenceStrength={strength}
          symptoms={diagnosis.symptoms}
          reports={evidence.reports}
        />
      )}
    </>
  );
}

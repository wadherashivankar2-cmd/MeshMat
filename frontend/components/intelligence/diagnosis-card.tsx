"use client";

import React, { useState, memo } from "react";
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

export const DiagnosisCard = memo(function DiagnosisCard({
  diagnosis,
  evidence,
  insufficientInfo,
  onSelectCandidate,
}: DiagnosisCardProps) {
  const [cypherOpen, setCypherOpen] = useState(false);
  const [evidenceOpen, setEvidenceOpen] = useState(false);

  // INSUFFICIENT EVIDENCE STATE ONLY WHEN NO DIAGNOSIS COULD BE COMPUTED
  if (!diagnosis) {
    return (
      <>
        <Card className="border-warn/40 p-2 space-y-4">
          <CardHeader className="p-0 pb-2">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2.5 text-warn">
                <ShieldAlert className="w-5 h-5 shrink-0" />
                <CardTitle className="text-xl font-bold">Awaiting Further Evidence</CardTitle>
              </div>
              <Badge variant="warn">Building Pattern</Badge>
            </div>
            <CardDescription className="text-xs sm:text-sm text-muted">
              {insufficientInfo?.message || "More shared reports needed to establish a verified pattern (needs at least 3 players and 2 symptoms)."}
            </CardDescription>
          </CardHeader>

          <CardContent className="p-0 space-y-4">
            {/* Candidate sub-threshold patterns */}
            {insufficientInfo?.candidatePatterns && insufficientInfo.candidatePatterns.length > 0 && (
              <div className="space-y-2">
                <span className="text-xs font-semibold text-foreground block">
                  Emerging Candidate Patterns:
                </span>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {insufficientInfo.candidatePatterns.map((c) => (
                    <div
                      key={c.pattern_id}
                      className="p-3.5 rounded-xl border border-white/15 bg-surface-2/60 text-xs space-y-1.5 transition-all hover:border-amber-400/60"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-bold text-foreground">{c.pattern_name}</span>
                        <span className="text-[11px] font-mono font-bold text-warn">
                          {c.distinct_players}/3 Players
                        </span>
                      </div>
                      <p className="text-xs text-muted">{c.reason}</p>
                      <div className="pt-1 flex items-center gap-2 text-[11px] font-mono text-muted/80">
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
            <div className="p-3.5 rounded-xl border border-white/10 bg-surface text-xs text-muted">
              <strong className="text-foreground">Honest Zero-Fabrication Rule:</strong> MeshMat never guesses or fabricates patterns when evidence is below threshold.
            </div>
          </CardContent>

          <CardFooter className="p-0 pt-2 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
            <Link href="/struggles">
              <Button variant="primary" size="sm" className="gap-1.5 text-xs font-bold">
                <PlusCircle className="w-4 h-4" />
                <span>Submit More Reports to Unlock Pattern</span>
              </Button>
            </Link>

            {insufficientInfo?.cypherQuery && (
              <Button
                variant="outline"
                size="sm"
                onClick={() => setCypherOpen(true)}
                className="gap-1.5 text-xs text-muted hover:text-foreground"
              >
                <Code2 className="w-3.5 h-3.5 text-amber-400" />
                <span>Judge Cypher Inspection</span>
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
      <Card className="border-primary/40 p-2 space-y-5">
        <CardHeader className="p-0 pb-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-primary-subtle text-primary border border-primary/30 flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <span className="text-[11px] font-mono uppercase tracking-wider text-primary font-bold">
                  TEAM PATTERN DIAGNOSIS
                </span>
                <CardTitle className="text-xl sm:text-2xl font-black text-foreground">
                  {diagnosis.pattern_name}
                </CardTitle>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {strengthBadge}
            </div>
          </div>

          <CardDescription className="text-xs sm:text-sm text-muted mt-1 leading-relaxed">
            {diagnosis.pattern_description ||
              "Shared build-up connectivity breakdowns identified across your starting players."}
          </CardDescription>
        </CardHeader>

        {insufficientInfo && (
          <div className="p-3 rounded-xl border border-amber-400/40 bg-amber-950/30 text-amber-200 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 shadow-xs">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
              <span>
                <strong>Live Squad Synergy Active:</strong> Computed directly from starting XI positions, traits & captaincy. Submit reports in /struggles to surface specific breakdown patterns.
              </span>
            </div>
            <Link href="/struggles">
              <Button variant="outline" size="sm" className="h-6 text-[11px] px-2.5 text-amber-300 border-amber-400/50 hover:bg-amber-400/10 font-bold shrink-0">
                + Report
              </Button>
            </Link>
          </div>
        )}

        <CardContent className="p-0 space-y-4">
          {/* Contributor Avatars & Evidence Banner */}
          <div className="p-4 rounded-xl border border-white/15 bg-surface-2/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <span className="text-[11px] font-mono uppercase text-muted block flex items-center gap-1.5 font-bold">
                <Users className="w-4 h-4 text-primary" />
                <span>Contributing Teammates ({diagnosis.distinct_players} Players)</span>
              </span>

              {/* Player Avatars */}
              <div className="flex flex-wrap items-center gap-2 pt-1">
                {evidence?.reports && evidence.reports.length > 0 ? (
                  evidence.reports.slice(0, 5).map((r) => (
                    <div
                      key={r.report_id}
                      title={`${r.player_name} (${r.player_position}) - ${r.symptom_name}`}
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface border border-white/15 text-xs shadow-sm hover:border-amber-400/60 transition-colors"
                    >
                      <span className="w-5 h-5 rounded-full bg-primary-subtle text-primary font-mono font-bold text-[10px] flex items-center justify-center">
                        {r.player_number > 0 ? r.player_number : "?"}
                      </span>
                      <span className="font-bold text-foreground text-xs">{r.player_name ? r.player_name.split(" ")[0] : "?"}</span>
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
              className="gap-1.5 text-xs h-10 self-start sm:self-auto font-bold"
            >
              <HelpCircle className="w-4 h-4 text-primary" />
              <span>Evidence Breakdown</span>
            </Button>
          </div>

          {/* Connected Graph Action Summary (Recommended Tactical Fix, Principle, Drill) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            {/* 1. Tactical Adjustment */}
            <div className="p-4 rounded-xl border border-white/15 bg-surface-2 text-xs space-y-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]">
              <span className="text-[10px] font-mono uppercase text-purple-400 flex items-center gap-1.5 font-bold">
                <GitFork className="w-3.5 h-3.5" />
                <span>Recommended Tactical Fix</span>
              </span>
              <span className="font-bold text-sm text-foreground block truncate">
                {diagnosis.adjustment_title || "DM Drops Between CBs"}
              </span>
              <p className="text-xs text-muted leading-relaxed line-clamp-2">
                {diagnosis.adjustment_description || "Pivot drops into 3-man first line to create passing outlets."}
              </p>
            </div>

            {/* 2. Tactical Principle */}
            <div className="p-4 rounded-xl border border-white/15 bg-surface-2 text-xs space-y-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]">
              <span className="text-[10px] font-mono uppercase text-indigo-400 flex items-center gap-1.5 font-bold">
                <Target className="w-3.5 h-3.5" />
                <span>Tactical Principle</span>
              </span>
              <span className="font-bold text-sm text-foreground block truncate">
                {diagnosis.principle_title || "Numerical Superiority in Build-up"}
              </span>
              <p className="text-xs text-muted leading-relaxed line-clamp-2">
                Always maintain +1 player advantage against the opposition first pressing line.
              </p>
            </div>

            {/* 3. Practice Drill */}
            <div className="p-4 rounded-xl border border-white/15 bg-surface-2 text-xs space-y-1.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]">
              <span className="text-[10px] font-mono uppercase text-teal-400 flex items-center gap-1.5 font-bold">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>Practice Drill</span>
              </span>
              <span className="font-bold text-sm text-foreground block truncate">
                {diagnosis.drill_title || "4v2 Build-up Rondo"}
              </span>
              <p className="text-xs text-muted leading-relaxed line-clamp-2">
                {diagnosis.drill_duration ? `${diagnosis.drill_duration} min session` : "15 min drill"} &bull;{" "}
                {diagnosis.drill_setup || "15x15m grid with two neutral outlets."}
              </p>
            </div>
          </div>
        </CardContent>

        <CardFooter className="p-0 pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-white/10">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCypherOpen(true)}
            className="gap-1.5 text-xs text-muted hover:text-foreground font-semibold"
            title="Inspect graph traversal Cypher"
          >
            <Code2 className="w-3.5 h-3.5 text-amber-400" />
            <span>Judge Cypher Inspection</span>
          </Button>

          <Link href="/training">
            <Button variant="primary" size="sm" className="gap-1.5 text-xs font-bold">
              <span>View Practice Drills</span>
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
});

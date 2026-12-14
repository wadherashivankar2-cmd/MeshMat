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
  Activity,
  ShieldAlert,
  Dumbbell,
  Target,
  PlusCircle,
  GitFork,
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
                        <span className="text-xs font-mono font-bold text-warn">
                          {c.distinct_players}/3 Players
                        </span>
                      </div>
                      <p className="text-xs text-muted">{c.reason}</p>
                      <div className="pt-1 flex items-center gap-2 text-xs font-mono text-muted">
                        <span>Need +{c.missing_players} players</span>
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
      <Card className="border-primary/40 p-4 space-y-5">
        <CardHeader className="p-0 pb-1">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-1">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-inner bg-primary-subtle text-primary border border-primary/30 flex items-center justify-center shrink-0">
                <Compass className="w-5 h-5" />
              </div>
              <div>
                <h2 className="text-xl sm:text-2xl font-black text-foreground">
                  {diagnosis.pattern_name}
                </h2>
              </div>
            </div>

            <div className="flex items-center gap-2 self-start sm:self-auto">
              {strengthBadge}
            </div>
          </div>

          <CardDescription className="text-xs sm:text-sm text-muted mt-1 leading-relaxed copy-clamp">
            {diagnosis.pattern_description ||
              "Shared build-up patterns detected across starting players."}
          </CardDescription>
        </CardHeader>

        {insufficientInfo && (
          <div className="p-3 rounded-xl border border-border bg-surface-2/80 text-foreground text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Activity className="w-4 h-4 text-warn shrink-0" />
              <span>
                <strong>Live Squad Synergy Active:</strong> Computed directly from starting XI positions, traits &amp; captaincy. Submit reports in /struggles to surface specific breakdown patterns.
              </span>
            </div>
            <Link href="/struggles">
              <Button variant="outline" size="sm" className="min-h-[44px] sm:min-h-0 text-sm px-2.5 font-bold shrink-0">
                + Report
              </Button>
            </Link>
          </div>
        )}

        <div className="space-y-4">
          {/* Contributor Avatars & Evidence Summary */}
          <div className="py-3 border-y border-border/60 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="space-y-1.5">
              <span className="text-xs font-mono uppercase text-muted block flex items-center gap-1.5 font-bold tabular-metric">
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
                      className="flex items-center gap-1.5 px-2.5 py-1 rounded-xl bg-surface-2 border border-border text-xs hover:border-primary/60 transition-colors"
                    >
                      <span className="w-5 h-5 rounded-full bg-primary-subtle text-primary font-mono font-bold text-xs flex items-center justify-center">
                        {r.player_number > 0 ? r.player_number : "?"}
                      </span>
                      <span className="font-bold text-foreground text-xs">{r.player_name ? r.player_name.split(" ")[0] : "?"}</span>
                      <span className="text-xs font-mono text-muted">{r.player_position}</span>
                    </div>
                  ))
                ) : (
                  <div className="flex items-center gap-1 text-sm text-muted">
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
              className="gap-1.5 text-sm min-h-[44px] sm:min-h-0 sm:h-10 self-start sm:self-auto font-bold"
            >
              <HelpCircle className="w-4 h-4 text-primary" />
              <span>Evidence Breakdown</span>
            </Button>
          </div>

          {/* Connected Graph Action Summary (Recommended Tactical Fix, Principle, Drill) */}
          <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-border/60">
            {/* Tactical Adjustment */}
            <div className="py-3 sm:py-1 sm:pr-4 text-sm space-y-1">
              <span className="text-xs font-mono uppercase text-primary flex items-center gap-1.5 font-bold">
                <GitFork className="w-3.5 h-3.5" />
                <span>Recommended Tactical Fix</span>
              </span>
              <span className="font-bold text-sm text-foreground block truncate">
                {diagnosis.adjustment_title || "DM Drops Between CBs"}
              </span>
              <p className="text-sm text-muted leading-relaxed line-clamp-2">
                {diagnosis.adjustment_description || "Pivot drops into 3-man first line to create passing outlets."}
              </p>
            </div>

            {/* Tactical Principle */}
            <div className="py-3 sm:py-1 sm:px-4 text-sm space-y-1">
              <span className="text-xs font-mono uppercase text-accent flex items-center gap-1.5 font-bold">
                <Target className="w-3.5 h-3.5" />
                <span>Tactical Principle</span>
              </span>
              <span className="font-bold text-sm text-foreground block truncate">
                {diagnosis.principle_title || "Numerical Superiority in Build-up"}
              </span>
              <p className="text-sm text-muted leading-relaxed line-clamp-2">
                Always maintain +1 player advantage against the opposition first pressing line.
              </p>
            </div>

            {/* Practice Drill */}
            <div className="py-3 sm:py-1 sm:pl-4 text-sm space-y-1">
              <span className="text-xs font-mono uppercase text-primary flex items-center gap-1.5 font-bold">
                <Dumbbell className="w-3.5 h-3.5" />
                <span>Practice Drill</span>
              </span>
              <span className="font-bold text-sm text-foreground block truncate">
                {diagnosis.drill_title || "4v2 Build-up Rondo"}
              </span>
              <p className="text-sm text-muted leading-relaxed line-clamp-2">
                {diagnosis.drill_duration ? `${diagnosis.drill_duration} min session` : "15 min drill"} —{" "}
                {diagnosis.drill_setup || "15x15m grid with two neutral outlets."}
              </p>
            </div>
          </div>
        </div>

        <CardFooter className="p-0 pt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border/60">
          <Button
            variant="outline"
            size="sm"
            onClick={() => setCypherOpen(true)}
            className="gap-1.5 text-sm text-muted hover:text-foreground font-semibold"
            title="Inspect graph traversal Cypher"
          >
            <Code2 className="w-3.5 h-3.5 text-warn" />
            <span>Judge Cypher Inspection</span>
          </Button>

          <Link href="/training">
            <Button variant="primary" size="sm" className="gap-1.5 text-sm font-semibold">
              <span>View Practice Drills</span>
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

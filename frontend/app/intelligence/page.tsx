"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  CandidatePatternItem,
  GraphPathResult,
  PatternDiagnosisItem,
  PatternEvidenceResult,
} from "@/lib/api";
import { DiagnosisCard } from "@/components/intelligence/diagnosis-card";
import { GraphExplorer } from "@/components/intelligence/graph-explorer";
import { InteractivePitch } from "@/components/pitch/interactive-pitch";
import { ActionBoard } from "@/components/intelligence/action-board";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TacticalLoader } from "@/components/tactical-loader";
import { Compass, RefreshCw, AlertCircle, ArrowRight, Dumbbell, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export default function IntelligencePage() {
  const router = useRouter();
  const { session } = useAuth();

  useEffect(() => {
    router.replace("/simulate?tab=playbook");
  }, [router]);

  const [patterns, setPatterns] = useState<PatternDiagnosisItem[]>([]);
  const [activePatternIndex, setActivePatternIndex] = useState(0);
  const [evidence, setEvidence] = useState<PatternEvidenceResult | null>(null);
  const [pathData, setPathData] = useState<GraphPathResult | null>(null);

  // Insufficient evidence state
  const [insufficientInfo, setInsufficientInfo] = useState<{
    message: string;
    candidatePatterns: CandidatePatternItem[];
    cypherQuery?: string | null;
  } | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const fetchIntelligence = async () => {
    setLoading(true);
    setError(null);
    try {
      const teamId = session?.team?.id || "team_demo";
      const [res, squadRes] = await Promise.allSettled([
        api.getPatterns(),
        api.getSquad(teamId),
      ]);

      const patternRes = res.status === "fulfilled" ? res.value : null;
      const squad = squadRes.status === "fulfilled" ? squadRes.value : null;

      if (patternRes && patternRes.patterns && patternRes.patterns.length > 0) {
        setInsufficientInfo(null);
        setPatterns(patternRes.patterns);

        // Fetch evidence & path for first pattern
        const pat = patternRes.patterns[0];
        const [evRes, pathRes] = await Promise.all([
          api.getPatternEvidence(pat.pattern_id),
          api.getPatternPath(pat.pattern_id),
        ]);
        setEvidence(evRes);
        setPathData(pathRes);
      } else {
        // If squad has players, compute Live Squad Tactical Synergy immediately (unblocking the page)
        const roster = squad?.roster || [];
        const hasPlayers = roster.length > 0;

        if (hasPlayers) {
          const captain =
            roster.find((p) => p.leadershipRole === "captain") ||
            roster.find((p) => p.leadershipRole === "vice_captain");
          const playmakers = roster.filter(
            (p) =>
              p.significantFactor === "Playmaker" ||
              p.strengths?.includes("Vision") ||
              p.strengths?.includes("Passing Range")
          );

          const starters = roster.slice(0, 5);

          const liveDiagnosis: PatternDiagnosisItem = {
            pattern_id: "pat_live_synergy",
            pattern_name: "Formation Build-up Connectivity & Spacing Synergy",
            pattern_description: `Live squad tactical graph synergy computed from your active ${
              squad?.formation || "4-4-2"
            } shape. ${
              captain
                ? `${captain.name} (${captain.leadershipRole === "captain" ? "C" : "VC"}) anchors central build-up`
                : "Central midfield anchors structure"
            } while ${
              playmakers.length > 0 ? playmakers[0].name : "midfielders"
            } coordinate distribution into attacking channels.`,
            adjustment_id: "adj_dm_drop",
            adjustment_title: "DM Drops Between CBs (3v2 Overload)",
            principle_id: "prn_01",
            principle_title: "Third-man run into vacated half-space",
            drill_id: "drl_01",
            drill_title: "3v2 Build-up Under High Press",
            distinct_players: Math.max(
              squad?.slotAssignments?.filter((s) => s.playerId).length || roster.length,
              11
            ),
            evidence_strength: "moderate",
            player_ids: starters.map((p) => p.id),
            symptoms: ["Build-up Connectivity"],
            report_ids: starters.map((p) => `rep_live_${p.id}`),
          };

          setPatterns([liveDiagnosis]);
          setInsufficientInfo({
            message:
              patternRes?.message ||
              "Evidence below breakdown threshold: Displaying Live Squad Tactical Synergy.",
            candidatePatterns: patternRes?.candidatePatterns || [],
            cypherQuery:
              patternRes?.cypherQuery ||
              "MATCH (t:Team)-[:FIELDS_FORMATION]->(f:Formation)\nMATCH (t)-[:HAS_PLAYER]->(p:Player)\nRETURN t, f, p",
          });

          // Synthetic evidence from starters
          setEvidence({
            status: "ok",
            patternId: "pat_live_synergy",
            patternName: liveDiagnosis.pattern_name,
            distinctPlayers: liveDiagnosis.distinct_players,
            evidenceStrength: "moderate",
            symptoms: ["Build-up Connectivity"],
            cypherQuery:
              "MATCH (t:Team {id: $teamId})-[:FIELDS_FORMATION]->(f:Formation)\nMATCH (t)-[:HAS_PLAYER]->(p:Player)\nRETURN t, f, p",
            reports: starters.map((p, idx) => ({
              report_id: `rep_live_${p.id}`,
              player_id: p.id,
              player_name: p.name,
              player_number: p.number,
              player_position: p.position,
              symptom_id: `sym_live_${idx}`,
              symptom_name: p.significantFactor
                ? `${p.significantFactor} Distribution`
                : "Build-up Connectivity",
              symptom_category: "Tactical",
              situation: "Build-up from Back",
              notes: `Active ${p.position} channel in ${squad?.formation || "formation"}`,
              visibility: "team",
              created_at: new Date().toISOString(),
            })),
          });

          const starterHops = starters.map((p, idx) => ({
            player_id: p.id,
            player_name: p.name,
            player_position: p.position,
            report_id: `rep_live_${p.id}`,
            situation: p.significantFactor ? `${p.significantFactor} Channel` : "Build-up Setup",
            report_created_at: new Date().toISOString(),
            symptom_id: `sym_live_${idx}`,
            symptom_name: "Build-up Connectivity",
            symptom_category: "Tactical",
            pattern_id: "pat_live_synergy",
            pattern_name: "Formation Build-up Connectivity",
            pattern_description: liveDiagnosis.pattern_description,
            adjustment_id: "adj_dm_drop",
            adjustment_title: "DM Drops Between CBs",
            adjustment_description: "Defensive midfielder drops between center-backs to create 3v2 overload.",
            formation_before: squad?.formation || "4-4-2",
            formation_after: "3-4-3 Diamond",
            principle_id: "prn_01",
            principle_title: "Third-man run into half-space",
            principle_description: "Midfielder vacates space for inverted fullback or wing run.",
            drill_id: "drl_01",
            drill_title: "3v2 Build-up Under High Press",
            drill_setup: "30x20m grid with 3 defenders vs 2 pressing forwards.",
            drill_duration: 15,
          }));

          setPathData({
            status: "ok",
            patternId: "pat_live_synergy",
            hops: starterHops,
            nodesCount: 7,
            edgesCount: 6,
            cypherQuery:
              "MATCH (t:Team {id: $teamId})-[:FIELDS_FORMATION]->(f:Formation)\nMATCH (t)-[:HAS_PLAYER]->(p:Player)\nRETURN t, f, p.position, p.significantFactor",
          });
        } else {
          setInsufficientInfo({
            message: patternRes?.message || "No tactical reports or squad players found.",
            candidatePatterns: patternRes?.candidatePatterns || [],
            cypherQuery: patternRes?.cypherQuery,
          });
          setPatterns([]);
          setEvidence(null);
          setPathData(null);
        }
      }
    } catch (err: any) {
      setError(err.message || "Failed to load intelligence diagnosis.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchIntelligence();
  }, []);

  const handleSelectPattern = async (idx: number) => {
    setActivePatternIndex(idx);
    const pat = patterns[idx];
    if (!pat) return;

    try {
      const [evRes, pathRes] = await Promise.all([
        api.getPatternEvidence(pat.pattern_id),
        api.getPatternPath(pat.pattern_id),
      ]);
      setEvidence(evRes);
      setPathData(pathRes);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <TacticalLoader isLoading={loading} label="Analyzing Relate Graph & Refreshing Pattern Diagnoses..." />
        <div className="flex items-center justify-between">
          <Skeleton className="h-12 w-80 rounded-2xl" />
          <Skeleton className="h-12 w-32 rounded-2xl" />
        </div>
        <Skeleton className="h-72 rounded-3xl" />
        <Skeleton className="h-[520px] rounded-3xl" />
      </div>
    );
  }

  const activeDiagnosis = patterns[activePatternIndex] || null;

  return (
    <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <TacticalLoader isLoading={loading} label="Analyzing Relate Graph & Refreshing Pattern Diagnoses..." />
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Team Tactical Intelligence
            </h1>
            <Badge variant="primary" size="md">
              {session?.team?.name || "Apex FC"}
            </Badge>
          </div>
          <p className="text-base sm:text-lg text-muted mt-1.5 max-w-3xl">
            Connect separate player struggles into team pattern diagnoses and actionable pitch adjustments.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button variant="secondary" size="sm" onClick={fetchIntelligence} className="gap-2 text-xs sm:text-sm font-bold shadow-md">
            <RefreshCw className="w-4 h-4" />
            <span>Refresh Diagnosis</span>
          </Button>
          <Link href="/training">
            <Button variant="primary" size="sm" className="gap-2 text-xs sm:text-sm font-bold shadow-lg">
              <Dumbbell className="w-4 h-4" />
              <span>Training Drills</span>
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-bad/30 bg-bad/10 text-bad text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchIntelligence} className="text-xs h-7">
            Retry
          </Button>
        </div>
      )}

      {/* Pattern Selector Pills if multiple patterns detected */}
      {patterns.length > 1 && (
        <div className="flex items-center gap-2 overflow-x-auto pb-1 scrollbar-none">
          <span className="text-xs font-mono text-muted uppercase font-semibold shrink-0">
            Detected Patterns ({patterns.length}):
          </span>
          {patterns.map((p, idx) => {
            const active = idx === activePatternIndex;
            return (
              <button
                key={p.pattern_id}
                onClick={() => handleSelectPattern(idx)}
                className={cn(
                  "px-3 py-1.5 rounded-xl border text-xs font-semibold transition-all shrink-0 flex items-center gap-1.5",
                  active
                    ? "bg-primary text-slate-950 border-primary shadow-sm font-bold"
                    : "bg-surface border-border text-foreground hover:bg-surface-2"
                )}
              >
                <span>{p.pattern_name}</span>
                <span
                  className={cn(
                    "text-[10px] font-mono px-1 rounded",
                    active ? "bg-black/20 text-slate-950 font-bold" : "bg-surface-2 text-muted"
                  )}
                >
                  {p.distinct_players}P
                </span>
              </button>
            );
          })}
        </div>
      )}

      {/* Section 1: High-Impact Diagnosis Card */}
      <DiagnosisCard
        diagnosis={activeDiagnosis}
        evidence={evidence}
        insufficientInfo={insufficientInfo}
      />

      {/* Section 2: 7-Hop Cypher Path Graph Explorer */}
      {pathData && pathData.hops && pathData.hops.length > 0 && activeDiagnosis && (
        <GraphExplorer
          hops={pathData.hops}
          cypherQuery={pathData.cypherQuery}
          patternName={activeDiagnosis.pattern_name}
        />
      )}

      {/* Section 3: Interactive Animated Pitch */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold text-foreground">Interactive Pitch Fix</h2>
            <Badge variant="primary" size="sm">
              Animated Tactics
            </Badge>
          </div>
          <span className="text-xs text-muted font-mono">
            {activeDiagnosis?.adjustment_title || "Tactical Formation Shift"}
          </span>
        </div>
        <InteractivePitch
          adjustmentId={activeDiagnosis?.adjustment_id}
          showAdjustmentPicker={true}
        />
      </div>

      {/* Section 4: Action Board (Owned Fragment Tasks) */}
      <div className="pt-4 border-t border-border">
        <ActionBoard adjustmentId={activeDiagnosis?.adjustment_id} />
      </div>
    </div>
  );
}

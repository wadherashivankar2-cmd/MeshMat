"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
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
import { Compass, RefreshCw, AlertCircle, ArrowRight, Dumbbell, Users } from "lucide-react";
import { cn } from "@/lib/utils";

export default function IntelligencePage() {
  const { session } = useAuth();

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
      const res = await api.getPatterns();

      if (res.status === "insufficient_evidence") {
        setInsufficientInfo({
          message: res.message || "Evidence below threshold (needs >=3 distinct players and >=2 symptoms).",
          candidatePatterns: res.candidatePatterns || [],
          cypherQuery: res.cypherQuery,
        });
        setPatterns([]);
        setEvidence(null);
        setPathData(null);
      } else if (res.patterns && res.patterns.length > 0) {
        setInsufficientInfo(null);
        setPatterns(res.patterns);

        // Fetch evidence & path for first pattern
        const pat = res.patterns[0];
        const [evRes, pathRes] = await Promise.all([
          api.getPatternEvidence(pat.pattern_id),
          api.getPatternPath(pat.pattern_id),
        ]);
        setEvidence(evRes);
        setPathData(pathRes);
      } else {
        setInsufficientInfo({
          message: "No tactical reports have been submitted yet.",
          candidatePatterns: [],
          cypherQuery: res.cypherQuery,
        });
        setPatterns([]);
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
      {/* Top Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Tactical Intelligence & Graph Diagnosis
            </h1>
            <Badge variant="primary" size="md">
              {session?.team?.name || "Apex FC"}
            </Badge>
          </div>
          <p className="text-base sm:text-lg text-muted mt-1.5 max-w-3xl">
            Relate multi-hop Cypher traversal connects separate player struggles into shared team tactical patterns.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button variant="secondary" size="sm" onClick={fetchIntelligence} className="gap-2 text-xs sm:text-sm font-bold shadow-md">
            <RefreshCw className="w-4 h-4" />
            <span>Re-run Traversal</span>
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

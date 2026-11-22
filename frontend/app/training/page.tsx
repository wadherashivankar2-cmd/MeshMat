"use client";

import React, { useState, useEffect } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  DrillItem,
  SessionTimelineItem,
  TrainingSessionResult,
} from "@/lib/api";
import { DrillDiagram } from "@/components/training/drill-diagram";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import {
  Target,
  Clock,
  Dumbbell,
  ArrowRight,
  Sparkles,
  Filter,
  CheckCircle2,
  Play,
  RotateCw,
  Compass,
  Check,
  ChevronRight,
  Flame,
  Layers,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function TrainingPage() {
  const { session } = useAuth();

  const [drills, setDrills] = useState<DrillItem[]>([]);
  const [sessionPlan, setSessionPlan] = useState<TrainingSessionResult | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activePrincipleFilter, setActivePrincipleFilter] = useState<string>("all");
  const [viewMode, setViewMode] = useState<"session" | "all">("session");

  // Load drills and session plan
  const fetchTrainingData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [drillsRes, sessionRes] = await Promise.all([
        api.getTrainingDrills(),
        api.getTrainingSession(),
      ]);
      setDrills(drillsRes.drills);
      setSessionPlan(sessionRes);
    } catch (err: any) {
      setError(err.message || "Failed to load training ground drills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainingData();
  }, []);

  // Generate / Regenerate session plan from active graph patterns
  const handleGenerateSessionPlan = async () => {
    setGenerating(true);
    try {
      const sessionRes = await api.getTrainingSession();
      setSessionPlan(sessionRes);
      setViewMode("session");
    } catch (err: any) {
      setError("Failed to generate session plan.");
    } finally {
      setGenerating(false);
    }
  };

  // Collect unique principles for filter
  const uniquePrinciples = Array.from(
    new Set(drills.map((d) => d.principleTitle).filter(Boolean))
  ) as string[];

  // Filter drills based on selected principle
  const filteredDrills = drills.filter((d) => {
    if (activePrincipleFilter === "all") return true;
    return d.principleTitle === activePrincipleFilter;
  });

  if (loading) {
    return (
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-12 w-80 rounded-2xl" />
          <Skeleton className="h-12 w-32 rounded-2xl" />
        </div>
        <Skeleton className="h-56 rounded-3xl" />
        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
          <Skeleton className="h-96 rounded-3xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Training Ground
            </h1>
            <Badge variant="primary" size="md">
              {session?.team?.name || "Apex FC"} Practice
            </Badge>
          </div>
          <p className="text-base sm:text-lg text-muted mt-1.5 max-w-3xl">
            Graph-selected practice drills linked directly to detected team patterns and coaching principles.
          </p>
        </div>

        {/* Header Action Controls */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            variant="primary"
            size="sm"
            onClick={handleGenerateSessionPlan}
            loading={generating}
            className="gap-2 text-xs sm:text-sm font-bold shadow-lg"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Session Plan</span>
          </Button>

          <Link href="/intelligence">
            <Button variant="outline" size="sm" className="gap-2 text-xs sm:text-sm font-bold shadow-sm">
              <Compass className="w-4 h-4" />
              <span>Intelligence</span>
            </Button>
          </Link>
        </div>
      </div>

      {error && (
        <div className="p-3.5 rounded-xl border border-bad/30 bg-bad/10 text-bad text-xs flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchTrainingData} className="text-xs h-7">
            Retry
          </Button>
        </div>
      )}

      {/* Structured Session Plan Timeline Progress Bar */}
      {sessionPlan && sessionPlan.timeline && sessionPlan.timeline.length > 0 && (
        <Card withTopBand bandColor="var(--chart-1)" className="overflow-hidden">
          <CardHeader className="pb-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Target className="w-4 h-4 text-primary" />
                <CardTitle className="text-base">Active Practice Session Plan</CardTitle>
                <Badge variant="outline" size="sm">
                  {sessionPlan.totalMinutes} min
                </Badge>
              </div>

              {/* View Mode Toggle: Session Plan vs Full Drill Taxonomy */}
              <div className="flex items-center gap-1 p-1 rounded-xl bg-surface-2 border border-border">
                <button
                  type="button"
                  onClick={() => setViewMode("session")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all",
                    viewMode === "session"
                      ? "bg-foreground text-background font-bold shadow-xs"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  3-Drill Plan ({sessionPlan.timeline.length})
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode("all")}
                  className={cn(
                    "px-2.5 py-1 rounded-lg text-xs font-semibold transition-all",
                    viewMode === "all"
                      ? "bg-primary text-slate-950 font-bold shadow-xs"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  All Drills ({drills.length})
                </button>
              </div>
            </div>
            <CardDescription className="text-xs">
              Synthesized from Relate graph findings: Warm-up &rarr; Main Positional Phase &rarr; Match Application.
            </CardDescription>
          </CardHeader>

          <CardContent className="space-y-4">
            {/* Visual Color-Coded Timeline Bar */}
            <div className="space-y-1.5">
              <div className="w-full h-3 rounded-full overflow-hidden bg-surface-2 flex">
                {sessionPlan.timeline.map((item, idx) => {
                  const widthPercent = (item.durationMinutes / sessionPlan.totalMinutes) * 100;
                  const colors = [
                    "bg-cyan-500",
                    "bg-primary",
                    "bg-amber-500",
                  ];
                  return (
                    <div
                      key={idx}
                      style={{ width: `${widthPercent}%` }}
                      className={cn(colors[idx % colors.length], "h-full transition-all")}
                      title={`${item.stage}: ${item.durationMinutes}m`}
                    />
                  );
                })}
              </div>

              {/* Phase Labels under timeline */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1 text-[11px] font-mono">
                {sessionPlan.timeline.map((item, idx) => (
                  <div key={idx} className="flex items-center gap-1.5 truncate">
                    <span
                      className={cn(
                        "w-2 h-2 rounded-full shrink-0",
                        idx === 0 ? "bg-cyan-500" : idx === 1 ? "bg-primary" : "bg-amber-500"
                      )}
                    />
                    <span className="font-bold text-foreground truncate">{item.stage}</span>
                    <span className="text-muted">({item.durationMinutes}m)</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Filter by Principle Chips (When browsing all drills or filtering) */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-1.5 text-xs font-mono uppercase text-muted font-bold">
            <Filter className="w-3.5 h-3.5 text-primary" />
            <span>Filter By Principle:</span>
          </div>
          <span className="text-[11px] font-mono text-muted">
            Showing {filteredDrills.length} of {drills.length} drills
          </span>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setActivePrincipleFilter("all")}
            className={cn(
              "px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition-all",
              activePrincipleFilter === "all"
                ? "bg-foreground text-background font-bold shadow-xs"
                : "bg-surface border-border text-foreground hover:bg-surface-2"
            )}
          >
            All Principles
          </button>
          {uniquePrinciples.map((pri) => {
            const isSelected = activePrincipleFilter === pri;
            return (
              <button
                key={pri}
                type="button"
                onClick={() => setActivePrincipleFilter(pri)}
                className={cn(
                  "px-3 py-1.5 rounded-xl border text-xs font-semibold shrink-0 transition-all flex items-center gap-1.5",
                  isSelected
                    ? "bg-primary text-slate-950 border-primary font-bold shadow-xs"
                    : "bg-surface border-border text-foreground hover:bg-surface-2"
                )}
              >
                <span>{pri}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* DRILL CARDS SECTION */}
      {viewMode === "session" && sessionPlan && sessionPlan.timeline.length > 0 ? (
        // Session Plan Grouped Cards (Stage 1, Stage 2, Stage 3)
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {sessionPlan.timeline.map((stageItem, idx) => {
              const drill = stageItem.drill;
              return (
                <Card
                  key={stageItem.stage}
                  withTopBand
                  bandColor={
                    idx === 0
                      ? "var(--chart-2)"
                      : idx === 1
                      ? "var(--chart-1)"
                      : "var(--chart-3)"
                  }
                  className="flex flex-col justify-between hover:border-primary/40 transition-colors shadow-md"
                >
                  <CardHeader className="space-y-2 pb-2">
                    {/* Stage Badge & Duration */}
                    <div className="flex items-center justify-between">
                      <Badge variant="outline" size="sm" className="font-mono">
                        Phase {idx + 1}: {stageItem.stage.split(" ")[0]}
                      </Badge>
                      <Badge variant="primary" size="sm" className="gap-1">
                        <Clock className="w-3 h-3" />
                        <span>{stageItem.durationMinutes} min</span>
                      </Badge>
                    </div>

                    <CardTitle className="text-base font-bold leading-tight">
                      {drill.title}
                    </CardTitle>

                    {/* Principle chip */}
                    {drill.principleTitle && (
                      <div className="p-1.5 rounded-lg bg-primary-subtle text-primary border border-primary/20 text-[10px] font-semibold flex items-center gap-1">
                        <Compass className="w-3 h-3 shrink-0" />
                        <span className="truncate">{drill.principleTitle}</span>
                      </div>
                    )}
                  </CardHeader>

                  <CardContent className="space-y-3 pt-0">
                    {/* Mini SVG Pitch Setup Diagram */}
                    <DrillDiagram
                      drillId={drill.id}
                      title={drill.title}
                      setup={drill.setup}
                    />

                    {/* Setup Text Box */}
                    <div className="p-2 rounded-xl bg-surface-2 border border-border text-[11px] text-foreground">
                      <span className="font-mono uppercase font-bold text-muted block text-[9px]">
                        Pitch Setup:
                      </span>
                      <p className="mt-0.5 leading-snug">{drill.setup}</p>
                    </div>

                    {/* Coaching Points */}
                    <div className="space-y-1.5">
                      <span className="font-mono uppercase font-bold text-muted text-[10px] block">
                        Key Coaching Points:
                      </span>
                      <ul className="space-y-1 text-xs text-foreground">
                        {drill.coachingPoints.map((pt, pIdx) => (
                          <li key={pIdx} className="flex items-start gap-1.5 leading-tight">
                            <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1 shrink-0" />
                            <span>{pt}</span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  </CardContent>
                </Card>
              );
            })}
          </div>
        </div>
      ) : (
        // All Filtered Drills Grid
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredDrills.map((drill) => (
            <Card
              key={drill.id}
              withTopBand
              bandColor="var(--chart-1)"
              className="flex flex-col justify-between hover:border-primary/40 transition-colors shadow-md"
            >
              <CardHeader className="space-y-2 pb-2">
                <div className="flex items-center justify-between">
                  <Badge variant="outline" size="sm" className="font-mono">
                    {drill.patternName || "Tactical Drill"}
                  </Badge>
                  <Badge variant="primary" size="sm" className="gap-1">
                    <Clock className="w-3 h-3" />
                    <span>{drill.durationMinutes} min</span>
                  </Badge>
                </div>

                <CardTitle className="text-base font-bold leading-tight">
                  {drill.title}
                </CardTitle>

                {drill.principleTitle && (
                  <div className="p-1.5 rounded-lg bg-primary-subtle text-primary border border-primary/20 text-[10px] font-semibold flex items-center gap-1">
                    <Compass className="w-3 h-3 shrink-0" />
                    <span className="truncate">{drill.principleTitle}</span>
                  </div>
                )}
              </CardHeader>

              <CardContent className="space-y-3 pt-0">
                <DrillDiagram
                  drillId={drill.id}
                  title={drill.title}
                  setup={drill.setup}
                />

                <div className="p-2 rounded-xl bg-surface-2 border border-border text-[11px] text-foreground">
                  <span className="font-mono uppercase font-bold text-muted block text-[9px]">
                    Pitch Setup:
                  </span>
                  <p className="mt-0.5 leading-snug">{drill.setup}</p>
                </div>

                <div className="space-y-1.5">
                  <span className="font-mono uppercase font-bold text-muted text-[10px] block">
                    Key Coaching Points:
                  </span>
                  <ul className="space-y-1 text-xs text-foreground">
                    {drill.coachingPoints.map((pt, pIdx) => (
                      <li key={pIdx} className="flex items-start gap-1.5 leading-tight">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1 shrink-0" />
                        <span>{pt}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

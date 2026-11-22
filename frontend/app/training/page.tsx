"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, DrillItem } from "@/lib/api";
import { DrillDiagram } from "@/components/training/drill-diagram";
import { Card, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TacticalLoader } from "@/components/tactical-loader";
import { Target, Clock, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

export default function TrainingPage() {
  const { session } = useAuth();

  const [drills, setDrills] = useState<DrillItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [generating, setGenerating] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [activePrincipleFilter, setActivePrincipleFilter] = useState<string>("all");

  // Load drills and session plan
  const fetchTrainingData = async () => {
    setLoading(true);
    setError(null);
    try {
      const drillsRes = await api.getTrainingDrills();
      setDrills(drillsRes.drills);
    } catch (err: any) {
      setError(err.message || "Failed to load training ground drills.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTrainingData();
  }, []);

  // Generate session plan from active graph patterns
  const handleGenerateSessionPlan = async () => {
    setGenerating(true);
    try {
      const sessionRes = await api.getTrainingSession();
      if (sessionRes?.timeline && sessionRes.timeline.length > 0) {
        setDrills(sessionRes.timeline.map((t) => t.drill));
        setActivePrincipleFilter("all");
      }
    } catch {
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
        <TacticalLoader
          isLoading={loading || generating}
          label={generating ? "Generating Tactical Training Session Plan..." : "Loading Drills & Principles..."}
        />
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
      <TacticalLoader
        isLoading={generating}
        label="Generating Tactical Training Session Plan with Relate..."
      />
      {/* Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Training Ground
            </h1>
          </div>
          <p className="text-base sm:text-lg text-muted mt-1.5 max-w-3xl">
            Practice drills linked directly to detected team patterns and coaching principles.
          </p>
        </div>

        {/* Single Generate Session Plan Action */}
        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button
            variant="primary"
            size="md"
            onClick={handleGenerateSessionPlan}
            loading={generating}
            className="gap-2 text-sm font-bold shadow-lg"
          >
            <Sparkles className="w-4 h-4" />
            <span>Generate Session Plan</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-bad/30 bg-bad/10 text-bad text-sm flex items-center justify-between">
          <span>{error}</span>
          <Button variant="outline" size="sm" onClick={fetchTrainingData} className="text-xs h-8">
            Retry
          </Button>
        </div>
      )}

      {/* Crisp Principle Filter Pills at the Top */}
      <div className="space-y-2">
        <div className="flex items-center gap-1.5 overflow-x-auto pb-1 scrollbar-none">
          <button
            type="button"
            onClick={() => setActivePrincipleFilter("all")}
            className={cn(
              "px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold shrink-0 transition-all duration-200",
              "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
              activePrincipleFilter === "all"
                ? "bg-foreground text-background font-bold shadow-sm"
                : "bg-surface-2 border-white/15 text-foreground hover:bg-white/[0.06]"
            )}
          >
            All Principles ({drills.length})
          </button>
          {uniquePrinciples.map((pri) => {
            const isSelected = activePrincipleFilter === pri;
            return (
              <button
                key={pri}
                type="button"
                onClick={() => setActivePrincipleFilter(pri)}
                className={cn(
                  "px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-semibold shrink-0 transition-all duration-200 flex items-center gap-1.5",
                  "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                  isSelected
                    ? "bg-primary text-slate-950 border-primary font-bold shadow-sm"
                    : "bg-surface-2 border-white/15 text-foreground hover:bg-white/[0.06]"
                )}
              >
                <span>{pri}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* SPACIOUS 2-COLUMN DRILL BOARD */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {filteredDrills.map((drill) => (
          <Card
            key={drill.id}
            className="p-6 flex flex-col justify-between space-y-4 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]"
          >
            <div className="space-y-3">
              {/* Header: Title & Duration */}
              <div className="flex items-start justify-between gap-3">
                <div>
                  <CardTitle className="text-xl sm:text-2xl font-black leading-snug">
                    {drill.title}
                  </CardTitle>
                  {drill.principleTitle && (
                    <div className="text-xs text-muted font-medium mt-0.5 flex items-center gap-1">
                      <Target className="w-3.5 h-3.5 text-primary" />
                      <span>Target Area: {drill.principleTitle}</span>
                    </div>
                  )}
                </div>

                <Badge variant="primary" size="sm" className="gap-1 shrink-0 font-bold">
                  <Clock className="w-3.5 h-3.5" />
                  <span>{drill.durationMinutes} min</span>
                </Badge>
              </div>

              {/* Pitch Setup Diagram */}
              <div className="rounded-xl overflow-hidden border border-white/10 bg-black/20">
                <DrillDiagram
                  drillId={drill.id}
                  title={drill.title}
                  setup={drill.setup}
                />
              </div>

              {/* Setup Description */}
              <p className="text-xs sm:text-sm text-muted leading-relaxed">
                {drill.setup}
              </p>
            </div>

            {/* 3 Concise Coaching Bullets */}
            <div className="pt-3 border-t border-white/10 space-y-2">
              <span className="text-[11px] font-mono uppercase font-bold text-primary block tracking-wider">
                Key Coaching Points
              </span>
              <ul className="space-y-1.5 text-xs sm:text-sm text-foreground">
                {drill.coachingPoints.slice(0, 3).map((pt, pIdx) => (
                  <li key={pIdx} className="flex items-start gap-2 leading-relaxed">
                    <span className="w-2 h-2 rounded-full bg-primary mt-1.5 shrink-0" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </Card>
        ))}
      </div>
    </div>
  );
}

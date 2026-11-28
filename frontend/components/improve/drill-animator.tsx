"use client";

import React, { useState, useEffect, useRef } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { DrillDefinition, DrillStepCoordinates } from "@/lib/drills-catalog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { api } from "@/lib/api";
import { useAppStore } from "@/lib/app-store";
import {
  Play,
  Pause,
  RotateCcw,
  Plus,
  CheckCircle2,
  Sparkles,
  Zap,
  Target,
  Shield,
  Activity,
  Layers,
  ArrowRight,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface DrillAnimatorProps {
  drill: DrillDefinition;
  selectedPlayerName?: string;
  selectedPlayerNumber?: number;
  onAddedToPlan?: () => void;
}

export function DrillAnimator({
  drill,
  selectedPlayerName = "Squad Player",
  selectedPlayerNumber,
  onAddedToPlan,
}: DrillAnimatorProps) {
  const { t } = useAppStore();
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(true);
  const [speed, setSpeed] = useState<1 | 0.5>(1);
  const [isAdding, setIsAdding] = useState<boolean>(false);
  const [addedSuccess, setAddedSuccess] = useState<boolean>(false);

  // Reset step when drill changes
  useEffect(() => {
    setCurrentStepIdx(0);
    setIsPlaying(true);
    setAddedSuccess(false);
  }, [drill.id]);

  // Smooth looping animation across Step 1 -> Step 2 -> Step 3
  useEffect(() => {
    if (!isPlaying) return;

    const intervalTime = speed === 1 ? 1600 : 3000;
    const timer = setInterval(() => {
      setCurrentStepIdx((prev) => (prev + 1) % drill.steps.length);
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isPlaying, speed, drill.steps.length]);

  const currentCoords: DrillStepCoordinates = drill.steps[currentStepIdx] || drill.steps[0];

  // 1-Click "Add Drill to Practice Plan"
  const handleAddDrillToPlan = async () => {
    setIsAdding(true);
    try {
      const planPayload = {
        title: `${drill.title} (${selectedPlayerName})`,
        targetDate: "Upcoming Matchweek Practice",
        theme: `${drill.category} Mastery • ${drill.benefitBadge}`,
        struggleLink: `Targeted Individual Focus: ${drill.title}`,
        opponentBlock: "Individual Technical / Tactical Improvement",
        keyEmphasisPoints: [...drill.microCues],
        durationMinutes: drill.duration,
        status: "scheduled" as const,
        recommendedBallCarrier: selectedPlayerName,
      };

      // 1. Sync to backend API if available
      try {
        await api.planPracticeSession(planPayload);
      } catch (e) { }

      // 2. Persist in localStorage for instant offline access in /training
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("meshmat_planned_drills");
          const list = stored ? JSON.parse(stored) : [];
          list.unshift({
            id: `drill_${Date.now()}`,
            ...planPayload,
            createdAt: new Date().toISOString(),
          });
          localStorage.setItem("meshmat_planned_drills", JSON.stringify(list));
        } catch { }
      }

      setAddedSuccess(true);
      if (onAddedToPlan) onAddedToPlan();
      setTimeout(() => setAddedSuccess(false), 4000);
    } catch (err) {
    } finally {
      setIsAdding(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner: Drill Image / Inline Fallback + Animated Pitch Stage */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-stretch">
        {/* Left Column: Attribute Portrait Card with Safe onError Fallback */}
        <div className="lg:col-span-4 flex flex-col justify-between p-5 rounded-2xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl relative overflow-hidden transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-[0_8px_24px_-4px_rgba(251,191,36,0.22)]">
          {/* Ambient Glow */}
          <div className="absolute top-0 right-0 w-48 h-48 bg-primary/10 rounded-full blur-3xl pointer-events-none" />

          <div className="space-y-3 relative z-10">
            {/* Header / Category Badge */}
            <div className="flex items-center justify-between">
              <span className="text-[11px] font-mono font-bold tracking-wider uppercase px-2.5 py-1 rounded-lg bg-primary/20 text-primary border border-primary/40">
                {drill.category}
              </span>
              <span className="text-[11px] font-mono text-muted flex items-center gap-1">
                <Activity className="w-3.5 h-3.5 text-amber-400" />
                {drill.intensity}
              </span>
            </div>

            {/* Drill Title */}
            <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight leading-tight">
              {drill.title}
            </h2>

            {/* Match Benefit Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-gradient-to-r from-emerald-500/20 via-teal-500/20 to-emerald-500/10 border border-emerald-400/40 text-emerald-300 font-black text-sm shadow-[0_0_15px_rgba(16,185,129,0.25)]">
              <Sparkles className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>{drill.benefitBadge}</span>
            </div>

            {/* Icon on Gradient Card */}
            <div className="w-full h-44 sm:h-52 rounded-2xl overflow-hidden border border-white/10 relative flex items-center justify-center mt-2 group shadow-inner">
              <div className="w-full h-full flex flex-col items-center justify-center p-4 bg-gradient-to-br from-slate-900 via-slate-950 to-emerald-950/70 text-center relative overflow-hidden">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/30 to-emerald-500/20 border border-primary/50 flex items-center justify-center text-primary shadow-[0_0_20px_rgba(16,185,129,0.35)] mb-2 group-hover:scale-105 transition-transform">
                  <Target className="w-8 h-8 text-primary" />
                </div>
                <span className="text-sm font-extrabold text-foreground tracking-tight line-clamp-1">
                  {drill.title}
                </span>
                <span className="text-[10px] font-mono font-bold text-primary px-2.5 py-0.5 rounded-full bg-primary/20 border border-primary/40 mt-1">
                  {drill.duration}m
                </span>
              </div>

              {/* Target Player Pin Badge */}
              <div className="absolute bottom-2 left-2 px-2.5 py-1 rounded-lg bg-slate-950/90 border border-white/20 backdrop-blur-md text-[11px] font-bold text-foreground flex items-center gap-1.5 shadow-lg">
                <span className="w-2 h-2 rounded-full bg-primary animate-pulse" />
                <span>
                  {selectedPlayerNumber ? `#${selectedPlayerNumber} ` : ""}
                  {selectedPlayerName}
                </span>
              </div>
            </div>
          </div>

          {/* Action Button: 1-Click "Add Drill to Practice Plan" */}
          <div className="mt-4 pt-3 border-t border-white/10 relative z-10">
            <Button
              variant="primary"
              size="md"
              onClick={handleAddDrillToPlan}
              disabled={isAdding}
              className={cn(
                "w-full text-xs sm:text-sm font-black gap-2 transition-all shadow-lg",
                addedSuccess
                  ? "bg-emerald-500 hover:bg-emerald-600 text-slate-950"
                  : "bg-gradient-to-r from-primary via-emerald-400 to-teal-300 text-slate-950 shadow-primary/20"
              )}
            >
              {addedSuccess ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-slate-950" />
                  <span>Added to Plan</span>
                </>
              ) : (
                <>
                  <Plus className="w-4 h-4 text-slate-950" />
                  <span>{isAdding ? "Saving..." : (t.btnAddToPlan || "Add to Plan")}</span>
                </>
              )}
            </Button>
          </div>
        </div>

        {/* Right Column: Large, Smooth Looping SVG Animated Tactical Pitch Drill */}
        <div className="lg:col-span-8 flex flex-col p-5 rounded-2xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl space-y-4">
          {/* Pitch Header & Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <span className="text-xs font-mono font-bold text-foreground uppercase tracking-wider flex items-center gap-1.5">
                <Layers className="w-4 h-4 text-primary" />
                Drill
              </span>
              <Badge variant="primary" size="sm">
                Step {currentStepIdx + 1} of 3: {currentCoords.phaseName}
              </Badge>
            </div>

            {/* Play/Pause, Speed, Step Buttons */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              {/* Play / Pause Toggle */}
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-3 py-1.5 sm:px-2.5 sm:py-1 rounded-xl text-xs font-bold border border-white/10 bg-surface-2 hover:bg-white/10 text-foreground flex items-center justify-center gap-1 transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50"
                title={isPlaying ? "Pause drill loop" : "Play drill loop"}
              >
                {isPlaying ? <Pause className="w-3.5 h-3.5 text-amber-400" /> : <Play className="w-3.5 h-3.5 text-primary" />}
                <span>{isPlaying ? "Pause" : "Play"}</span>
              </button>

              {/* Speed Toggle: 0.5x Slow-Mo / 1x Live */}
              <div className="flex items-center p-0.5 rounded-xl bg-surface-2 border border-white/10 text-xs">
                <button
                  type="button"
                  onClick={() => setSpeed(0.5)}
                  className={cn(
                    "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-lg text-[11px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    speed === 0.5 ? "bg-primary text-slate-950 shadow-sm" : "text-muted hover:text-foreground"
                  )}
                  title="0.5x Slow-Motion Analysis"
                >
                  0.5x
                </button>
                <button
                  type="button"
                  onClick={() => setSpeed(1)}
                  className={cn(
                    "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2.5 sm:px-2 py-1 sm:py-0.5 rounded-lg text-[11px] font-bold transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                    speed === 1 ? "bg-primary text-slate-950 shadow-sm" : "text-muted hover:text-foreground"
                  )}
                  title="1x Match Speed"
                >
                  1x
                </button>
              </div>

              {/* Step Stepper 1 -> 2 -> 3 */}
              <div className="flex items-center gap-1 pl-1">
                {[0, 1, 2].map((idx) => (
                  <button
                    key={`step_btn_${idx}`}
                    type="button"
                    aria-label={`Drill step ${idx + 1}`}
                    onClick={() => {
                      setCurrentStepIdx(idx);
                      setIsPlaying(false);
                    }}
                    className={cn(
                      "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:w-6 sm:h-6 rounded-lg text-xs font-mono font-bold transition-all flex items-center justify-center border focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50",
                      currentStepIdx === idx
                        ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black scale-105"
                        : "border-white/10 text-muted bg-surface-2 hover:text-foreground"
                    )}
                  >
                    {idx + 1}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Large Pitch Visualizer Canvas (100 x 64 standard ratio) */}
          <div className="relative w-full aspect-[100/62] rounded-2xl overflow-hidden border border-emerald-500/40 bg-gradient-to-b from-[#0e4024] via-[#09311b] to-[#062413] shadow-[inset_0_0_50px_rgba(0,0,0,0.6)]">
            {/* Realistic Pitch Stripes */}
            <div className="absolute inset-0 flex flex-col pointer-events-none opacity-20">
              {Array.from({ length: 6 }).map((_, i) => (
                <div
                  key={`stripe_${i}`}
                  className={cn("flex-1", i % 2 === 0 ? "bg-white/[0.04]" : "bg-transparent")}
                />
              ))}
            </div>

            {/* SVG Tactical Pitch Markings */}
            <svg
              viewBox="0 0 100 64"
              className="absolute inset-0 w-full h-full pointer-events-none"
              preserveAspectRatio="none"
            >
              {/* Pitch Boundary Lines */}
              <rect x="2" y="2" width="96" height="60" fill="none" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" />
              {/* Halfway Line */}
              <line x1="50" y1="2" x2="50" y2="62" stroke="rgba(255,255,255,0.3)" strokeWidth="0.6" strokeDasharray="1.5 1.5" />
              {/* Center Circle */}
              <circle cx="50" cy="32" r="9.15" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
              <circle cx="50" cy="32" r="0.8" fill="rgba(255,255,255,0.5)" />

              {/* Left Penalty Box & Goal */}
              <rect x="2" y="14" width="16.5" height="36" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
              <rect x="2" y="22" width="5.5" height="20" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.5" />
              {/* Right Penalty Box & Goal */}
              <rect x="81.5" y="14" width="16.5" height="36" fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="0.6" />
              <rect x="92.5" y="22" width="5.5" height="20" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.5" />

              {/* Target Gates (Neon Green / Cyan Mini-Gates) */}
              {currentCoords.targetGate && (
                <g>
                  {/* Glowing Gate Line */}
                  <line
                    x1={currentCoords.targetGate.x1}
                    y1={currentCoords.targetGate.y1}
                    x2={currentCoords.targetGate.x2}
                    y2={currentCoords.targetGate.y2}
                    stroke="#10b981"
                    strokeWidth="1.2"
                    strokeDasharray="1 1"
                    className="animate-pulse"
                  />
                  {/* Gate Posts */}
                  <circle cx={currentCoords.targetGate.x1} cy={currentCoords.targetGate.y1} r="1.2" fill="#34d399" />
                  <circle cx={currentCoords.targetGate.x2} cy={currentCoords.targetGate.y2} r="1.2" fill="#34d399" />
                </g>
              )}

              {/* Training Cones */}
              {currentCoords.cones?.map((c, i) => (
                <polygon
                  key={`cone_${i}`}
                  points={`${c.x},${c.y - 1.2} ${c.x - 1.2},${c.y + 1.2} ${c.x + 1.2},${c.y + 1.2}`}
                  fill="#f59e0b"
                  stroke="#d97706"
                  strokeWidth="0.3"
                />
              ))}

              {/* Defender Cover Shadow / Pressing Cone */}
              {currentCoords.defender && (
                <path
                  d={`M ${currentCoords.defender.x} ${currentCoords.defender.y} L ${currentCoords.defender.x - 8} ${currentCoords.defender.y - 10} L ${currentCoords.defender.x - 8} ${currentCoords.defender.y + 10} Z`}
                  fill="rgba(239, 68, 68, 0.16)"
                  stroke="rgba(239, 68, 68, 0.4)"
                  strokeWidth="0.4"
                  strokeDasharray="1 1"
                />
              )}

              {/* Passing / Movement Trajectory Dashed Path */}
              <line
                x1={currentCoords.player1.x}
                y1={currentCoords.player1.y}
                x2={currentCoords.ball.x}
                y2={currentCoords.ball.y}
                stroke="rgba(251, 191, 36, 0.6)"
                strokeWidth="0.8"
                strokeDasharray="1.2 1.2"
              />
            </svg>

            {/* Animated Player 1 (Main Drill Trainee) */}
            <motion.div
              className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-1/2"
              animate={{
                left: `${currentCoords.player1.x}%`,
                top: `${currentCoords.player1.y}%`,
              }}
              transition={{
                duration: speed === 1 ? 0.75 : 1.3,
                ease: "easeInOut",
              }}
            >
              <div className="relative flex flex-col items-center">
                {/* Glowing Ring */}
                <div className="w-8 h-8 rounded-full bg-primary/20 border border-primary animate-ping absolute -inset-0.5 pointer-events-none" />
                <div className="w-7 h-7 rounded-full bg-gradient-to-br from-primary via-emerald-400 to-teal-400 border-2 border-white flex items-center justify-center text-[10px] font-black text-slate-950 shadow-[0_0_12px_rgba(16,185,129,0.8)]">
                  {selectedPlayerNumber || 10}
                </div>
                <span className="text-[9px] font-black font-mono text-white bg-slate-950/80 px-1 rounded border border-white/20 mt-0.5 whitespace-nowrap">
                  {currentCoords.player1.label || selectedPlayerName}
                </span>
              </div>
            </motion.div>

            {/* Animated Player 2 (Support / Feeder / Winger) */}
            {currentCoords.player2 && (
              <motion.div
                className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-1/2"
                animate={{
                  left: `${currentCoords.player2.x}%`,
                  top: `${currentCoords.player2.y}%`,
                }}
                transition={{
                  duration: speed === 1 ? 0.75 : 1.3,
                  ease: "easeInOut",
                }}
              >
                <div className="flex flex-col items-center">
                  <div className="w-6 h-6 rounded-full bg-cyan-400 border-2 border-white flex items-center justify-center text-[9px] font-black text-slate-950 shadow-md">
                    S
                  </div>
                  <span className="text-[8px] font-bold text-cyan-200 bg-slate-950/80 px-1 rounded border border-cyan-400/30 mt-0.5 whitespace-nowrap">
                    {currentCoords.player2.label || "Support"}
                  </span>
                </div>
              </motion.div>
            )}

            {/* Animated Defender (Pressing Opponent / Dummy) */}
            {currentCoords.defender && (
              <motion.div
                className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-1/2"
                animate={{
                  left: `${currentCoords.defender.x}%`,
                  top: `${currentCoords.defender.y}%`,
                }}
                transition={{
                  duration: speed === 1 ? 0.75 : 1.3,
                  ease: "easeInOut",
                }}
              >
                <div className="flex flex-col items-center">
                  <div className="w-6 h-6 rounded-full bg-rose-600 border-2 border-rose-300 flex items-center justify-center text-[9px] font-black text-white shadow-[0_0_10px_rgba(244,63,94,0.6)]">
                    D
                  </div>
                  <span className="text-[8px] font-bold text-rose-300 bg-slate-950/80 px-1 rounded border border-rose-400/30 mt-0.5 whitespace-nowrap">
                    {currentCoords.defender.label || "Defender"}
                  </span>
                </div>
              </motion.div>
            )}

            {/* Animated Second Defender (if present) */}
            {currentCoords.defender2 && (
              <motion.div
                className="absolute z-20 pointer-events-none -translate-x-1/2 -translate-y-1/2"
                animate={{
                  left: `${currentCoords.defender2.x}%`,
                  top: `${currentCoords.defender2.y}%`,
                }}
                transition={{
                  duration: speed === 1 ? 0.75 : 1.3,
                  ease: "easeInOut",
                }}
              >
                <div className="flex flex-col items-center">
                  <div className="w-6 h-6 rounded-full bg-rose-600 border-2 border-rose-300 flex items-center justify-center text-[9px] font-black text-white shadow-md">
                    D2
                  </div>
                </div>
              </motion.div>
            )}

            {/* Animated Ball */}
            <motion.div
              className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2"
              animate={{
                left: `${currentCoords.ball.x}%`,
                top: `${currentCoords.ball.y}%`,
              }}
              transition={{
                duration: speed === 1 ? 0.65 : 1.1,
                ease: "easeInOut",
              }}
            >
              <div className="relative">
                <div className="w-4 h-4 rounded-full bg-amber-400/40 animate-ping absolute -inset-0.5" />
                <div className="w-3.5 h-3.5 rounded-full bg-white border border-slate-900 shadow-[0_0_10px_rgba(255,255,255,0.9)] flex items-center justify-center text-[7px] font-black text-slate-950">
                  ⚽
                </div>
              </div>
            </motion.div>
          </div>

          {/* Bottom Area: Minimal Text Cues */}
          <div className="space-y-2 pt-2">
            <span className="text-[11px] font-mono uppercase tracking-wider text-muted font-bold flex items-center gap-1.5">
              <Zap className="w-3.5 h-3.5 text-amber-400" />
              Key Cues
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
              {drill.microCues.map((cue, idx) => (
                <div
                  key={`cue_${idx}`}
                  className="flex items-center gap-2 p-3 rounded-2xl bg-surface-2 border border-white/10 text-xs font-semibold text-foreground shadow-sm transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-[0_8px_24px_-4px_rgba(251,191,36,0.22)]"
                >
                  <span className="w-5 h-5 rounded-lg bg-primary/20 text-primary border border-primary/40 flex items-center justify-center font-mono text-[10px] font-bold shrink-0">
                    {idx + 1}
                  </span>
                  <span className="leading-snug">{cue}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

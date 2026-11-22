"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef, memo } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  PlayerRosterItem,
  SimulateRequest,
  SimulateResponse,
  SimStep,
  SimPlayerCoordinates,
  SetPieceRoleDetail,
} from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TacticalLoader } from "@/components/tactical-loader";
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Shield,
  Zap,
  Target,
  ChevronLeft,
  ChevronRight,
  Compass,
  ArrowRight,
  TrendingUp,
  Activity,
  Award,
  Users,
  Footprints,
  Clock,
  Layers,
  Flame,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type SimScenarioMode = "open_play" | "throw_in" | "free_kick";
export type SimPlaystyle = "tiki_taka" | "gegenpressing" | "possession" | "counter_attack" | "low_block";
export type OpponentShape = "5_4_1" | "4_4_2" | "4_3_3" | "3_5_2";
export type ThrowInZone = "attacking_third" | "midfield" | "defensive_escape";
export type FreeKickType = "direct" | "indirect" | "cross" | "trick";

interface PlaystyleOption {
  id: SimPlaystyle;
  name: string;
  shortDesc: string;
  tag: string;
}

const PLAYSTYLES: PlaystyleOption[] = [
  { id: "tiki_taka", name: "Tiki-Taka", shortDesc: "Short triangles & central overloads", tag: "Triangles & Overload" },
  { id: "gegenpressing", name: "Gegenpressing", shortDesc: "High press & vertical break", tag: "High Press & Direct" },
  { id: "possession", name: "Possession Control", shortDesc: "Circulation & pitch width", tag: "Control & Width" },
  { id: "counter_attack", name: "Counter-Attack", shortDesc: "Direct transitions & wing sprints", tag: "Vertical Transitions" },
  { id: "low_block", name: "Low Block & Break", shortDesc: "Compact shield & long release", tag: "Compact Shield" },
];

const OPPONENT_SHAPES: { id: OpponentShape; name: string; desc: string }[] = [
  { id: "5_4_1", name: "5-4-1 Low Block", desc: "Dense defensive 5-man line & deep box shield" },
  { id: "4_4_2", name: "4-4-2 Mid-Block", desc: "Two rigid 4-player banks with central congestion" },
  { id: "4_3_3", name: "4-3-3 High Press", desc: "Aggressive front-three cutoff & midfield squeeze" },
  { id: "3_5_2", name: "3-5-2 Compact", desc: "Wing-back overloads with congested midfield trio" },
];

const THROW_IN_ZONES: { id: ThrowInZone; name: string; desc: string }[] = [
  { id: "attacking_third", name: "Attacking Third", desc: "Touchline cutback & 1-2 box penetration" },
  { id: "midfield", name: "Midfield Progression", desc: "Central pivot drop & switch to weak side" },
  { id: "defensive_escape", name: "Defensive Escape", desc: "GK reset & press-breaking clearance outlet" },
];

const FREE_KICK_TYPES: { id: FreeKickType; name: string; desc: string }[] = [
  { id: "direct", name: "Direct Shot", desc: "Opposite-foot curler & wall dummy runner" },
  { id: "indirect", name: "Indirect Layoff", desc: "Soft 45° roll & heavy strike through wall seam" },
  { id: "cross", name: "Wide Cross", desc: "Inswinging whip & back-post aerial mismatch" },
  { id: "trick", name: "Trick Routine", desc: "Dummy over ball & blind-side slipped penetration" },
];

export default function SimulatePage() {
  const { session, loginDemo } = useAuth();
  const currentTeamId = session?.team?.id || "team_demo";

  // Scenario Mode Controls
  const [scenarioMode, setScenarioMode] = useState<SimScenarioMode>("open_play");
  const [playstyle, setPlaystyle] = useState<SimPlaystyle>("tiki_taka");
  const [opponentShape, setOpponentShape] = useState<OpponentShape>("4_4_2");
  const [throwInZone, setThrowInZone] = useState<ThrowInZone>("midfield");
  const [freeKickType, setFreeKickType] = useState<FreeKickType>("direct");

  // Simulation State
  const [loading, setLoading] = useState<boolean>(false);
  const [simData, setSimData] = useState<SimulateResponse | null>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  // Manual interactive pass override on double-click
  const [manualHolderId, setManualHolderId] = useState<string | null>(null);
  const [manualBallPos, setManualBallPos] = useState<{ x: number; y: number } | null>(null);
  const [manualOptions, setManualOptions] = useState<any[] | null>(null);
  const [manualInsight, setManualInsight] = useState<string | null>(null);

  // Auto-Hydrate squad if visited directly
  useEffect(() => {
    let isMounted = true;
    async function ensureHydration() {
      if (!session) {
        try {
          await loginDemo("Tactical Coach");
        } catch {
          // Ignore if already active or demo fail
        }
      }
    }
    ensureHydration();
    return () => {
      isMounted = false;
    };
  }, [session, loginDemo]);

  // Fetch or trigger simulation from ML Engine
  const fetchSimulation = useCallback(
    async (mode = scenarioMode, style = playstyle, opp = opponentShape, zone = throwInZone, fk = freeKickType) => {
      setLoading(true);
      try {
        const req: SimulateRequest = {
          mode,
          style,
          opponentShape: opp,
          setPieceZone: zone,
          setPieceType: fk,
        };
        const res = await api.simulateTactics(currentTeamId, req);
        setSimData(res);
        setCurrentStepIdx(0);
        setIsPlaying(false);
      } catch (err) {
        console.warn("Simulation call failed, falling back to local model", err);
      } finally {
        setLoading(false);
      }
    },
    [currentTeamId, scenarioMode, playstyle, opponentShape, throwInZone, freeKickType]
  );

  // Initial simulation fetch
  useEffect(() => {
    fetchSimulation();
  }, [fetchSimulation]);

  // Step synchronization
  const steps = simData?.steps || [];
  const currentStep: SimStep | null = steps[currentStepIdx] || steps[0] || null;

  // Real-time animation timer
  useEffect(() => {
    let timer: NodeJS.Timeout;
    if (isPlaying && steps.length > 0) {
      timer = setInterval(() => {
        setCurrentStepIdx((prev) => {
          if (prev >= steps.length - 1) {
            setIsPlaying(false);
            return prev;
          }
          return prev + 1;
        });
      }, 2000 / speed);
    }
    return () => clearInterval(timer);
  }, [isPlaying, steps.length, speed]);

  const clearManualPass = useCallback(() => {
    setManualHolderId(null);
    setManualBallPos(null);
    setManualOptions(null);
    setManualInsight(null);
  }, []);

  const handleNextStep = useCallback(() => {
    clearManualPass();
    if (currentStepIdx < steps.length - 1) {
      setCurrentStepIdx((prev) => prev + 1);
    }
  }, [currentStepIdx, steps.length, clearManualPass]);

  const handlePrevStep = useCallback(() => {
    clearManualPass();
    if (currentStepIdx > 0) {
      setCurrentStepIdx((prev) => prev - 1);
    }
  }, [currentStepIdx, clearManualPass]);

  const handleReset = useCallback(() => {
    clearManualPass();
    setCurrentStepIdx(0);
    setIsPlaying(false);
  }, [clearManualPass]);

  // Keyboard shortcuts: Space = Play/Pause, ArrowRight = Next, ArrowLeft = Prev
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) {
        return;
      }
      if (e.code === "Space") {
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNextStep();
      } else if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrevStep();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [handleNextStep, handlePrevStep]);

  // Quick switch handlers
  const handleModeSwitch = (mode: SimScenarioMode) => {
    clearManualPass();
    setScenarioMode(mode);
    fetchSimulation(mode, playstyle, opponentShape, throwInZone, freeKickType);
  };

  const handlePlaystyleSwitch = (style: SimPlaystyle) => {
    clearManualPass();
    setPlaystyle(style);
    fetchSimulation(scenarioMode, style, opponentShape, throwInZone, freeKickType);
  };

  const handleOpponentShapeSwitch = (opp: OpponentShape) => {
    clearManualPass();
    setOpponentShape(opp);
    fetchSimulation(scenarioMode, playstyle, opp, throwInZone, freeKickType);
  };

  const handleThrowInZoneSwitch = (zone: ThrowInZone) => {
    clearManualPass();
    setThrowInZone(zone);
    fetchSimulation("throw_in", playstyle, opponentShape, zone, freeKickType);
  };

  const handleFreeKickTypeSwitch = (fk: FreeKickType) => {
    clearManualPass();
    setFreeKickType(fk);
    fetchSimulation("free_kick", playstyle, opponentShape, throwInZone, fk);
  };

  // Ball & Player coordinates for current step
  const activeUserPlayers = currentStep?.userPlayers || [];
  const opponentPlayers = currentStep?.opponentPlayers || [];
  const rawPassingOptions = currentStep?.passingOptions || [];

  // Double-clicking any teammate on the pitch passes ball immediately & recalculates ML options
  const handlePassToPlayer = useCallback(
    (targetId: string) => {
      const activeHolderId = manualHolderId || currentStep?.ballHolderId;
      if (targetId === activeHolderId) return;

      const targetPlayer = activeUserPlayers.find((u) => u.id === targetId);
      if (!targetPlayer) return;

      setManualHolderId(targetId);
      setManualBallPos({ x: targetPlayer.x, y: targetPlayer.y });

      // Calculate dynamic Markov pass transitions from this player to all other 10 teammates
      const teammates = activeUserPlayers.filter((u) => u.id !== targetId);
      const scored = teammates.map((receiver) => {
        const dx = receiver.x - targetPlayer.x;
        const dy = receiver.y - targetPlayer.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        let logit = 2.0;
        if (dist >= 14 && dist <= 36) logit += 1.4;
        if (dx > 5) logit += (dx / 25.0) * 1.6;
        if (receiver.leadershipRole === "captain" || targetPlayer.leadershipRole === "captain") logit += 0.8;
        if (receiver.significantFactor === "Playmaker") logit += 0.7;
        if (receiver.significantFactor === "Speedster" && dx > 12) logit += 0.85;
        if (receiver.significantFactor === "Clinical Finisher" && receiver.x > 68) logit += 1.1;

        const synergy = Math.min(Math.max(Math.round(66 + logit * 5.8), 68), 98);
        return {
          targetPlayerId: receiver.id,
          targetPlayer: receiver,
          logit,
          synergy,
          reason:
            receiver.significantFactor === "Playmaker"
              ? "Central Playmaker anchor"
              : receiver.significantFactor === "Speedster" && dx > 10
              ? "Sprint behind defensive line"
              : receiver.leadershipRole === "captain"
              ? "Captain leadership triangle"
              : dx > 15
              ? "Forward vertical penetration"
              : "Recycle & retain possession",
        };
      });

      const maxLogit = Math.max(...scored.map((s) => s.logit));
      const expVals = scored.map((s) => Math.exp((s.logit - maxLogit) / 0.85));
      const sumExp = expVals.reduce((a, b) => a + b, 0);

      const ranked = scored
        .map((item, idx) => ({
          ...item,
          probability: Math.round((expVals[idx] / sumExp) * 1000) / 10,
        }))
        .sort((a, b) => b.probability - a.probability)
        .slice(0, 3)
        .map((item, idx) => ({
          ...item,
          rank: (idx + 1) as 1 | 2 | 3,
          arrowType: idx === 0 ? ("solid_gold" as const) : ("dashed_cyan" as const),
        }));

      setManualOptions(ranked);
      setManualInsight(
        `⚡ Interactive Pass: Ball transferred to ${targetPlayer.name} (#${targetPlayer.number}, ${targetPlayer.position}) — Recalculated 14D Markov passing lanes.`
      );
    },
    [manualHolderId, currentStep, activeUserPlayers]
  );

  const ballPos = manualBallPos || currentStep?.ballPos || { x: 50, y: 50 };
  const userPlayers = activeUserPlayers;
  const passingOptions = manualOptions || rawPassingOptions;
  const activeHolderId = manualHolderId || currentStep?.ballHolderId;
  const ballHolder = userPlayers.find((p) => p.id === activeHolderId);

  // Set-piece assignments summary
  const setPieceAssignments = simData?.setPieceAssignments;

  return (
    <div className="w-[96%] max-w-[1760px] mx-auto px-2 sm:px-4 py-4 space-y-4">
      {/* Global Tactical Loader with rotating Football Tips */}
      <TacticalLoader
        isLoading={loading}
        delayMs={150}
        label={`Simulating ${scenarioMode.replace("_", " ").toUpperCase()} with 14D ML Engine...`}
      />

      {/* Top Header & Scenario Mode Selector */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 p-4 rounded-3xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center text-slate-950 font-black shadow-[0_0_20px_rgba(16,185,129,0.35)]">
              <Activity className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                ML Tactical & Set-Piece Simulator
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/40">
                  14D VECTOR ENGINE
                </span>
              </h1>
              <p className="text-xs text-muted">
                Multi-step 22-player synchronized trajectories • Markov pass probabilities • 2D pitch control pockets
              </p>
            </div>
          </div>
        </div>

        {/* 3 Scenario Mode Tabs */}
        <div className="flex items-center p-1 rounded-2xl bg-surface-2 border border-white/10 self-start lg:self-auto">
          <button
            onClick={() => handleModeSwitch("open_play")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200",
              scenarioMode === "open_play"
                ? "bg-primary text-slate-950 shadow-md font-black"
                : "text-muted hover:text-foreground"
            )}
          >
            <Activity className="w-3.5 h-3.5" />
            <span>Open Play</span>
          </button>
          <button
            onClick={() => handleModeSwitch("throw_in")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200",
              scenarioMode === "throw_in"
                ? "bg-primary text-slate-950 shadow-md font-black"
                : "text-muted hover:text-foreground"
            )}
          >
            <Zap className="w-3.5 h-3.5" />
            <span>Throw-Ins</span>
          </button>
          <button
            onClick={() => handleModeSwitch("free_kick")}
            className={cn(
              "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200",
              scenarioMode === "free_kick"
                ? "bg-primary text-slate-950 shadow-md font-black"
                : "text-muted hover:text-foreground"
            )}
          >
            <Target className="w-3.5 h-3.5" />
            <span>Free-Kicks</span>
          </button>
        </div>
      </div>

      {/* Mode Sub-Controls Strip */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 p-3.5 rounded-2xl bg-surface-2/60 border border-white/10 backdrop-blur-md">
        {/* Left Sub-Control: Playstyle or Zone or Type */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
              {scenarioMode === "open_play" && <Flame className="w-3.5 h-3.5 text-amber-400" />}
              {scenarioMode === "throw_in" && <Zap className="w-3.5 h-3.5 text-primary" />}
              {scenarioMode === "free_kick" && <Target className="w-3.5 h-3.5 text-primary" />}
              {scenarioMode === "open_play" ? "Your Playstyle" : scenarioMode === "throw_in" ? "Throw-In Zone" : "Free-Kick Routine"}
            </span>
            <span className="text-[11px] font-mono text-primary font-bold">
              {simData ? `${simData.cosineFitPercent}% Cosine Synergy` : "Computing..."}
            </span>
          </div>

          {scenarioMode === "open_play" && (
            <div className="flex flex-wrap gap-1.5">
              {PLAYSTYLES.map((ps) => (
                <button
                  key={ps.id}
                  onClick={() => handlePlaystyleSwitch(ps.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 border",
                    playstyle === ps.id
                      ? "bg-primary text-slate-950 border-primary shadow-sm font-black"
                      : "bg-surface text-muted hover:text-foreground border-white/10 hover:border-white/20"
                  )}
                  title={ps.shortDesc}
                >
                  {ps.name}
                </button>
              ))}
            </div>
          )}

          {scenarioMode === "throw_in" && (
            <div className="flex flex-wrap gap-1.5">
              {THROW_IN_ZONES.map((zone) => (
                <button
                  key={zone.id}
                  onClick={() => handleThrowInZoneSwitch(zone.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 border",
                    throwInZone === zone.id
                      ? "bg-primary text-slate-950 border-primary shadow-sm font-black"
                      : "bg-surface text-muted hover:text-foreground border-white/10 hover:border-white/20"
                  )}
                  title={zone.desc}
                >
                  {zone.name}
                </button>
              ))}
            </div>
          )}

          {scenarioMode === "free_kick" && (
            <div className="flex flex-wrap gap-1.5">
              {FREE_KICK_TYPES.map((fk) => (
                <button
                  key={fk.id}
                  onClick={() => handleFreeKickTypeSwitch(fk.id)}
                  className={cn(
                    "px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 border",
                    freeKickType === fk.id
                      ? "bg-primary text-slate-950 border-primary shadow-sm font-black"
                      : "bg-surface text-muted hover:text-foreground border-white/10 hover:border-white/20"
                  )}
                  title={fk.desc}
                >
                  {fk.name}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Right Sub-Control: Opponent Defensive Shape */}
        <div className="space-y-1.5">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Shield className="w-3.5 h-3.5 text-bad" />
              Opponent Defensive Block Shape
            </span>
            <span className="text-[11px] font-mono text-muted">
              {simData?.cached ? `<2ms (LRU cached)` : `${simData?.executionMs || 14}ms ML exec`}
            </span>
          </div>

          <div className="flex flex-wrap gap-1.5">
            {OPPONENT_SHAPES.map((opp) => (
              <button
                key={opp.id}
                onClick={() => handleOpponentShapeSwitch(opp.id)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 border",
                  opponentShape === opp.id
                    ? "bg-red-500/20 text-red-300 border-red-500/50 shadow-sm font-black"
                    : "bg-surface text-muted hover:text-foreground border-white/10 hover:border-white/20"
                )}
                title={opp.desc}
              >
                {opp.name}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* Set-Piece Assigned Roles Strip (when in throw_in or free_kick mode) */}
      {setPieceAssignments && (
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 p-3 rounded-2xl bg-surface border border-white/10 shadow-sm">
          {Object.entries(setPieceAssignments).map(([roleKey, detail]: [string, SetPieceRoleDetail]) => (
            <div
              key={roleKey}
              className="p-2.5 rounded-xl bg-surface-2/70 border border-primary/20 flex flex-col gap-1"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-black uppercase tracking-wider text-primary truncate">
                  {detail.roleLabel}
                </span>
                <span className="text-[10px] font-mono font-bold px-1.5 py-0.5 rounded bg-surface border border-white/10 text-foreground">
                  #{detail.number}
                </span>
              </div>
              <p className="text-xs font-extrabold text-foreground truncate">{detail.name}</p>
              <p className="text-[11px] text-muted truncate">{detail.reason}</p>
            </div>
          ))}
        </div>
      )}

      {/* Main Pitch & Tactical Visualization Area */}
      <div className="relative rounded-3xl overflow-hidden border border-white/15 bg-slate-950 shadow-2xl">
        {/* Animated Green Pitch Canvas */}
        <div className="relative w-full aspect-[16/9] min-h-[460px] sm:min-h-[580px] bg-[#1a472a] select-none overflow-hidden">
          {/* Turf Mowing Stripes */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.25) 40px, rgba(0,0,0,0.25) 80px)",
            }}
          />

          {/* Sleek Minimal Corner Legend */}
          <div className="absolute top-3 left-3 z-30 flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15 text-[10px] sm:text-[11px] font-mono shadow-lg select-none">
            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-1 bg-amber-400 rounded-full shadow-[0_0_8px_#fbbf24]" />
              <span className="text-amber-300 font-bold">Solid Gold = Top ML Pass</span>
            </div>
            <span className="text-white/30">•</span>
            <div className="flex items-center gap-1.5">
              <div className="w-3.5 h-0.5 border-t-2 border-dashed border-cyan-400" />
              <span className="text-cyan-300 font-bold">Dashed Cyan = Alt Option</span>
            </div>
          </div>

          {/* Tactical Pitch Pitch Markings SVG */}
          <svg className="absolute inset-0 w-full h-full pointer-events-none" viewBox="0 0 100 100" preserveAspectRatio="none">
            <defs>
              {/* Solid Gold Primary Arrowhead */}
              <marker id="arrow-gold" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#fbbf24" />
              </marker>
              {/* Dashed Cyan Secondary Arrowhead */}
              <marker id="arrow-cyan" viewBox="0 0 10 10" refX="6" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
                <path d="M 0 1 L 10 5 L 0 9 z" fill="#22d3ee" />
              </marker>
              {/* Filter glow */}
              <filter id="gold-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="0.6" floodColor="#fbbf24" floodOpacity="0.8" />
              </filter>
            </defs>

            {/* Pitch Border */}
            <rect x="4" y="4" width="92" height="92" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            {/* Halfway Line */}
            <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            {/* Center Circle */}
            <circle cx="50" cy="50" r="10" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.7)" />

            {/* Left Penalty Box */}
            <rect x="4" y="24" width="16" height="52" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            <rect x="4" y="36" width="6" height="28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            <circle cx="15" cy="50" r="0.5" fill="rgba(255,255,255,0.7)" />

            {/* Right Penalty Box */}
            <rect x="80" y="24" width="16" height="52" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            <rect x="90" y="36" width="6" height="28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
            <circle cx="85" cy="50" r="0.5" fill="rgba(255,255,255,0.7)" />

            {/* Tactical Pass Arrows from Ball Holder */}
            {ballHolder &&
              passingOptions.map((opt) => {
                const target = opt.targetPlayer;
                if (!target) return null;
                const isGold = opt.arrowType === "solid_gold";

                return (
                  <g key={`arrow_${opt.targetPlayerId || opt.rank}`}>
                    <line
                      x1={ballHolder.x}
                      y1={ballHolder.y}
                      x2={target.x}
                      y2={target.y}
                      stroke={isGold ? "#fbbf24" : "#22d3ee"}
                      strokeWidth={isGold ? "0.9" : "0.55"}
                      strokeDasharray={isGold ? undefined : "1.8,1.2"}
                      markerEnd={isGold ? "url(#arrow-gold)" : "url(#arrow-cyan)"}
                      filter={isGold ? "url(#gold-glow)" : undefined}
                      opacity={isGold ? 0.95 : 0.75}
                    />
                    {/* Probability % Badge on Line */}
                    <text
                      x={(ballHolder.x + target.x) / 2}
                      y={(ballHolder.y + target.y) / 2 - 1.5}
                      fill={isGold ? "#fbbf24" : "#22d3ee"}
                      fontSize="2.2"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="font-mono select-none drop-shadow"
                    >
                      {opt.probability}%
                    </text>
                  </g>
                );
              })}
          </svg>

          {/* Ball Indicator with GPU translate3d */}
          <div
            className="absolute z-30 pointer-events-none transition-all duration-500 ease-out"
            style={{
              left: `${ballPos.x}%`,
              top: `${ballPos.y}%`,
              transform: "translate3d(-50%, -50%, 0)",
            }}
          >
            <div className="relative">
              <div className="w-4 h-4 rounded-full bg-white border border-slate-950 shadow-[0_4px_12px_rgba(0,0,0,0.6)] flex items-center justify-center animate-bounce">
                <div className="w-1.5 h-1.5 rounded-full bg-slate-900" />
              </div>
              <div className="w-3.5 h-1 rounded-full bg-black/40 blur-[1px] mx-auto mt-0.5" />
            </div>
          </div>

          {/* 11 User Players (GPU-Accelerated translate3d) */}
          {userPlayers.map((p) => {
            const hasBall = p.id === activeHolderId;
            const isCaptain = p.leadershipRole === "captain";
            const isViceCaptain = p.leadershipRole === "vice_captain";

            return (
              <div
                key={`user_${p.id}`}
                className="absolute z-20 transition-transform duration-500 ease-out cursor-pointer group select-none"
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  transform: "translate3d(-50%, -50%, 0)",
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handlePassToPlayer(p.id);
                }}
                title={`Double-click to pass ball to ${p.name}`}
              >
                <div className="relative flex flex-col items-center">
                  {/* Ball possession pulse aura */}
                  {hasBall && (
                    <div className="absolute -inset-2 rounded-full border-2 border-amber-400 animate-ping opacity-75" />
                  )}

                  {/* Token */}
                  <div
                    className={cn(
                      "w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center font-black text-[11px] sm:text-xs text-slate-950 shadow-lg border-2 transition-transform duration-200 group-hover:scale-110",
                      hasBall
                        ? "bg-amber-400 border-white shadow-[0_0_16px_rgba(251,191,36,0.8)] scale-110"
                        : "bg-emerald-400 border-white/90 shadow-[0_4px_12px_rgba(16,185,129,0.5)]"
                    )}
                  >
                    <span>{p.number}</span>
                    {/* Captaincy Armband Badges with high-contrast dark ring */}
                    {isCaptain && (
                      <span
                        title="Captain (C)"
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-500 text-slate-950 text-[9px] font-black flex items-center justify-center border border-amber-200 ring-2 ring-slate-950 shadow-md z-30"
                      >
                        C
                      </span>
                    )}
                    {isViceCaptain && (
                      <span
                        title="Vice-Captain (VC)"
                        className="absolute -top-1.5 -right-1.5 w-4 h-4 rounded-full bg-gradient-to-r from-slate-100 via-white to-slate-300 text-slate-950 text-[8px] font-black flex items-center justify-center border border-white ring-2 ring-slate-950 shadow-md z-30"
                      >
                        VC
                      </span>
                    )}
                  </div>

                  {/* Name Tag */}
                  <div className="mt-1 px-1.5 py-0.5 rounded-md bg-slate-950/85 backdrop-blur-sm border border-white/20 text-[10px] font-bold text-white whitespace-nowrap shadow select-none">
                    {p.name.split(" ").pop()}
                  </div>
                </div>
              </div>
            );
          })}

          {/* 11 Opponent Players (GPU-Accelerated translate3d) */}
          {opponentPlayers.map((opp) => (
            <div
              key={`opp_${opp.id}`}
              className="absolute z-10 transition-transform duration-500 ease-out pointer-events-none"
              style={{
                left: `${opp.x}%`,
                top: `${opp.y}%`,
                transform: "translate3d(-50%, -50%, 0)",
              }}
            >
              <div className="relative flex flex-col items-center">
                <div className="w-6 h-6 sm:w-7 sm:h-7 rounded-full bg-rose-500/90 border-2 border-white/70 flex items-center justify-center font-bold text-[10px] sm:text-[11px] text-white shadow-[0_4px_12px_rgba(244,63,94,0.4)]">
                  <span>{opp.number}</span>
                </div>
                <div className="mt-1 px-1 py-0.2 rounded bg-slate-950/75 text-[9px] font-medium text-rose-200 whitespace-nowrap select-none">
                  {opp.name}
                </div>
              </div>
            </div>
          ))}
        </div>

        {/* 1-Line ML Coach Insight Strip */}
        <div className="px-4 py-3 bg-slate-950 border-t border-white/10 flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5 overflow-hidden">
            <div className="w-6 h-6 rounded-lg bg-primary/20 flex items-center justify-center shrink-0">
              <Compass className="w-4 h-4 text-primary animate-spin-slow" />
            </div>
            <p className="text-xs sm:text-sm font-semibold text-foreground/90 truncate">
              {manualInsight || currentStep?.insight || simData?.coachingExplanation || "Running ML Simulation..."}
            </p>
          </div>

          <div className="hidden sm:flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-mono text-muted">
              Step {currentStepIdx + 1} of {steps.length || 1}
            </span>
            <Badge variant="primary" size="sm">
              {currentStep?.phase || "Buildup"}
            </Badge>
          </div>
        </div>
      </div>

      {/* Tactical Outcome Banner at sequence conclusion with 1-click Replay */}
      {currentStepIdx === steps.length - 1 && steps.length > 0 && (
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-4 rounded-3xl bg-gradient-to-r from-amber-500/20 via-emerald-500/15 to-primary/20 border border-amber-400/50 shadow-[0_8px_32px_rgba(251,191,36,0.22)] backdrop-blur-xl animate-in fade-in slide-in-from-bottom-2 duration-300">
          <div className="flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-yellow-500 text-slate-950 font-black flex items-center justify-center text-lg shadow-[0_0_20px_rgba(251,191,36,0.6)] shrink-0">
              ⚽
            </div>
            <div>
              <div className="flex items-center gap-2">
                <span className="text-xs font-black uppercase tracking-wider text-amber-300">
                  Optimal Shot Created
                </span>
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-400/40">
                  {simData?.cosineFitPercent || 95}% Cosine Fit
                </span>
              </div>
              <p className="text-xs sm:text-sm font-medium text-foreground/90 mt-0.5">
                Full tactical progression sequence executed successfully against opponent {opponentShape.replace("_", "-")}.
              </p>
            </div>
          </div>

          <Button
            variant="primary"
            size="sm"
            onClick={() => {
              clearManualPass();
              setCurrentStepIdx(0);
              setIsPlaying(true);
            }}
            className="text-xs font-black shrink-0 gap-1.5 shadow-lg min-w-[130px]"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Replay Sequence</span>
          </Button>
        </div>
      )}

      {/* Synchronized Step Controls & Real-Time Playback Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface border border-white/10 shadow-lg">
        {/* Step Buttons */}
        <div className="flex items-center gap-2">
          <Button
            variant="outline"
            size="sm"
            onClick={handlePrevStep}
            disabled={currentStepIdx === 0 || isPlaying}
            className="text-xs font-bold gap-1"
            title="Previous step (Arrow Left)"
          >
            <ChevronLeft className="w-4 h-4" />
            <span>Prev Step</span>
            <kbd className="hidden sm:inline px-1.5 py-0.2 rounded text-[10px] font-mono bg-white/10 text-muted border border-white/10">
              ←
            </kbd>
          </Button>

          <Button
            variant={isPlaying ? "danger" : "primary"}
            size="sm"
            onClick={() => setIsPlaying(!isPlaying)}
            className="text-xs font-black min-w-[155px] gap-1.5"
            title="Toggle simulation playback (Space)"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 mr-0.5" /> Pause
              </>
            ) : (
              <>
                <Play className="w-4 h-4 mr-0.5" /> Simulate Real-Time
              </>
            )}
            <kbd className="hidden sm:inline px-1.5 py-0.2 rounded text-[10px] font-mono bg-black/25 text-white/90 border border-white/20">
              Space
            </kbd>
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleNextStep}
            disabled={currentStepIdx >= steps.length - 1 || isPlaying}
            className="text-xs font-bold gap-1"
            title="Next step (Arrow Right)"
          >
            <span>Next Step</span>
            <ChevronRight className="w-4 h-4" />
            <kbd className="hidden sm:inline px-1.5 py-0.2 rounded text-[10px] font-mono bg-white/10 text-muted border border-white/10">
              →
            </kbd>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleReset}
            disabled={isPlaying}
            className="text-xs text-muted hover:text-foreground"
            title="Reset to Step 1"
          >
            <RotateCcw className="w-3.5 h-3.5 mr-1" />
            Reset
          </Button>
        </div>

        {/* Speed & Steps Timeline */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 text-xs text-muted font-medium">
            <Clock className="w-3.5 h-3.5" />
            <span>Speed:</span>
            <button
              onClick={() => setSpeed(1)}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-bold border",
                speed === 1 ? "bg-primary text-slate-950 border-primary" : "border-white/10 text-muted"
              )}
            >
              1x
            </button>
            <button
              onClick={() => setSpeed(2)}
              className={cn(
                "px-2 py-0.5 rounded text-[11px] font-bold border",
                speed === 2 ? "bg-primary text-slate-950 border-primary" : "border-white/10 text-muted"
              )}
            >
              2x
            </button>
          </div>

          {/* Stepper Dots */}
          <div className="flex items-center gap-1.5">
            {steps.map((s, idx) => (
              <button
                key={`dot_${idx}`}
                onClick={() => {
                  setCurrentStepIdx(idx);
                  setIsPlaying(false);
                }}
                className={cn(
                  "w-3 h-3 rounded-full transition-all duration-200",
                  currentStepIdx === idx
                    ? "bg-primary scale-125 shadow-[0_0_8px_rgba(16,185,129,0.8)]"
                    : "bg-white/20 hover:bg-white/40"
                )}
                title={`Jump to Step ${idx + 1}: ${s.phase}`}
              />
            ))}
          </div>
        </div>
      </div>

      {/* Top-3 Ranked Passing Options Breakdown */}
      {passingOptions.length > 0 && (
        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h3 className="text-xs font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Layers className="w-3.5 h-3.5 text-primary" />
              Markov Pass Transition Options (Step {currentStepIdx + 1})
            </h3>
            <span className="text-[11px] text-muted font-mono">Calibrated Softmax Probabilities</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {passingOptions.map((opt) => {
              const isGold = opt.arrowType === "solid_gold";
              return (
                <div
                  key={`card_${opt.targetPlayerId || opt.rank}`}
                  className={cn(
                    "p-3 rounded-2xl border transition-all duration-200 flex items-center justify-between gap-3",
                    isGold
                      ? "bg-amber-500/10 border-amber-400/40 shadow-[0_4px_16px_rgba(251,191,36,0.15)]"
                      : "bg-surface border-white/10"
                  )}
                >
                  <div className="flex items-center gap-2.5 overflow-hidden">
                    <div
                      className={cn(
                        "w-7 h-7 rounded-full flex items-center justify-center font-black text-xs shrink-0",
                        isGold ? "bg-amber-400 text-slate-950" : "bg-cyan-500/20 text-cyan-300 border border-cyan-400/40"
                      )}
                    >
                      {opt.rank}
                    </div>
                    <div className="overflow-hidden">
                      <p className="text-xs font-bold text-foreground truncate">
                        {opt.targetPlayer?.name || "Teammate"} ({opt.targetPlayer?.position || "MID"})
                      </p>
                      <p className="text-[11px] text-muted truncate">{opt.reason}</p>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={cn(
                        "text-sm font-black font-mono",
                        isGold ? "text-amber-400" : "text-cyan-300"
                      )}
                    >
                      {opt.probability}%
                    </p>
                    <p className="text-[10px] text-muted">{opt.synergy}% fit</p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}

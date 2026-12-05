"use client";

import React, { useState, useEffect, useRef } from "react";
import { Formation, FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import {
  TacticalAdjustmentData,
  TacticalLane,
  getAdjustmentData,
  TACTICAL_ADJUSTMENTS,
} from "@/lib/tactical-adjustments";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { PitchPatternSvg } from "@/components/avatars/pitch-pattern";
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  ChevronDown,
  Check,
  Shield,
  Compass,
  Zap,
  Repeat,
  Crosshair,
  ArrowDown,
  ArrowUp,
  Maximize2,
  Users,
  ArrowUpRight,
  MoveDown,
  Layers,
  Info,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

// Roster player definitions for Apex FC starters & bench
export interface StarterPlayer {
  id: string;
  name: string;
  number: number;
  position: string;
  defaultSlot: string; // e.g. "gk", "lb", "cb1", "cb2", "rb", etc.
}

// Helper for position category styling
function getStarterPosGroup(pos: string): "gk" | "def" | "mid" | "fwd" {
  const p = pos.toUpperCase();
  if (p.includes("GK")) return "gk";
  if (["CB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => p.includes(k))) return "def";
  if (["CM", "DM", "AM", "LM", "RM"].some((k) => p.includes(k))) return "mid";
  return "fwd";
}

const DEFAULT_STARTERS: StarterPlayer[] = [
  { id: "ply_01", name: "Samir Khedira", number: 1, position: "GK", defaultSlot: "gk" },
  { id: "ply_05", name: "Mateo Rossi", number: 5, position: "LB", defaultSlot: "lb" },
  { id: "ply_04", name: "David Sterling", number: 4, position: "CB", defaultSlot: "lcb" },
  { id: "ply_03", name: "Lucas Silva", number: 3, position: "CB", defaultSlot: "rcb" },
  { id: "ply_02", name: "Tariq Davies", number: 2, position: "RB", defaultSlot: "rb" },
  { id: "ply_06", name: "Amir Haddad", number: 6, position: "DM", defaultSlot: "lcm" },
  { id: "ply_08", name: "Marcus Vance", number: 8, position: "CM", defaultSlot: "rcm" },
  { id: "ply_11", name: "Yuki Tanaka", number: 11, position: "LW", defaultSlot: "lm" },
  { id: "ply_10", name: "Nico Alvarez", number: 10, position: "AM", defaultSlot: "lst" },
  { id: "ply_07", name: "Kai Lindner", number: 7, position: "RW", defaultSlot: "rm" },
  { id: "ply_09", name: "Leo Moreno", number: 9, position: "ST", defaultSlot: "rst" },
];

const DEFAULT_BENCH = [
  { id: "ply_12", name: "Jonas Berg", number: 12, position: "GK" },
  { id: "ply_13", name: "Tomasz Novak", number: 13, position: "CB" },
  { id: "ply_14", name: "Ethan Ward", number: 14, position: "CM" },
  { id: "ply_15", name: "Ben Carter", number: 15, position: "ST" },
];

const QUICK_FORMATIONS = ["4-4-2", "4-3-3", "4-2-3-1", "3-5-2"];

interface InteractivePitchProps {
  adjustmentId?: string | null;
  onAdjustmentChange?: (id: string) => void;
  showAdjustmentPicker?: boolean;
  className?: string;
}

export function InteractivePitch({
  adjustmentId,
  onAdjustmentChange,
  showAdjustmentPicker = true,
  className,
}: InteractivePitchProps) {
  // Current tactical adjustment
  const [currentAdjId, setCurrentAdjId] = useState<string>(adjustmentId || "adj_drop_dm");

  useEffect(() => {
    if (adjustmentId && adjustmentId !== currentAdjId) {
      setCurrentAdjId(adjustmentId);
    }
  }, [adjustmentId]);

  const activeAdj: TacticalAdjustmentData = getAdjustmentData(currentAdjId);

  // Now / Fix mode
  const [tacticalMode, setTacticalMode] = useState<"now" | "fix">("now");

  // Formation
  const [selectedFormationId, setSelectedFormationId] = useState<string>(DEFAULT_FORMATION_ID);
  const [formationPickerOpen, setFormationPickerOpen] = useState(false);

  // Animation Playback state
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [currentStepIndex, setCurrentStepIndex] = useState<number>(0);
  const [ballPosition, setBallPosition] = useState<{ x: number; y: number } | null>(null);
  const [activeLaneHighlight, setActiveLaneHighlight] = useState<TacticalLane | null>(null);
  const [pulsingTokenId, setPulsingTokenId] = useState<string | null>(null);

  // Token popover inspection
  const [inspectedPlayer, setInspectedPlayer] = useState<StarterPlayer | null>(null);

  // Reduced motion preference
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const mediaQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
      setPrefersReducedMotion(mediaQuery.matches);
      const listener = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
      mediaQuery.addEventListener("change", listener);
      return () => mediaQuery.removeEventListener("change", listener);
    }
  }, []);

  // When mode changes to "fix", ensure we use the recommended shape or formationAfter
  const activeFormation: Formation =
    tacticalMode === "fix" && activeAdj.formationAfter && FORMATIONS[activeAdj.formationAfter]
      ? FORMATIONS[activeAdj.formationAfter]
      : FORMATIONS[selectedFormationId] || FORMATIONS[DEFAULT_FORMATION_ID];

  // Group formations for dropdown
  const formationsByCategory = Object.values(FORMATIONS).reduce<Record<string, Formation[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  // Compute player coordinates on the 300 x 410 pitch (percentage 0..100)
  const playerPositions: Record<string, { x: number; y: number; moved: boolean; role: string }> = {};

  DEFAULT_STARTERS.forEach((player, idx) => {
    const slot = activeFormation.slots[idx] || activeFormation.slots[activeFormation.slots.length - 1];
    let x = slot.x;
    let y = slot.y;
    let moved = false;
    let role = slot.role;

    if (tacticalMode === "fix") {
      const move = activeAdj.moves.find((m) => m.slot === player.id);
      if (move) {
        x = Math.max(8, Math.min(92, x + move.dx));
        y = Math.max(12, Math.min(90, y + move.dy));
        moved = true;
        if (move.newRole) role = move.newRole;
      }
    }

    playerPositions[player.id] = { x, y, moved, role };
  });

  // Lanes ordered by order
  const lanes = activeAdj.lanes.slice().sort((a, b) => a.order - b.order);

  // Step-by-step playback timer
  useEffect(() => {
    if (!isPlaying) return;

    if (prefersReducedMotion) {
      // Instant progression without ball travel
      const interval = setInterval(() => {
        setCurrentStepIndex((prev) => {
          const next = (prev + 1) % lanes.length;
          const currentLane = lanes[next];
          setActiveLaneHighlight(currentLane);
          setPulsingTokenId(currentLane.to);
          return next;
        });
      }, 1400);
      return () => clearInterval(interval);
    }

    // Normal motion with ball interpolation
    const currentLane = lanes[currentStepIndex];
    if (!currentLane) return;

    const fromPos = playerPositions[currentLane.from];
    const toPos = playerPositions[currentLane.to];

    if (!fromPos || !toPos) return;

    setActiveLaneHighlight(currentLane);
    setBallPosition({ x: fromPos.x, y: fromPos.y });

    // Animate ball from source to target over 900ms
    const startTime = Date.now();
    const duration = 900;
    let frameId: number;

    const animateBall = () => {
      const elapsed = Date.now() - startTime;
      const progress = Math.min(1, elapsed / duration);

      // Quadratic ease out
      const ease = 1 - Math.pow(1 - progress, 2);

      const curX = fromPos.x + (toPos.x - fromPos.x) * ease;
      const curY = fromPos.y + (toPos.y - fromPos.y) * ease;
      setBallPosition({ x: curX, y: curY });

      if (progress < 1) {
        frameId = requestAnimationFrame(animateBall);
      } else {
        // Ball reached target: pulse receiving token
        setPulsingTokenId(currentLane.to);
        setTimeout(() => setPulsingTokenId(null), 600);

        // Schedule next lane step after 600ms pause
        const nextTimeout = setTimeout(() => {
          setCurrentStepIndex((prev) => (prev + 1) % lanes.length);
        }, 600);

        return () => clearTimeout(nextTimeout);
      }
    };

    frameId = requestAnimationFrame(animateBall);

    return () => {
      cancelAnimationFrame(frameId);
    };
  }, [isPlaying, currentStepIndex, tacticalMode, selectedFormationId, currentAdjId, prefersReducedMotion]);

  // Handle Play / Pause toggle
  const togglePlay = () => {
    if (isPlaying) {
      setIsPlaying(false);
      setBallPosition(null);
    } else {
      // Automatically switch to Fix mode to show passing lanes
      setTacticalMode("fix");
      setIsPlaying(true);
      setCurrentStepIndex(0);
    }
  };

  const handleReset = () => {
    setIsPlaying(false);
    setCurrentStepIndex(0);
    setBallPosition(null);
    setActiveLaneHighlight(null);
    setPulsingTokenId(null);
  };

  const handleLaneClick = (lane: TacticalLane) => {
    setActiveLaneHighlight(lane);
    setPulsingTokenId(lane.to);
    setTimeout(() => {
      setPulsingTokenId(null);
    }, 1200);
  };

  // Helper to render icon for "What changes" or player instructions
  const renderIcon = (name: string, className = "w-3.5 h-3.5") => {
    switch (name) {
      case "move-down":
        return <MoveDown className={className} />;
      case "arrow-up-right":
        return <ArrowUpRight className={className} />;
      case "arrow-down":
        return <ArrowDown className={className} />;
      case "arrow-up":
        return <ArrowUp className={className} />;
      case "users":
        return <Users className={className} />;
      case "shield":
        return <Shield className={className} />;
      case "zap":
        return <Zap className={className} />;
      case "maximize":
        return <Maximize2 className={className} />;
      case "layers":
        return <Layers className={className} />;
      case "compass":
        return <Compass className={className} />;
      case "repeat":
        return <Repeat className={className} />;
      case "crosshair":
        return <Crosshair className={className} />;
      default:
        return <Sparkles className={className} />;
    }
  };

  return (
    <div className={cn("space-y-4", className)}>
      {/* Pitch Header Control Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 p-3 rounded-2xl border border-white/15 bg-surface-2/90 backdrop-blur-md shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.35)]">
        {/* Left: Mode Toggle (Now vs Fix) */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface border border-white/15">
          <button
            type="button"
            onClick={() => {
              setTacticalMode("now");
              setIsPlaying(false);
            }}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5",
              "hover:-translate-y-0.5 hover:border-amber-400/75",
              tacticalMode === "now"
                ? "bg-foreground text-background shadow-sm font-black"
                : "text-muted hover:text-foreground"
            )}
          >
            <span>Now</span>
            <span className="text-[10px] font-mono opacity-80 font-normal">
              ({selectedFormationId})
            </span>
          </button>

          <button
            type="button"
            onClick={() => setTacticalMode("fix")}
            className={cn(
              "px-3 py-1.5 rounded-lg text-xs font-bold transition-all duration-200 flex items-center gap-1.5",
              "hover:-translate-y-0.5 hover:border-amber-400/75",
              tacticalMode === "fix"
                ? "bg-primary text-slate-950 font-black shadow-[0_4px_16px_rgba(16,185,129,0.35)]"
                : "text-muted hover:text-foreground"
            )}
          >
            <Sparkles className="w-3.5 h-3.5" />
            <span>Fix</span>
            <span className="text-[10px] font-mono opacity-80 font-normal">
              ({activeAdj.formationAfter})
            </span>
          </button>
        </div>

        {/* Center: Playback Controls */}
        <div className="flex items-center gap-2">
          <Button
            variant={isPlaying ? "secondary" : "primary"}
            size="sm"
            onClick={togglePlay}
            className="gap-1.5 text-xs h-9 px-3.5 font-bold shadow-md"
          >
            {isPlaying ? (
              <>
                <Pause className="w-3.5 h-3.5 fill-current" />
                <span>Pause</span>
              </>
            ) : (
              <>
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Play Lanes</span>
              </>
            )}
          </Button>

          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="text-xs h-9 px-2.5 text-muted hover:text-foreground font-semibold"
            title="Reset lane playback"
          >
            <RotateCcw className="w-3.5 h-3.5" />
          </Button>

          {/* Current Step Pill */}
          {lanes.length > 0 && (
            <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface border border-white/15 text-[11px] font-mono text-muted">
              <span className="text-primary font-bold">Step {currentStepIndex + 1}/{lanes.length}:</span>
              <span className="text-foreground truncate max-w-[140px] font-medium">
                {lanes[currentStepIndex]?.label}
              </span>
            </div>
          )}
        </div>

        {/* Right: Quick Adjustment Switcher (if enabled) */}
        {showAdjustmentPicker && (
          <div className="flex items-center gap-1.5">
            <span className="hidden md:inline text-[11px] font-mono text-muted uppercase font-bold">Fix:</span>
            <select
              value={currentAdjId}
              onChange={(e) => {
                const id = e.target.value;
                setCurrentAdjId(id);
                if (onAdjustmentChange) onAdjustmentChange(id);
                handleReset();
              }}
              className="text-xs font-bold rounded-xl border border-white/15 bg-surface px-3 py-2 text-foreground hover:bg-surface-hover focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20 max-w-[190px] truncate"
            >
              {Object.values(TACTICAL_ADJUSTMENTS).map((adj) => (
                <option key={adj.id} value={adj.id}>
                  {adj.title}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>

      {/* Main Pitch Field Layout: Left Formations | Pitch Center | Right What Changes */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 items-start">
        {/* LEFT PANEL: Formation Chips (Desktop: 3 cols, Mobile: stacked or bottom sheet) */}
        <div className="lg:col-span-3 space-y-3 order-2 lg:order-1">
          <div className="p-4 rounded-2xl border border-white/15 bg-surface-2/70 backdrop-blur-sm space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase font-bold text-muted tracking-wider">
                Shape Preset
              </span>
              <Badge variant="outline" size="sm">
                {activeFormation.slots.length} XI
              </Badge>
            </div>

            {/* Quick 4 formation chips */}
            <div className="grid grid-cols-2 gap-2">
              {QUICK_FORMATIONS.map((fid) => {
                const isSelected = selectedFormationId === fid;
                const form = FORMATIONS[fid];
                return (
                  <button
                    key={fid}
                    type="button"
                    onClick={() => {
                      setSelectedFormationId(fid);
                      handleReset();
                    }}
                    className={cn(
                      "p-2.5 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between h-18 relative overflow-hidden",
                      "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                      isSelected
                        ? "border-primary bg-primary-subtle text-primary shadow-sm font-bold"
                        : "border-white/15 bg-surface text-foreground hover:bg-white/[0.06]"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-mono text-xs font-bold">{fid}</span>
                      {isSelected && <Check className="w-3 h-3 text-primary" />}
                    </div>

                    {/* Mini formation shape dot preview */}
                    <div className="relative w-full h-6 border border-white/10 rounded bg-black/10 overflow-hidden">
                      {form?.slots.map((s) => (
                        <div
                          key={s.id}
                          className={cn(
                            "absolute w-1 h-1 rounded-full",
                            isSelected ? "bg-primary" : "bg-muted-foreground/60"
                          )}
                          style={{
                            left: `${s.x}%`,
                            top: `${s.y}%`,
                            transform: "translate(-50%, -50%)",
                          }}
                        />
                      ))}
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Dropdown for All 28+ Formations */}
            <div className="relative pt-1">
              <button
                type="button"
                onClick={() => setFormationPickerOpen(!formationPickerOpen)}
                className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl border border-white/15 bg-surface text-xs font-bold text-foreground hover:bg-white/[0.06] hover:border-amber-400/75 transition-all"
                aria-expanded={formationPickerOpen}
              >
                <div className="flex items-center gap-1.5 truncate">
                  <span className="text-muted text-[11px] font-mono">All (29):</span>
                  <span className="truncate">{activeFormation.name}</span>
                </div>
                <ChevronDown className="w-3.5 h-3.5 text-muted shrink-0" />
              </button>

              {formationPickerOpen && (
                <>
                  <div
                    className="fixed inset-0 z-40"
                    onClick={() => setFormationPickerOpen(false)}
                  />
                  <div className="absolute left-0 bottom-full mb-2 lg:bottom-auto lg:top-full lg:mt-2 w-72 max-h-72 overflow-y-auto rounded-2xl border border-white/15 bg-surface/95 shadow-2xl p-2 z-50 animate-in fade-in-0 zoom-in-95 card-metallic">
                    <div className="px-2 py-1 text-[11px] font-mono uppercase text-muted border-b border-white/10 mb-1">
                      Tactical Formations (29)
                    </div>
                    {Object.entries(formationsByCategory).map(([cat, list]) => (
                      <div key={cat} className="mb-2">
                        <span className="text-[10px] uppercase font-mono text-muted/70 px-2 block font-bold mb-0.5">
                          {cat}
                        </span>
                        <div className="space-y-0.5">
                          {list.map((f) => {
                            const isCur = f.id === selectedFormationId;
                            return (
                              <button
                                key={f.id}
                                onClick={() => {
                                  setSelectedFormationId(f.id);
                                  setFormationPickerOpen(false);
                                  handleReset();
                                }}
                                className={cn(
                                  "w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors",
                                  isCur
                                    ? "bg-primary-subtle text-primary font-bold"
                                    : "text-foreground hover:bg-surface-2"
                                )}
                              >
                                <span>{f.name}</span>
                                {isCur && <Check className="w-3.5 h-3.5 text-primary" />}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>

            {/* Motion Notice */}
            <div className="pt-1 text-[11px] text-muted flex items-center gap-1.5">
              <Info className="w-3.5 h-3.5 shrink-0" />
              <span>Spring motion animated. Reduced-motion auto-detected.</span>
            </div>
          </div>
        </div>

        {/* CENTER PITCH (Desktop: 6 cols, Mobile: full width) */}
        <div className="lg:col-span-6 order-1 lg:order-2 flex flex-col items-center">
          {/* Generated Outer Frame with Fallback Horizon Gradient */}
          <div
            className="w-full relative rounded-2xl p-2.5 sm:p-4 shadow-2xl overflow-hidden border border-border"
            style={{
              backgroundColor: "var(--pitch-a)",
            }}
          >
            <PitchPatternSvg className="absolute inset-0 w-full h-full opacity-40 pointer-events-none" />
            {/* Soft scenic overlay tint for contrast */}
            <div className="absolute inset-0 bg-black/45 backdrop-blur-[1px] pointer-events-none" />

            {/* Top Pitch Indicator Strip */}
            <div className="relative z-10 flex items-center justify-between text-[11px] font-mono text-white/90 drop-shadow mb-2 px-1">
              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-bold">
                  {tacticalMode === "now" ? "CURRENT SHAPE (NOW)" : "TACTICAL FIX (LANES & MOVES)"}
                </span>
              </div>
              <span>390px Mobile View</span>
            </div>

            {/* SVG FOOTBALL PITCH CONTAINER (Landscape Broadcast 16:10 Orientation) */}
            <div
              className="relative w-full mx-auto max-w-[980px] rounded-2xl shadow-2xl overflow-hidden border-2 border-white/40"
              style={{
                aspectRatio: "16 / 10",
                backgroundColor: "var(--pitch-a)",
              }}
            >
              {/* Pitch SVG markings */}
              <svg
                className="absolute inset-0 w-full h-full pointer-events-none"
                viewBox="0 0 1000 625"
                fill="none"
                xmlns="http://www.w3.org/2000/svg"
              >
                {/* SVG Marker Definitions for Passing Lanes */}
                <defs>
                  {/* Safe pass arrow marker */}
                  <marker
                    id="marker-safe"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="7"
                    markerHeight="7"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--lane-safe, #10b981)" />
                  </marker>

                  {/* Through ball larger arrow marker */}
                  <marker
                    id="marker-through"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="9"
                    markerHeight="9"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="var(--lane-through, #06b6d4)" />
                  </marker>

                  {/* Switch of play arrow marker */}
                  <marker
                    id="marker-switch"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="8"
                    markerHeight="8"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 1 L 10 5 L 0 9 z" fill="var(--lane-switch, #f59e0b)" />
                  </marker>

                  {/* Highlight marker */}
                  <marker
                    id="marker-highlight"
                    viewBox="0 0 10 10"
                    refX="8"
                    refY="5"
                    markerWidth="10"
                    markerHeight="10"
                    orient="auto-start-reverse"
                  >
                    <path d="M 0 0 L 10 5 L 0 10 z" fill="#ffffff" />
                  </marker>
                </defs>

                {/* Alternating Mown Grass Stripes (10 vertical stripes across width) */}
                {[0, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((x, i) => (
                  <rect
                    key={i}
                    x={x}
                    y="0"
                    width="100"
                    height="625"
                    fill={i % 2 === 0 ? "var(--pitch-a)" : "var(--pitch-b)"}
                  />
                ))}

                {/* Pitch Outer Boundary Line */}
                <rect
                  x="35"
                  y="30"
                  width="930"
                  height="565"
                  rx="2"
                  stroke="var(--pitch-line)"
                  strokeWidth="3"
                />

                {/* Halfway Line (Vertical) */}
                <line
                  x1="500"
                  y1="30"
                  x2="500"
                  y2="595"
                  stroke="var(--pitch-line)"
                  strokeWidth="2.5"
                />

                {/* Center Circle & Spot */}
                <circle
                  cx="500"
                  cy="312.5"
                  r="75"
                  stroke="var(--pitch-line)"
                  strokeWidth="2.5"
                />
                <circle cx="500" cy="312.5" r="4" fill="var(--pitch-line)" />

                {/* LEFT (Home) Goal & Penalty Area */}
                <rect
                  x="15"
                  y="262.5"
                  width="20"
                  height="100"
                  stroke="var(--pitch-line)"
                  strokeWidth="2.5"
                />
                <rect
                  x="35"
                  y="142.5"
                  width="165"
                  height="340"
                  stroke="var(--pitch-line)"
                  strokeWidth="2.5"
                />
                <rect
                  x="35"
                  y="217.5"
                  width="55"
                  height="190"
                  stroke="var(--pitch-line)"
                  strokeWidth="2"
                />
                <circle cx="145" cy="312.5" r="3.5" fill="var(--pitch-line)" />
                <path
                  d="M 200 242.5 A 75 75 0 0 1 200 382.5"
                  stroke="var(--pitch-line)"
                  strokeWidth="2"
                  fill="none"
                />

                {/* RIGHT (Opponent) Goal & Penalty Area */}
                <rect
                  x="965"
                  y="262.5"
                  width="20"
                  height="100"
                  stroke="var(--pitch-line)"
                  strokeWidth="2.5"
                />
                <rect
                  x="800"
                  y="142.5"
                  width="165"
                  height="340"
                  stroke="var(--pitch-line)"
                  strokeWidth="2.5"
                />
                <rect
                  x="910"
                  y="217.5"
                  width="55"
                  height="190"
                  stroke="var(--pitch-line)"
                  strokeWidth="2"
                />
                <circle cx="855" cy="312.5" r="3.5" fill="var(--pitch-line)" />
                <path
                  d="M 800 242.5 A 75 75 0 0 0 800 382.5"
                  stroke="var(--pitch-line)"
                  strokeWidth="2"
                  fill="none"
                />

                {/* Corner Arcs */}
                <path d="M 35 55 A 25 25 0 0 0 60 30" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
                <path d="M 940 30 A 25 25 0 0 0 965 55" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
                <path d="M 35 570 A 25 25 0 0 1 60 595" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
                <path d="M 940 595 A 25 25 0 0 1 965 570" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              </svg>

              {/* SVG PASSING LANES (Rendered when Fix mode or active) */}
              {tacticalMode === "fix" && (
                <svg
                  className="absolute inset-0 w-full h-full pointer-events-auto"
                  viewBox="0 0 1000 625"
                >
                  {lanes.map((lane) => {
                    const fromPos = playerPositions[lane.from];
                    const toPos = playerPositions[lane.to];
                    if (!fromPos || !toPos) return null;

                    // Convert percentage to 1000 x 625 SVG viewBox
                    const x1 = (fromPos.x / 100) * 1000;
                    const y1 = (fromPos.y / 100) * 625;
                    const x2 = (toPos.x / 100) * 1000;
                    const y2 = (toPos.y / 100) * 625;

                    const isHighlighted = activeLaneHighlight?.order === lane.order;

                    // Compute curved path for through balls
                    const midX = (x1 + x2) / 2;
                    const midY = (y1 + y2) / 2;
                    const dx = x2 - x1;
                    const dy = y2 - y1;
                    // Offset perpendicular to the line for slight curve
                    const curveOffset = lane.type === "through" ? 36 : 0;
                    const cx = midX - (dy / Math.hypot(dx, dy || 1)) * curveOffset;
                    const cy = midY + (dx / Math.hypot(dx, dy || 1)) * curveOffset;

                    let strokeColor = "var(--lane-safe, #10b981)";
                    let markerUrl = "url(#marker-safe)";
                    let strokeDash = undefined;

                    if (lane.type === "through") {
                      strokeColor = "var(--lane-through, #06b6d4)";
                      markerUrl = "url(#marker-through)";
                      strokeDash = "8,6";
                    } else if (lane.type === "switch") {
                      strokeColor = "var(--lane-switch, #f59e0b)";
                      markerUrl = "url(#marker-switch)";
                      strokeDash = "14,7";
                    }

                    if (isHighlighted) {
                      strokeColor = "#ffffff";
                      markerUrl = "url(#marker-highlight)";
                    }

                    const pathString =
                      lane.type === "through"
                        ? `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`
                        : `M ${x1} ${y1} L ${x2} ${y2}`;

                    return (
                      <g
                        key={`${lane.from}-${lane.to}-${lane.order}`}
                        onClick={() => handleLaneClick(lane)}
                        className="cursor-pointer group"
                      >
                        {/* Invisible thick path for easy tap target on mobile */}
                        <path
                          d={pathString}
                          fill="none"
                          stroke="transparent"
                          strokeWidth="36"
                        />

                        {/* Visible Passing Lane Path */}
                        <path
                          d={pathString}
                          fill="none"
                          stroke={strokeColor}
                          strokeWidth={isHighlighted ? "5.5" : "3.5"}
                          strokeDasharray={strokeDash}
                          markerEnd={markerUrl}
                          className={cn(
                            "transition-all duration-300",
                            isHighlighted && "filter drop-shadow-[0_0_12px_rgba(255,255,255,0.9)]"
                          )}
                        />

                        {/* Lane order circle tag */}
                        <circle
                          cx={midX}
                          cy={midY}
                          r="12"
                          className={cn(
                            "fill-slate-950 stroke-2",
                            isHighlighted ? "stroke-white" : "stroke-white/60"
                          )}
                        />
                        <text
                          x={midX}
                          y={midY + 4}
                          textAnchor="middle"
                          className="text-[10px] font-mono font-black fill-white pointer-events-none"
                        >
                          {lane.order}
                        </text>
                      </g>
                    );
                  })}
                </svg>
              )}

              {/* Active Lane Floating 3-Word Label Badge */}
              {activeLaneHighlight && (
                <div
                  className="absolute z-30 pointer-events-none transform -translate-x-1/2 -translate-y-1/2"
                  style={{
                    left: `${
                      ((playerPositions[activeLaneHighlight.from]?.x || 50) +
                        (playerPositions[activeLaneHighlight.to]?.x || 50)) /
                      2
                    }%`,
                    top: `${
                      ((playerPositions[activeLaneHighlight.from]?.y || 50) +
                        (playerPositions[activeLaneHighlight.to]?.y || 50)) /
                      2
                    }%`,
                  }}
                >
                  <div className="px-2.5 py-1 rounded-full bg-slate-950/95 border border-white/60 text-white text-[10px] font-bold shadow-2xl backdrop-blur-md flex items-center gap-1.5 animate-in zoom-in-90 duration-200">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                    <span>{activeLaneHighlight.label}</span>
                  </div>
                </div>
              )}

              {/* Animated Traveling Football */}
              {isPlaying && ballPosition && (
                <div
                  className="absolute z-30 pointer-events-none -translate-x-1/2 -translate-y-1/2 transition-transform duration-75"
                  style={{
                    left: `${ballPosition.x}%`,
                    top: `${ballPosition.y}%`,
                  }}
                >
                  <div className="w-4 h-4 rounded-full bg-white border border-slate-900 shadow-[0_0_10px_rgba(255,255,255,0.9)] flex items-center justify-center animate-spin">
                    <div className="w-1.5 h-1.5 rounded-full bg-slate-950" />
                  </div>
                </div>
              )}

              {/* 11 PLAYER TOKENS ON PITCH */}
              {DEFAULT_STARTERS.map((player) => {
                const pos = playerPositions[player.id];
                if (!pos) return null;

                const isPulsing = pulsingTokenId === player.id;
                const isMoved = pos.moved;
                const instructionObj = activeAdj.playerInstructions[player.id];

                return (
                  <div
                    key={player.id}
                    onClick={() => setInspectedPlayer(player)}
                    className={cn(
                      "absolute z-20 -translate-x-1/2 -translate-y-1/2 cursor-pointer group select-none",
                      prefersReducedMotion
                        ? "transition-none"
                        : "transition-all duration-500 ease-out"
                    )}
                    style={{
                      left: `${pos.x}%`,
                      top: `${pos.y}%`,
                    }}
                  >
                    {/* Pulsing Highlight Ring */}
                    {isPulsing && (
                      <div className="absolute inset-0 -m-2 rounded-full border-2 border-primary animate-ping pointer-events-none" />
                    )}

                    {/* Moved Token Glow Halo when in Fix mode */}
                    {tacticalMode === "fix" && isMoved && (
                      <div className="absolute inset-0 -m-1 rounded-full bg-primary/30 animate-pulse pointer-events-none blur-[2px]" />
                    )}

                    {/* Main Token Circle */}
                    {(() => {
                      const posCat = getStarterPosGroup(player.position);
                      const ringStyle = {
                        gk: "bg-amber-600 border-amber-300 text-amber-100 shadow-[0_0_14px_rgba(245,158,11,0.4)]",
                        def: "bg-slate-950 border-sky-400 text-sky-200 shadow-[0_0_14px_rgba(56,189,248,0.4)]",
                        mid: "bg-slate-950 border-emerald-400 text-emerald-200 shadow-[0_0_14px_rgba(16,185,129,0.4)]",
                        fwd: "bg-slate-950 border-rose-400 text-rose-200 shadow-[0_0_14px_rgba(251,113,133,0.4)]",
                      }[posCat];

                      return (
                        <div
                          className={cn(
                            "w-9 h-9 sm:w-10 sm:h-10 rounded-full flex flex-col items-center justify-center font-bold text-white shadow-xl border-2 transition-all duration-200 group-hover:scale-110",
                            ringStyle,
                            isMoved && tacticalMode === "fix" && "border-primary ring-2 ring-primary/60 shadow-[0_0_16px_rgba(20,241,149,0.9)]",
                            isPulsing && "scale-125 border-white bg-primary text-slate-950 ring-4 ring-white/60"
                          )}
                        >
                          <span className="text-[11px] sm:text-xs leading-none font-mono font-black">
                            {player.number}
                          </span>
                          <span className="text-[8px] font-mono font-bold leading-none tracking-tighter opacity-90 uppercase mt-0.5">
                            {pos.role.split(" ")[0]}
                          </span>
                        </div>
                      );
                    })()}

                    {/* Player Name Tag Tooltip underneath */}
                    <div className="absolute left-1/2 -translate-x-1/2 top-full mt-1 px-2 py-0.5 rounded-md bg-slate-950/95 border border-white/20 backdrop-blur-md text-[9px] font-bold text-white whitespace-nowrap shadow-lg pointer-events-none group-hover:border-emerald-400 group-hover:text-emerald-300 transition-colors">
                      {player.name ? (player.name.split(" ")[1] || player.name) : "?"}
                    </div>
                  </div>
                );
              })}
            </div>

            {/* Pitch Tap Hint */}
            <div className="mt-2 text-center text-[10px] font-mono text-white/80 drop-shadow-md">
              Tap token for 12-word role instruction &bull; Tap lane to highlight &bull; Play animates ball
            </div>
          </div>

          {/* BENCH STRIP (Underneath the pitch, lists bench players) */}
          <div className="w-full mt-3 p-2.5 rounded-xl border border-border bg-surface-2/60 backdrop-blur-sm">
            <div className="flex items-center justify-between mb-1.5 px-1">
              <span className="text-[11px] font-mono uppercase font-bold text-muted">
                Squad Bench (View Only)
              </span>
              <span className="text-[10px] font-mono text-muted/80">4 reserves</span>
            </div>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
              {DEFAULT_BENCH.map((b) => (
                <div
                  key={b.id}
                  className="flex items-center gap-2 p-1.5 rounded-lg border border-border/80 bg-surface text-xs"
                >
                  <div className="w-6 h-6 rounded-full bg-surface-2 text-muted-foreground border border-border flex items-center justify-center font-mono font-bold text-[10px]">
                    {b.number}
                  </div>
                  <div className="truncate min-w-0">
                    <p className="font-semibold text-foreground truncate text-[11px]">{b.name}</p>
                    <p className="text-[9px] font-mono text-muted uppercase">{b.position} &bull; Bench</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* RIGHT PANEL: "What Changes" (Desktop: 3 cols, Mobile: bottom sheet/drawer) */}
        <div className="lg:col-span-3 space-y-3 order-3">
          <div className="p-4 rounded-2xl border border-white/15 bg-surface-2/70 backdrop-blur-sm space-y-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_24px_rgba(0,0,0,0.25)]">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono uppercase font-bold text-muted tracking-wider">
                What Changes
              </span>
              <Badge variant="primary" size="sm">
                3 Key Shifts
              </Badge>
            </div>

            {/* Max 3 Icon Chips */}
            <div className="space-y-2">
              {activeAdj.whatChanges.map((chip, idx) => (
                <button
                  key={chip.id}
                  type="button"
                  onClick={() => {
                    setTacticalMode("fix");
                    // Highlight first matching lane or move
                    if (lanes[idx]) {
                      handleLaneClick(lanes[idx]);
                    }
                  }}
                  className="w-full p-3 rounded-xl border border-white/15 bg-surface text-left transition-all duration-200 flex items-center gap-3 group shadow-sm hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)] hover:bg-white/[0.06]"
                >
                  <div className="w-8 h-8 rounded-lg bg-primary-subtle text-primary border border-primary/20 flex items-center justify-center shrink-0 group-hover:scale-105 transition-transform">
                    {renderIcon(chip.iconName, "w-4 h-4")}
                  </div>
                  <div className="min-w-0">
                    <p className="text-xs font-bold text-foreground leading-tight">{chip.label}</p>
                    <p className="text-[10px] text-muted font-mono mt-0.5">Shift #{idx + 1}</p>
                  </div>
                </button>
              ))}
            </div>

            {/* Tactical Adjustment Summary Card (<= 12 words) */}
            <div className="p-3.5 rounded-xl border border-primary/30 bg-primary-subtle/40 space-y-1.5">
              <div className="flex items-center gap-1.5 text-primary text-xs font-bold">
                <Compass className="w-3.5 h-3.5" />
                <span>Tactical Principle</span>
              </div>
              <p className="text-xs text-foreground leading-snug">
                {activeAdj.description}
              </p>
              <div className="pt-1 flex items-center justify-between text-[10px] font-mono text-muted">
                <span>Before: {activeAdj.formationBefore}</span>
                <span>&rarr;</span>
                <span className="text-primary font-bold">After: {activeAdj.formationAfter}</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Tapped Token Tiny Card Modal/Popover (Strictly <= 12 words per card) */}
      {inspectedPlayer && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in-0">
          <div className="w-full max-w-sm rounded-2xl border border-white/15 bg-surface/95 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_32px_rgba(0,0,0,0.45)] card-metallic p-5 space-y-3.5 animate-in zoom-in-95">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="w-8 h-8 rounded-full bg-primary-subtle text-primary font-mono font-bold flex items-center justify-center text-xs border border-primary/30">
                  #{inspectedPlayer.number}
                </div>
                <div>
                  <h3 className="text-sm font-bold text-foreground">{inspectedPlayer.name}</h3>
                  <p className="text-[10px] font-mono text-muted">
                    {playerPositions[inspectedPlayer.id]?.role || inspectedPlayer.position}
                  </p>
                </div>
              </div>
              <button
                onClick={() => setInspectedPlayer(null)}
                className="p-1 rounded-lg text-muted hover:text-foreground"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Role, One Instruction, One Icon (max 12 words) */}
            <div className="p-3.5 rounded-xl bg-surface-2 border border-white/15 flex items-start gap-3">
              <div className="p-2 rounded-lg bg-primary-subtle text-primary mt-0.5 shrink-0">
                {renderIcon(
                  activeAdj.playerInstructions[inspectedPlayer.id]?.iconName || "compass",
                  "w-4 h-4"
                )}
              </div>
              <div>
                <span className="text-[10px] font-mono uppercase text-primary font-bold block">
                  Tactical Instruction
                </span>
                <p className="text-xs text-foreground font-medium mt-0.5 leading-snug">
                  {activeAdj.playerInstructions[inspectedPlayer.id]?.instruction ||
                    "Offer passing angle and execute team build-up structure."}
                </p>
              </div>
            </div>

            <Button
              variant="outline"
              size="sm"
              onClick={() => setInspectedPlayer(null)}
              className="w-full text-xs font-bold h-10 rounded-xl"
            >
              Close
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect, useRef, useMemo, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem, SquadLayoutResponse } from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID, FormationSlot } from "@/lib/formations";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Play,
  Pause,
  RotateCcw,
  Sparkles,
  Shield,
  Zap,
  Target,
  ChevronRight,
  Compass,
  ArrowRight,
  TrendingUp,
  Activity,
  Award,
  Users,
} from "lucide-react";
import { cn } from "@/lib/utils";

export type Playstyle =
  | "tiki_taka"
  | "gegenpressing"
  | "possession"
  | "counter_attack"
  | "low_block";

interface PlaystyleInfo {
  id: Playstyle;
  name: string;
  shortDesc: string;
  tag: string;
  tacticalFocus: string;
  preferredFactor: string;
}

const PLAYSTYLES: PlaystyleInfo[] = [
  {
    id: "tiki_taka",
    name: "Tiki-Taka",
    shortDesc: "Short triangle passes, high central overload, patient buildup",
    tag: "Triangles & Overload",
    tacticalFocus: "High central diamond overload with quick 1-2 releases into vacated half-spaces.",
    preferredFactor: "Playmaker",
  },
  {
    id: "gegenpressing",
    name: "Gegenpressing",
    shortDesc: "Aggressive high press, immediate vertical counter-break",
    tag: "High Press & Direct",
    tacticalFocus: "Instant forward penetration within 5 seconds of regaining possession.",
    preferredFactor: "Ball Winner",
  },
  {
    id: "possession",
    name: "Possession Control",
    shortDesc: "Patient recycling, pitch stretching, maximum passing safety",
    tag: "Control & Width",
    tacticalFocus: "Circulation through wing-backs until opponent defensive block is stretched.",
    preferredFactor: "Press Resistant",
  },
  {
    id: "counter_attack",
    name: "Counter-Attack",
    shortDesc: "Rapid direct transitions, wing sprint releases into open space",
    tag: "Vertical Transitions",
    tacticalFocus: "Rapid switch of play to isolated wingers sprinting behind opponent fullbacks.",
    preferredFactor: "Speedster",
  },
  {
    id: "low_block",
    name: "Low Block & Break",
    shortDesc: "Deep defensive shield, direct diagonal switch releases",
    tag: "Compact Shield",
    tacticalFocus: "Compact 30-meter box defending with long diagonal switches to target striker.",
    preferredFactor: "Aerial Threat",
  },
];

interface SimPlayer {
  id: string;
  name: string;
  number: number;
  position: string;
  team: "user" | "opponent";
  x: number; // 0 to 100 percentage
  y: number; // 0 to 100 percentage
  baseX: number;
  baseY: number;
  leadershipRole?: "none" | "captain" | "vice_captain";
  significantFactor?: string;
  avatarUrl?: string;
  strengths?: string[];
}

interface PassingOption {
  targetPlayer: SimPlayer;
  synergy: number;
  rank: 1 | 2 | 3;
  reason: string;
  arrowType: "solid_gold" | "dashed_cyan";
}

interface MatchCommentary {
  id: string;
  text: string;
  synergy: number;
  type: "pass" | "shot" | "goal" | "turnover" | "tactic";
  timestamp: string;
}

const DEFAULT_OPPONENTS: Omit<SimPlayer, "team">[] = [
  { id: "opp_gk", name: "Alvarez", number: 1, position: "GK", x: 94, y: 50, baseX: 94, baseY: 50 },
  { id: "opp_rb", name: "Kimmich", number: 2, position: "RB", x: 78, y: 22, baseX: 78, baseY: 22 },
  { id: "opp_rcb", name: "Rudiger", number: 4, position: "CB", x: 82, y: 38, baseX: 82, baseY: 38 },
  { id: "opp_lcb", name: "Upamecano", number: 5, position: "CB", x: 82, y: 62, baseX: 82, baseY: 62 },
  { id: "opp_lb", name: "Davies", number: 19, position: "LB", x: 78, y: 78, baseX: 78, baseY: 78 },
  { id: "opp_dm", name: "Casemiro", number: 6, position: "DM", x: 68, y: 50, baseX: 68, baseY: 50 },
  { id: "opp_rcm", name: "Modric", number: 10, position: "CM", x: 58, y: 34, baseX: 58, baseY: 34 },
  { id: "opp_lcm", name: "Bellingham", number: 8, position: "CM", x: 58, y: 66, baseX: 58, baseY: 66 },
  { id: "opp_rw", name: "Sane", number: 7, position: "RW", x: 44, y: 20, baseX: 44, baseY: 20 },
  { id: "opp_st", name: "Kane", number: 9, position: "ST", x: 46, y: 50, baseX: 46, baseY: 50 },
  { id: "opp_lw", name: "Vinicius", number: 11, position: "LW", x: 44, y: 80, baseX: 44, baseY: 80 },
];

export default function SimulatePage() {
  const { session } = useAuth();
  const currentTeamId = session?.team?.id || "team_demo";

  const [playstyle, setPlaystyle] = useState<Playstyle>("tiki_taka");
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  // User 11 and Opponent 11
  const [userPlayers, setUserPlayers] = useState<SimPlayer[]>([]);
  const [opponentPlayers, setOpponentPlayers] = useState<SimPlayer[]>([]);

  // Ball position: { x, y } in percentage
  const [ballPos, setBallPos] = useState<{ x: number; y: number }>({ x: 8, y: 50 });
  const [ballHolderId, setBallHolderId] = useState<string>("");

  // Commentary log & match stats
  const [commentary, setCommentary] = useState<MatchCommentary[]>([]);
  const [passesCount, setPassesCount] = useState<number>(0);
  const [xG, setXG] = useState<number>(0.12);
  const [goalCelebration, setGoalCelebration] = useState<boolean>(false);
  const [isShotInFlight, setIsShotInFlight] = useState<boolean>(false);

  // Load squad and initialize 11v11 positions
  useEffect(() => {
    let isMounted = true;
    async function initSim() {
      try {
        const squadRes = await api.getSquad(currentTeamId);
        if (!isMounted) return;

        const roster = squadRes.roster || [];
        const slots = squadRes.slotAssignments || [];
        const formationSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots;

        // Construct 11 user starters
        const constructed: SimPlayer[] = [];

        // Check if slots exist
        if (slots.length > 0) {
          slots.slice(0, 11).forEach((slot) => {
            const player = roster.find((p) => p.id === slot.playerId);
            constructed.push({
              id: player?.id || `user_${slot.slotId}`,
              name: player?.name || slot.label,
              number: player?.number || 10,
              position: slot.label,
              team: "user",
              x: slot.x,
              y: slot.y,
              baseX: slot.x,
              baseY: slot.y,
              leadershipRole: player?.leadershipRole || "none",
              significantFactor: player?.significantFactor,
              avatarUrl: player?.avatarUrl,
              strengths: player?.strengths,
            });
          });
        }

        // Fill up to 11 if fewer than 11
        if (constructed.length < 11) {
          formationSlots.slice(constructed.length, 11).forEach((fSlot, idx) => {
            const availablePlayer = roster[idx];
            constructed.push({
              id: availablePlayer?.id || `user_fill_${fSlot.id}`,
              name: availablePlayer?.name || `Apex ${fSlot.label}`,
              number: availablePlayer?.number || idx + 1,
              position: fSlot.label,
              team: "user",
              x: fSlot.x,
              y: fSlot.y,
              baseX: fSlot.x,
              baseY: fSlot.y,
              leadershipRole: availablePlayer?.leadershipRole || (idx === 3 ? "captain" : "none"),
              significantFactor: availablePlayer?.significantFactor || (idx === 6 ? "Playmaker" : undefined),
              avatarUrl: availablePlayer?.avatarUrl,
              strengths: availablePlayer?.strengths || ["Passing Range", "Vision"],
            });
          });
        }

        setUserPlayers(constructed);

        // Find GK or leftmost player for initial ball
        const gk = constructed.find((p) => p.position.includes("GK")) || constructed[0];
        if (gk) {
          setBallPos({ x: gk.x + 2, y: gk.y });
          setBallHolderId(gk.id);
        }

        // Initialize opponents
        setOpponentPlayers(
          DEFAULT_OPPONENTS.map((opp) => ({
            ...opp,
            team: "opponent",
          }))
        );

        setCommentary([
          {
            id: "comm_init",
            text: `Kickoff ready. Starting XI fielded in ${squadRes.formation || "4-4-2"}. Relate tactical graph synced.`,
            synergy: 92,
            type: "tactic",
            timestamp: "00:00",
          },
        ]);
      } catch (err) {
        console.warn("Failed to load squad for simulation, using defaults", err);
      }
    }
    initSim();
    return () => {
      isMounted = false;
    };
  }, [currentTeamId]);

  // Current ball holder
  const currentHolder = useMemo(() => {
    return userPlayers.find((p) => p.id === ballHolderId) || userPlayers[0];
  }, [userPlayers, ballHolderId]);

  // Compute 2-3 Relate Graph Synergy Ranked Passing Options
  const passingOptions = useMemo<PassingOption[]>(() => {
    if (!currentHolder || goalCelebration) return [];

    const activePlaystyle = PLAYSTYLES.find((p) => p.id === playstyle) || PLAYSTYLES[0];
    const teammates = userPlayers.filter((p) => p.id !== currentHolder.id);

    const scored = teammates.map((receiver) => {
      let score = 70; // baseline

      // Distance calculation
      const dx = receiver.x - currentHolder.x;
      const dy = receiver.y - currentHolder.y;
      const dist = Math.sqrt(dx * dx + dy * dy);

      // Playstyle affinities
      if (playstyle === "tiki_taka") {
        if (dist > 12 && dist < 32) score += 14;
        if (receiver.position.includes("M")) score += 8;
        if (receiver.significantFactor === "Playmaker") score += 10;
      } else if (playstyle === "gegenpressing") {
        if (dx > 10) score += 15; // forward vertical
        if (receiver.significantFactor === "Ball Winner" || receiver.significantFactor === "Speedster") score += 8;
      } else if (playstyle === "counter_attack") {
        if (dx > 18) score += 18; // deep release
        if (receiver.position.includes("W") || receiver.position.includes("ST")) score += 10;
        if (receiver.significantFactor === "Speedster") score += 12;
      } else if (playstyle === "possession") {
        if (dist < 38) score += 10;
        if (receiver.significantFactor === "Press Resistant") score += 10;
      } else {
        // low block & break
        if (dx > 25 && (receiver.position.includes("ST") || receiver.position.includes("W"))) score += 16;
        if (receiver.significantFactor === "Aerial Threat") score += 12;
      }

      // Passer significant factor bonuses
      if (currentHolder.significantFactor === "Playmaker") score += 8;
      if (currentHolder.strengths?.includes("Passing Range") || currentHolder.strengths?.includes("Vision")) score += 6;

      // Captaincy aura bonus (+8% synergy)
      if (currentHolder.leadershipRole === "captain" || receiver.leadershipRole === "captain") score += 8;
      if (currentHolder.leadershipRole === "vice_captain" || receiver.leadershipRole === "vice_captain") score += 4;

      // Cap at 98
      const finalSynergy = Math.min(Math.max(score, 65), 98);

      let reason = `${activePlaystyle.name} channel`;
      if (receiver.significantFactor) {
        reason = `${receiver.significantFactor} linkup`;
      } else if (receiver.leadershipRole === "captain") {
        reason = "Captain leadership anchor";
      } else if (dx > 15) {
        reason = "Forward penetration line";
      } else {
        reason = "Triangle support angle";
      }

      return {
        targetPlayer: receiver,
        synergy: finalSynergy,
        reason,
      };
    });

    // Sort descending by synergy
    scored.sort((a, b) => b.synergy - a.synergy);

    return scored.slice(0, 3).map((item, idx) => ({
      targetPlayer: item.targetPlayer,
      synergy: item.synergy,
      rank: (idx + 1) as 1 | 2 | 3,
      reason: item.reason,
      arrowType: idx === 0 ? "solid_gold" : "dashed_cyan",
    }));
  }, [currentHolder, userPlayers, playstyle, goalCelebration]);

  // Execute pass to a receiver with synchronized wave animation
  const executePass = useCallback(
    (target: SimPlayer, synergy: number, reason: string) => {
      if (!currentHolder || goalCelebration) return;

      const passerName = currentHolder.name;
      const receiverName = target.name;

      // Animate ball movement
      setBallPos({ x: target.x, y: target.y });
      setBallHolderId(target.id);
      setPassesCount((prev) => prev + 1);

      // Add commentary
      const passMinute = String(Math.floor((passesCount + 1) * 1.5)).padStart(2, "0");
      setCommentary((prev) => [
        {
          id: `comm_${Date.now()}`,
          text: `${passerName} (${currentHolder.position}${currentHolder.leadershipRole === "captain" ? ", C" : ""}) finds ${receiverName} (${target.position}) — ${synergy}% Relate Synergy.`,
          synergy,
          type: "pass",
          timestamp: `${passMinute}:12`,
        },
        ...prev.slice(0, 15),
      ]);

      // Synchronized wave movement for all 22 players!
      // When ball moves forward (target.x > 50), team shifts forward toward opponent box
      setUserPlayers((prev) =>
        prev.map((p) => {
          if (p.id === target.id) return p;
          const shiftX = target.x > 50 ? Math.min(p.baseX + (target.x - 30) * 0.28, 88) : p.baseX;
          const shiftY = p.baseY + (Math.random() * 4 - 2);
          return { ...p, x: shiftX, y: shiftY };
        })
      );

      // Opponent block shifts toward ball
      setOpponentPlayers((prev) =>
        prev.map((opp) => {
          const shiftX = Math.max(opp.baseX - (target.x - 20) * 0.22, 28);
          const shiftY = opp.baseY + (target.y - opp.baseY) * 0.18;
          return { ...opp, x: shiftX, y: shiftY };
        })
      );

      // Check if target is in the penalty box / shooting zone (x > 75%)
      if (target.x >= 75) {
        setIsShotInFlight(true);
        setTimeout(() => {
          // Trigger shot on goal!
          setBallPos({ x: 96, y: 50 });
          setGoalCelebration(true);
          setIsShotInFlight(false);
          setIsPlaying(false);
          setXG((prev) => Math.min(prev + 0.42, 2.85));

          setCommentary((prev) => [
            {
              id: `comm_goal_${Date.now()}`,
              text: `⚽ GOAL! ${target.name} clinically finishes into bottom corner after continuous Relate synergy chain!`,
              synergy: 99,
              type: "goal",
              timestamp: `${passMinute}:45`,
            },
            ...prev,
          ]);
        }, 600 / speed);
      }
    },
    [currentHolder, goalCelebration, passesCount, speed]
  );

  // Interval timer for real-time simulation
  useEffect(() => {
    if (!isPlaying || goalCelebration) return;

    const intervalTime = (1200 / speed);
    const timer = setInterval(() => {
      if (passingOptions.length > 0) {
        const topOption = passingOptions[0];
        executePass(topOption.targetPlayer, topOption.synergy, topOption.reason);
      }
    }, intervalTime);

    return () => clearInterval(timer);
  }, [isPlaying, passingOptions, executePass, goalCelebration, speed]);

  // Reset to initial kickoff
  const handleReset = () => {
    setIsPlaying(false);
    setGoalCelebration(false);
    setIsShotInFlight(false);
    setPassesCount(0);
    setXG(0.12);

    // Reset user players to base
    setUserPlayers((prev) =>
      prev.map((p) => ({
        ...p,
        x: p.baseX,
        y: p.baseY,
      }))
    );

    // Reset opponent players to base
    setOpponentPlayers(
      DEFAULT_OPPONENTS.map((opp) => ({
        ...opp,
        team: "opponent",
      }))
    );

    // Return ball to GK
    const gk = userPlayers.find((p) => p.position.includes("GK")) || userPlayers[0];
    if (gk) {
      setBallPos({ x: gk.baseX + 2, y: gk.baseY });
      setBallHolderId(gk.id);
    }

    setCommentary((prev) => [
      {
        id: `comm_reset_${Date.now()}`,
        text: `Play reset to kickoff. Formations returned to base tactical shape.`,
        synergy: 90,
        type: "tactic",
        timestamp: "00:00",
      },
      ...prev.slice(0, 8),
    ]);
  };

  const activePlaystyle = PLAYSTYLES.find((p) => p.id === playstyle) || PLAYSTYLES[0];

  return (
    <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* TOP HEADER & CONTROLS HUD */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-2 border-b border-white/10">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl font-black tracking-tight text-white flex items-center gap-2.5">
              11v11 Match Simulator
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-md bg-emerald-500/20 text-emerald-300 border border-emerald-400/50">
                RELATE GRAPH DRIVEN
              </span>
            </h1>
          </div>
          <p className="text-sm sm:text-base text-muted mt-1 max-w-2xl">
            Simulate live synchronized passing waves between your Starting XI and Opponent AI, ranked by real-time graph synergy.
          </p>
        </div>

        {/* Playback Controls & Speed Toggle */}
        <div className="flex flex-wrap items-center gap-2.5 self-start lg:self-auto">
          {/* Playstyle Selector */}
          <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface-2 border border-white/15">
            <span className="text-[11px] font-mono text-muted uppercase font-bold px-1.5 hidden sm:inline">
              Tactics:
            </span>
            <select
              value={playstyle}
              onChange={(e) => setPlaystyle(e.target.value as Playstyle)}
              className="text-xs font-bold rounded-lg border-0 bg-transparent px-2.5 py-1.5 text-foreground focus:outline-none focus:ring-1 focus:ring-amber-400 font-mono"
            >
              {PLAYSTYLES.map((ps) => (
                <option key={ps.id} value={ps.id} className="bg-slate-900 text-white">
                  {ps.name} ({ps.tag})
                </option>
              ))}
            </select>
          </div>

          {/* Speed Toggle (1x / 2x) */}
          <button
            type="button"
            onClick={() => setSpeed((prev) => (prev === 1 ? 2 : 1))}
            className="px-2.5 py-1.5 rounded-xl border border-white/15 bg-surface text-xs font-mono font-bold text-muted hover:text-white transition-colors"
            title="Toggle Simulation Speed"
          >
            {speed}x SPEED
          </button>

          {/* Reset Button */}
          <Button
            variant="outline"
            size="sm"
            onClick={handleReset}
            className="text-xs gap-1.5 font-bold h-9 border-white/20 hover:border-amber-400"
          >
            <RotateCcw className="w-3.5 h-3.5 text-amber-400" />
            <span>Reset</span>
          </Button>

          {/* Simulate / Pause Primary Action */}
          <Button
            variant="primary"
            size="sm"
            onClick={() => setIsPlaying(!isPlaying)}
            className="text-xs sm:text-sm gap-2 font-black h-9 px-4 bg-gradient-to-r from-emerald-500 via-emerald-400 to-amber-400 text-slate-950 border border-amber-300 shadow-[0_0_20px_rgba(16,185,129,0.4)]"
          >
            {isPlaying ? (
              <>
                <Pause className="w-4 h-4 fill-slate-950" />
                <span>Pause Real-Time</span>
              </>
            ) : (
              <>
                <Play className="w-4 h-4 fill-slate-950" />
                <span>Simulate Real-Time</span>
              </>
            )}
          </Button>

          <Link href="/squad">
            <Button variant="ghost" size="sm" className="text-xs text-muted hover:text-white h-9">
              <span>Back to Squad</span>
              <ArrowRight className="w-3.5 h-3.5 ml-1" />
            </Button>
          </Link>
        </div>
      </div>

      {/* FULL-STADIUM 11v11 BROADCAST PITCH CANVAS */}
      <div className="relative w-full rounded-3xl border-2 border-white/20 bg-slate-950 shadow-[0_25px_60px_rgba(0,0,0,0.85)] overflow-hidden">
        {/* Goal celebration splash overlay */}
        {goalCelebration && (
          <div className="absolute inset-0 z-40 bg-black/75 backdrop-blur-md flex flex-col items-center justify-center space-y-4 animate-fadeIn">
            <div className="w-20 h-20 rounded-full bg-gradient-to-tr from-amber-400 to-emerald-400 flex items-center justify-center text-4xl shadow-[0_0_40px_rgba(251,191,36,0.8)] animate-bounce">
              ⚽
            </div>
            <h2 className="text-3xl sm:text-5xl font-black text-white tracking-tight drop-shadow-lg">
              GOAL SCORED!
            </h2>
            <p className="text-base sm:text-lg text-emerald-300 font-mono font-bold max-w-lg text-center px-4">
              {currentHolder?.name} finds the net! Passing chain completed with {passesCount} passes at 96% avg Relate Graph synergy.
            </p>
            <div className="flex items-center gap-3 pt-2">
              <Button variant="primary" size="lg" onClick={handleReset} className="font-bold gap-2">
                <RotateCcw className="w-4 h-4" />
                <span>Reset for Next Attack</span>
              </Button>
            </div>
          </div>
        )}

        {/* Top Pitch Match Status Bar */}
        <div className="flex items-center justify-between px-4 sm:px-6 py-2.5 bg-slate-950/90 border-b border-white/10 backdrop-blur-md text-xs font-mono">
          <div className="flex items-center gap-3">
            <div className="flex items-center gap-1.5 text-emerald-400 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-400 animate-pulse" />
              <span>Apex FC (Starting XI)</span>
            </div>
            <span className="text-muted">•</span>
            <div className="flex items-center gap-1.5 text-rose-400 font-bold">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-400" />
              <span>Opponent AI (Crimson XI)</span>
            </div>
          </div>

          <div className="flex items-center gap-4 text-white">
            <span>Passes: <strong className="text-emerald-400">{passesCount}</strong></span>
            <span>xG: <strong className="text-amber-400">{xG.toFixed(2)}</strong></span>
            <span className="hidden sm:inline">Active Playstyle: <strong className="text-amber-300">{activePlaystyle.name}</strong></span>
          </div>
        </div>

        {/* Broadcast SVG Pitch: 16:10 Horizontal Field */}
        <div
          className="relative w-full overflow-hidden select-none"
          style={{
            aspectRatio: "16 / 9.5",
            backgroundColor: "var(--pitch-a, #0d381e)",
          }}
        >
          {/* SVG Pitch Grass Texture & Boundary Markings */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 1000 625"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            <defs>
              <pattern id="simPitchStripes" width="100" height="625" patternUnits="userSpaceOnUse">
                <rect width="50" height="625" fill="#0d381e" />
                <rect x="50" width="50" height="625" fill="#0f4223" />
              </pattern>
              <linearGradient id="solidGoldGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="#10B981" />
                <stop offset="50%" stopColor="#F59E0B" />
                <stop offset="100%" stopColor="#FBBF24" />
              </linearGradient>
              <filter id="glowGold" x="-20%" y="-20%" width="140%" height="140%">
                <feGaussianBlur stdDeviation="3.5" result="blur" />
                <feComposite in="SourceGraphic" in2="blur" operator="over" />
              </filter>
            </defs>

            {/* Alternating Grass Stripes */}
            <rect width="1000" height="625" fill="url(#simPitchStripes)" />

            {/* Stadium Pitch Markings in High-Contrast White */}
            <g stroke="#ffffff" strokeWidth="2.5" opacity="0.65">
              {/* Perimeter */}
              <rect x="25" y="25" width="950" height="575" rx="4" />
              {/* Halfway line */}
              <line x1="500" y1="25" x2="500" y2="600" />
              {/* Center Circle & Spot */}
              <circle cx="500" cy="312.5" r="75" />
              <circle cx="500" cy="312.5" r="4" fill="#ffffff" />

              {/* Left Penalty Box (User GK) */}
              <rect x="25" y="162.5" width="145" height="300" />
              <rect x="25" y="237.5" width="50" height="150" />
              <circle cx="110" cy="312.5" r="3.5" fill="#ffffff" />
              <path d="M 170 262.5 A 75 75 0 0 1 170 362.5" />

              {/* Right Penalty Box (Opponent Goal) */}
              <rect x="830" y="162.5" width="145" height="300" />
              <rect x="925" y="237.5" width="50" height="150" />
              <circle cx="890" cy="312.5" r="3.5" fill="#ffffff" />
              <path d="M 830 262.5 A 75 75 0 0 0 830 362.5" />

              {/* Goalposts */}
              <rect x="13" y="272.5" width="12" height="80" stroke="#F59E0B" strokeWidth="2" opacity="0.9" />
              <rect x="975" y="272.5" width="12" height="80" stroke="#F59E0B" strokeWidth="2" opacity="0.9" />
            </g>

            {/* RELATE GRAPH SYNERGY RANKED PASSING ARROWS */}
            {currentHolder &&
              passingOptions.map((opt) => {
                const x1 = currentHolder.x * 10;
                const y1 = currentHolder.y * 6.25;
                const x2 = opt.targetPlayer.x * 10;
                const y2 = opt.targetPlayer.y * 6.25;

                const isTop = opt.rank === 1;

                return (
                  <g key={`arrow_${opt.targetPlayer.id}`}>
                    {/* Glowing Passing Line */}
                    <line
                      x1={x1}
                      y1={y1}
                      x2={x2}
                      y2={y2}
                      stroke={isTop ? "url(#solidGoldGrad)" : "#38BDF8"}
                      strokeWidth={isTop ? "4" : "2.5"}
                      strokeDasharray={isTop ? "none" : "8 4"}
                      filter={isTop ? "url(#glowGold)" : undefined}
                      opacity={isTop ? 0.95 : 0.65}
                    />

                    {/* Arrowhead */}
                    <circle
                      cx={x2}
                      cy={y2}
                      r={isTop ? 6 : 4}
                      fill={isTop ? "#FBBF24" : "#38BDF8"}
                      filter={isTop ? "url(#glowGold)" : undefined}
                    />

                    {/* Synergy score badge along trajectory */}
                    <g transform={`translate(${(x1 + x2) / 2}, ${(y1 + y2) / 2 - 8})`}>
                      <rect
                        x="-30"
                        y="-10"
                        width="60"
                        height="18"
                        rx="5"
                        fill="#020617"
                        stroke={isTop ? "#F59E0B" : "#38BDF8"}
                        strokeWidth="1.5"
                        opacity="0.9"
                      />
                      <text
                        x="0"
                        y="3"
                        textAnchor="middle"
                        fill={isTop ? "#FDE68A" : "#BAE6FD"}
                        fontSize="9.5"
                        fontWeight="900"
                        fontFamily="ui-monospace, monospace"
                      >
                        {opt.synergy}% Syn
                      </text>
                    </g>
                  </g>
                );
              })}
          </svg>

          {/* 11 OPPONENT AI PLAYERS (Crimson Tokens) */}
          {opponentPlayers.map((opp) => (
            <div
              key={opp.id}
              style={{
                left: `${opp.x}%`,
                top: `${opp.y}%`,
                transform: "translate(-50%, -50%)",
                transition: "all 0.5s ease-out",
              }}
              className="absolute z-10 flex flex-col items-center pointer-events-none select-none"
            >
              <div className="w-10 h-10 sm:w-12 sm:h-12 rounded-full border-2 border-rose-500 bg-slate-950 flex items-center justify-center font-mono font-black text-rose-300 text-xs sm:text-sm shadow-[0_0_15px_rgba(244,63,94,0.4)]">
                #{opp.number}
                <span className="absolute -top-1 -right-1 px-1 py-0.2 rounded text-[9px] font-mono bg-rose-500 text-slate-950 font-bold uppercase">
                  {opp.position}
                </span>
              </div>
              <span className="mt-1 px-1.5 py-0.2 rounded text-[10px] font-mono bg-black/80 text-rose-200 border border-rose-500/30 truncate max-w-[80px]">
                {opp.name}
              </span>
            </div>
          ))}

          {/* 11 USER SQUAD PLAYERS (Emerald & Gold Tokens) */}
          {userPlayers.map((player) => {
            const isBallCarrier = player.id === ballHolderId;
            const isTopOption = passingOptions[0]?.targetPlayer.id === player.id;
            const isSecondaryOption = passingOptions[1]?.targetPlayer.id === player.id;

            return (
              <div
                key={player.id}
                style={{
                  left: `${player.x}%`,
                  top: `${player.y}%`,
                  transform: "translate(-50%, -50%)",
                  transition: "all 0.5s cubic-bezier(0.2, 0.8, 0.2, 1)",
                }}
                onClick={() => {
                  if (player.id !== ballHolderId) {
                    const opt = passingOptions.find((o) => o.targetPlayer.id === player.id);
                    executePass(player, opt?.synergy || 85, "Direct tactical command pass");
                  }
                }}
                className={cn(
                  "absolute z-20 flex flex-col items-center cursor-pointer select-none group transition-transform",
                  "hover:scale-115 active:scale-95"
                )}
                title={`Click to pass ball to ${player.name}`}
              >
                {/* Circular Player Token */}
                <div
                  className={cn(
                    "relative w-12 h-12 sm:w-14 sm:h-14 rounded-full border-2 flex items-center justify-center font-black shadow-2xl transition-all overflow-hidden",
                    isBallCarrier
                      ? "border-amber-400 ring-4 ring-amber-400/70 scale-110 shadow-[0_0_25px_rgba(251,191,36,0.8)] bg-slate-950"
                      : isTopOption
                      ? "border-amber-300 ring-2 ring-amber-400/50 bg-slate-900 shadow-[0_0_18px_rgba(251,191,36,0.4)]"
                      : isSecondaryOption
                      ? "border-sky-400 ring-2 ring-sky-400/40 bg-slate-900 shadow-[0_0_15px_rgba(56,189,248,0.3)]"
                      : "border-emerald-400/80 bg-slate-950"
                  )}
                >
                  {player.avatarUrl ? (
                    <>
                      <img
                        src={player.avatarUrl}
                        alt={player.name}
                        className="w-full h-full object-cover rounded-full pointer-events-none"
                      />
                      <span className="absolute bottom-0 left-0 px-1 py-0.2 rounded-tr text-[9px] font-mono font-black bg-slate-950/90 text-amber-300">
                        #{player.number}
                      </span>
                    </>
                  ) : (
                    <span className="font-mono text-white text-xs sm:text-sm font-black">
                      #{player.number}
                    </span>
                  )}

                  {/* Position Badge */}
                  <span className="absolute -top-1 -right-1 px-1.5 py-0.2 rounded text-[9px] font-mono font-black uppercase bg-emerald-400 text-slate-950 shadow-md">
                    {player.position}
                  </span>

                  {/* Leadership Armband */}
                  {player.leadershipRole === "captain" && (
                    <span
                      title="Team Captain"
                      className="absolute -top-1 -left-1 px-1 py-0.2 rounded text-[9px] font-mono font-black bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 border border-amber-300 shadow"
                    >
                      C
                    </span>
                  )}
                  {player.leadershipRole === "vice_captain" && (
                    <span
                      title="Vice-Captain"
                      className="absolute -top-1 -left-1 px-1 py-0.2 rounded text-[8px] font-mono font-black bg-white text-slate-950 border border-white shadow"
                    >
                      VC
                    </span>
                  )}
                </div>

                {/* Name Pill with Significant Factor */}
                <div
                  className={cn(
                    "mt-1 px-2 py-0.5 rounded-md text-[11px] sm:text-xs font-bold text-center truncate max-w-[100px] shadow-lg border transition-colors",
                    isBallCarrier
                      ? "bg-amber-400 text-slate-950 border-amber-300 font-black"
                      : "bg-slate-950/90 text-white/95 border-white/20"
                  )}
                >
                  {player.name.split(" ")[0]}
                </div>
              </div>
            );
          })}

          {/* THE MATCH BALL */}
          <div
            style={{
              left: `${ballPos.x}%`,
              top: `${ballPos.y}%`,
              transform: "translate(-50%, -50%)",
              transition: isShotInFlight
                ? "all 0.5s ease-in"
                : "all 0.45s cubic-bezier(0.25, 1, 0.5, 1)",
            }}
            className="absolute z-30 pointer-events-none select-none"
          >
            <div className="w-5 h-5 sm:w-6 sm:h-6 rounded-full bg-white border border-slate-900 shadow-[0_0_18px_rgba(255,255,255,0.9)] flex items-center justify-center text-xs animate-spin">
              ⚽
            </div>
          </div>
        </div>
      </div>

      {/* MATCH COMMENTARY & GRAPH SYNERGY READOUT */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        {/* Left Column: Live Graph Synergy Analysis (8 cols) */}
        <div className="lg:col-span-8 p-5 rounded-3xl border border-white/15 bg-surface-2/80 backdrop-blur-xl space-y-4 shadow-xl">
          <div className="flex items-center justify-between pb-2 border-b border-white/10">
            <div className="flex items-center gap-2">
              <Compass className="w-5 h-5 text-amber-400" />
              <h2 className="text-base sm:text-lg font-black text-white">
                Live Graph Synergy & Match Flow
              </h2>
            </div>
            <Badge variant="primary" size="sm">
              Cypher Multi-Hop Synced
            </Badge>
          </div>

          {/* Current Ball Holder Breakdown */}
          {currentHolder && (
            <div className="p-3.5 rounded-2xl border border-amber-400/30 bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="space-y-1">
                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono uppercase text-amber-400 font-bold">
                    Ball in Possession:
                  </span>
                  <span className="font-bold text-white text-sm">
                    {currentHolder.name} (#{currentHolder.number}, {currentHolder.position})
                  </span>
                  {currentHolder.leadershipRole === "captain" && (
                    <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-400 text-slate-950">
                      Captain (C)
                    </span>
                  )}
                </div>
                <p className="text-xs text-muted">
                  {currentHolder.significantFactor ? (
                    <>⭐ <strong>{currentHolder.significantFactor}:</strong> Dictates attacking distribution according to {activePlaystyle.name} principles.</>
                  ) : (
                    `Maintains ${currentHolder.position} spacing and connects build-up passing lanes.`
                  )}
                </p>
              </div>

              {/* Quick Passing Buttons */}
              <div className="flex items-center gap-2 shrink-0">
                {passingOptions.slice(0, 2).map((opt) => (
                  <Button
                    key={opt.targetPlayer.id}
                    variant={opt.rank === 1 ? "primary" : "secondary"}
                    size="sm"
                    onClick={() => executePass(opt.targetPlayer, opt.synergy, opt.reason)}
                    className="text-xs font-bold h-8 gap-1.5"
                  >
                    <span>➔ {opt.targetPlayer.name.split(" ")[0]}</span>
                    <span className="font-mono text-[10px] opacity-80">{opt.synergy}%</span>
                  </Button>
                ))}
              </div>
            </div>
          )}

          {/* Feed of Real-Time Match Events */}
          <div className="space-y-2 max-h-[220px] overflow-y-auto pr-1 scrollbar-thin">
            {commentary.map((comm) => (
              <div
                key={comm.id}
                className={cn(
                  "p-2.5 rounded-xl border text-xs flex items-center justify-between gap-3 transition-colors",
                  comm.type === "goal"
                    ? "border-emerald-400/70 bg-emerald-950/40 text-emerald-200 font-bold shadow-md"
                    : comm.type === "pass"
                    ? "border-white/10 bg-slate-950/60 text-white/90"
                    : "border-white/5 bg-slate-950/40 text-muted"
                )}
              >
                <div className="flex items-center gap-2 min-w-0">
                  <span className="text-[10px] font-mono text-muted shrink-0">{comm.timestamp}</span>
                  <span className="truncate">{comm.text}</span>
                </div>
                <span className="font-mono text-[10px] font-bold text-amber-400 shrink-0">
                  {comm.synergy}% Synergy
                </span>
              </div>
            ))}
          </div>
        </div>

        {/* Right Column: Tactical Playstyle Dossier (4 cols) */}
        <div className="lg:col-span-4 p-5 rounded-3xl border border-white/15 bg-surface-2/80 backdrop-blur-xl space-y-4 shadow-xl">
          <div className="flex items-center gap-2 pb-2 border-b border-white/10">
            <Shield className="w-5 h-5 text-amber-400" />
            <h2 className="text-base sm:text-lg font-black text-white">
              Tactical Playstyle
            </h2>
          </div>

          <div className="space-y-3">
            <div>
              <span className="text-xl font-black text-amber-300 block">
                {activePlaystyle.name}
              </span>
              <span className="text-xs font-mono text-muted block mt-0.5">
                {activePlaystyle.tag}
              </span>
            </div>

            <p className="text-xs sm:text-sm text-white/80 leading-relaxed">
              {activePlaystyle.tacticalFocus}
            </p>

            <div className="p-3 rounded-2xl border border-white/10 bg-slate-950/60 space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-muted font-mono">Key Factor:</span>
                <span className="font-bold text-emerald-400">⭐ {activePlaystyle.preferredFactor}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted font-mono">Passing Rhythm:</span>
                <span className="font-bold text-white">{speed === 2 ? "High (2x)" : "Standard (1x)"}</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-muted font-mono">Passing Channels:</span>
                <span className="font-bold text-amber-300">{passingOptions.length} Active Lines</span>
              </div>
            </div>

            <div className="pt-1">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const currentIndex = PLAYSTYLES.findIndex((p) => p.id === playstyle);
                  const nextIndex = (currentIndex + 1) % PLAYSTYLES.length;
                  setPlaystyle(PLAYSTYLES[nextIndex].id);
                }}
                className="w-full text-xs font-bold border-white/20 hover:border-amber-400"
              >
                <span>Cycle Tactical Playstyle</span>
                <ChevronRight className="w-4 h-4 ml-1" />
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

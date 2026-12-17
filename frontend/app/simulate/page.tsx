"use client";

import React, { useState, useEffect, useLayoutEffect, useMemo, useCallback, useRef, memo } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import {
  getStoredSimulateData,
  setStoredSimulateData,
  SimulateStoreData,
  getStoredSquad,
  setStoredSquad,
  normalizePlayer,
  getStoredRegion,
  OpponentStrengthPreset,
} from "@/lib/v2-store";
import {
  ENGINE_CONFIG,
  OPPONENT_STRENGTHS,
  applyScenarioPositions,
  computeTeamRatingsStrip,
  classifyRiskTier,
  evaluateAllLanes,
  evaluatePass,
  evaluateSimulateLanes,
  getPlaystyleEffects,
  mapManagerToPlaystyle,
  mapPassRisk,
  mapSquadFormation,
  mapTacticalStyleToPlaystyle,
  mapTempo,
  resolvePassAttempt,
  resolveShotAttempt,
  toEngineTeam,
  type RiskTier,
  type ReasonFactor,
} from "@/lib/engine";
import {
  calibrateTacticalPassProbability,
  evaluateSimulateLanesWithTactics,
  evaluateSimulateShot,
  resolvePassAttemptWithTactics,
  resolvePassOutcomeFromProbability,
  resolveShotAttemptWithConversion,
} from "@/lib/simulate/tactical-sim";
import { fromPitchMetres, toPitchMetres } from "@/lib/engine/adapter";
import { computeDynamicZone, deriveTeamLineHeights, dynamicFit } from "@/lib/engine/dynamicZone";
import { getOpponent11 } from "@/lib/opponent-shapes";
import { computeSynchronizedStep, placePillWithoutOverlap } from "@/lib/sync-movement";
import { useIsPortraitPitch, toDisplayCoords, toLogicalCoords } from "@/components/pitch-utils";
import {
  evaluateAllTeammatePassOptions,
  resolvePairPassOption,
  type ResolvedPassOption,
} from "@/lib/simulate/passMode";
import {
  createUndoStack,
  pushUndoSnapshot,
  popUndoSnapshot,
  clearUndoStack,
  type SimUndoSnapshot,
} from "@/lib/simulate/undoStack";
import {
  createEmptyRecordedPlay,
  parseRecordedPlayState,
  type RecordedActionStep,
  type RecordedPlayState,
} from "./replay";
import {
  api,
  PlayerRosterItem,
  SimulateRequest,
  SimulateResponse,
  SimStep,
  SimPlayerCoordinates,
  SetPieceRoleDetail,
  SimulateStepRequest,
  SimulateStepResponse,
  TacticalPathway,
  PathwayRiskLevel,
  RangnickAdvisorResponse,
} from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import {
  getDefaultOpponentShapeId,
  getFormatConfig,
  getFormatFormationById,
  getFormatOpponentShapes,
  MATCH_FORMATS,
  normalizeMatchFormat,
  type MatchFormat,
} from "@/lib/formats";
import {
  applyFormatPassCalibration,
  applyFormatShotCalibration,
  getFormatOpponents,
  getFormatSeedSquad,
} from "@/lib/simulate/format-engine";
import { SAMPLE_NEUTRAL_XI, SAMPLE_BENCH_RESERVES } from "@/lib/neutral-squad";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { useAnimatedPresence } from "@/lib/use-animated-presence";
import { TacticalLoader } from "@/components/tactical-loader";
import { PitchBoardSkeleton } from "@/components/ui/skeleton";
import { LanguageSelector } from "@/components/language-selector";
import { getStoredLanguage } from "@/lib/languages";
import { PossessionLostPopup } from "@/components/simulate/PossessionLostPopup";
import { ShotOutcomeOverlay, type NonGoalShotOutcome } from "@/components/simulate/ShotOutcomeOverlay";
import { SecondaryLanes } from "@/components/simulate/SecondaryLanes";
import { computeSecondaryLanesFromContext, type SecondaryLaneOption } from "@/lib/simulate/secondaryLanes";
import { chooseSimulateFormationId } from "@/lib/simulate/formation";
import { normalizeSimulateScenario } from "@/lib/simulate/scenario";
import { computeSvgLaneArrow } from "@/lib/simulate/arrowGeometry";
import {
  Play,
  Pause,
  RotateCcw,
  Shield,
  Zap,
  Target,
  PanelRightClose,
  PanelRightOpen,
  ChevronDown,
  ChevronUp,
  Globe,
  Compass,
  SlidersHorizontal,
  TrendingUp,
  Activity,
  Award,
  Users,
  Footprints,
  Clock,
  Layers,
  Flame,
  GitBranch,
  Undo,
  Network,
  Share2,
  Database,
  Code2,
  Download,
  AlertTriangle,
  Eye,
  EyeOff,
  HelpCircle,
  X,
  SkipBack,
  SkipForward,
  Square,
  Crosshair,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { DetailedParticleFootball } from "@/components/ui/detailed-football";

type SimScenarioMode = "open_play" | "throw_in" | "free_kick";
type SimPlaystyle = "tiki_taka" | "gegenpressing" | "possession" | "counter_attack" | "low_block";
type OpponentShape = string;
type ThrowInZone = "attacking_third" | "midfield" | "defensive_escape";
type FreeKickType = "direct" | "indirect" | "cross" | "trick";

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

const DEFAULT_XT_GRID: number[][] = [
  [0.005, 0.007, 0.009, 0.012, 0.014, 0.018, 0.024, 0.032, 0.046, 0.065, 0.092, 0.125],
  [0.006, 0.008, 0.011, 0.014, 0.018, 0.024, 0.034, 0.049, 0.076, 0.115, 0.165, 0.210],
  [0.007, 0.009, 0.013, 0.018, 0.024, 0.034, 0.052, 0.082, 0.142, 0.215, 0.260, 0.285],
  [0.007, 0.010, 0.014, 0.019, 0.026, 0.038, 0.060, 0.098, 0.175, 0.245, 0.278, 0.295],
  [0.007, 0.010, 0.014, 0.019, 0.026, 0.038, 0.060, 0.098, 0.175, 0.245, 0.278, 0.295],
  [0.007, 0.009, 0.013, 0.018, 0.024, 0.034, 0.052, 0.082, 0.142, 0.215, 0.260, 0.285],
  [0.006, 0.008, 0.011, 0.014, 0.018, 0.024, 0.034, 0.049, 0.076, 0.115, 0.165, 0.210],
  [0.005, 0.007, 0.009, 0.012, 0.014, 0.018, 0.024, 0.032, 0.046, 0.065, 0.092, 0.125],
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

interface OppositionScenario {
  id: string;
  title: string;
  shortTitle: string;
  opponentShape: OpponentShape;
  playstyle: SimPlaystyle;
  targetRole: string;
  targetFactor: string;
  setupCue: string;
  triggerCue: string;
  keyPassCue: string;
  badge: string;
  tagline: string;
}

const OPPOSITION_SCENARIOS: OppositionScenario[] = [
  {
    id: "low_block",
    title: "Break Park-the-Bus / 5-4-1 Low Block",
    shortTitle: "5-4-1 Low Block",
    opponentShape: "5_4_1",
    playstyle: "possession",
    targetRole: "CM",
    targetFactor: "Playmaker",
    setupCue: "Overload half-spaces to pin the 5-man defensive backline.",
    triggerCue: "Opponent block shifts centrally to compress Zone 14.",
    keyPassCue: "Rapid weak-side switch in <4s to isolate the 1v1 winger on far touchline.",
    badge: "Overload & Switch",
    tagline: "Overload half-spaces + rapid weak-side switch in <4s to isolate the 1v1 winger (Possession Control vs 5-4-1 Low Block).",
  },
  {
    id: "high_press",
    title: "Beat High Press (Press Resistance)",
    shortTitle: "4-3-3 High Press",
    opponentShape: "4_3_3",
    playstyle: "tiki_taka",
    targetRole: "CB",
    targetFactor: "Ball-Playing CB",
    setupCue: "Pivot drops between CBs creating a 3v2 build-up overload.",
    triggerCue: "Opponent front-3 triggers aggressive, high-line press.",
    keyPassCue: "Third-man bounce pass through pivot to bypass the first pressing line.",
    badge: "Press Resistance",
    tagline: "Pivot drop between CBs + third-man bounce pass to bypass the first pressing line (Tiki-Taka vs 4-3-3 High Press).",
  },
  {
    id: "control_tempo",
    title: "Control Tempo (Possession Dominance)",
    shortTitle: "4-4-2 Mid-Block",
    opponentShape: "4_4_2",
    playstyle: "possession",
    targetRole: "RB",
    targetFactor: "Box-to-Box Engine",
    setupCue: "Inverted fullback steps inside forming a central 3-2 diamond.",
    triggerCue: "Opponent 4-4-2 midfield line holds flat without vertical depth.",
    keyPassCue: "Line-breaking diagonal pass into attacking midfielder half-space pocket.",
    badge: "Numerical Superiority",
    tagline: "Diamond circulation + inverted fullback numerical superiority in midfield (Possession Control vs 4-4-2 Mid-Block).",
  },
  {
    id: "counter_press",
    title: "Stop Opposition Counter-Attacks",
    shortTitle: "Stop Counter-Attack",
    opponentShape: "4_4_2",
    playstyle: "gegenpressing",
    targetRole: "ST",
    targetFactor: "Clinical Finisher",
    setupCue: "Rest-defense 2-3 locking structure behind the attacking phase.",
    triggerCue: "Turnover or clearance in the opposition penalty area.",
    keyPassCue: "Immediate 6-second counter-press swarm trap to pin and regain ball.",
    badge: "Gegenpress Trap",
    tagline: "Rest-defense 2-3 locking structure + immediate 6-second counter-press trap on turnover (Gegenpressing vs Counter-Attack).",
  },
];

const FORMAT_OPPOSITION_SCENARIOS: Record<MatchFormat, OppositionScenario[]> = {
  "5v5": [
    {
      id: "5v5_diamond_press",
      title: "Beat 1-2-1 Diamond Press",
      shortTitle: "1-2-1 Diamond Press",
      opponentShape: "5v5_1_2_1",
      playstyle: "tiki_taka",
      targetRole: "FIXO",
      targetFactor: "Playmaker",
      setupCue: "Use GK sweeper-pivot to form a 2v1 base behind the Fixo.",
      triggerCue: "Opponent Pivo curves run to screen the central Fixo.",
      keyPassCue: "Wall pass off the wide Ala to split the diamond seam.",
      badge: "GK Pivot",
      tagline: "Use GK sweeper-pivot + Ala wall pass to split the 1-2-1 Diamond Press.",
    },
    {
      id: "5v5_high_press",
      title: "Break 2-2 High Press",
      shortTitle: "2-2 High Press",
      opponentShape: "5v5_2_2",
      playstyle: "possession",
      targetRole: "PIVO",
      targetFactor: "Target Man",
      setupCue: "Drop Pivo into central pocket between the opponent pair.",
      triggerCue: "Front two step onto ball-side Fixo and Ala.",
      keyPassCue: "Firm pass into Pivo feet for third-man layoff into space.",
      badge: "Third-Man Exit",
      tagline: "Drop Pivo between lines for a third-man layoff vs 2-2 High Press.",
    },
    {
      id: "5v5_low_block",
      title: "Unlock 3-1 Low Block",
      shortTitle: "3-1 Low Block",
      opponentShape: "5v5_3_1",
      playstyle: "possession",
      targetRole: "ALA_L",
      targetFactor: "Dribbler",
      setupCue: "Pin back three with high Pivo and wide touchline Alas.",
      triggerCue: "Back three shifts tightly toward ball-side wing.",
      keyPassCue: "Quick cross-court switch to isolate weak-side shot within 16m.",
      badge: "Weak-Side Shot",
      tagline: "Cross-court switch to open a 16m shooting lane vs 3-1 Low Block.",
    },
  ],
  "7v7": [
    {
      id: "7v7_balanced",
      title: "Break 2-3-1 Balanced",
      shortTitle: "2-3-1 Balanced",
      opponentShape: "7v7_2_3_1",
      playstyle: "possession",
      targetRole: "CM",
      targetFactor: "Playmaker",
      setupCue: "Twin CBs split wide around GK to stretch the lone striker.",
      triggerCue: "Opponent midfield three shifts toward ball-side touchline.",
      keyPassCue: "Switch through central CM into weak-side half-space.",
      badge: "Half-Space Switch",
      tagline: "Split CBs + central switch to exploit wide pockets vs 2-3-1 Balanced.",
    },
    {
      id: "7v7_mid_block",
      title: "Unlock 3-2-1 Mid Block",
      shortTitle: "3-2-1 Mid Block",
      opponentShape: "7v7_3_2_1",
      playstyle: "tiki_taka",
      targetRole: "ST",
      targetFactor: "Clinical Finisher",
      setupCue: "Pin wing defenders while midfielder drops into retreat pocket.",
      triggerCue: "Double pivot steps forward to press the ball carrier.",
      keyPassCue: "Vertical bounce pass into pocket behind the 2-man midfield.",
      badge: "Pocket Penetration",
      tagline: "Vertical bounce pass behind twin pivots vs 3-2-1 Mid Block.",
    },
    {
      id: "7v7_diamond",
      title: "Beat 2-1-2-1 Diamond",
      shortTitle: "2-1-2-1 Diamond",
      opponentShape: "7v7_2_1_2_1",
      playstyle: "gegenpressing",
      targetRole: "LM",
      targetFactor: "Box-to-Box Engine",
      setupCue: "Attack flanks outside the narrow diamond screen.",
      triggerCue: "Opponent AMs pinch centrally to block holding pass.",
      keyPassCue: "Quick wide progression + cutback across the 6-yard lane.",
      badge: "Flank Overload",
      tagline: "Bypass narrow diamond via wide overload + cutback vs 2-1-2-1.",
    },
  ],
  "9v9": [
    {
      id: "9v9_high_press",
      title: "Beat 3-2-3 High Press",
      shortTitle: "3-2-3 High Press",
      opponentShape: "9v9_3_2_3",
      playstyle: "tiki_taka",
      targetRole: "CB",
      targetFactor: "Ball-Playing CB",
      setupCue: "Create a 4v3 build-up base with GK and holding pivot.",
      triggerCue: "Opponent front three presses CBs aggressively.",
      keyPassCue: "Line-breaking pass into dropping striker to turn and release wingers.",
      badge: "Press Break",
      tagline: "4v3 build-up base + striker drop to beat 3-2-3 High Press.",
    },
    {
      id: "9v9_mid_block",
      title: "Control 3-3-2 Mid Block",
      shortTitle: "3-3-2 Mid Block",
      opponentShape: "9v9_3_3_2",
      playstyle: "possession",
      targetRole: "CM",
      targetFactor: "Playmaker",
      setupCue: "Stretch midfield three horizontally with wide wingers.",
      triggerCue: "Opponent twin strikers screen the central #6.",
      keyPassCue: "Diagonal ball into half-space seam behind the midfield line.",
      badge: "Seam Control",
      tagline: "Stretch the 3-man midfield and thread diagonal passes vs 3-3-2.",
    },
    {
      id: "9v9_compact",
      title: "Break 2-4-2 Compact",
      shortTitle: "2-4-2 Compact",
      opponentShape: "9v9_2_4_2",
      playstyle: "counter_attack",
      targetRole: "ST",
      targetFactor: "Clinical Finisher",
      setupCue: "Attract midfield four before attacking space behind the high CB pair.",
      triggerCue: "Midfield bank steps high to squeeze central zones.",
      keyPassCue: "Early angled ball into final third behind the back two.",
      badge: "Vertical Release",
      tagline: "Attract the midfield 4 and release runners behind the back two vs 2-4-2.",
    },
  ],
  "11v11": OPPOSITION_SCENARIOS,
};

// Shared risk-tier palette used by Pitch SVG, Legend, Tooltip, and Playcard Export
const PASS_TIER_COLORS: Record<
  PathwayRiskLevel,
  {
    stroke: string;
    marker: string;
    markerId: string;
    text: string;
    bg: string;
    labelKey: string;
    fallbackLabel: string;
  }
> = {
  defensive: {
    stroke: "#38bdf8",
    marker: "url(#arrow-defensive)",
    markerId: "arrow-defensive",
    text: "#38bdf8",
    bg: "rgba(8,47,73,0.95)",
    labelKey: "simulate.defensive",
    fallbackLabel: "Defensive",
  },
  fair: {
    stroke: "#22c55e",
    marker: "url(#arrow-fair)",
    markerId: "arrow-fair",
    text: "#22c55e",
    bg: "rgba(5,46,22,0.95)",
    labelKey: "simulate.fair",
    fallbackLabel: "Fair",
  },
  risky: {
    stroke: "#fbbf24",
    marker: "url(#arrow-risky)",
    markerId: "arrow-risky",
    text: "#fbbf24",
    bg: "rgba(69,26,3,0.95)",
    labelKey: "simulate.risky",
    fallbackLabel: "Risky",
  },
  super_risky: {
    stroke: "#fb7185",
    marker: "url(#arrow-super-risky)",
    markerId: "arrow-super-risky",
    text: "#fda4af",
    bg: "rgba(76,5,25,0.95)",
    labelKey: "simulate.superRisky",
    fallbackLabel: "Super Risky",
  },
};

const RISK_TIER_TO_LEVEL: Record<RiskTier, PathwayRiskLevel> = {
  Defensive: "defensive",
  Fair: "fair",
  Risky: "risky",
  "Super Risky": "super_risky",
};

function computeProgressionValueAndW(
  holder: { x: number; y: number },
  recv: { x: number; y: number },
  distanceM: number,
  engineOpps: Array<{ x: number }>,
  _unusedStyle: string,
  playstyle: string,
  passRisk: string
): { progressionValue: number; w: number } {
  const primary = mapTacticalStyleToPlaystyle(playstyle).value;
  const secondary = mapTacticalStyleToPlaystyle(playstyle).value;
  const riskVal = mapPassRisk(passRisk).value;
  const pFx = getPlaystyleEffects(primary).value;
  const sFx = getPlaystyleEffects(secondary).value;
  const secW = ENGINE_CONFIG.adapter.secondaryPlaystyleWeight;
  const blendedDirectness = pFx.directness * (1 - secW) + sFx.directness * secW;
  const riskMin = ENGINE_CONFIG.adapter.passRiskMap.safe;
  const riskMax = ENGINE_CONFIG.adapter.passRiskMap.high;
  const blendedRisk = pFx.riskAppetite * (1 - secW) + sFx.riskAppetite * secW;
  const riskInputNorm = Math.max(
    0,
    Math.min(1, (riskVal - riskMin) / Math.max(0.01, riskMax - riskMin))
  );
  const riskNorm = Math.max(0, Math.min(1, riskInputNorm * 0.65 + blendedRisk * 0.35));
  const progCfg = ENGINE_CONFIG.adapter.progression;
  const w =
    progCfg.riskExponentMin + riskNorm * (progCfg.riskExponentMax - progCfg.riskExponentMin);

  const pitchLen = ENGINE_CONFIG.pitch.lengthM;
  const halfWidth = ENGINE_CONFIG.pitch.widthM / 2;
  const metresGain = Math.max(0, recv.x - holder.x) / 45;
  let brokenLines = 0;
  for (const opp of engineOpps) {
    if (opp.x > holder.x && opp.x <= recv.x) brokenLines += 1;
  }
  const lineBreak = Math.min(1, brokenLines / 4);
  const zoneThreat =
    (recv.x / pitchLen) * 0.7 + (1 - Math.abs(recv.y - halfWidth) / halfWidth) * 0.3;
  const shortLinkPref =
    distanceM <= 25 && blendedDirectness < 0.4 ? (0.4 - blendedDirectness) * 1.4 : 0;
  const progressionValue = Math.max(
    0.2,
    Math.min(
      1.6,
      progCfg.baseValue +
      progCfg.metresGainWeight *
      (0.35 + blendedDirectness * progCfg.directnessShift) *
      metresGain +
      progCfg.lineBreakBonus * lineBreak +
      progCfg.zoneThreatWeight * zoneThreat +
      shortLinkPref
    )
  );
  return { progressionValue, w };
}

// Sequence Step for Decision Timeline
interface SequenceStep {
  stepIndex: number;
  fromPlayer: SimPlayerCoordinates;
  toPlayer: SimPlayerCoordinates;
  passMode: "pass" | "through_ball";
  pathwayId?: string;
  riskLevel?: PathwayRiskLevel;
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: any[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  pathways: TacticalPathway[];
  insight: string;
}

const useIsoLayout = typeof window !== "undefined" ? useLayoutEffect : useEffect;

const SimPitchMarkings = memo(function SimPitchMarkings({ format = "11v11" }: { format?: MatchFormat }) {
  if (format === "5v5") {
    return (
      <>
        <rect x="4" y="4" width="92" height="92" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="8" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.7)" />
        {/* 5v5 Futsal D-shaped penalty arcs */}
        <path d="M 4 28 A 14 22 0 0 1 4 72" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <path d="M 96 28 A 14 22 0 0 0 96 72" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="17" cy="50" r="0.5" fill="rgba(255,255,255,0.7)" />
        <circle cx="83" cy="50" r="0.5" fill="rgba(255,255,255,0.7)" />
      </>
    );
  }
  if (format === "7v7") {
    return (
      <>
        <rect x="4" y="4" width="92" height="92" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="9" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.7)" />
        <rect x="4" y="26" width="14" height="48" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <rect x="82" y="26" width="14" height="48" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        {/* Retreat lines */}
        <line x1="27" y1="4" x2="27" y2="96" stroke="rgba(255,255,255,0.3)" strokeWidth="0.3" strokeDasharray="1.5 1.5" />
        <line x1="73" y1="4" x2="73" y2="96" stroke="rgba(255,255,255,0.3)" strokeWidth="0.3" strokeDasharray="1.5 1.5" />
      </>
    );
  }
  if (format === "9v9") {
    return (
      <>
        <rect x="4" y="4" width="92" height="92" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="9.5" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.7)" />
        <rect x="4" y="24" width="15" height="52" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <rect x="4" y="37" width="5" height="26" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <rect x="81" y="24" width="15" height="52" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        <rect x="91" y="37" width="5" height="26" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
        {/* Final-third offside lines */}
        <line x1="34.7" y1="4" x2="34.7" y2="96" stroke="rgba(255,255,255,0.3)" strokeWidth="0.3" strokeDasharray="1.5 1.5" />
        <line x1="65.3" y1="4" x2="65.3" y2="96" stroke="rgba(255,255,255,0.3)" strokeWidth="0.3" strokeDasharray="1.5 1.5" />
      </>
    );
  }
  return (
    <>
      <rect x="4" y="4" width="92" height="92" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <line x1="50" y1="4" x2="50" y2="96" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <circle cx="50" cy="50" r="10" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <circle cx="50" cy="50" r="0.6" fill="rgba(255,255,255,0.7)" />
      <rect x="4" y="24" width="16" height="52" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <rect x="4" y="36" width="6" height="28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <circle cx="15" cy="50" r="0.5" fill="rgba(255,255,255,0.7)" />
      <rect x="80" y="24" width="16" height="52" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <rect x="90" y="36" width="6" height="28" fill="none" stroke="rgba(255,255,255,0.45)" strokeWidth="0.4" />
      <circle cx="85" cy="50" r="0.5" fill="rgba(255,255,255,0.7)" />
    </>
  );
});

const SimRatingsStrip = memo(function SimRatingsStrip({
  ownLabel,
  oppLabel,
  passingLabel,
  pressLabel,
  finishingLabel,
  defenceLabel,
  own,
  opp,
  stacked = false,
}: {
  ownLabel: string;
  oppLabel: string;
  passingLabel: string;
  pressLabel: string;
  finishingLabel: string;
  defenceLabel: string;
  own: { passing: number; press: number; finishing: number; defence: number };
  opp: { passing: number; press: number; finishing: number; defence: number };
  stacked?: boolean;
}) {
  const sides = [
    { label: ownLabel, color: "var(--accent)", data: own },
    { label: oppLabel, color: "var(--warn)", data: opp },
  ] as const;

  return (
    <div
      data-testid={stacked ? "ratings-strip-panel" : "ratings-strip"}
      className={cn(
        "w-full shrink-0 rounded-inner bg-surface/85 border border-border text-xs font-mono tabular-metric",
        stacked ? "p-2 flex flex-col gap-1.5" : "mb-1 px-2.5 py-1 flex flex-wrap lg:flex-nowrap items-center justify-between gap-x-3 gap-y-1"
      )}
    >
      {sides.map((side) => (
        <div
          key={side.label}
          className={cn(
            stacked
              ? "grid grid-cols-2 gap-x-2 gap-y-1"
              : "grid grid-cols-[28px_1fr_1fr] sm:flex items-center gap-2 flex-1 min-w-0 basis-full sm:basis-auto"
          )}
        >
          <span
            className={cn("font-black uppercase shrink-0", stacked ? "col-span-2" : "w-7 row-span-2 sm:row-span-1")}
            style={{ color: side.color }}
          >
            {side.label}
          </span>
          {(
            [
              { key: passingLabel, val: side.data.passing },
              { key: pressLabel, val: side.data.press },
              { key: finishingLabel, val: side.data.finishing },
              { key: defenceLabel, val: side.data.defence },
            ] as const
          ).map((bar) => (
            <div key={bar.key} className="flex items-center gap-1 flex-1 min-w-[40px]">
              <span className="text-muted truncate">{bar.key}</span>
              <div className="h-1.5 flex-1 rounded-badge bg-white/10 overflow-hidden min-w-[14px]">
                <div
                  className="h-full rounded-badge transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                  style={{ width: `${bar.val}%`, backgroundColor: side.color }}
                />
              </div>
              <span className="font-bold text-foreground w-5 text-right">{bar.val}</span>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
});

export default function SimulatePage() {
  const { session, hydrated: authHydrated, loginDemo } = useAuth();
  const currentTeamId = session?.team?.id || "team_demo";
  const hasActiveTeam = Boolean(session?.team);

  const [isDemoMode, setIsDemoMode] = useState(false);
  const [demoConfirmOpen, setDemoConfirmOpen] = useState(false);
  const { rendered: demoConfirmRendered, isExiting: demoConfirmExiting } = useAnimatedPresence(
    demoConfirmOpen,
    150
  );
  const demoInitDoneRef = useRef(false);
  const [simFormationId, setSimFormationId] = useState<string | null>(null);
  const [formationLocked, setFormationLocked] = useState<boolean>(false);

  // Scenario Mode Controls
  const [scenarioMode, setScenarioMode] = useState<SimScenarioMode>("open_play");
  const [opponentShape, setOpponentShape] = useState<OpponentShape>("4_4_2");
  const [opponentStrength, setOpponentStrength] = useState<OpponentStrengthPreset>("Strong");
  const [throwInZone, setThrowInZone] = useState<ThrowInZone>("midfield");
  const [freeKickType, setFreeKickType] = useState<FreeKickType>("direct");
  const [passRisk, setPassRisk] = useState<string>("balanced");
  const [tempo, setTempo] = useState<string>("normal");

  // Tactical Intelligence & Match Scenarios State
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("low_block");
  const [activeTab, setActiveTab] = useState<"pitch" | "playbook" | "rangnick">("pitch");

  const {
    region: userCountry,
    setRegion: setUserCountry,
    language: userLanguage,
    setLanguage: setUserLanguage,
    playstyle,
    setPlaystyle,
    matchFormat: storeMatchFormat,
    setMatchFormat: setStoreMatchFormat,
    t,
  } = useAppStore();

  const persistSimulateSetting = useCallback((patch: Partial<SimulateStoreData> & { formationLocked?: boolean }) => {
    setStoredSimulateData(patch as Partial<SimulateStoreData>);
  }, []);

  const markFormationLocked = useCallback(() => {
    setFormationLocked((prev) => {
      if (!prev) {
        persistSimulateSetting({ formationLocked: true });
      }
      return true;
    });
  }, [persistSimulateSetting]);

  const [coachQuery, setCoachQuery] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachResponse, setCoachResponse] = useState<RangnickAdvisorResponse | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = getStoredRegion() || userCountry;
      if (stored) setUserCountry(stored);

      const params = new URLSearchParams(window.location.search);
      if (params.get("tab") === "playbook") {
        setActiveTab("playbook");
      } else if (params.get("tab") === "rangnick") {
        setActiveTab("rangnick");
      }
    }

    const handleLangChange = (e: Event) => {
      const customEvent = e as CustomEvent<{ language: string }>;
      if (customEvent.detail?.language) {
        setUserLanguage(customEvent.detail.language);
      }
    };
    window.addEventListener("meshmat:language_changed", handleLangChange);
    return () => window.removeEventListener("meshmat:language_changed", handleLangChange);
  }, []);

  // Simulation State
  const [loading, setLoading] = useState<boolean>(false);
  const [stepLoading, setStepLoading] = useState<boolean>(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simData, setSimData] = useState<SimulateResponse | null>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  // Restore simulate settings & last run from single store (key: meshmat:v2:store) after mount
  useLayoutEffect(() => {
    try {
      const stored = getStoredSimulateData();
      if (stored) {
        if (stored.playstyle) setPlaystyle(stored.playstyle as SimPlaystyle);
        if (stored.passRisk) setPassRisk(stored.passRisk);
        if (stored.tempo) setTempo(stored.tempo);
        if (stored.scenarioMode) setScenarioMode(normalizeSimulateScenario(stored.scenarioMode) as SimScenarioMode);
        if (stored.opponentShape) setOpponentShape(stored.opponentShape as OpponentShape);
        if (stored.opponentStrength) setOpponentStrength(stored.opponentStrength);
        if (typeof stored.playSeed === "number") setPlaySeed(stored.playSeed);
        if (stored.selectedScenarioId) setSelectedScenarioId(stored.selectedScenarioId);
        if (stored.passTypeMode) setPassTypeMode(stored.passTypeMode as "auto" | "feet" | "through");
        if (stored.throwInZone) setThrowInZone(stored.throwInZone as ThrowInZone);
        if (stored.freeKickType) setFreeKickType(stored.freeKickType as FreeKickType);
        if (stored.lastRun) setSimData(stored.lastRun);
        if (Array.isArray(stored.recordedMoves)) setRecordedMoves(stored.recordedMoves);
        setRecordedPlay(parseRecordedPlayState((stored as Record<string, unknown>).recordedSequence));
      }
      const urlParams =
        typeof window !== "undefined"
          ? new URLSearchParams(window.location.search)
          : null;
      const queryScenario = urlParams?.get("scenario") || urlParams?.get("scenarioMode");
      if (queryScenario) {
        setScenarioMode(normalizeSimulateScenario(queryScenario) as SimScenarioMode);
      }
      const isDemoUrl = urlParams?.get("demo") === "1";
      if (!isDemoUrl) {
        const storedSquad = getStoredSquad();
        setSimFormationId(
          chooseSimulateFormationId({
            storedSquadFormationId: storedSquad?.formationId,
            isDemoMode: false,
          })
        );
      }
    } catch { }
  }, []);

  // Quantitative ML, Centrality, xT & Export States
  const [showXtHeatmap, setShowXtHeatmap] = useState<boolean>(false);
  const [showHubTrap, setShowHubTrap] = useState<boolean>(false);
  const [showZones, setShowZones] = useState<boolean>(false);
  const [hoveredZonePlayerId, setHoveredZonePlayerId] = useState<string | null>(null);
  const [pinnedZonePlayerId, setPinnedZonePlayerId] = useState<string | null>(null);
  const [isExportingPlaycard, setIsExportingPlaycard] = useState<boolean>(false);
  const [controlPanelCollapsed, setControlPanelCollapsed] = useState<boolean>(false);
  const [isSquadEmpty, setIsSquadEmpty] = useState<boolean>(false);
  const [shortcutsOpen, setShortcutsOpen] = useState<boolean>(false);
  const { rendered: shortcutsRendered, isExiting: shortcutsExiting } = useAnimatedPresence(
    shortcutsOpen,
    150
  );
  const shortcutsDialogRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(shortcutsOpen, shortcutsDialogRef, () => setShortcutsOpen(false));
  const laneTooltipRef = useRef<HTMLDivElement>(null);
  const [laneTooltipPos, setLaneTooltipPos] = useState<{ left: number; top: number } | null>(null);
  const [isHydrated, setIsHydrated] = useState<boolean>(false);
  const activeMatchFormat: MatchFormat = useMemo(() => {
    if (isDemoMode) return "11v11";
    if (session?.team?.format) return normalizeMatchFormat(session.team.format);
    const storedFmt = isHydrated ? getStoredSquad()?.format : undefined;
    return normalizeMatchFormat(storedFmt || storeMatchFormat || "11v11");
  }, [isDemoMode, isHydrated, session?.team?.format, storeMatchFormat]);
  const activeFormatCfg = useMemo(() => getFormatConfig(activeMatchFormat), [activeMatchFormat]);
  const formatOpponentShapes = useMemo(
    () => getFormatOpponentShapes(activeMatchFormat),
    [activeMatchFormat]
  );
  const formatScenarios = useMemo(
    () => FORMAT_OPPOSITION_SCENARIOS[activeMatchFormat],
    [activeMatchFormat]
  );
  const currentScenario = useMemo(
    () => formatScenarios.find((s) => s.id === selectedScenarioId) || formatScenarios[0],
    [formatScenarios, selectedScenarioId]
  );
  const [firstVisitHintDismissed, setFirstVisitHintDismissed] = useState<boolean>(true);
  useIsoLayout(() => {
    setIsHydrated(true);
    try {
      setFirstVisitHintDismissed(
        localStorage.getItem("meshmat:simulate-hint-dismissed") === "1"
      );
    } catch {
      setFirstVisitHintDismissed(false);
    }
  }, []);
  const dismissFirstVisitHint = useCallback(() => {
    setFirstVisitHintDismissed(true);
    try {
      localStorage.setItem("meshmat:simulate-hint-dismissed", "1");
    } catch { }
  }, []);

  // Multi-Move Play Sequence Recorder State (up to 5 consecutive moves)
  const [isRecordingPlay, setIsRecordingPlay] = useState<boolean>(false);
  const [recordedMoves, setRecordedMoves] = useState<
    Array<{
      moveIndex: number;
      fromName: string;
      toName: string;
      fromId: string;
      toId: string;
      userPlayers: SimPlayerCoordinates[];
      opponentPlayers: any[];
      ballPos: { x: number; y: number };
      ballHolderId: string;
      insight?: string;
    }>
  >([]);
  const [isReplayingSequence, setIsReplayingSequence] = useState<boolean>(false);
  const [replayStepIdx, setReplayStepIdx] = useState<number>(-1);

  // Versioned Full-Sequence Action Recorder & Video-Style Replay (D13c)
  const [recordedPlay, setRecordedPlay] = useState<RecordedPlayState>(() => createEmptyRecordedPlay());
  const [isReplayMode, setIsReplayMode] = useState<boolean>(false);
  const [isReplayPlaying, setIsReplayPlaying] = useState<boolean>(false);
  const [replayCursor, setReplayCursor] = useState<number>(0);
  const [replaySpeed, setReplaySpeed] = useState<0.5 | 1 | 2>(1);
  const [replayEmptyMsg, setReplayEmptyMsg] = useState<string | null>(null);
  const recordingStartMsRef = useRef<number | null>(null);
  const recordedPlayRef = useRef<RecordedPlayState>(recordedPlay);
  recordedPlayRef.current = recordedPlay;

  const persistRecordedPlay = useCallback(
    (next: RecordedPlayState) => {
      recordedPlayRef.current = next;
      setRecordedPlay(next);
      persistSimulateSetting({ recordedSequence: next } as unknown as Partial<SimulateStoreData>);
    },
    [persistSimulateSetting]
  );

  const clearRecordedPlay = useCallback(() => {
    recordingStartMsRef.current = null;
    setIsReplayMode(false);
    setIsReplayPlaying(false);
    setReplayCursor(0);
    setReplayEmptyMsg(null);
    persistRecordedPlay(createEmptyRecordedPlay());
  }, [persistRecordedPlay]);

  const appendRecordedStep = useCallback(
    (
      initial: {
        userPlayers: SimPlayerCoordinates[];
        opponentPlayers: any[];
        ballPos: { x: number; y: number };
        ballHolderId: string;
        ownScore: number;
        oppScore: number;
      },
      stepPayload: Omit<RecordedActionStep, "stepIndex" | "timestampMs">
    ) => {
      const now = Date.now();
      if (recordingStartMsRef.current === null || recordedPlayRef.current.steps.length === 0) {
        recordingStartMsRef.current = now;
      }
      const prev = recordedPlayRef.current;
      const nextStep: RecordedActionStep = {
        ...stepPayload,
        stepIndex: prev.steps.length + 1,
        timestampMs: Math.max(0, now - recordingStartMsRef.current),
      };
      const nextState: RecordedPlayState = {
        version: prev.version,
        initialState: prev.initialState ?? initial,
        steps: [...prev.steps, nextStep],
      };
      setReplayEmptyMsg(null);
      persistRecordedPlay(nextState);
    },
    [persistRecordedPlay]
  );

  // Synchronize multi-move recorded play sequence to unified v2 store
  useEffect(() => {
    persistSimulateSetting({ recordedMoves });
  }, [recordedMoves, persistSimulateSetting]);

  const centralityAnalysis = simData?.centralityAnalysis;
  const expectedThreatGrid = simData?.expectedThreatGrid || DEFAULT_XT_GRID;

  // Manual interactive pass & drag-and-drop state
  const [passTypeMode, setPassTypeMode] = useState<"auto" | "feet" | "through">("auto");
  const [isDraggingBall, setIsDraggingBall] = useState<boolean>(false);
  const isDraggingBallRef = useRef<boolean>(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const [throughTargetId, setThroughTargetId] = useState<string | null>(null);
  const [selectedPasserId, setSelectedPasserId] = useState<string | null>(null);
  const [swapMode, setSwapMode] = useState<boolean>(false);
  const [swapSourcePlayerId, setSwapSourcePlayerId] = useState<string | null>(null);
  const [selectedPathwayId, setSelectedPathwayId] = useState<string | null>(null);
  const [sequenceHistory, setSequenceHistory] = useState<SequenceStep[]>([]);
  const [isAnimatingPass, setIsAnimatingPass] = useState<boolean>(false);
  const [noBallTransition, setNoBallTransition] = useState<boolean>(false);
  const [isReturning, setIsReturning] = useState<boolean>(false);
  const [isTraceDrawerOpen, setIsTraceDrawerOpen] = useState<boolean>(false);
  const [hoveredLaneId, setHoveredLaneId] = useState<string | null>(null);
  const [pinnedLaneId, setPinnedLaneId] = useState<string | null>(null);
  const [playSeed, setPlaySeed] = useState<number>(42);
  const [isPlayEnded, setIsPlayEnded] = useState<boolean>(false);
  const [interceptionBanner, setInterceptionBanner] = useState<{
    name: string;
    interceptorId: string | null;
    chance: number;
    point: { x: number; y: number };
    from: { x: number; y: number };
    to: { x: number; y: number };
  } | null>(null);
  const [lastPassChancePct, setLastPassChancePct] = useState<number | null>(null);
  const [undoStack, setUndoStack] = useState<SimUndoSnapshot[]>(() => createUndoStack());
  const undoStackRef = useRef<SimUndoSnapshot[]>(undoStack);
  undoStackRef.current = undoStack;
  const [lostPossessionPopup, setLostPossessionPopup] = useState<{
    interceptorName: string;
    fromName: string;
    toName: string;
    chancePct: number;
    onLane?: boolean;
  } | null>(null);
  const [showAllSecondaryLanes, setShowAllSecondaryLanes] = useState<boolean>(false);
  const [prefersReducedMotion, setPrefersReducedMotion] = useState<boolean>(false);
  const passAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const returnTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shotAnimTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const interceptionRafRef = useRef<number | null>(null);
  const lastDragClientPosRef = useRef<{ x: number; y: number } | null>(null);
  const suppressNextClickRef = useRef<boolean>(false);

  useEffect(() => {
    if (typeof window === "undefined" || typeof window.matchMedia !== "function") return;
    const mq = window.matchMedia("(prefers-reduced-motion: reduce)");
    setPrefersReducedMotion(mq.matches);
    const onChange = (e: MediaQueryListEvent) => setPrefersReducedMotion(e.matches);
    mq.addEventListener?.("change", onChange);
    return () => mq.removeEventListener?.("change", onChange);
  }, []);

  // Self-Contained Dropdown State & Click-Outside/Escape Listener
  type SimDropdownType = "mode" | "playstyle" | "block" | "playbook" | "passtype" | "manager" | null;
  const [activeDropdown, setActiveDropdown] = useState<SimDropdownType>(null);
  const simDropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (simDropdownRef.current && !simDropdownRef.current.contains(e.target as Node)) {
        setActiveDropdown(null);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setActiveDropdown(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handleClickOutside);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  // Predictive Pathway Prefetching Cache
  const pathwayPrefetchCache = useRef<Map<string, SimulateStepResponse>>(new Map());

  const [interactiveStep, setInteractiveStep] = useState<{
    userPlayers: SimPlayerCoordinates[];
    opponentPlayers: any[];
    ballPos: { x: number; y: number };
    ballHolderId: string;
    passingOptions: any[];
    pathways?: TacticalPathway[];
    insight: string;
  } | null>(null);

  const [manualHolderId, setManualHolderId] = useState<string | null>(null);
  const [manualBallPos, setManualBallPos] = useState<{ x: number; y: number } | null>(null);
  const [manualInsight, setManualInsight] = useState<string | null>(null);

  const pitchRef = useRef<HTMLDivElement>(null);
  const simPitchWrapperRef = useRef<HTMLDivElement>(null);
  const [simPitchSize, setSimPitchSize] = useState<{ width: number; height: number } | null>(null);

  // Shooting state (Part 6)
  const [ownScore, setOwnScore] = useState(0);
  const [oppScore, setOppScore] = useState(0);
  const [isShooting, setIsShooting] = useState(false);
  const [shotBallTarget, setShotBallTarget] = useState<{ x: number; y: number } | null>(null);
  const [gkSaveTarget, setGkSaveTarget] = useState<{ x: number; y: number } | null>(null);
  const [shotResult, setShotResult] = useState<{
    outcome: "goal" | "saved" | "blocked" | "off_target";
    chance: number;
  } | null>(null);
  const [shotCount, setShotCount] = useState(0);
  const [hoveredGoal, setHoveredGoal] = useState(false);
  const [blockedDefenderId, setBlockedDefenderId] = useState<string | null>(null);
  const [shotTooltipOpen, setShotTooltipOpen] = useState(false);
  const [goalPulse, setGoalPulse] = useState(false);
  const goalPulseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [goalCelebration, setGoalCelebration] = useState<{
    active: boolean;
    fading: boolean;
    chance: number;
  } | null>(null);
  const goalCelebrationTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [shotOutcomeOverlay, setShotOutcomeOverlay] = useState<{
    key: number;
    outcome: NonGoalShotOutcome;
    fading: boolean;
  } | null>(null);
  const shotOutcomeTimersRef = useRef<ReturnType<typeof setTimeout>[]>([]);
  const shotOutcomeSeqRef = useRef(0);

  const clearShotOutcomeOverlay = useCallback(() => {
    shotOutcomeTimersRef.current.forEach((t) => clearTimeout(t));
    shotOutcomeTimersRef.current = [];
    setShotOutcomeOverlay(null);
  }, []);

  useEffect(() => {
    if (prefersReducedMotion) {
      clearShotOutcomeOverlay();
    }
  }, [prefersReducedMotion, clearShotOutcomeOverlay]);

  useEffect(() => () => clearShotOutcomeOverlay(), [clearShotOutcomeOverlay]);
  const ballOuterRef = useRef<HTMLDivElement>(null);
  const ballSvgRef = useRef<SVGSVGElement>(null);
  const ballAngleRef = useRef<number>(0);

  // Rotate inline SVG football proportionally to its movement speed (no per-frame React re-render)
  useEffect(() => {
    let rafId = 0;
    let prevX: number | null = null;
    let prevY: number | null = null;
    const tick = () => {
      if (ballOuterRef.current && ballSvgRef.current) {
        const rect = ballOuterRef.current.getBoundingClientRect();
        if (prevX !== null && prevY !== null) {
          const dist = Math.hypot(rect.left - prevX, rect.top - prevY);
          if (dist > 0.05) {
            ballAngleRef.current = (ballAngleRef.current + dist * 4.2) % 360;
            ballSvgRef.current.style.transform = `rotate(${ballAngleRef.current.toFixed(1)}deg)`;
          }
        }
        prevX = rect.left;
        prevY = rect.top;
      }
      rafId = requestAnimationFrame(tick);
    };
    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, []);

  // Auto-Hydrate squad if visited directly and verify squad populated
  useEffect(() => {
    let isMounted = true;
    async function ensureHydration() {
      try {
        // First check shared v2 store
        const storedSquad = getStoredSquad();
        if (storedSquad && Array.isArray(storedSquad.players) && storedSquad.players.length > 0) {
          if (isMounted) setIsSquadEmpty(false);
          return;
        }

        const raw = localStorage.getItem(`meshmat:squad-layout:${currentTeamId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && Array.isArray(parsed.slotAssignments)) {
            const fielded = parsed.slotAssignments.filter((s: any) => !!s.playerId).length;
            if (isMounted) setIsSquadEmpty(fielded === 0);
            return;
          }
        }
        if (isMounted) setIsSquadEmpty(true);
      } catch {
        if (isMounted) setIsSquadEmpty(false);
      }
    }
    ensureHydration();
    return () => {
      isMounted = false;
    };
  }, [currentTeamId]);

  // Seed sample squad for empty state (respects activeMatchFormat: 5v5 / 7v7 / 9v9 / 11v11)
  const handleSeedXI = () => {
    if (activeMatchFormat !== "11v11") {
      const seedPack = getFormatSeedSquad(activeMatchFormat);
      const defaultForm = activeFormatCfg.formations[0];
      const seededSlots = seedPack.starters.map((p, idx) => ({
        slotId: p.slotId || defaultForm.slots[idx]?.id || `slot_${idx + 1}`,
        playerId: p.id,
        label: p.slotLabel || defaultForm.slots[idx]?.label || p.position,
        x: p.pitchX ?? defaultForm.slots[idx]?.x ?? 50,
        y: p.pitchY ?? defaultForm.slots[idx]?.y ?? 50,
      }));
      try {
        localStorage.setItem(
          `meshmat:squad-layout:${currentTeamId}`,
          JSON.stringify({
            formationId: defaultForm.id,
            formationName: defaultForm.name,
            slotAssignments: seededSlots,
            timestamp: Date.now(),
          })
        );
        setStoredSquad({
          format: activeMatchFormat,
          formationId: defaultForm.id,
          formationName: defaultForm.name,
          players: seedPack.starters.map((p, idx) =>
            normalizePlayer(
              {
                ...p,
                x: seededSlots[idx]?.x ?? p.pitchX ?? 50,
                y: seededSlots[idx]?.y ?? p.pitchY ?? 50,
              },
              idx
            )
          ),
          roster: [...seedPack.starters, ...seedPack.bench].map((p, idx) => normalizePlayer(p, idx)),
        });
      } catch { }
      setIsSquadEmpty(false);
      fetchSimulation();
      return;
    }

    const seededMap = [
      { slotId: "pos_1", playerId: "ply_dax", label: "GK", x: 10, y: 50 },
      { slotId: "pos_2", playerId: "ply_vel", label: "LB", x: 28, y: 18 },
      { slotId: "pos_3", playerId: "ply_tano", label: "LCB", x: 26, y: 38 },
      { slotId: "pos_4", playerId: "ply_zed", label: "RCB", x: 26, y: 62 },
      { slotId: "pos_5", playerId: "ply_rin", label: "RB", x: 28, y: 82 },
      { slotId: "pos_6", playerId: "ply_kiro", label: "DM", x: 44, y: 50 },
      { slotId: "pos_7", playerId: "ply_mika", label: "CM", x: 55, y: 36 },
      { slotId: "pos_8", playerId: "ply_oro", label: "AM", x: 62, y: 64 },
      { slotId: "pos_9", playerId: "ply_lio", label: "LW", x: 75, y: 20 },
      { slotId: "pos_10", playerId: "ply_juno", label: "RW", x: 75, y: 80 },
      { slotId: "pos_11", playerId: "ply_bex", label: "ST", x: 84, y: 50 },
    ];
    try {
      localStorage.setItem(
        `meshmat:squad-layout:${currentTeamId}`,
        JSON.stringify({
          formationId: "4-3-3",
          formationName: "4-3-3 Attack",
          slotAssignments: seededMap,
          timestamp: Date.now(),
        })
      );
      setStoredSquad({
        format: "11v11",
        formationId: "4-3-3",
        formationName: "4-3-3 Attack",
        players: SAMPLE_NEUTRAL_XI.map((p, idx) =>
          normalizePlayer(
            {
              ...p,
              x: seededMap[idx]?.x ?? p.pitchX ?? 50,
              y: seededMap[idx]?.y ?? p.pitchY ?? 50,
            },
            idx
          )
        ),
      });
    } catch { }
    setIsSquadEmpty(false);
    fetchSimulation();
  };

  const handleSimulateFormatSwitch = (nextFmtRaw: string) => {
    if (hasActiveTeam) return;
    const nextFmt = normalizeMatchFormat(nextFmtRaw);
    if (nextFmt === activeMatchFormat && !isDemoMode) return;
    const nextCfg = getFormatConfig(nextFmt);
    const nextShapes = getFormatOpponentShapes(nextFmt);
    const nextDefaultShape = getDefaultOpponentShapeId(nextFmt);
    const nextDefaultScenario = FORMAT_OPPOSITION_SCENARIOS[nextFmt][0];
    const defaultForm =
      nextFmt === "11v11"
        ? FORMATIONS[DEFAULT_FORMATION_ID]
        : getFormatFormationById(nextFmt, nextCfg.defaultFormationId);
    const stored = getStoredSquad();
    const pool = stored?.roster?.length
      ? stored.roster
      : stored?.players?.length
        ? stored.players
        : [];
    const mappedPlayers =
      pool.length > 0
        ? defaultForm.slots.slice(0, pool.length).map((slot, idx) => {
            const p = pool[idx];
            return normalizePlayer(
              {
                ...p,
                x: slot.x,
                y: slot.y,
                slotId: slot.id,
                slotLabel: slot.label,
              },
              idx
            );
          })
        : [];

    setIsDemoMode(false);
    setStoreMatchFormat(nextFmt);
    setSimFormationId(defaultForm.id);
    if (nextShapes.some((s) => s.id === nextDefaultShape)) {
      setOpponentShape(nextDefaultShape);
      persistSimulateSetting({ opponentShape: nextDefaultShape });
    }
    if (nextDefaultScenario) {
      setSelectedScenarioId(nextDefaultScenario.id);
      persistSimulateSetting({ selectedScenarioId: nextDefaultScenario.id });
    }
    setSwapSourcePlayerId(null);
    setSelectedPasserId(null);
    setInteractiveStep(null);
    setSequenceHistory([]);
    if (mappedPlayers.length > 0) {
      setStoredSquad({
        format: nextFmt,
        formationId: defaultForm.id,
        formationName: defaultForm.name,
        players: mappedPlayers,
      });
    }
  };

  useEffect(() => {
    const validShapes = getFormatOpponentShapes(activeMatchFormat);
    const validScenarios = FORMAT_OPPOSITION_SCENARIOS[activeMatchFormat];
    if (!validShapes.some((s) => s.id === opponentShape)) {
      const nextShape = getDefaultOpponentShapeId(activeMatchFormat);
      setOpponentShape(nextShape);
      persistSimulateSetting({ opponentShape: nextShape });
    }
    if (!validScenarios.some((sc) => sc.id === selectedScenarioId)) {
      const nextSc = validScenarios[0];
      if (nextSc) {
        setSelectedScenarioId(nextSc.id);
        persistSimulateSetting({ selectedScenarioId: nextSc.id });
      }
    }
  }, [activeMatchFormat, opponentShape, selectedScenarioId, persistSimulateSetting]);

  // Invalidate predictive prefetch cache whenever tactical parameters or team change
  useEffect(() => {
    pathwayPrefetchCache.current.clear();
  }, [currentTeamId, scenarioMode, playstyle, opponentShape, throwInZone, freeKickType]);

  // Fetch or trigger simulation from ML Engine
  const fetchSimulation = useCallback(
    async (mode = scenarioMode, style = playstyle, opp = opponentShape, zone = throwInZone, fk = freeKickType) => {
      setLoading(true);
      setSimError(null);
      pathwayPrefetchCache.current.clear();
      try {
        const req: SimulateRequest = {
          mode,
          style: (style || "possession") as SimPlaystyle,
          opponentShape: opp,
          setPieceZone: zone,
          setPieceType: fk,
        };
        const res = await api.simulateTactics(currentTeamId, req);
        const demoUrlActive =
          typeof window !== "undefined" &&
          new URLSearchParams(window.location.search).get("demo") === "1";
        if (!isDemoMode && !demoUrlActive && res.steps && res.steps.length > 0) {
          const storedPlayers = getStoredSquad()?.players;
          const sourcePlayers =
            storedPlayers && storedPlayers.length > 0
              ? storedPlayers
              : res.steps[0].userPlayers;
          const gk =
            sourcePlayers?.find((pl) => pl.position === "GK") || sourcePlayers?.[0];
          if (gk) {
            res.steps[0] = {
              ...res.steps[0],
              ballHolderId: gk.id,
              userPlayers: res.steps[0].userPlayers.map((up) => ({
                ...up,
                isBallHolder: up.id === gk.id,
              })),
            };
          }
        }
        setSimData(res);
        persistSimulateSetting({ lastRun: res });
        setCurrentStepIdx(0);
        setIsPlaying(false);
      } catch (err: any) {
        setSimError(err?.message || "Tactical simulator service temporarily degraded; using cached match engine.");
      } finally {
        setLoading(false);
      }
    },
    [currentTeamId, scenarioMode, playstyle, opponentShape, throwInZone, freeKickType, isDemoMode]
  );

  // Initial simulation fetch
  useEffect(() => {
    fetchSimulation();
  }, [fetchSimulation]);

  // Step synchronization
  const steps = simData?.steps || [];
  const currentStep: SimStep | null = steps[currentStepIdx] || steps[0] || null;

  const isPortrait = useIsPortraitPitch();
  const [mobileControlsOpen, setMobileControlsOpen] = useState(false);
  const mobileControlsRef = useRef<HTMLDivElement>(null);
  const demoConfirmRef = useRef<HTMLDivElement>(null);
  useDialogFocusTrap(mobileControlsOpen, mobileControlsRef, () => setMobileControlsOpen(false));
  useDialogFocusTrap(demoConfirmOpen, demoConfirmRef, () => setDemoConfirmOpen(false));

  useIsoLayout(() => {
    const el = simPitchWrapperRef.current;
    if (!el) return;
    const updateSize = () => {
      const w = el.clientWidth;
      const h = el.clientHeight;
      if (w <= 0) return;
      if (isPortrait) {
        const pRatio = activeFormatCfg.pitchWidthM / activeFormatCfg.pitchLengthM;
        setSimPitchSize({
          width: Math.floor(w),
          height: Math.floor(w / pRatio),
        });
        return;
      }
      if (h <= 0) return;
      const ratio = activeFormatCfg.pitchLengthM / activeFormatCfg.pitchWidthM;
      if (w / h > ratio) {
        setSimPitchSize({ width: Math.floor(h * ratio), height: Math.floor(h) });
      } else {
        setSimPitchSize({ width: Math.floor(w), height: Math.floor(w / ratio) });
      }
    };
    updateSize();
    const ro = new ResizeObserver(updateSize);
    ro.observe(el);
    return () => ro.disconnect();
  }, [loading, steps.length, isPortrait, controlPanelCollapsed, isReplayMode, firstVisitHintDismissed, activeFormatCfg.pitchLengthM, activeFormatCfg.pitchWidthM]);

  // Video-style Replay Playback Loop (re-uses stored 22-player & ball snapshots; never re-runs engine)
  useEffect(() => {
    if (!isReplayMode || !isReplayPlaying) return;
    const total = recordedPlay.steps.length;
    if (total === 0) {
      setIsReplayPlaying(false);
      return;
    }
    if (replayCursor >= total) {
      setIsReplayPlaying(false);
      return;
    }
    const stepDelayMs = prefersReducedMotion ? 160 / replaySpeed : 900 / replaySpeed;
    const timer = setTimeout(() => {
      setReplayCursor((c) => {
        const next = Math.min(total, c + 1);
        if (next >= total) {
          setIsReplayPlaying(false);
        }
        return next;
      });
    }, stepDelayMs);
    return () => clearTimeout(timer);
  }, [isReplayMode, isReplayPlaying, replayCursor, replaySpeed, recordedPlay.steps.length, prefersReducedMotion]);

  const playRef = useRef({
    executePassStep: null as null | ((fromId: string, toId: string, mode: "pass" | "through_ball", drop?: { x: number; y: number }, pw?: TacticalPathway) => void),
    activePathways: [] as TacticalPathway[],
    laneDetailsMap: new Map<string, { riskTier: RiskTier; reasons: ReasonFactor[]; targetName: string; expectedValue?: number; passType?: string }>(),
    passRisk: "balanced",
    activeHolderId: undefined as string | undefined,
    lastPasserId: null as string | null,
    playCount: 0,
  });

  // Real-time synchronized pass animation timer: 600ms flight + 150ms pause between passes
  useEffect(() => {
    if (!isPlaying) {
      playRef.current.playCount = 0;
      return;
    }

    const runNextPlayPass = () => {
      const {
        executePassStep: exec,
        activePathways: pws,
        laneDetailsMap: details,
        passRisk: riskSetting,
        activeHolderId: fromId,
        lastPasserId,
      } = playRef.current;
      if (!exec || !fromId || pws.length === 0 || playRef.current.playCount >= 4) {
        setIsPlaying(false);
        return;
      }
      const nonSelf = pws.filter((pw) => pw.to_player_id !== fromId);
      const nonBacktrack = nonSelf.filter((pw) => pw.to_player_id !== lastPasserId);
      const basePool = nonBacktrack.length > 0 ? nonBacktrack : nonSelf;
      const riskMode = riskSetting.trim().toLowerCase();
      let candidatePool = basePool;
      if (riskMode === "safe") {
        const safeOnly = basePool.filter(
          (pw) => pw.risk_level === "defensive" || pw.risk_level === "fair"
        );
        if (safeOnly.length > 0) candidatePool = safeOnly;
      } else if (riskMode === "high") {
        const riskyOnly = basePool.filter(
          (pw) => pw.risk_level === "risky" || pw.risk_level === "super_risky"
        );
        if (riskyOnly.length > 0) candidatePool = riskyOnly;
      }
      const preferred = [...candidatePool].sort((a, b) => {
        const evA = details.get(a.id)?.expectedValue ?? a.success_prob / 100;
        const evB = details.get(b.id)?.expectedValue ?? b.success_prob / 100;
        return evB - evA;
      })[0];
      if (!preferred || preferred.to_player_id === fromId) {
        setIsPlaying(false);
        return;
      }
      playRef.current.lastPasserId = fromId;
      playRef.current.playCount += 1;
      setCurrentStepIdx((prev) => prev + 1);
      exec(fromId, preferred.to_player_id, preferred.pass_mode, undefined, preferred);
      if (playRef.current.playCount >= 4) {
        setTimeout(() => setIsPlaying(false), 650 / speed);
      }
    };

    const initialTimer = setTimeout(runNextPlayPass, 40);
    const interval = setInterval(runNextPlayPass, 750 / speed);
    return () => {
      clearTimeout(initialTimer);
      clearInterval(interval);
    };
  }, [isPlaying, speed]);

  const clearManualPass = useCallback(() => {
    if (passAnimTimerRef.current) {
      clearTimeout(passAnimTimerRef.current);
      passAnimTimerRef.current = null;
    }
    if (returnTimerRef.current) {
      clearTimeout(returnTimerRef.current);
      returnTimerRef.current = null;
    }
    if (interceptionRafRef.current !== null) {
      cancelAnimationFrame(interceptionRafRef.current);
      interceptionRafRef.current = null;
    }
    pathwayPrefetchCache.current.clear();
    setInteractiveStep(null);
    setManualHolderId(null);
    setManualBallPos(null);
    setManualInsight(null);
    setIsDraggingBall(false);
    setIsAnimatingPass(false);
    setNoBallTransition(false);
    setIsReturning(false);
    setDragPos(null);
    setHoveredTargetId(null);
    setHoveredGoal(false);
    setThroughTargetId(null);
    setSelectedPasserId(null);
    setSelectedPathwayId(null);
    setSequenceHistory([]);
    setLostPossessionPopup(null);
    clearShotOutcomeOverlay();
  }, [clearShotOutcomeOverlay]);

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
    if (shotAnimTimerRef.current) {
      clearTimeout(shotAnimTimerRef.current);
      shotAnimTimerRef.current = null;
    }
    if (goalPulseTimerRef.current) {
      clearTimeout(goalPulseTimerRef.current);
      goalPulseTimerRef.current = null;
    }
    setGoalPulse(false);
    goalCelebrationTimersRef.current.forEach((t) => clearTimeout(t));
    goalCelebrationTimersRef.current = [];
    setGoalCelebration(null);
    clearShotOutcomeOverlay();
    clearManualPass();
    clearRecordedPlay();
    const emptyUndo = clearUndoStack();
    undoStackRef.current = emptyUndo;
    setUndoStack(emptyUndo);
    setLostPossessionPopup(null);
    setCurrentStepIdx(0);
    setIsPlaying(false);
    setIsPlayEnded(false);
    setInterceptionBanner(null);
    setLastPassChancePct(null);
    setIsShooting(false);
    setShotBallTarget(null);
    setGkSaveTarget(null);
    setShotResult(null);
    setBlockedDefenderId(null);
    setShotTooltipOpen(false);
    setOwnScore(0);
    setOppScore(0);
  }, [clearManualPass, clearRecordedPlay]);

  const handleStartReplay = useCallback(() => {
    if (recordedPlay.steps.length === 0) {
      setReplayEmptyMsg("No actions recorded yet. Make a pass or shot first, then click Run This on Play.");
      return;
    }
    clearShotOutcomeOverlay();
    setLostPossessionPopup(null);
    setReplayEmptyMsg(null);
    setIsPlaying(false);
    setActiveTab("pitch");
    setReplayCursor(0);
    setIsReplayMode(true);
    setIsReplayPlaying(true);
  }, [recordedPlay.steps.length, clearShotOutcomeOverlay]);

  const handleExitReplay = useCallback(() => {
    setIsReplayPlaying(false);
    setIsReplayMode(false);
    setReplayCursor(0);
  }, []);

  const handleNewSeed = useCallback(() => {
    const nextSeed = Math.floor(Math.random() * 999999) + 1;
    setPlaySeed(nextSeed);
    persistSimulateSetting({ playSeed: nextSeed });
    handleReset();
  }, [persistSimulateSetting, handleReset]);

  const captureUndoSnapshot = useCallback((): SimUndoSnapshot => {
    return {
      interactiveStep,
      manualHolderId,
      manualBallPos,
      manualInsight,
      selectedPasserId,
      selectedPathwayId,
      sequenceHistory,
      lastPassChancePct,
      isPlayEnded,
      interceptionBanner,
      ownScore,
      oppScore,
      shotCount,
      shotResult,
      shotBallTarget,
      gkSaveTarget,
      blockedDefenderId,
      recordedPlay: recordedPlayRef.current,
      recordedMoves,
      currentStepIdx,
    };
  }, [
    interactiveStep,
    manualHolderId,
    manualBallPos,
    manualInsight,
    selectedPasserId,
    selectedPathwayId,
    sequenceHistory,
    lastPassChancePct,
    isPlayEnded,
    interceptionBanner,
    ownScore,
    oppScore,
    shotCount,
    shotResult,
    shotBallTarget,
    gkSaveTarget,
    blockedDefenderId,
    recordedMoves,
    currentStepIdx,
  ]);

  const handleUndoPass = useCallback(() => {
    if (isReplayMode || isPlaying) return;
    const { snapshot, stack: nextStack } = popUndoSnapshot(undoStackRef.current);
    if (!snapshot) return;

    if (passAnimTimerRef.current) {
      clearTimeout(passAnimTimerRef.current);
      passAnimTimerRef.current = null;
    }
    if (returnTimerRef.current) {
      clearTimeout(returnTimerRef.current);
      returnTimerRef.current = null;
    }
    if (shotAnimTimerRef.current) {
      clearTimeout(shotAnimTimerRef.current);
      shotAnimTimerRef.current = null;
    }
    if (goalPulseTimerRef.current) {
      clearTimeout(goalPulseTimerRef.current);
      goalPulseTimerRef.current = null;
    }
    setGoalPulse(false);
    goalCelebrationTimersRef.current.forEach((t) => clearTimeout(t));
    goalCelebrationTimersRef.current = [];
    setGoalCelebration(null);
    clearShotOutcomeOverlay();
    if (interceptionRafRef.current !== null) {
      cancelAnimationFrame(interceptionRafRef.current);
      interceptionRafRef.current = null;
    }

    undoStackRef.current = nextStack;
    setUndoStack(nextStack);
    setLostPossessionPopup(null);
    setIsAnimatingPass(false);
    setNoBallTransition(prefersReducedMotion);
    setIsReturning(false);
    setIsDraggingBall(false);
    setDragPos(null);
    setHoveredTargetId(null);
    setThroughTargetId(null);
    setHoveredGoal(false);
    setIsShooting(false);
    setShotTooltipOpen(false);

    setInteractiveStep(snapshot.interactiveStep);
    setManualHolderId(snapshot.manualHolderId);
    setManualBallPos(snapshot.manualBallPos);
    setManualInsight(snapshot.manualInsight);
    setSelectedPasserId(snapshot.selectedPasserId);
    setSelectedPathwayId(snapshot.selectedPathwayId);
    setSequenceHistory(snapshot.sequenceHistory);
    setLastPassChancePct(snapshot.lastPassChancePct);
    setIsPlayEnded(snapshot.isPlayEnded);
    setInterceptionBanner(snapshot.interceptionBanner);
    setOwnScore(snapshot.ownScore);
    setOppScore(snapshot.oppScore);
    setShotCount(snapshot.shotCount);
    setShotResult(snapshot.shotResult);
    setShotBallTarget(snapshot.shotBallTarget);
    setGkSaveTarget(snapshot.gkSaveTarget);
    setBlockedDefenderId(snapshot.blockedDefenderId);
    setRecordedMoves(snapshot.recordedMoves);
    setCurrentStepIdx(snapshot.currentStepIdx);
    persistRecordedPlay(snapshot.recordedPlay);
    if (!snapshot.recordedPlay?.steps?.length) {
      recordingStartMsRef.current = null;
    }
  }, [isReplayMode, isPlaying, prefersReducedMotion, persistRecordedPlay, clearShotOutcomeOverlay]);

  const applyDemoPreset = useCallback(async () => {
    const DEMO_SEED = 16;
    const DEMO_PLAYSTYLE: SimPlaystyle = "tiki_taka";
    const DEMO_PASS_RISK = "balanced";
    const DEMO_TEMPO = "normal";
    const DEMO_OPPONENT_STRENGTH: OpponentStrengthPreset = "Strong";
    const DEMO_OPPONENT_SHAPE: OpponentShape = "4_4_2";
    const DEMO_SCENARIO_MODE: SimScenarioMode = "open_play";

    try {
      if (session?.team?.id !== "team_demo") {
        await loginDemo("Demo Coach");
      }
      const allSeeds = [...SAMPLE_NEUTRAL_XI, ...SAMPLE_BENCH_RESERVES];
      const normalizedStarters = SAMPLE_NEUTRAL_XI.map((p, idx) =>
        normalizePlayer({ ...p, x: p.pitchX ?? 50, y: p.pitchY ?? 50 }, idx)
      );
      const normalizedRoster = allSeeds.map((p, idx) => normalizePlayer(p, idx));
      setStoredSquad({
        format: "11v11",
        formationId: "4-3-3",
        formationName: "4-3-3 Attack",
        captainId: "ply_04",
        viceCaptainId: "ply_03",
        players: normalizedStarters,
        roster: normalizedRoster,
      });
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem("meshmat:squad-roster:team_demo", JSON.stringify(allSeeds));
        } catch { }
      }
    } catch { }

    setIsSquadEmpty(false);
    setPlaystyle(DEMO_PLAYSTYLE);
    setPassRisk(DEMO_PASS_RISK);
    setTempo(DEMO_TEMPO);
    setOpponentStrength(DEMO_OPPONENT_STRENGTH);
    setOpponentShape(DEMO_OPPONENT_SHAPE);
    setScenarioMode(DEMO_SCENARIO_MODE);
    setPassTypeMode("auto");
    setPlaySeed(DEMO_SEED);
    setShotCount(0);
    persistSimulateSetting({
      playstyle: DEMO_PLAYSTYLE,
      passRisk: DEMO_PASS_RISK,
      tempo: DEMO_TEMPO,
      scenarioMode: DEMO_SCENARIO_MODE,
      opponentShape: DEMO_OPPONENT_SHAPE,
      opponentStrength: DEMO_OPPONENT_STRENGTH,
      playSeed: DEMO_SEED,
      passTypeMode: "auto",
    });
    handleReset();
    setIsDemoMode(true);
    setFormationLocked(true);
    setSimFormationId("4-3-3");
    setDemoConfirmOpen(false);
    void fetchSimulation(DEMO_SCENARIO_MODE, DEMO_PLAYSTYLE, DEMO_OPPONENT_SHAPE, "midfield", "direct");
  }, [
    session?.team?.id,
    loginDemo,
    setPlaystyle,
    persistSimulateSetting,
    handleReset,
    fetchSimulation,
  ]);

  useEffect(() => {
    if (typeof window === "undefined" || !authHydrated || demoInitDoneRef.current) return;
    const params = new URLSearchParams(window.location.search);
    if (params.get("demo") !== "1") return;
    demoInitDoneRef.current = true;
    const hasRealTeam = Boolean(session?.team && session.team.id !== "team_demo");
    if (hasRealTeam) {
      setDemoConfirmOpen(true);
    } else {
      void applyDemoPreset();
    }
  }, [authHydrated, session?.team, applyDemoPreset]);

  const handleTakeShotRef = useRef<() => void>(() => {});

  // Keyboard shortcuts: Space = Play/Pause, R = Replay, N = New seed, Z = Toggle zones, S = Shoot, ? = Help, Arrows = Step
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === "z") {
        const target = e.target as HTMLElement | null;
        if (
          (target instanceof HTMLInputElement && target.type !== "range") ||
          target instanceof HTMLTextAreaElement ||
          target instanceof HTMLSelectElement ||
          target?.isContentEditable
        ) {
          return;
        }
        if (isReplayMode || shortcutsOpen || document.querySelector('[role="dialog"]')) {
          return;
        }
        if (undoStackRef.current.length > 0 && !isPlaying) {
          e.preventDefault();
          handleUndoPass();
        }
        return;
      }
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      const target = e.target as HTMLElement | null;
      if (isReplayMode && e.key === "Escape" && !shortcutsOpen && !document.querySelector('[role="dialog"]')) {
        e.preventDefault();
        handleExitReplay();
        return;
      }
      if (
        (target instanceof HTMLInputElement && target.type !== "range") ||
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLSelectElement ||
        target?.isContentEditable
      ) {
        return;
      }
      if (e.key === "?") {
        e.preventDefault();
        setShortcutsOpen((prev) => !prev);
        return;
      }
      if (shortcutsOpen || document.querySelector('[role="dialog"]')) {
        return;
      }
      if (isReplayMode) {
        if (e.key === "Escape") {
          e.preventDefault();
          handleExitReplay();
          return;
        }
        if (e.code === "Space") {
          if (target?.closest?.("button, a, [role='button']")) return;
          e.preventDefault();
          setIsReplayPlaying((prev) => {
            if (!prev && replayCursor >= recordedPlay.steps.length) {
              setReplayCursor(0);
            }
            return !prev;
          });
          return;
        }
        if (e.key === "ArrowRight") {
          e.preventDefault();
          setIsReplayPlaying(false);
          setReplayCursor((c) => Math.min(recordedPlay.steps.length, c + 1));
          return;
        }
        if (e.key === "ArrowLeft") {
          e.preventDefault();
          setIsReplayPlaying(false);
          setReplayCursor((c) => Math.max(0, c - 1));
          return;
        }
        return;
      }
      const keyLower = e.key.toLowerCase();
      if (e.code === "Space") {
        if (target?.closest?.("button, a, [role='button']")) return;
        e.preventDefault();
        setIsPlaying((prev) => !prev);
      } else if (keyLower === "r" && !e.shiftKey) {
        e.preventDefault();
        handleReset();
      } else if (keyLower === "n" && !e.shiftKey) {
        e.preventDefault();
        handleNewSeed();
      } else if (keyLower === "z" && !e.shiftKey) {
        e.preventDefault();
        setShowZones((prev) => !prev);
      } else if (keyLower === "s" && !e.shiftKey) {
        if (target instanceof HTMLInputElement) return;
        e.preventDefault();
        handleTakeShotRef.current();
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
  }, [
    shortcutsOpen,
    isReplayMode,
    replayCursor,
    recordedPlay.steps.length,
    handleExitReplay,
    handleReset,
    handleNewSeed,
    handleNextStep,
    handlePrevStep,
    handleUndoPass,
    isPlaying,
  ]);

  // Quick switch handlers
  const handleModeSwitch = (mode: SimScenarioMode) => {
    const nextMode = normalizeSimulateScenario(mode) as SimScenarioMode;
    markFormationLocked();
    clearManualPass();
    setScenarioMode(nextMode);
    persistSimulateSetting({ scenarioMode: nextMode });
    fetchSimulation(nextMode, playstyle, opponentShape, throwInZone, freeKickType);
  };

  const handlePlaystyleSwitch = (style: SimPlaystyle) => {
    markFormationLocked();
    clearManualPass();
    setPlaystyle(style);
    persistSimulateSetting({ playstyle: style });
    fetchSimulation(scenarioMode, style, opponentShape, throwInZone, freeKickType);
  };

  const handleOpponentShapeSwitch = (opp: OpponentShape) => {
    markFormationLocked();
    clearManualPass();
    setOpponentShape(opp);
    persistSimulateSetting({ opponentShape: opp });
    fetchSimulation(scenarioMode, playstyle, opp, throwInZone, freeKickType);
  };

  const handleThrowInZoneSwitch = (zone: ThrowInZone) => {
    clearManualPass();
    setThrowInZone(zone);
    persistSimulateSetting({ throwInZone: zone });
    fetchSimulation("throw_in", playstyle, opponentShape, zone, freeKickType);
  };

  const handleFreeKickTypeSwitch = (fk: FreeKickType) => {
    clearManualPass();
    setFreeKickType(fk);
    persistSimulateSetting({ freeKickType: fk });
    fetchSimulation("free_kick", playstyle, opponentShape, throwInZone, fk);
  };

  // Ball & Player coordinates for current step (or interactive step override)
  // Own XI always renders from the squad store, with step/manager play positions applied on top
  const activeUserPlayers = useMemo(() => {
    const stored = isHydrated ? getStoredSquad() : null;
    const demoActive =
      isDemoMode ||
      (isHydrated &&
        typeof window !== "undefined" &&
        new URLSearchParams(window.location.search).get("demo") === "1");
    const hasPlaymaker06 = Boolean(stored?.players.some((pl) => pl.id === "ply_06"));
    const gkPlayer =
      stored?.players.find((pl) => pl.position === "GK") || stored?.players[0];
    const rawBase =
      stored && stored.players.length > 0
        ? stored.players.map((p, idx) => ({
          id: p.id,
          name: p.name,
          number: p.number,
          position: p.position,
          x: p.x,
          y: p.y,
          role: p.position,
          isBallHolder: demoActive
            ? hasPlaymaker06
              ? p.id === "ply_06"
              : idx === 5
            : p.id === gkPlayer?.id,
          tacticalRole: p.significantFactor || "Playmaker",
          significantFactor: p.significantFactor || "Anchor",
          strengths: p.strengths,
          weaknesses: p.weaknesses,
          canAlsoPlay: p.canAlsoPlay,
          preferredFoot: p.preferredFoot,
          leadershipRole: p.leadershipRole,
          avatarUrl: p.avatarUrl,
        }))
        : [];

    const targetCount = activeFormatCfg.playerCount;
    const formatDefaultForm = getFormatFormationById(activeMatchFormat, stored?.formationId);
    const fallbackFormationSlots =
      activeMatchFormat === "11v11"
        ? [
          { id: "sim_gk", label: "GK", number: 1, x: 10, y: 50 },
          { id: "sim_lb", label: "LB", number: 3, x: 28, y: 18 },
          { id: "sim_lcb", label: "CB", number: 4, x: 24, y: 38 },
          { id: "sim_rcb", label: "CB", number: 5, x: 24, y: 62 },
          { id: "sim_rb", label: "RB", number: 2, x: 28, y: 82 },
          { id: "sim_dm", label: "DM", number: 6, x: 42, y: 50 },
          { id: "sim_lcm", label: "CM", number: 8, x: 56, y: 36 },
          { id: "sim_rcm", label: "CM", number: 10, x: 56, y: 64 },
          { id: "sim_lw", label: "LW", number: 11, x: 72, y: 18 },
          { id: "sim_rw", label: "RW", number: 7, x: 72, y: 82 },
          { id: "sim_st", label: "ST", number: 9, x: 82, y: 50 },
        ]
        : formatDefaultForm.slots.map((s, idx) => ({
          id: `sim_${s.id}`,
          label: s.label,
          number: idx + 1,
          x: s.x,
          y: s.y,
        }));
    const basePlayers = rawBase.slice(0, targetCount);
    if (basePlayers.length < targetCount) {
      const usedNumbers = new Set(basePlayers.map((p) => p.number));
      for (const slot of fallbackFormationSlots) {
        if (basePlayers.length >= targetCount) break;
        const alreadyNear = basePlayers.some((p) => Math.hypot(p.x - slot.x, p.y - slot.y) < 8);
        if (alreadyNear) continue;
        let num = slot.number;
        while (usedNumbers.has(num)) num++;
        usedNumbers.add(num);
        basePlayers.push({
          id: slot.id,
          name: `${slot.label} #${num}`,
          number: num,
          position: slot.label,
          x: slot.x,
          y: slot.y,
          role: slot.label,
          isBallHolder: demoActive ? basePlayers.length === 5 : basePlayers.length === 0,
          tacticalRole: "Support",
          significantFactor: "Anchor",
          strengths: [],
          weaknesses: [],
          canAlsoPlay: [],
          preferredFoot: "Right",
          leadershipRole: "none",
          avatarUrl: undefined,
        });
      }
    }

    const stepPlayers =
      interactiveStep?.userPlayers && interactiveStep.userPlayers.length > 0
        ? interactiveStep.userPlayers
        : currentStep?.userPlayers && currentStep.userPlayers.length > 0
          ? currentStep.userPlayers
          : null;

    if (basePlayers.length > 0) {
      if (!stepPlayers) return basePlayers;
      return basePlayers.map((bp, idx) => {
        const match =
          stepPlayers.find((sp) => sp.id === bp.id) ||
          (stepPlayers.length === basePlayers.length ? stepPlayers[idx] : undefined);
        if (!match) return bp;
        return {
          ...bp,
          x: typeof match.x === "number" ? match.x : bp.x,
          y: typeof match.y === "number" ? match.y : bp.y,
          isBallHolder: (match as any).isBallHolder ?? bp.isBallHolder,
        };
      });
    }

    return stepPlayers || [];
  }, [interactiveStep?.userPlayers, currentStep?.userPlayers, isSquadEmpty, isHydrated, isDemoMode, activeFormatCfg.playerCount, activeMatchFormat]);

  const opponentPlayers = useMemo(() => {
    const base =
      interactiveStep?.opponentPlayers && interactiveStep.opponentPlayers.length > 0
        ? interactiveStep.opponentPlayers
        : currentStep?.opponentPlayers && currentStep.opponentPlayers.length > 0
          ? currentStep.opponentPlayers
          : getFormatOpponents(activeMatchFormat, opponentShape);
    if (!gkSaveTarget) return base;
    return base.map((opp, idx) =>
      idx === 0 || opp.position === "GK"
        ? { ...opp, x: gkSaveTarget.x, y: gkSaveTarget.y }
        : opp
    );
  }, [interactiveStep?.opponentPlayers, currentStep?.opponentPlayers, opponentShape, gkSaveTarget, activeMatchFormat]);

  const scenarioAdjusted = useMemo(() => {
    const holderId =
      selectedPasserId ||
      interactiveStep?.ballHolderId ||
      manualHolderId ||
      currentStep?.ballHolderId ||
      activeUserPlayers.find((p) => (p as any).isBallHolder)?.id ||
      activeUserPlayers[0]?.id ||
      "";
    if (scenarioMode === "open_play" || sequenceHistory.length > 0 || !holderId) {
      return { userPlayers: activeUserPlayers, opponentPlayers };
    }
    return applyScenarioPositions(activeUserPlayers, opponentPlayers, holderId, scenarioMode, {
      throwInZone,
    });
  }, [
    activeUserPlayers,
    opponentPlayers,
    scenarioMode,
    throwInZone,
    sequenceHistory.length,
    selectedPasserId,
    interactiveStep?.ballHolderId,
    manualHolderId,
    currentStep?.ballHolderId,
  ]);

  const effectiveUserPlayers = scenarioAdjusted.userPlayers;
  const effectiveOpponentPlayers = scenarioAdjusted.opponentPlayers;

  const activeHolderId =
    selectedPasserId ||
    interactiveStep?.ballHolderId ||
    manualHolderId ||
    currentStep?.ballHolderId ||
    effectiveUserPlayers.find((p) => (p as any).isBallHolder)?.id ||
    effectiveUserPlayers[0]?.id;

  const ballHolder = effectiveUserPlayers.find((p) => p.id === activeHolderId) || effectiveUserPlayers[0];

  const userSlotAnchorsPct = useMemo(() => {
    const stored = isHydrated ? getStoredSquad() : null;
    const map: Record<string, { x: number; y: number; position?: string }> = {};
    if (stored && stored.players.length > 0) {
      for (const p of stored.players) {
        map[p.id] = { x: p.x, y: p.y, position: p.position };
      }
      return map;
    }
    for (const p of effectiveUserPlayers) {
      map[p.id] = { x: p.x, y: p.y, position: p.position };
    }
    return map;
  }, [isHydrated, effectiveUserPlayers]);

  const dynamicZonesOverlay = useMemo(() => {
    if (!showZones || !ballHolder || effectiveUserPlayers.length === 0) return [];
    const engUsers = toEngineTeam(effectiveUserPlayers, { isOpponent: false }).value;
    const engOpps = toEngineTeam(effectiveOpponentPlayers, {
      isOpponent: true,
      opponentStrength,
    }).value;
    const ballM = toPitchMetres(ballHolder.x, ballHolder.y);
    const ownM = engUsers.map((u) => ({ x: u.x, y: u.y, position: u.player.position }));
    const oppM = engOpps.map((o) => ({ x: o.x, y: o.y, position: o.player.position }));
    const { ownLineHeight, oppLineHeight } = deriveTeamLineHeights(ownM, oppM);

    return effectiveUserPlayers.map((p, idx) => {
      const engP = engUsers[idx];
      const slotPct = userSlotAnchorsPct[p.id] ?? { x: p.x, y: p.y, position: p.position };
      const slotM = { ...toPitchMetres(slotPct.x, slotPct.y), position: slotPct.position ?? p.position };
      const playerM = engP ? { x: engP.x, y: engP.y } : toPitchMetres(p.x, p.y);
      const ctx = {
        ball: ballM,
        phase: "in_possession" as const,
        ownLineHeight,
        oppLineHeight,
        ownPlayers: ownM,
        oppPlayers: oppM,
        slotAnchor: slotM,
      };
      const canAlsoPlay =
        "canAlsoPlay" in p && Array.isArray((p as { canAlsoPlay?: unknown }).canAlsoPlay)
          ? (p as { canAlsoPlay: string[] }).canAlsoPlay
          : [];
      const meta = engP ? engP.player : { position: p.position, canAlsoPlay, id: p.id };
      const bounds = computeDynamicZone(meta, slotM, ctx);
      const fit = dynamicFit(meta, playerM, ctx);
      const anchorPct = fromPitchMetres(bounds.anchor.x, bounds.anchor.y);
      return {
        playerId: p.id,
        playerName: p.name,
        playerNumber: p.number,
        position: p.position,
        roleGroup: bounds.roleGroup,
        playerPct: { x: p.x, y: p.y },
        anchorPct,
        rxPct: (bounds.radiusM / ENGINE_CONFIG.pitch.lengthM) * 100,
        ryPct: (bounds.radiusM / ENGINE_CONFIG.pitch.widthM) * 100,
        radiusM: bounds.radiusM,
        distanceM: fit.distanceM,
        delta: fit.delta,
      };
    });
  }, [showZones, ballHolder, effectiveUserPlayers, effectiveOpponentPlayers, opponentStrength, userSlotAnchorsPct]);

  // Shot eligibility & engine evaluation (evaluateShot + format xG distance decay)
  const shotMetrics = useMemo(() => {
    if (!ballHolder || effectiveUserPlayers.length < 2 || effectiveOpponentPlayers.length < 1) return null;
    const res = evaluateSimulateShot({
      userPlayers: effectiveUserPlayers,
      opponentPlayers: effectiveOpponentPlayers,
      ballHolderId: ballHolder.id,
      squadFormation: getStoredSquad()?.formationId || DEFAULT_FORMATION_ID,
      opponentStrength,
      selectedManager: playstyle,
      playstyle,
      isFreeKick: scenarioMode === "free_kick",
      slotAnchors: userSlotAnchorsPct,
    });
    const calibrated = applyFormatShotCalibration(
      res.value.evaluation,
      ballHolder,
      activeMatchFormat
    );
    if (!calibrated.evaluation.unlocked) return null;
    const finalChance =
      activeMatchFormat === "11v11"
        ? res.value.chancePct
        : Math.min(99, Math.round(calibrated.evaluation.successProbability * 100));
    return {
      chance: finalChance,
      expectedValue: res.value.expectedValue,
      evaluation: calibrated.evaluation,
      blockers: res.value.blockers,
      reasons: calibrated.evaluation.reasons,
      riskTier: calibrated.evaluation.riskTier,
    };
  }, [ballHolder, effectiveUserPlayers, effectiveOpponentPlayers, opponentStrength, playstyle, scenarioMode, userSlotAnchorsPct, activeMatchFormat]);

  const handleTakeShot = useCallback(() => {
    if (isReplayMode || !ballHolder || !shotMetrics || isShooting || isPlayEnded) return;
    setLostPossessionPopup(null);
    const preShotSnapshot = captureUndoSnapshot();
    const nextUndoStack = pushUndoSnapshot(undoStackRef.current, preShotSnapshot);
    undoStackRef.current = nextUndoStack;
    setUndoStack(nextUndoStack);
    markFormationLocked();
    setIsPlaying(false);
    setIsShooting(true);
    setShotResult(null);
    setBlockedDefenderId(null);
    setShotTooltipOpen(false);
    clearShotOutcomeOverlay();

    const res = resolveShotAttemptWithConversion({
      userPlayers: effectiveUserPlayers,
      opponentPlayers: effectiveOpponentPlayers,
      ballHolderId: ballHolder.id,
      squadFormation: getStoredSquad()?.formationId || DEFAULT_FORMATION_ID,
      opponentStrength,
      selectedManager: playstyle,
      playstyle,
      isFreeKick: scenarioMode === "free_kick",
      playSeed,
      stepIndex: sequenceHistory.length + shotCount,
      slotAnchors: userSlotAnchorsPct,
    });

    const calibratedShot = applyFormatShotCalibration(res.evaluation, ballHolder, activeMatchFormat);
    const calibratedChancePct =
      activeMatchFormat === "11v11"
        ? res.chancePct
        : Math.min(99, Math.round(calibratedShot.evaluation.successProbability * 100));
    const outcome =
      activeMatchFormat === "11v11"
        ? res.outcome
        : calibratedShot.evaluation.successProbability >= 0.4 || calibratedChancePct >= 40
          ? "goal"
          : res.roll < calibratedShot.evaluation.successProbability
            ? "goal"
            : res.outcome === "goal"
              ? "saved"
              : res.outcome;
    const chancePct = calibratedChancePct;
    const { blocker, roll } = res;
    const targetGoalY = 47 + (Math.floor(roll * 7) - 3) * 0.8;
    let targetCoords = { x: 99.5, y: targetGoalY };

    if (outcome === "blocked" && blocker) {
      targetCoords = { x: blocker.xPct, y: blocker.yPct };
      setBlockedDefenderId(blocker.id);
    } else if (outcome === "saved") {
      targetCoords = { x: 97, y: targetGoalY };
      setGkSaveTarget({ x: 97, y: targetGoalY });
    } else if (outcome === "off_target") {
      targetCoords = { x: 99.5, y: roll < 0.5 ? 41.5 : 58.5 };
    }

    setShotBallTarget(targetCoords);
    setShotCount((c) => c + 1);
    setShotResult({ outcome, chance: chancePct });
    if (outcome === "goal") {
      setOwnScore((s) => s + 1);
      if (goalPulseTimerRef.current) clearTimeout(goalPulseTimerRef.current);
      setGoalPulse(true);
      goalPulseTimerRef.current = setTimeout(() => {
        setGoalPulse(false);
        goalPulseTimerRef.current = null;
      }, 1150);

      goalCelebrationTimersRef.current.forEach((t) => clearTimeout(t));
      goalCelebrationTimersRef.current = [];
      setGoalCelebration({ active: true, fading: false, chance: chancePct });
      const fadeTimer = setTimeout(() => {
        setGoalCelebration((prev) => (prev ? { ...prev, fading: true } : null));
      }, 1800);
      const clearTimer = setTimeout(() => {
        setGoalCelebration(null);
      }, 2250);
      goalCelebrationTimersRef.current = [fadeTimer, clearTimer];
    } else if (!prefersReducedMotion) {
      shotOutcomeSeqRef.current += 1;
      setShotOutcomeOverlay({
        key: shotOutcomeSeqRef.current,
        outcome,
        fading: false,
      });
      const fadeTimer = setTimeout(() => {
        setShotOutcomeOverlay((prev) => (prev ? { ...prev, fading: true } : null));
      }, 840);
      const clearTimer = setTimeout(() => {
        setShotOutcomeOverlay(null);
        shotOutcomeTimersRef.current = [];
      }, 1100);
      shotOutcomeTimersRef.current = [fadeTimer, clearTimer];
    }

    const nextOwnScore = outcome === "goal" ? ownScore + 1 : ownScore;
    const recordedOpps =
      outcome === "saved"
        ? effectiveOpponentPlayers.map((opp, idx) =>
          idx === 0 || opp.position === "GK" ? { ...opp, x: targetCoords.x, y: targetCoords.y } : opp
        )
        : effectiveOpponentPlayers;

    appendRecordedStep(
      {
        userPlayers: effectiveUserPlayers,
        opponentPlayers: effectiveOpponentPlayers,
        ballPos: manualBallPos ?? { x: ballHolder.x + 1.8, y: ballHolder.y + 2.0 },
        ballHolderId: ballHolder.id,
        ownScore,
        oppScore,
      },
      {
        actionType: "shot",
        fromId: ballHolder.id,
        fromName: ballHolder.name,
        toId: "goal",
        toName: "Goal",
        mode: scenarioMode,
        risk: passRisk,
        seed: playSeed,
        scenario: selectedScenarioId,
        playstyle,
        opponentShape,
        outcome,
        chancePct,
        blockedDefenderId: outcome === "blocked" && blocker ? blocker.id : null,
        userPlayers: effectiveUserPlayers,
        opponentPlayers: recordedOpps,
        ballPos: targetCoords,
        ballHolderId: ballHolder.id,
        ownScore: nextOwnScore,
        oppScore,
        insight: `${ballHolder.name.split(" ").pop()} shot: ${outcome} (${chancePct}%)`,
      }
    );

    if (shotAnimTimerRef.current) {
      clearTimeout(shotAnimTimerRef.current);
    }
    shotAnimTimerRef.current = setTimeout(() => {
      shotAnimTimerRef.current = null;
      setIsShooting(false);
    }, 500);
  }, [
    isReplayMode,
    ballHolder,
    shotMetrics,
    isShooting,
    isPlayEnded,
    captureUndoSnapshot,
    effectiveUserPlayers,
    effectiveOpponentPlayers,
    opponentStrength,
    playstyle,
    scenarioMode,
    passRisk,
    playSeed,
    selectedScenarioId,
    opponentShape,
    sequenceHistory.length,
    shotCount,
    userSlotAnchorsPct,
    manualBallPos,
    ownScore,
    oppScore,
    appendRecordedStep,
    prefersReducedMotion,
    clearShotOutcomeOverlay,
  ]);

  handleTakeShotRef.current = handleTakeShot;

  const handleApplyScenario = useCallback(
    (sc: OppositionScenario) => {
      clearManualPass();
      setSelectedScenarioId(sc.id);
      persistSimulateSetting({
        selectedScenarioId: sc.id,
        playstyle: sc.playstyle,
        opponentShape: sc.opponentShape,
        scenarioMode: "open_play",
      });
      setPlaystyle(sc.playstyle);
      setOpponentShape(sc.opponentShape);
      setScenarioMode("open_play");

      // Select optimal starting ball carrier (#8 / #10 / #6)
      let targetNumber = 8;
      if (sc.id === "low_block") targetNumber = 10;
      else if (sc.id === "high_press") targetNumber = 6;
      else if (sc.id === "control_tempo") targetNumber = 8;
      else if (sc.id === "counter_press") targetNumber = 6;

      const candidate =
        activeUserPlayers.find((p) => p.number === targetNumber) ||
        activeUserPlayers.find((p) => p.position === sc.targetRole) ||
        activeUserPlayers.find((p) => p.significantFactor === sc.targetFactor) ||
        activeUserPlayers.find((p) => p.leadershipRole === "captain") ||
        activeUserPlayers[0];

      if (candidate) {
        setSelectedPasserId(candidate.id);
        setManualHolderId(candidate.id);
        setManualBallPos({ x: candidate.x + 1.8, y: candidate.y + 2.0 });
      }

      // Immediately switch to pitch view so live arrows & movement cues render on pitch
      setActiveTab("pitch");

      fetchSimulation("open_play", sc.playstyle, sc.opponentShape, throwInZone, freeKickType);
    },
    [clearManualPass, activeUserPlayers, fetchSimulation, throwInZone, freeKickType]
  );

  // Tactical Coach AI Interaction
  const handleAskCoach = async (overrideQuery?: string) => {
    const q = overrideQuery ?? coachQuery;
    setCoachLoading(true);
    try {
      const res = await api.askCoachRangnick(currentTeamId, {
        query: q,
        coach: "AI Coach",
        country: userCountry,
        language: userLanguage,
        playstyle,
        formation: "4-3-3",
        opponentShape,
      });
      setCoachResponse(res);
    } catch {
      const isLowBlock = q.toLowerCase().includes("block") || opponentShape === "5_4_1";
      const isPress = q.toLowerCase().includes("press") || opponentShape === "4_3_3";

      const headline = `Tactical Plan vs ${opponentShape.replace('_', '-')} (${playstyle.replace('_', ' ')})`;
      const directives = [
        `1. Immediate Action: Overload the half-spaces and establish support angles around the ball carrier.`,
        `2. Body Shape & Spacing: Open hips on reception to play forward into pockets between the opponent lines.`,
        `3. Transition Trigger: Release vertical runners into open channels as soon as the pressing line commits.`,
      ];

      setCoachResponse({
        status: "ok",
        coach: "AI Coach",
        title: "Tactical Plan",
        headline,
        directives,
        fullResponse: directives.join("\n\n"),
        language: userLanguage,
        quota: { remaining: 4, dailyLimit: 5, mode: "deterministic" },
        tacticalParameters: {
          playstyle: isLowBlock ? "possession" : isPress ? "tiki_taka" : "gegenpressing",
          opponentShape: isLowBlock ? "5_4_1" : isPress ? "4_3_3" : "4_4_2",
          recommendedBallHolder: "Ji-Sung Park",
          ballHolderNumber: 7,
        },
        context: {
          country: userCountry,
          language: userLanguage,
          formation: "4-3-3",
          captain: "Jaap Stam",
          viceCaptain: "Thiago Silva",
          opponentShape,
        }
      });
    } finally {
      setCoachLoading(false);
    }
  };

  const handleRunCoachPlay = (params?: { playstyle?: string; opponentShape?: string; ballHolderNumber?: number }) => {
    clearManualPass();
    const targetStyle = (params?.playstyle || coachResponse?.tacticalParameters?.playstyle || "possession") as SimPlaystyle;
    const rawTargetOpp = params?.opponentShape || coachResponse?.tacticalParameters?.opponentShape || getDefaultOpponentShapeId(activeMatchFormat);
    const targetOpp = formatOpponentShapes.some((s) => s.id === rawTargetOpp)
      ? rawTargetOpp
      : getDefaultOpponentShapeId(activeMatchFormat);
    const targetNum = params?.ballHolderNumber || coachResponse?.tacticalParameters?.ballHolderNumber || 7;

    setPlaystyle(targetStyle);
    setOpponentShape(targetOpp);
    setScenarioMode("open_play");

    persistSimulateSetting({
      playstyle: targetStyle,
      opponentShape: targetOpp,
    });

    const candidate =
      activeUserPlayers.find((p) => p.number === targetNum) ||
      activeUserPlayers.find((p) => p.significantFactor === "Playmaker") ||
      activeUserPlayers[0];

    if (candidate) {
      setSelectedPasserId(candidate.id);
      setManualHolderId(candidate.id);
      setManualBallPos({ x: candidate.x + 1.8, y: candidate.y + 2.0 });
    }

    setActiveTab("pitch");
    fetchSimulation("open_play", targetStyle, targetOpp, throwInZone, freeKickType);

    // Visibly trigger the animated tactical play simulation on the pitch
    setIsPlaying(true);
    setCurrentStepIdx(0);
  };

  // Settled snapshot for engine lane evaluation (never recomputed during animation frames)
  const settledSnapshot = useMemo(() => {
    return {
      userPlayers: effectiveUserPlayers,
      opponentPlayers: effectiveOpponentPlayers,
      ballHolderId: activeHolderId,
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [
    isAnimatingPass ? null : effectiveUserPlayers,
    isAnimatingPass ? null : effectiveOpponentPlayers,
    isAnimatingPass ? null : activeHolderId,
  ]);

  const squadFormationId = useMemo(() => {
    return chooseSimulateFormationId({
      storedSquadFormationId: isHydrated ? getStoredSquad()?.formationId : null,
      isDemoMode,
      demoFormationId: simFormationId || DEFAULT_FORMATION_ID,
    });
  }, [simFormationId, isDemoMode, activeUserPlayers, isHydrated]);

  const ratingsStrip = useMemo(() => {
    return computeTeamRatingsStrip({
      userPlayers: activeUserPlayers,
      opponentPlayers,
      opponentStrength,
    }).value;
    // Re-evaluate whenever squad, formation, playstyle, or opponent strength changes
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeUserPlayers, opponentPlayers, opponentStrength, squadFormationId, playstyle]);

  const laneEvalMemo = useMemo(() => {
    if (
      settledSnapshot.userPlayers.length < 2 ||
      !settledSnapshot.ballHolderId
    ) {
      return { pathways: [] as TacticalPathway[], details: new Map<string, { riskTier: RiskTier; reasons: ReasonFactor[]; targetName: string; expectedValue?: number; passType?: string }>(), evalMs: 0 };
    }

    const t0 = typeof performance !== "undefined" ? performance.now() : 0;
    const res = evaluateSimulateLanesWithTactics({
      userPlayers: settledSnapshot.userPlayers,
      opponentPlayers: settledSnapshot.opponentPlayers,
      ballHolderId: settledSnapshot.ballHolderId,
      squadFormation: squadFormationId,
      opponentFormation: opponentShape,
      opponentStrength,
      selectedManager: playstyle,
      playstyle,
      passRisk,
      tempo,
      passDelivery: passTypeMode,
      scenarioMode,
      slotAnchors: userSlotAnchorsPct,
      matchFormat: activeMatchFormat,
    });

    let lanes = res.value;
    if (scenarioMode === "open_play" && passTypeMode === "through" && lanes.length > 0) {
      // Only genuine forward unlocked through-ball candidates are evaluated as throughBall;
      // backward/sideways or locked lanes remain ordinary passes.
      const passLanes = evaluateSimulateLanesWithTactics({
        userPlayers: settledSnapshot.userPlayers,
        opponentPlayers: settledSnapshot.opponentPlayers,
        ballHolderId: settledSnapshot.ballHolderId,
        squadFormation: squadFormationId,
        opponentFormation: opponentShape,
        opponentStrength,
        selectedManager: playstyle,
        playstyle,
        passRisk,
        tempo,
        passDelivery: "feet",
        scenarioMode,
        slotAnchors: userSlotAnchorsPct,
        matchFormat: activeMatchFormat,
      }).value;
      const engineUsers = toEngineTeam(settledSnapshot.userPlayers, { isOpponent: false }).value;
      const holder = engineUsers.find((p) => p.player.id === settledSnapshot.ballHolderId);
      if (holder) {
        const throughMap = new Map(
          lanes
            .filter((item) => {
              const recv = engineUsers.find((u) => u.player.id === item.targetId);
              return Boolean(recv && recv.x > holder.x + 2.0 && item.evaluation.unlocked);
            })
            .map((item) => [item.targetId, item])
        );
        lanes = passLanes.map((pItem) => throughMap.get(pItem.targetId) ?? pItem);
      }
    } else if (
      scenarioMode === "open_play" &&
      passTypeMode === "auto" &&
      lanes.length > 0 &&
      !lanes.some((l) => l.passType === "throughBall")
    ) {
      const engineUsers = toEngineTeam(settledSnapshot.userPlayers, { isOpponent: false }).value;
      const engineOpps = toEngineTeam(settledSnapshot.opponentPlayers, {
        isOpponent: true,
        opponentStrength,
      }).value;
      const holder = engineUsers.find((p) => p.player.id === settledSnapshot.ballHolderId);
      if (holder) {
        const teammates = engineUsers.filter((p) => p.player.id !== holder.player.id);
        const tbAll = evaluateAllLanes(holder, teammates, engineOpps, {
          formation: mapSquadFormation(squadFormationId).value,
          playstyle: mapTacticalStyleToPlaystyle(playstyle).value,
          secondaryPlaystyle: mapTacticalStyleToPlaystyle(playstyle).value,
          secondaryPlaystyleWeight: ENGINE_CONFIG.adapter.secondaryPlaystyleWeight,
          riskAppetite: mapPassRisk(passRisk).value,
          tempo: mapTempo(tempo).value,
          passType: "throughBall",
        }).value
          .filter((item) => item.evaluation.unlocked)
          .map((item) => {
            const recv = engineUsers.find((u) => u.player.id === item.targetId) ?? holder;
            const { progressionValue, w } = computeProgressionValueAndW(
              holder,
              recv,
              item.evaluation.distanceM,
              engineOpps,
              playstyle,
              playstyle,
              passRisk
            );
            return {
              ...item,
              progressionValue: Number(progressionValue.toFixed(4)),
              expectedValue: Number(
                (item.evaluation.successProbability * Math.pow(progressionValue, w)).toFixed(4)
              ),
            };
          })
          .sort((a, b) => (b.expectedValue ?? 0) - (a.expectedValue ?? 0));

        if (tbAll.length > 0) {
          const keptIds = new Set(lanes.slice(0, -1).map((l) => l.targetId));
          const bestTb = tbAll.find((item) => !keptIds.has(item.targetId)) ?? tbAll[0];
          const nextLanes = [...lanes];
          const existingIdx = nextLanes.findIndex((l) => l.targetId === bestTb.targetId);
          if (existingIdx !== -1 && existingIdx < nextLanes.length - 1) {
            nextLanes[existingIdx] = bestTb;
          } else {
            nextLanes[nextLanes.length - 1] = bestTb;
          }
          lanes = nextLanes;
        }
      }
    }

    const evalMs = typeof performance !== "undefined" ? performance.now() - t0 : 0;

    if (activeMatchFormat !== "11v11") {
      const holderSnap = settledSnapshot.userPlayers.find((u) => u.id === settledSnapshot.ballHolderId);
      if (holderSnap) {
        lanes = lanes.map((item) => {
          const recvSnap = settledSnapshot.userPlayers.find((u) => u.id === item.targetId);
          if (!recvSnap) return item;
          return {
            ...item,
            evaluation: applyFormatPassCalibration(
              item.evaluation,
              holderSnap,
              recvSnap,
              settledSnapshot.opponentPlayers,
              activeMatchFormat
            ),
          };
        });
      }
    }

    const details = new Map<string, { riskTier: RiskTier; reasons: ReasonFactor[]; targetName: string; expectedValue?: number; passType?: string }>();
    const pathways: TacticalPathway[] = lanes.map((item) => {
      const target = settledSnapshot.userPlayers.find((u) => u.id === item.targetId);
      const pwId = `eng_pw_${settledSnapshot.ballHolderId}_${item.targetId}_${item.passType}`;
      details.set(pwId, {
        riskTier: item.evaluation.riskTier,
        reasons: item.evaluation.reasons,
        targetName: target?.name || "Teammate",
        expectedValue: item.expectedValue,
        passType: item.passType,
      });
      return {
        id: pwId,
        from_player_id: settledSnapshot.ballHolderId!,
        to_player_id: item.targetId,
        target_player: target,
        pass_mode: item.passType === "throughBall" ? "through_ball" : "pass",
        risk_level: RISK_TIER_TO_LEVEL[item.evaluation.riskTier],
        target_coords: { x: target?.x ?? 50, y: target?.y ?? 50 },
        success_prob: Math.round(item.evaluation.successProbability * 100),
        cosine_fit: Math.round(item.evaluation.successProbability * 100) / 100,
        tactical_reason: item.evaluation.riskTier,
        label: `Pass to ${target?.name || "teammate"}`,
        teammate_movements: [],
        opponent_shifts: [],
      };
    });

    return { pathways, details, evalMs };
  }, [
    settledSnapshot,
    squadFormationId,
    opponentStrength,
    playstyle,
    passRisk,
    tempo,
    passTypeMode,
    scenarioMode,
    playSeed,
  ]);

  const activePathways: TacticalPathway[] = laneEvalMemo.pathways;
  const laneDetailsMap = laneEvalMemo.details;

  const secondaryLanesMemo: SecondaryLaneOption[] = useMemo(() => {
    if (
      settledSnapshot.userPlayers.length < 2 ||
      !settledSnapshot.ballHolderId
    ) {
      return [];
    }
    const primaryTargetIds = new Set(laneEvalMemo.pathways.map((p) => p.to_player_id));
    const rawSecondary = computeSecondaryLanesFromContext({
      userPlayers: settledSnapshot.userPlayers,
      opponentPlayers: settledSnapshot.opponentPlayers,
      fromId: settledSnapshot.ballHolderId,
      squadFormation: squadFormationId,
      opponentStrength,
      selectedManager: playstyle,
      playstyle,
      passRisk,
      tempo,
      passDelivery: passTypeMode,
      scenarioMode,
      slotAnchors: userSlotAnchorsPct,
      primaryTargetIds,
      isMobile: false,
      showAll: true,
    });
    const holderUser = settledSnapshot.userPlayers.find((u) => u.id === settledSnapshot.ballHolderId);
    return rawSecondary.map((item) => {
      const recvUser = settledSnapshot.userPlayers.find((u) => u.id === item.targetId);
      const calibratedProb = calibrateTacticalPassProbability({
        baseProbability: item.evaluation.successProbability,
        passer: holderUser,
        receiver: recvUser,
        opponents: settledSnapshot.opponentPlayers,
        squadFormation: squadFormationId,
        opponentFormation: opponentShape,
        playstyle,
        tempo,
        passRisk,
        passType: item.passMode === "through_ball" ? "throughBall" : "pass",
        matchFormat: activeMatchFormat,
      });
      let nextEval = {
        ...item.evaluation,
        successProbability: calibratedProb,
        riskTier: classifyRiskTier(calibratedProb),
      };
      if (activeMatchFormat !== "11v11" && holderUser && recvUser) {
        nextEval = applyFormatPassCalibration(
          nextEval,
          holderUser,
          recvUser,
          settledSnapshot.opponentPlayers,
          activeMatchFormat
        );
      }
      return {
        ...item,
        evaluation: nextEval,
        chancePct: Math.round(nextEval.successProbability * 100),
      };
    });
  }, [
    settledSnapshot,
    squadFormationId,
    opponentShape,
    opponentStrength,
    playstyle,
    passRisk,
    tempo,
    passTypeMode,
    scenarioMode,
    playSeed,
    laneEvalMemo,
    activeMatchFormat,
  ]);

  const visibleSecondaryLanes: SecondaryLaneOption[] = useMemo(() => {
    if (showAllSecondaryLanes) return secondaryLanesMemo;
    return secondaryLanesMemo.slice(0, isPortrait ? 2 : 3);
  }, [secondaryLanesMemo, showAllSecondaryLanes, isPortrait]);

  const dragOptionsMap = useMemo(() => {
    const empty = new Map<string, ResolvedPassOption>();
    if (!isDraggingBall || isReplayMode || isPlayEnded) return empty;
    const fromId = selectedPasserId || activeHolderId;
    if (!fromId || effectiveUserPlayers.length < 2) return empty;

    const evaluated = evaluateAllTeammatePassOptions({
      userPlayers: effectiveUserPlayers,
      opponentPlayers: effectiveOpponentPlayers,
      fromId,
      squadFormation: squadFormationId,
      opponentStrength,
      selectedManager: playstyle,
      playstyle,
      passRisk,
      tempo,
      passDelivery: passTypeMode,
      scenarioMode,
      slotAnchors: userSlotAnchorsPct,
    });

    const holderUser = effectiveUserPlayers.find((u) => u.id === fromId);
    evaluated.forEach((opt, tid) => {
      const recvUser = effectiveUserPlayers.find((u) => u.id === tid);
      const calibratedProb = calibrateTacticalPassProbability({
        baseProbability: opt.evaluation.successProbability,
        passer: holderUser,
        receiver: recvUser,
        opponents: effectiveOpponentPlayers,
        squadFormation: squadFormationId,
        opponentFormation: opponentShape,
        playstyle,
        tempo,
        passRisk,
        passType: opt.passMode === "through_ball" ? "throughBall" : "pass",
        matchFormat: activeMatchFormat,
      });
      let nextEval = {
        ...opt.evaluation,
        successProbability: calibratedProb,
        riskTier: classifyRiskTier(calibratedProb),
      };
      if (activeMatchFormat !== "11v11" && holderUser && recvUser) {
        nextEval = applyFormatPassCalibration(
          nextEval,
          holderUser,
          recvUser,
          effectiveOpponentPlayers,
          activeMatchFormat
        );
      }
      evaluated.set(tid, {
        ...opt,
        evaluation: nextEval,
        chancePct: Math.round(nextEval.successProbability * 100),
      });
    });

    for (const pw of activePathways) {
      if (pw.from_player_id !== fromId) continue;
      const existing = evaluated.get(pw.to_player_id);
      if (existing) {
        evaluated.set(pw.to_player_id, {
          ...existing,
          passMode: pw.pass_mode,
          chancePct: pw.success_prob,
        });
      }
    }
    return evaluated;
  }, [
    isDraggingBall,
    isReplayMode,
    isPlayEnded,
    selectedPasserId,
    activeHolderId,
    effectiveUserPlayers,
    effectiveOpponentPlayers,
    squadFormationId,
    opponentShape,
    opponentStrength,
    playstyle,
    passRisk,
    tempo,
    passTypeMode,
    scenarioMode,
    userSlotAnchorsPct,
    activePathways,
    activeMatchFormat,
  ]);

  const activeTooltipLaneId = pinnedLaneId ?? hoveredLaneId;
  const activeTooltipInfo = useMemo(() => {
    if (!activeTooltipLaneId || isDraggingBall || isAnimatingPass) return null;
    const pathway = activePathways.find((p) => p.id === activeTooltipLaneId);
    if (!pathway) return null;
    const details = laneDetailsMap.get(pathway.id);
    if (!details) return null;
    const from = activeUserPlayers.find((p) => p.id === pathway.from_player_id) || ballHolder;
    const target = pathway.target_player ?? activeUserPlayers.find((p) => p.id === pathway.to_player_id);
    if (!from || !target) return null;

    const allTokens = [
      ...activeUserPlayers.map((p) => ({ x: p.x, y: p.y })),
      ...opponentPlayers.map((o) => ({ x: o.x, y: o.y })),
    ];
    const placedPills: Array<{ x: number; y: number }> = [];
    let anchor = { x: (from.x + target.x) / 2, y: (from.y + target.y) / 2 };

    for (let i = 0; i < activePathways.length; i++) {
      const pw = activePathways[i];
      const f = activeUserPlayers.find((p) => p.id === pw.from_player_id) || ballHolder;
      const tPlayer = pw.target_player ?? activeUserPlayers.find((p) => p.id === pw.to_player_id);
      if (!f || !tPlayer) continue;
      const dx = tPlayer.x - f.x;
      const dy = tPlayer.y - f.y;
      const dist = Math.hypot(dx, dy);
      if (dist < 2.0) continue;
      const trim = Math.min(3.4, Math.max(0, (dist - 4.0) / 2));
      const ux = dx / dist;
      const uy = dy / dist;
      const pos = placePillWithoutOverlap(
        f.x + ux * trim,
        f.y + uy * trim,
        tPlayer.x - ux * trim,
        tPlayer.y - uy * trim,
        allTokens,
        placedPills,
        i % 2 === 0 ? 1 : -1
      );
      const isShortVertical = Math.abs(dx) < 6 && dist < 24;
      const mx = isShortVertical ? (f.x + tPlayer.x) / 2 + (f.x < 50 ? 5.2 : -5.2) : pos.x;
      const my = isShortVertical ? (f.y + tPlayer.y) / 2 : pos.y;
      placedPills.push({ x: mx, y: my });
      if (pw.id === pathway.id) {
        anchor = { x: mx, y: my };
        break;
      }
    }

    return {
      pathway,
      ...details,
      anchor: toDisplayCoords(anchor.x, anchor.y, isPortrait),
    };
  }, [activeTooltipLaneId, isDraggingBall, isAnimatingPass, activePathways, laneDetailsMap, activeUserPlayers, opponentPlayers, ballHolder, isPortrait]);

  useLayoutEffect(() => {
    if (!activeTooltipInfo || !laneTooltipRef.current || !pitchRef.current) {
      setLaneTooltipPos(null);
      return;
    }
    const pitchRect = pitchRef.current.getBoundingClientRect();
    const tipRect = laneTooltipRef.current.getBoundingClientRect();
    const w = tipRect.width || 210;
    const h = tipRect.height || 100;
    const anchorClientX = pitchRect.left + (activeTooltipInfo.anchor.x / 100) * pitchRect.width;
    const anchorClientY = pitchRect.top + (activeTooltipInfo.anchor.y / 100) * pitchRect.height;

    const minClientX = Math.max(8, pitchRect.left + 4);
    const maxClientX = Math.max(minClientX, Math.min(window.innerWidth - 8, pitchRect.right - 4) - w);
    const minClientY = Math.max(8, pitchRect.top + 4);
    const maxClientY = Math.max(minClientY, Math.min(window.innerHeight - 8, pitchRect.bottom - 4) - h);

    const desiredLeft = anchorClientX - w / 2;
    const fitsAbove = anchorClientY - h - 14 >= minClientY;
    const desiredTop = fitsAbove ? anchorClientY - h - 14 : anchorClientY + 14;

    const clampedClientX = Math.min(Math.max(desiredLeft, minClientX), maxClientX);
    const clampedClientY = Math.min(Math.max(desiredTop, minClientY), maxClientY);

    setLaneTooltipPos({
      left: Math.round(clampedClientX - pitchRect.left),
      top: Math.round(clampedClientY - pitchRect.top),
    });
  }, [activeTooltipInfo]);

  const activeZonePlayerId = showZones ? (hoveredZonePlayerId || pinnedZonePlayerId) : null;
  const activeZoneTooltip = useMemo(() => {
    if (!showZones || !activeZonePlayerId || isDraggingBall || isAnimatingPass) return null;
    const item = dynamicZonesOverlay.find((z) => z.playerId === activeZonePlayerId);
    if (!item) return null;
    return {
      ...item,
      displayAnchor: toDisplayCoords(item.anchorPct.x, item.anchorPct.y, isPortrait),
    };
  }, [showZones, activeZonePlayerId, isDraggingBall, isAnimatingPass, dynamicZonesOverlay, isPortrait]);

  const formatEngineReason = useCallback(
    (reason: ReasonFactor) => {
      const template = (t as Record<string, string>)[reason.key] || reason.key;
      return template.replace(/\{(\w+)\}/g, (_, k) =>
        reason.params[k] !== undefined ? String(reason.params[k]) : `{${k}}`
      );
    },
    [t]
  );

  // 1-Click Shareable Tactical Playcard Export (Native HTML5 Canvas 1600x900)
  const handleExportPlaycard = useCallback(async () => {
    setIsExportingPlaycard(true);
    try {
      const canvas = document.createElement("canvas");
      canvas.width = 1600;
      canvas.height = 900;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;

      // 1. Dark Slate Gradient Stadium Background
      const bgGrad = ctx.createLinearGradient(0, 0, 1600, 900);
      bgGrad.addColorStop(0, "#080c14");
      bgGrad.addColorStop(0.5, "#0d131f");
      bgGrad.addColorStop(1, "#0a0f18");
      ctx.fillStyle = bgGrad;
      ctx.fillRect(0, 0, 1600, 900);

      // Subtle atmospheric pitch spotlight overlay
      const radial = ctx.createRadialGradient(540, 480, 50, 540, 480, 680);
      radial.addColorStop(0, "rgba(16, 185, 129, 0.08)");
      radial.addColorStop(1, "rgba(0, 0, 0, 0.45)");
      ctx.fillStyle = radial;
      ctx.fillRect(0, 0, 1600, 900);

      // 2. Header Area
      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 26px sans-serif";
      ctx.fillText("TACTICAL PLAYCARD", 50, 52);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "14px monospace";
      ctx.fillText("TACTICAL INTELLIGENCE BRIEFING • MATCH PREPARATION", 50, 76);

      // Matchup pill in center
      const matchupText = `${playstyle.replace(/_/g, " ").toUpperCase()} vs ${opponentShape.replace("_", "-")}`;
      ctx.fillStyle = "rgba(255, 255, 255, 0.08)";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.roundRect(580, 32, 440, 50, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 13px monospace";
      ctx.textAlign = "center";
      ctx.fillText("MATCHUP TACTICAL BLUEPRINT", 800, 52);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(matchupText, 800, 72);
      ctx.textAlign = "left";

      // Manager tag right
      ctx.fillStyle = "rgba(251, 191, 36, 0.12)";
      ctx.strokeStyle = "rgba(251, 191, 36, 0.35)";
      ctx.beginPath();
      ctx.roundRect(1060, 32, 490, 50, 12);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 16px sans-serif";
      ctx.fillText(playstyle.replace(/_/g, " ").toUpperCase(), 1080, 54);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "12px sans-serif";
      ctx.fillText(`${squadFormationId} • ${opponentShape}`, 1080, 72);

      // 3. Tactical Pitch (50, 110, 980, 680)
      const pitchX = 50;
      const pitchY = 110;
      const pitchW = 980;
      const pitchH = 680;

      // Outer pitch glow & turf
      ctx.fillStyle = "#143d22";
      ctx.beginPath();
      ctx.roundRect(pitchX, pitchY, pitchW, pitchH, 20);
      ctx.fill();

      // Mowing stripes
      ctx.fillStyle = "rgba(0, 0, 0, 0.12)";
      const stripeW = pitchW / 12;
      for (let s = 1; s < 12; s += 2) {
        ctx.fillRect(pitchX + s * stripeW, pitchY, stripeW, pitchH);
      }

      // Pitch white vector markings
      ctx.strokeStyle = "rgba(255, 255, 255, 0.65)";
      ctx.lineWidth = 2.5;

      const innerX = pitchX + pitchW * 0.04;
      const innerY = pitchY + pitchH * 0.04;
      const innerW = pitchW * 0.92;
      const innerH = pitchH * 0.92;

      // Outer boundary
      ctx.strokeRect(innerX, innerY, innerW, innerH);

      // Halfway line
      ctx.beginPath();
      ctx.moveTo(pitchX + pitchW * 0.5, innerY);
      ctx.lineTo(pitchX + pitchW * 0.5, innerY + innerH);
      ctx.stroke();

      // Center circle
      ctx.beginPath();
      ctx.arc(pitchX + pitchW * 0.5, pitchY + pitchH * 0.5, pitchW * 0.09, 0, Math.PI * 2);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(pitchX + pitchW * 0.5, pitchY + pitchH * 0.5, 4, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();

      // Left penalty box
      ctx.strokeRect(innerX, pitchY + pitchH * 0.24, pitchW * 0.16, pitchH * 0.52);
      ctx.strokeRect(innerX, pitchY + pitchH * 0.36, pitchW * 0.06, pitchH * 0.28);
      ctx.beginPath();
      ctx.arc(innerX + pitchW * 0.11, pitchY + pitchH * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();

      // Right penalty box
      ctx.strokeRect(innerX + innerW - pitchW * 0.16, pitchY + pitchH * 0.24, pitchW * 0.16, pitchH * 0.52);
      ctx.strokeRect(innerX + innerW - pitchW * 0.06, pitchY + pitchH * 0.36, pitchW * 0.06, pitchH * 0.28);
      ctx.beginPath();
      ctx.arc(innerX + innerW - pitchW * 0.11, pitchY + pitchH * 0.5, 3, 0, Math.PI * 2);
      ctx.fill();

      // 4. Bypass Triangle (if available)
      if (centralityAnalysis?.bypassTriangle && centralityAnalysis.bypassTriangle.length >= 3) {
        const pts = centralityAnalysis.bypassTriangle
          .map((id) => activeUserPlayers.find((u) => u.id === id))
          .filter(Boolean) as SimPlayerCoordinates[];
        if (pts.length >= 3) {
          ctx.beginPath();
          ctx.moveTo(pitchX + (pts[0].x / 100) * pitchW, pitchY + (pts[0].y / 100) * pitchH);
          ctx.lineTo(pitchX + (pts[1].x / 100) * pitchW, pitchY + (pts[1].y / 100) * pitchH);
          ctx.lineTo(pitchX + (pts[2].x / 100) * pitchW, pitchY + (pts[2].y / 100) * pitchH);
          ctx.closePath();
          ctx.fillStyle = "rgba(16, 185, 129, 0.18)";
          ctx.fill();
          ctx.strokeStyle = "#10b981";
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          ctx.stroke();
          ctx.setLineDash([]);
        }
      }

      // 5. Active Tactical Pathways
      activePathways.forEach((pw) => {
        const from = activeUserPlayers.find((p) => p.id === pw.from_player_id) || ballHolder;
        const target = pw.target_player ?? activeUserPlayers.find((p) => p.id === pw.to_player_id);
        if (!from || !target) return;

        const x1 = pitchX + (from.x / 100) * pitchW;
        const y1 = pitchY + (from.y / 100) * pitchH;
        const x2 = pitchX + (target.x / 100) * pitchW;
        const y2 = pitchY + (target.y / 100) * pitchH;

        const col = (PASS_TIER_COLORS[pw.risk_level] || PASS_TIER_COLORS.fair).stroke;

        // Draw line
        ctx.strokeStyle = col;
        ctx.lineWidth = 3;
        if (pw.pass_mode === "through_ball") {
          ctx.setLineDash([8, 6]);
        } else {
          ctx.setLineDash([]);
        }
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();
        ctx.setLineDash([]);

        // Arrow head
        const angle = Math.atan2(y2 - y1, x2 - x1);
        const headlen = 14;
        ctx.fillStyle = col;
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(x2 - headlen * Math.cos(angle - Math.PI / 6), y2 - headlen * Math.sin(angle - Math.PI / 6));
        ctx.lineTo(x2 - headlen * Math.cos(angle + Math.PI / 6), y2 - headlen * Math.sin(angle + Math.PI / 6));
        ctx.closePath();
        ctx.fill();

        // Badge pill with % and +xT
        const mx = (x1 + x2) / 2;
        const my = (y1 + y2) / 2;
        const netGainStr = pw.netXtGain !== undefined ? (pw.netXtGain >= 0 ? `+${pw.netXtGain}xT` : `${pw.netXtGain}xT`) : "";
        const label = `${pw.success_prob}% ${netGainStr}`;

        ctx.fillStyle = "#0f172a";
        ctx.strokeStyle = col;
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.roundRect(mx - 45, my - 13, 90, 26, 8);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = "bold 12px monospace";
        ctx.textAlign = "center";
        ctx.fillText(label, mx, my + 4);
        ctx.textAlign = "left";
      });

      // 6. Opponents (11 players)
      opponentPlayers.forEach((opp) => {
        const ox = pitchX + (opp.x / 100) * pitchW;
        const oy = pitchY + (opp.y / 100) * pitchH;

        ctx.fillStyle = "#e11d48";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.arc(ox, oy, 13, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#ffffff";
        ctx.font = "bold 11px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${opp.number}`, ox, oy + 4);

        // Name tag
        ctx.fillStyle = "rgba(15, 23, 42, 0.85)";
        ctx.beginPath();
        ctx.roundRect(ox - 24, oy + 16, 48, 16, 4);
        ctx.fill();
        ctx.fillStyle = "#fecdd3";
        ctx.font = "bold 9px sans-serif";
        ctx.fillText(opp.name || "OPP", ox, oy + 28);
        ctx.textAlign = "left";
      });

      // 7. User Players (11 players)
      activeUserPlayers.forEach((p) => {
        const px = pitchX + (p.x / 100) * pitchW;
        const py = pitchY + (p.y / 100) * pitchH;
        const isHolder = p.id === activeHolderId;
        const isHub = centralityAnalysis?.hubPlayer?.id === p.id;
        const isBypass = centralityAnalysis?.bypassTriangle?.includes(p.id);

        // Hub alert ring
        if (isHub) {
          ctx.strokeStyle = "#f43f5e";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, 22, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Bypass ring
        if (isBypass && !isHub) {
          ctx.strokeStyle = "#34d399";
          ctx.lineWidth = 2.5;
          ctx.beginPath();
          ctx.arc(px, py, 20, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Ball carrier glow
        if (isHolder) {
          ctx.strokeStyle = "#fbbf24";
          ctx.lineWidth = 3;
          ctx.beginPath();
          ctx.arc(px, py, 20, 0, Math.PI * 2);
          ctx.stroke();
        }

        // Player token circle
        ctx.fillStyle = isHolder ? "#fbbf24" : "#10b981";
        ctx.strokeStyle = "#ffffff";
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(px, py, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = isHolder ? "#0f172a" : "#ffffff";
        ctx.font = "bold 13px sans-serif";
        ctx.textAlign = "center";
        ctx.fillText(`${p.number}`, px, py + 5);

        // Name Tag
        const lastName = p.name ? p.name.split(" ").pop() || "" : "";
        ctx.fillStyle = "rgba(15, 23, 42, 0.9)";
        ctx.beginPath();
        ctx.roundRect(px - 32, py + 19, 64, 18, 5);
        ctx.fill();

        ctx.fillStyle = isHub ? "#fca5a5" : "#ffffff";
        ctx.font = "bold 10px sans-serif";
        ctx.fillText(lastName, px, py + 32);

        if (isHub) {
          ctx.fillStyle = "#f43f5e";
          ctx.beginPath();
          ctx.roundRect(px - 28, py - 30, 56, 14, 4);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 8px monospace";
          ctx.fillText("HUB TRAP", px, py - 20);
        } else if (isBypass) {
          ctx.fillStyle = "#059669";
          ctx.beginPath();
          ctx.roundRect(px - 26, py - 30, 52, 14, 4);
          ctx.fill();
          ctx.fillStyle = "#ffffff";
          ctx.font = "bold 8px monospace";
          ctx.fillText("BYPASS", px, py - 20);
        }
        ctx.textAlign = "left";
      });

      // 8. Ball Token
      if (ballHolder) {
        const bX = manualBallPos?.x ?? ballHolder.x + 1.8;
        const bY = manualBallPos?.y ?? ballHolder.y + 2.0;
        const bx = pitchX + (bX / 100) * pitchW;
        const by = pitchY + (bY / 100) * pitchH;
        ctx.fillStyle = "#ffffff";
        ctx.strokeStyle = "#0f172a";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.arc(bx, by, 7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#0f172a";
        ctx.beginPath();
        ctx.arc(bx, by, 2.5, 0, Math.PI * 2);
        ctx.fill();
      }

      // 9. Right Panel: Tactical Directives & Quantitative Analytics
      const panelX = 1060;
      const panelY = 110;
      const panelW = 490;
      const panelH = 680;

      ctx.fillStyle = "#0f172a";
      ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(panelX, panelY, panelW, panelH, 20);
      ctx.fill();
      ctx.stroke();

      // Panel Header
      ctx.fillStyle = "#fbbf24";
      ctx.font = "bold 14px monospace";
      ctx.fillText("TACTICAL DIRECTIVES & PATTERNS", panelX + 24, panelY + 36);

      // Directives
      const directives = coachResponse?.directives || [
        "1. Decisive execution: Establish direct, high-impact tactical discipline with Jaap Stam and Thiago Silva.",
        "2. Target pocket play: Find Ji-Sung Park in the transition pocket before their block shifts.",
        "3. Rapid penetration: Strike directly into the stride of Edinson Cavani in under 8 seconds.",
      ];

      let curY = panelY + 70;
      directives.slice(0, 3).forEach((dir, idx) => {
        ctx.fillStyle = "rgba(255, 255, 255, 0.05)";
        ctx.strokeStyle = "rgba(255, 255, 255, 0.1)";
        ctx.beginPath();
        ctx.roundRect(panelX + 20, curY, panelW - 40, 78, 12);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = "#38bdf8";
        ctx.font = "bold 13px monospace";
        ctx.fillText(`PHASE ${idx + 1}`, panelX + 34, curY + 24);

        ctx.fillStyle = "#f1f5f9";
        ctx.font = "12px sans-serif";
        const cleanDir = dir.replace(/^\d+\.\s*/, "");
        const words = cleanDir.split(" ");
        let line1 = "";
        let line2 = "";
        for (const w of words) {
          if (ctx.measureText(line1 + w + " ").width < 400) {
            line1 += w + " ";
          } else {
            line2 += w + " ";
          }
        }
        ctx.fillText(line1.trim(), panelX + 34, curY + 46);
        if (line2) ctx.fillText(line2.trim(), panelX + 34, curY + 64);

        curY += 92;
      });

      // Graph Centrality & Bottleneck Box
      curY += 10;
      ctx.fillStyle = "rgba(245, 158, 11, 0.08)";
      ctx.strokeStyle = "rgba(245, 158, 11, 0.3)";
      ctx.beginPath();
      ctx.roundRect(panelX + 20, curY, panelW - 40, 130, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#f59e0b";
      ctx.font = "bold 12px monospace";
      ctx.fillText("GRAPH CENTRALITY & BOTTLENECK ANALYSIS", panelX + 34, curY + 26);

      const hub = centralityAnalysis?.hubPlayer || {
        name: "Angelo Stiller",
        number: 13,
        position: "CDM",
        pageRank: 0.16,
        vulnerabilityScore: 0.98,
      };

      ctx.fillStyle = "#ffffff";
      ctx.font = "bold 14px sans-serif";
      ctx.fillText(`Primary Hub: #${hub.number} ${hub.name} (${hub.position})`, panelX + 34, curY + 52);

      ctx.fillStyle = "#94a3b8";
      ctx.font = "12px monospace";
      ctx.fillText(`PageRank: ${Math.round(hub.pageRank * 100)}% • Vulnerability: ${hub.vulnerabilityScore.toFixed(2)}`, panelX + 34, curY + 72);

      ctx.fillStyle = "#fca5a5";
      ctx.font = "11px sans-serif";
      const warnMsg = centralityAnalysis?.warningMessage || "High-press trap alert: Squeeze target on #13 Stiller.";
      ctx.fillText(warnMsg.slice(0, 60), panelX + 34, curY + 94);
      if (warnMsg.length > 60) ctx.fillText(warnMsg.slice(60, 120), panelX + 34, curY + 112);

      // Karun Singh xT Model & Relate GraphRAG Synergy Box
      curY += 145;
      ctx.fillStyle = "rgba(16, 185, 129, 0.08)";
      ctx.strokeStyle = "rgba(16, 185, 129, 0.3)";
      ctx.beginPath();
      ctx.roundRect(panelX + 20, curY, panelW - 40, 100, 14);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = "#10b981";
      ctx.font = "bold 12px monospace";
      ctx.fillText("EXPECTED THREAT (xT) & RELATE GRAPHRAG", panelX + 34, curY + 26);

      ctx.fillStyle = "#f8fafc";
      ctx.font = "bold 13px sans-serif";
      ctx.fillText(`Relate Graph Synergy: ${simData?.cosineFitPercent || 95}% Cosine Fit`, panelX + 34, curY + 52);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "11px sans-serif";
      ctx.fillText("Karun Singh 12x8 xT surface calibrated • Zero synthetic hallucination", panelX + 34, curY + 74);

      // 10. Footer
      ctx.fillStyle = "#475569";
      ctx.font = "11px monospace";
      ctx.fillText("Generated by MeshMat Tactical Engine • Relate Graph Persistent Memory • 1600x900 Tactical Playcard", 50, 830);

      // Trigger instant PNG download
      const dataUrl = canvas.toDataURL("image/png");
      const a = document.createElement("a");
      a.href = dataUrl;
      a.download = `meshmat-tactical-playcard-${playstyle}-${opponentShape}.png`;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
    } catch (err) {
      console.error("Failed to export playcard:", err);
    } finally {
      setIsExportingPlaycard(false);
    }
  }, [
    playstyle,
    opponentShape,
    scenarioMode,
    squadFormationId,
    centralityAnalysis,
    activePathways,
    activeUserPlayers,
    opponentPlayers,
    ballHolder,
    manualBallPos,
    coachResponse,
    simData,
  ]);

  // Replay Multi-Move Sequence Handler (animates ball & players across consecutive recorded moves)
  const handleReplaySequence = useCallback(async () => {
    if (recordedMoves.length === 0 || isReplayingSequence) return;
    setIsReplayingSequence(true);

    for (let i = 0; i < recordedMoves.length; i++) {
      const move = recordedMoves[i];
      setReplayStepIdx(i);

      setInteractiveStep({
        userPlayers: move.userPlayers,
        opponentPlayers: move.opponentPlayers,
        ballPos: move.ballPos,
        ballHolderId: move.ballHolderId,
        passingOptions: [],
        pathways: [],
        insight: `▶ Replaying Move ${move.moveIndex}/${recordedMoves.length}: ${move.fromName} → ${move.toName}`,
      });
      setManualHolderId(move.ballHolderId);
      setManualBallPos(move.ballPos);

      // Smooth pace for human visual tracking
      await new Promise((resolve) => setTimeout(resolve, 1100));
    }

    setReplayStepIdx(-1);
    setIsReplayingSequence(false);
  }, [recordedMoves, isReplayingSequence]);

  const handleClearSequence = useCallback(() => {
    setRecordedMoves([]);
    setReplayStepIdx(-1);
    clearRecordedPlay();
  }, [clearRecordedPlay]);

  // Rule-based synchronized movement step execution with deterministic engine resolution
  const executePassStep = useCallback(
    (
      fromId: string,
      toId: string,
      passMode: "pass" | "through_ball",
      _dropCoords?: { x: number; y: number },
      pathwayContext?: TacticalPathway,
      options?: { fromDrag?: boolean }
    ) => {
      if (isReplayMode || !toId || fromId === toId || isPlayEnded) return;

      clearShotOutcomeOverlay();
      setLostPossessionPopup(null);
      const prePassSnapshot = captureUndoSnapshot();
      const nextUndoStack = pushUndoSnapshot(undoStackRef.current, prePassSnapshot);
      undoStackRef.current = nextUndoStack;
      setUndoStack(nextUndoStack);

      const rawResolved = resolvePassAttemptWithTactics({
        userPlayers: activeUserPlayers,
        opponentPlayers,
        fromId,
        toId,
        passType: passMode === "through_ball" ? "throughBall" : "pass",
        squadFormation: squadFormationId,
        opponentFormation: opponentShape,
        opponentStrength,
        selectedManager: playstyle,
        playstyle,
        passRisk,
        tempo,
        playSeed,
        stepIndex: sequenceHistory.length,
        scenarioMode,
        slotAnchors: userSlotAnchorsPct,
        matchFormat: activeMatchFormat,
      });

      const pFromPre = activeUserPlayers.find((p) => p.id === fromId) || activeUserPlayers[0];
      const pToCheck = activeUserPlayers.find((p) => p.id === toId) || activeUserPlayers[0];
      const calibratedPassEval =
        activeMatchFormat === "11v11"
          ? rawResolved.evaluation
          : applyFormatPassCalibration(
              rawResolved.evaluation,
              pFromPre,
              pToCheck,
              opponentPlayers,
              activeMatchFormat
            );
      const resolvedValue =
        activeMatchFormat === "11v11"
          ? rawResolved
          : {
              ...rawResolved,
              evaluation: calibratedPassEval,
              success: resolvePassOutcomeFromProbability(
                calibratedPassEval.successProbability,
                rawResolved.roll
              ),
            };

      const pFrom = activeUserPlayers.find((p) => p.id === fromId) || activeUserPlayers[0];
      const pToPre = activeUserPlayers.find((p) => p.id === toId) || activeUserPlayers[0];
      setLastPassChancePct(Math.round(resolvedValue.evaluation.successProbability * 100));

      if (!resolvedValue.success) {
        const ic = resolvedValue.interceptor;
        const chancePct = Math.round(resolvedValue.evaluation.successProbability * 100);
        const clampPct = (v: number) => Math.max(6, Math.min(94, v));
        const round1 = (v: number) => Math.round(v * 10) / 10;

        let interceptPoint = {
          x: round1(clampPct((pFrom.x + pToPre.x) / 2)),
          y: round1(clampPct((pFrom.y + pToPre.y) / 2)),
        };

        if (ic) {
          const dx = pToPre.x - pFrom.x;
          const dy = pToPre.y - pFrom.y;
          const lenSq = dx * dx + dy * dy;
          if (lenSq > 1e-6) {
            const rawT = ((ic.xPct - pFrom.x) * dx + (ic.yPct - pFrom.y) * dy) / lenSq;
            const tProj = Math.max(0.2, Math.min(0.85, rawT));
            const projX = pFrom.x + tProj * dx;
            const projY = pFrom.y + tProj * dy;
            if (ic.onLane) {
              interceptPoint = { x: round1(clampPct(projX)), y: round1(clampPct(projY)) };
            } else {
              interceptPoint = {
                x: round1(clampPct(projX + (ic.xPct - projX) * 0.25)),
                y: round1(clampPct(projY + (ic.yPct - projY) * 0.25)),
              };
            }
          } else {
            interceptPoint = { x: round1(clampPct(ic.xPct)), y: round1(clampPct(ic.yPct)) };
          }
        }

        const nextOppsOnIntercept = ic
          ? opponentPlayers.map((opp) =>
            opp.id === ic.id ? { ...opp, x: interceptPoint.x, y: interceptPoint.y } : opp
          )
          : opponentPlayers;

        const bannerName = ic ? ic.name : "Opposition";
        const insightText = ic
          ? `${(t["simulate.interceptedBy"] || "Intercepted by {name}").replace("{name}", ic.name)}, ${chancePct}% chance`
          : `Pass lost, ${chancePct}% chance`;

        setInteractiveStep({
          userPlayers: activeUserPlayers,
          opponentPlayers: nextOppsOnIntercept,
          ballPos: interceptPoint,
          ballHolderId: "",
          passingOptions: [],
          pathways: [],
          insight: insightText,
        });
        setManualHolderId(null);
        setSelectedPasserId(null);
        setSelectedPathwayId(null);
        setIsPlaying(false);
        setIsPlayEnded(true);
        setInterceptionBanner({
          name: bannerName,
          interceptorId: ic ? ic.id : null,
          chance: chancePct,
          point: interceptPoint,
          from: { x: pFrom.x, y: pFrom.y },
          to: { x: pToPre.x, y: pToPre.y },
        });
        setLostPossessionPopup({
          interceptorName: bannerName,
          fromName: pFrom.name,
          toName: pToPre.name,
          chancePct,
          onLane: ic ? ic.onLane : false,
        });
        setManualInsight(insightText);

        appendRecordedStep(
          {
            userPlayers: activeUserPlayers,
            opponentPlayers,
            ballPos: manualBallPos ?? { x: pFrom.x + 1.8, y: pFrom.y + 2.0 },
            ballHolderId: fromId,
            ownScore,
            oppScore,
          },
          {
            actionType: passMode,
            fromId,
            fromName: pFrom.name,
            toId,
            toName: pToPre.name,
            mode: scenarioMode,
            risk: passRisk,
            seed: playSeed,
            scenario: selectedScenarioId,
            playstyle,
            opponentShape,
            outcome: ic ? "intercepted" : "lost",
            chancePct,
            interceptorName: bannerName,
            interceptorId: ic ? ic.id : null,
            interceptionPoint: interceptPoint,
            fromCoords: { x: pFrom.x, y: pFrom.y },
            toCoords: { x: pToPre.x, y: pToPre.y },
            userPlayers: activeUserPlayers,
            opponentPlayers: nextOppsOnIntercept,
            ballPos: interceptPoint,
            ballHolderId: "",
            ownScore,
            oppScore,
            insight: insightText,
          }
        );

        if (passAnimTimerRef.current) {
          clearTimeout(passAnimTimerRef.current);
          passAnimTimerRef.current = null;
        }
        if (interceptionRafRef.current !== null) {
          cancelAnimationFrame(interceptionRafRef.current);
          interceptionRafRef.current = null;
        }

        if (prefersReducedMotion) {
          setNoBallTransition(true);
          setManualBallPos(interceptPoint);
          setIsAnimatingPass(false);
        } else if (options?.fromDrag) {
          // Place at passer's feet for 1 frame so drag-release animates forward along the pass line to the interception point
          setNoBallTransition(true);
          setManualBallPos({ x: pFrom.x, y: pFrom.y });
          setIsAnimatingPass(true);
          interceptionRafRef.current = requestAnimationFrame(() => {
            interceptionRafRef.current = requestAnimationFrame(() => {
              interceptionRafRef.current = null;
              setNoBallTransition(false);
              setManualBallPos(interceptPoint);
            });
          });
          passAnimTimerRef.current = setTimeout(() => {
            setIsAnimatingPass(false);
            passAnimTimerRef.current = null;
          }, 560);
        } else {
          setNoBallTransition(false);
          setManualBallPos(interceptPoint);
          setIsAnimatingPass(true);
          passAnimTimerRef.current = setTimeout(() => {
            setIsAnimatingPass(false);
            passAnimTimerRef.current = null;
          }, 560);
        }
        return;
      }

      const stored = getStoredSquad();
      const userAnchors =
        stored && stored.players.length > 0
          ? stored.players.map((p) => ({ id: p.id, x: p.x, y: p.y }))
          : activeUserPlayers.map((p) => ({ id: p.id, x: p.x, y: p.y }));
      const oppAnchors = getOpponent11(opponentShape).map((o) => ({ id: o.id, x: o.x, y: o.y }));

      const syncOut = computeSynchronizedStep({
        userPlayers: activeUserPlayers,
        opponentPlayers,
        userAnchors,
        oppAnchors,
        fromId,
        toId,
        passMode,
        playstyle,
        formationId: squadFormationId,
        playSeed,
        prefersReducedMotion,
      });

      const newStepData = {
        userPlayers: syncOut.userPlayers,
        opponentPlayers: syncOut.opponentPlayers,
        ballPos: syncOut.ballPos,
        ballHolderId: syncOut.ballHolderId,
        passingOptions: [],
        pathways: syncOut.pathways,
        insight: syncOut.insight,
      };

      setInteractiveStep(newStepData);
      setManualHolderId(syncOut.ballHolderId);
      setNoBallTransition(prefersReducedMotion);
      setManualBallPos(syncOut.ballPos);
      setManualInsight(syncOut.insight);
      setSelectedPasserId(null);
      setSelectedPathwayId(pathwayContext?.id || null);
      if (passAnimTimerRef.current) {
        clearTimeout(passAnimTimerRef.current);
        passAnimTimerRef.current = null;
      }
      if (prefersReducedMotion) {
        setIsAnimatingPass(false);
      } else {
        setIsAnimatingPass(true);
        passAnimTimerRef.current = setTimeout(() => {
          setIsAnimatingPass(false);
          passAnimTimerRef.current = null;
        }, 600);
      }

      const pTo = syncOut.userPlayers.find((p) => p.id === toId) || syncOut.userPlayers[0];

      const node: SequenceStep = {
        stepIndex: sequenceHistory.length + 1,
        fromPlayer: pFrom,
        toPlayer: pTo,
        passMode,
        pathwayId: pathwayContext?.id,
        riskLevel: pathwayContext?.risk_level,
        userPlayers: syncOut.userPlayers,
        opponentPlayers: syncOut.opponentPlayers,
        ballPos: syncOut.ballPos,
        ballHolderId: syncOut.ballHolderId,
        pathways: syncOut.pathways,
        insight: syncOut.insight,
      };

      setSequenceHistory((prev) => [...prev, node]);
      markFormationLocked();

      appendRecordedStep(
        {
          userPlayers: activeUserPlayers,
          opponentPlayers,
          ballPos: manualBallPos ?? { x: pFrom.x + 1.8, y: pFrom.y + 2.0 },
          ballHolderId: fromId,
          ownScore,
          oppScore,
        },
        {
          actionType: passMode,
          fromId,
          fromName: pFrom.name,
          toId,
          toName: pTo.name,
          mode: scenarioMode,
          risk: passRisk,
          seed: playSeed,
          scenario: selectedScenarioId,
          playstyle,
          opponentShape,
          outcome: "completed",
          chancePct: Math.round(resolvedValue.evaluation.successProbability * 100),
          userPlayers: syncOut.userPlayers,
          opponentPlayers: syncOut.opponentPlayers,
          ballPos: syncOut.ballPos,
          ballHolderId: syncOut.ballHolderId,
          ownScore,
          oppScore,
          insight: syncOut.insight,
        }
      );

      if (isRecordingPlay) {
        setRecordedMoves((prev) => {
          if (prev.length >= 5) return prev;
          return [
            ...prev,
            {
              moveIndex: prev.length + 1,
              fromName: pFrom?.name || "Player",
              toName: pTo?.name || "Player",
              fromId,
              toId,
              userPlayers: syncOut.userPlayers,
              opponentPlayers: syncOut.opponentPlayers,
              ballPos: syncOut.ballPos,
              ballHolderId: syncOut.ballHolderId,
              insight: syncOut.insight,
            },
          ];
        });
      }
    },
    [
      isReplayMode,
      isPlayEnded,
      playstyle,
      opponentShape,
      opponentStrength,
      squadFormationId,
      passRisk,
      tempo,
      playSeed,
      scenarioMode,
      selectedScenarioId,
      userSlotAnchorsPct,
      activeUserPlayers,
      opponentPlayers,
      manualBallPos,
      ownScore,
      oppScore,
      sequenceHistory.length,
      isRecordingPlay,
      prefersReducedMotion,
      appendRecordedStep,
      captureUndoSnapshot,
      clearShotOutcomeOverlay,
      t,
    ]
  );

  useEffect(() => {
    playRef.current.executePassStep = executePassStep;
    playRef.current.activePathways = activePathways;
    playRef.current.laneDetailsMap = laneDetailsMap;
    playRef.current.passRisk = passRisk;
    playRef.current.activeHolderId = activeHolderId;
  }, [executePassStep, activePathways, laneDetailsMap, passRisk, activeHolderId]);

  const resolveUiPassMode = useCallback(
    (fromId: string, toId: string): "pass" | "through_ball" => {
      if (passTypeMode === "feet") return "pass";
      if (scenarioMode === "throw_in") return "pass";

      const matched = activePathways.find(
        (p) => p.from_player_id === fromId && p.to_player_id === toId
      );
      if (matched) return matched.pass_mode;

      const resolved = resolvePairPassOption({
        userPlayers: effectiveUserPlayers,
        opponentPlayers: effectiveOpponentPlayers,
        fromId,
        toId,
        squadFormation: squadFormationId,
        opponentStrength,
        selectedManager: playstyle,
        playstyle,
        passRisk,
        tempo,
        passDelivery: passTypeMode,
        scenarioMode,
        slotAnchors: userSlotAnchorsPct,
      });
      return resolved?.passMode ?? "pass";
    },
    [
      passTypeMode,
      scenarioMode,
      activePathways,
      effectiveUserPlayers,
      effectiveOpponentPlayers,
      opponentStrength,
      squadFormationId,
      playstyle,
      passRisk,
      tempo,
      userSlotAnchorsPct,
    ]
  );

  // Two-Tap ("Both Players") Tap/Click Handler:
  // - In Swap Mode: Tap A highlights A, Tap B swaps A and B's pitch positions cleanly
  // - Default Mode: Tap A selects passer, Tap B passes to B
  const handlePlayerClick = useCallback(
    (clickedPlayerId: string) => {
      // If replaying or currently dragging ball or just released a drag, ignore player click
      if (isReplayMode || isDraggingBall || suppressNextClickRef.current || isPlayEnded) return;

      if (swapMode) {
        if (!swapSourcePlayerId) {
          setSwapSourcePlayerId(clickedPlayerId);
          return;
        }
        if (swapSourcePlayerId === clickedPlayerId) {
          setSwapSourcePlayerId(null);
          return;
        }
        const sourcePlayer = activeUserPlayers.find((u) => u.id === swapSourcePlayerId);
        const targetPlayer = activeUserPlayers.find((u) => u.id === clickedPlayerId);
        if (!sourcePlayer || !targetPlayer) {
          setSwapSourcePlayerId(null);
          return;
        }

        const swappedPlayers = activeUserPlayers.map((u) => {
          if (u.id === sourcePlayer.id) {
            return { ...u, x: targetPlayer.x, y: targetPlayer.y };
          }
          if (u.id === targetPlayer.id) {
            return { ...u, x: sourcePlayer.x, y: sourcePlayer.y };
          }
          return u;
        });

        const nextHolderId = activeHolderId || swappedPlayers[0]?.id || "";
        const nextHolder = swappedPlayers.find((u) => u.id === nextHolderId) || swappedPlayers[0];
        setInteractiveStep({
          userPlayers: swappedPlayers,
          opponentPlayers: effectiveOpponentPlayers,
          ballPos: nextHolder
            ? { x: nextHolder.x + 1.8, y: nextHolder.y + 2.0 }
            : { x: 50, y: 50 },
          ballHolderId: nextHolderId,
          passingOptions: [],
          pathways: activePathways,
          insight: `Swapped ${sourcePlayer.name.split(" ").pop()} ↔ ${targetPlayer.name.split(" ").pop()}`,
        });
        const stored = getStoredSquad();
        if (stored && stored.players.length > 0) {
          setStoredSquad({
            ...stored,
            format: activeMatchFormat,
            players: stored.players.map((sp) => {
              if (sp.id === sourcePlayer.id) {
                return { ...sp, x: targetPlayer.x, y: targetPlayer.y };
              }
              if (sp.id === targetPlayer.id) {
                return { ...sp, x: sourcePlayer.x, y: sourcePlayer.y };
              }
              return sp;
            }),
          });
        }
        setSwapSourcePlayerId(null);
        return;
      }

      // If no passer currently selected:
      if (!selectedPasserId) {
        setSelectedPasserId(clickedPlayerId);
        return;
      }

      // If user taps the already selected passer, deselect cleanly (never pass to themselves)
      if (selectedPasserId === clickedPlayerId) {
        setSelectedPasserId(null);
        return;
      }

      // Two-Tap completed: Player A -> Player B
      const targetPlayer = activeUserPlayers.find((u) => u.id === clickedPlayerId);
      if (!targetPlayer) return;

      const chosenMode = resolveUiPassMode(selectedPasserId, clickedPlayerId);
      executePassStep(selectedPasserId, clickedPlayerId, chosenMode);
    },
    [
      isReplayMode,
      isDraggingBall,
      isPlayEnded,
      swapMode,
      swapSourcePlayerId,
      selectedPasserId,
      activeUserPlayers,
      activeHolderId,
      effectiveOpponentPlayers,
      activePathways,
      activeMatchFormat,
      resolveUiPassMode,
      executePassStep,
    ]
  );

  // Double-click teammate pass execution
  const handleTeammateDoubleClick = useCallback(
    (targetId: string) => {
      if (isReplayMode) return;
      const fromId = selectedPasserId || activeHolderId;
      if (!fromId || targetId === fromId) return;
      const targetPlayer = activeUserPlayers.find((u) => u.id === targetId);
      if (!targetPlayer) return;

      const chosenMode = resolveUiPassMode(fromId, targetId);
      executePassStep(fromId, targetId, chosenMode);
    },
    [isReplayMode, selectedPasserId, activeHolderId, activeUserPlayers, resolveUiPassMode, executePassStep]
  );

  // Execute one of the 4 Tactical Pathways
  const handleSelectPathway = useCallback(
    (pathway: TacticalPathway) => {
      if (isReplayMode) return;
      executePassStep(
        pathway.from_player_id,
        pathway.to_player_id,
        pathway.pass_mode,
        pathway.target_coords,
        pathway
      );
    },
    [isReplayMode, executePassStep]
  );

  // Undo Step in sequence timeline
  const handleUndoStep = useCallback(() => {
    if (sequenceHistory.length === 0) return;
    const newHistory = sequenceHistory.slice(0, -1);
    setSequenceHistory(newHistory);

    if (newHistory.length > 0) {
      const prevNode = newHistory[newHistory.length - 1];
      setInteractiveStep({
        userPlayers: prevNode.userPlayers,
        opponentPlayers: prevNode.opponentPlayers,
        ballPos: prevNode.ballPos,
        ballHolderId: prevNode.ballHolderId,
        passingOptions: [],
        pathways: prevNode.pathways,
        insight: prevNode.insight,
      });
      setManualHolderId(prevNode.ballHolderId);
      setManualBallPos(prevNode.ballPos);
      setSelectedPasserId(null);
      setSelectedPathwayId(prevNode.pathwayId || null);
    } else {
      setInteractiveStep(null);
      setManualHolderId(null);
      setManualBallPos(null);
      setSelectedPasserId(null);
      setSelectedPathwayId(null);
    }
  }, [sequenceHistory]);

  // Reset sequence
  const handleResetSequence = useCallback(() => {
    setSequenceHistory([]);
    clearManualPass();
    clearRecordedPlay();
  }, [clearManualPass, clearRecordedPlay]);

  // Drag-and-Drop Ball Coordinates & Magnet Snapping (synchronous resolution for fast drops & mobile tap targets)
  const resolveDragAtClientPos = useCallback(
    (clientX: number, clientY: number) => {
      if (!pitchRef.current) return null;
      const rect = pitchRef.current.getBoundingClientRect();
      if (rect.width <= 0 || rect.height <= 0) return null;
      const rawDx = Math.min(Math.max(((clientX - rect.left) / rect.width) * 100, 1), 99);
      const rawDy = Math.min(Math.max(((clientY - rect.top) / rect.height) * 100, 1), 99);
      const { x: px, y: py } = toLogicalCoords(rawDx, rawDy, isPortrait);

      const fromId = selectedPasserId || ballHolder?.id;
      const teammates = effectiveUserPlayers.filter((p) => p.id !== fromId);
      const isCompactMobile = isPortrait || rect.width < 640;
      const hitLogical = isCompactMobile ? 11 : 8.5;
      const hitPx = isCompactMobile ? 42 : 30;

      // 1. Direct DOM hit-test first: if pointer is directly over a teammate marker/label, resolve to it
      let closestTeammate: SimPlayerCoordinates | null = null;
      if (typeof document !== "undefined" && typeof document.elementsFromPoint === "function") {
        const els = document.elementsFromPoint(clientX, clientY);
        for (const el of els) {
          const marker = (el as HTMLElement).closest?.('[data-testid^="user-player-"]');
          if (marker) {
            const tid = marker.getAttribute("data-testid")?.replace("user-player-", "");
            const matched = teammates.find((tm) => tm.id === tid);
            if (matched) {
              closestTeammate = matched;
              break;
            }
          }
        }
      }

      // 1b. Padded DOM bounding-box hit-test (handles Linux/mobile font metric shifts)
      if (!closestTeammate && typeof document !== "undefined") {
        const PADDING_PX = isCompactMobile ? 22 : 18;
        const markers = pitchRef.current.querySelectorAll('[data-testid^="user-player-"]');
        let bestBoxDist = Infinity;
        markers.forEach((marker) => {
          const tid = marker.getAttribute("data-testid")?.replace("user-player-", "");
          const matched = teammates.find((tm) => tm.id === tid);
          if (!matched) return;
          const mRect = marker.getBoundingClientRect();
          if (
            clientX >= mRect.left - PADDING_PX &&
            clientX <= mRect.right + PADDING_PX &&
            clientY >= mRect.top - PADDING_PX &&
            clientY <= mRect.bottom + PADDING_PX
          ) {
            const cx = (mRect.left + mRect.right) / 2;
            const cy = (mRect.top + mRect.bottom) / 2;
            const dist = Math.hypot(cx - clientX, cy - clientY);
            if (dist < bestBoxDist) {
              bestBoxDist = dist;
              closestTeammate = matched;
            }
          }
        });
      }

      // 2. Magnet snap fallback: match within logical pitch radius OR screen px radius
      if (!closestTeammate) {
        let bestScore = Infinity;
        for (const tm of teammates) {
          const dLogical = Math.hypot(tm.x - px, tm.y - py);
          const disp = toDisplayCoords(tm.x, tm.y, isPortrait);
          const tmClientX = rect.left + (disp.x / 100) * rect.width;
          const tmClientY = rect.top + (disp.y / 100) * rect.height;
          const dPx = Math.hypot(tmClientX - clientX, tmClientY - clientY);
          if (dLogical < hitLogical || dPx <= hitPx) {
            const normScore = Math.min(dLogical / hitLogical, dPx / hitPx);
            if (normScore < bestScore) {
              bestScore = normScore;
              closestTeammate = tm;
            }
          }
        }
      }

      if (closestTeammate) {
        return {
          targetId: closestTeammate.id,
          isGoal: false,
          pos: { x: closestTeammate.x, y: closestTeammate.y },
        };
      }
      if (shotMetrics && px >= 92 && py >= 40 && py <= 60) {
        return {
          targetId: null,
          isGoal: true,
          pos: { x: 98.5, y: 50 },
        };
      }
      return {
        targetId: null,
        isGoal: false,
        pos: { x: px, y: py },
      };
    },
    [selectedPasserId, ballHolder, effectiveUserPlayers, shotMetrics, isPortrait]
  );

  const updateDragCoordinates = useCallback(
    (clientX: number, clientY: number) => {
      lastDragClientPosRef.current = { x: clientX, y: clientY };
      const hit = resolveDragAtClientPos(clientX, clientY);
      if (!hit) return;
      setHoveredTargetId(hit.targetId);
      setHoveredGoal(hit.isGoal);
      setThroughTargetId(null);
      setDragPos(hit.pos);
    },
    [resolveDragAtClientPos]
  );

  const finishBallDrag = useCallback(
    (clientX?: number, clientY?: number) => {
      isDraggingBallRef.current = false;
      setIsDraggingBall(false);
      const fromId = selectedPasserId || ballHolder?.id;
      const coords =
        typeof clientX === "number" &&
          typeof clientY === "number" &&
          Number.isFinite(clientX) &&
          Number.isFinite(clientY) &&
          (clientX !== 0 || clientY !== 0)
          ? { x: clientX, y: clientY }
          : lastDragClientPosRef.current;

      const resolvedHit = coords ? resolveDragAtClientPos(coords.x, coords.y) : null;
      const targetId = resolvedHit ? resolvedHit.targetId : hoveredTargetId;
      const hitGoal = resolvedHit ? resolvedHit.isGoal : hoveredGoal;

      suppressNextClickRef.current = true;
      setTimeout(() => {
        suppressNextClickRef.current = false;
      }, 120);

      if (hitGoal && shotMetrics) {
        handleTakeShot();
      } else if (targetId && fromId && ballHolder) {
        executePassStep(fromId, targetId, resolveUiPassMode(fromId, targetId), undefined, undefined, {
          fromDrag: true,
        });
      } else {
        // Return to holder animated with ease-in-out
        if (returnTimerRef.current) clearTimeout(returnTimerRef.current);
        setIsReturning(true);
        returnTimerRef.current = setTimeout(() => {
          setIsReturning(false);
          returnTimerRef.current = null;
        }, prefersReducedMotion ? 0 : 600);
      }

      lastDragClientPosRef.current = null;
      setHoveredTargetId(null);
      setHoveredGoal(false);
      setThroughTargetId(null);
      setDragPos(null);
    },
    [
      selectedPasserId,
      ballHolder,
      hoveredTargetId,
      hoveredGoal,
      shotMetrics,
      prefersReducedMotion,
      resolveDragAtClientPos,
      handleTakeShot,
      resolveUiPassMode,
      executePassStep,
    ]
  );

  const handleBallPointerDown = (e: React.PointerEvent) => {
    if (isReplayMode || isPlayEnded || isPlaying || isShooting || isAnimatingPass) return;
    e.preventDefault();
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch { }
    if (returnTimerRef.current) {
      clearTimeout(returnTimerRef.current);
      returnTimerRef.current = null;
    }
    setIsReturning(false);
    setSelectedPasserId(null);
    isDraggingBallRef.current = true;
    setIsDraggingBall(true);
    updateDragCoordinates(e.clientX, e.clientY);
  };

  const handleBallPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingBallRef.current) return;
    updateDragCoordinates(e.clientX, e.clientY);
  };

  const handleBallPointerUp = (e: React.PointerEvent) => {
    if (!isDraggingBallRef.current) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch { }
    finishBallDrag(e.clientX, e.clientY);
  };

  const handleBallPointerCancel = (e: React.PointerEvent) => {
    if (!isDraggingBallRef.current) return;
    e.stopPropagation();
    try {
      (e.currentTarget as HTMLElement).releasePointerCapture(e.pointerId);
    } catch { }
    finishBallDrag();
  };

  const handlePitchPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingBallRef.current) return;
    updateDragCoordinates(e.clientX, e.clientY);
  };

  const handlePitchPointerUp = (e: React.PointerEvent) => {
    if (!isDraggingBallRef.current) return;
    finishBallDrag(e.clientX, e.clientY);
  };

  const handlePitchPointerCancel = () => {
    if (!isDraggingBallRef.current) return;
    finishBallDrag();
  };

  const activeReplayStep: RecordedActionStep | null =
    isReplayMode && replayCursor > 0 ? recordedPlay.steps[replayCursor - 1] ?? null : null;
  const activeReplaySnapshot = isReplayMode
    ? activeReplayStep ?? recordedPlay.initialState
    : null;

  // Ball position: anchored beside active ball carrier feet when not dragging/shooting (or replayed snapshot)
  const liveBallPos =
    isDraggingBall && dragPos
      ? dragPos
      : shotBallTarget ||
      manualBallPos ||
      (ballHolder
        ? { x: ballHolder.x + 1.8, y: ballHolder.y + 2.0 }
        : currentStep?.ballPos || { x: 50, y: 50 });

  const ballPos = activeReplaySnapshot ? activeReplaySnapshot.ballPos : liveBallPos;
  const userPlayers = activeReplaySnapshot ? activeReplaySnapshot.userPlayers : effectiveUserPlayers;
  const oppPlayersForRender = activeReplaySnapshot
    ? activeReplaySnapshot.opponentPlayers
    : effectiveOpponentPlayers;
  const displayHolderId = activeReplaySnapshot ? activeReplaySnapshot.ballHolderId : activeHolderId;
  const displayOwnScore = activeReplaySnapshot ? activeReplaySnapshot.ownScore : ownScore;
  const displayOppScore = activeReplaySnapshot ? activeReplaySnapshot.oppScore : oppScore;
  const displayBlockedDefenderId = isReplayMode
    ? activeReplayStep?.blockedDefenderId ?? null
    : blockedDefenderId;
  const displayInterceptionBanner = isReplayMode
    ? activeReplayStep &&
      (activeReplayStep.outcome === "intercepted" || activeReplayStep.outcome === "lost")
      ? {
        name: activeReplayStep.interceptorName || "Opposition",
        interceptorId: activeReplayStep.interceptorId ?? null,
        chance: activeReplayStep.chancePct ?? 0,
        point: activeReplayStep.interceptionPoint ?? activeReplayStep.ballPos,
        from: activeReplayStep.fromCoords ?? activeReplayStep.ballPos,
        to: activeReplayStep.toCoords ?? activeReplayStep.ballPos,
      }
      : null
    : interceptionBanner;
  const displayShotResult = isReplayMode
    ? activeReplayStep && activeReplayStep.actionType === "shot"
      ? {
        outcome: activeReplayStep.outcome as "goal" | "saved" | "blocked" | "off_target",
        chance: activeReplayStep.chancePct ?? 0,
      }
      : null
    : shotResult;
  const displayInsight = isReplayMode
    ? activeReplayStep
      ? activeReplayStep.insight
      : "Replay ready"
    : manualInsight || currentStep?.insight || simData?.coachingExplanation || "Tactical progression active.";
  const passingOptions = useMemo(
    () =>
      activePathways.map((pw, idx) => ({
        targetPlayerId: pw.to_player_id,
        targetPlayer:
          pw.target_player ?? effectiveUserPlayers.find((u) => u.id === pw.to_player_id),
        probability: pw.success_prob,
        rank: idx + 1,
        arrowType: idx === 0 ? ("solid_gold" as const) : ("dashed_cyan" as const),
        riskLevel: pw.risk_level,
      })),
    [activePathways, effectiveUserPlayers]
  );

  // Set-piece assignments summary
  const setPieceAssignments = simData?.setPieceAssignments;

  return (
    <div className="w-full max-w-none mx-0 px-0 py-0 space-y-1.5 lg:space-y-0 overflow-x-hidden">
      {/* Global Tactical Loader */}
      <TacticalLoader
        isLoading={loading}
        delayMs={150}
        label={`Simulating ${scenarioMode.replace("_", " ").toUpperCase()} with Tactical Engine...`}
      />

      {/* Inline Graceful Fallback Banner if server returns transient error */}
      {simError && (
        <div className="p-3 rounded-xl bg-surface-2 border border-border text-warn text-sm flex items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="w-4 h-4 text-warn shrink-0" />
            <span>{simError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchSimulation()}
            className="min-h-[44px] sm:min-h-0 text-sm sm:h-8 px-2.5"
          >
            Retry
          </Button>
        </div>
      )}

      {/* Empty State when squad has 0 fielded players */}
      {loading && !simData && !isSquadEmpty ? (
        <PitchBoardSkeleton
          variant="simulate"
          label={`Simulating ${scenarioMode.replace("_", " ").toUpperCase()} with Tactical Engine...`}
          className="py-2"
        />
      ) : isSquadEmpty ? (
        <div className="flex flex-col items-center justify-center p-12 text-center space-y-4 my-8">
          <div className="w-16 h-16 rounded-2xl bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
            <Users className="w-8 h-8 text-primary" />
          </div>
          <div className="space-y-1 max-w-md">
            <h2 className="text-xl font-black text-foreground tracking-tight">{t["simulate.emptySquadTitle"] || "Your Squad is Empty"}</h2>
            <p className="text-sm text-muted">
              {t["simulate.emptySquadDesc"] || "Add players to your starting XI or seed a sample team to run passing simulations."}
            </p>
          </div>
          <div className="flex items-center gap-3 pt-2">
            <Button
              variant="primary"
              onClick={handleSeedXI}
              className="min-h-[44px] gap-2 font-semibold touch-manipulation"
            >
              <Users className="w-4 h-4" />
              <span>{activeMatchFormat === "11v11" ? (t["simulate.seedSampleSquad"] || "Seed XI") : `Seed ${activeFormatCfg.label}`}</span>
            </Button>
            <Link href="/squad">
              <Button variant="outline" className="min-h-[44px] gap-2 touch-manipulation">
                <span>Go to Squad</span>
              </Button>
            </Link>
          </div>
        </div>
      ) : (
        /* 2-Column Responsive Layout: Left Pitch, Right Collapsible Control Panel */
        <div className="flex flex-col lg:flex-row gap-2 items-stretch w-full lg:h-[calc(100dvh-5.625rem)] lg:overflow-hidden">
          {/* LEFT: Pitch Canvas Container (fills available height, 105:68, never cropped) */}
          <div className="flex-1 w-full flex flex-col items-center min-w-0 min-h-0">
            {/* Friendly Empty Recording Notice */}
            {replayEmptyMsg && (
              <div
                data-testid="replay-empty-msg"
                role="status"
                className="w-full mb-1 px-3 py-1.5 rounded-xl bg-surface-2/80 border border-border text-foreground text-sm flex items-center justify-between gap-2"
              >
                <span>{replayEmptyMsg}</span>
                <button
                  type="button"
                  onClick={() => setReplayEmptyMsg(null)}
                  aria-label="Dismiss replay notice"
                  className="min-w-[44px] min-h-[44px] sm:min-w-0 sm:min-h-0 p-1 rounded-lg hover:bg-surface-hover text-muted hover:text-foreground flex items-center justify-center touch-manipulation"
                >
                  <X className="w-3.5 h-3.5" />
                </button>
              </div>
            )}

            {/* Video-Style Replay Controls Bar */}
            {isReplayMode && (
              <div
                data-testid="replay-controls"
                className="w-full shrink-0 mb-1 px-2.5 py-1.5 rounded-xl bg-surface-2/80 border border-border flex flex-wrap items-center justify-between gap-2"
              >
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge
                    data-testid="replay-badge"
                    variant="warn"
                    className="font-bold text-xs px-2 py-0.5"
                  >
                    Replay
                  </Badge>
                  <Button
                    variant="primary"
                    size="sm"
                    data-testid="replay-play-pause"
                    onClick={() => {
                      if (!isReplayPlaying && replayCursor >= recordedPlay.steps.length) {
                        setReplayCursor(0);
                      }
                      setIsReplayPlaying((p) => !p);
                    }}
                    className="min-h-[44px] sm:min-h-0 sm:h-7 text-sm font-semibold gap-1"
                  >
                    {isReplayPlaying ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5 fill-current play-icon-optical" />}
                    <span>{isReplayPlaying ? "Pause" : "Play"}</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="replay-restart"
                    aria-label="Restart replay"
                    onClick={() => {
                      setReplayCursor(0);
                      setIsReplayPlaying(true);
                    }}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 text-sm font-bold gap-1"
                  >
                    <RotateCcw className="w-3 h-3" />
                    <span className="hidden sm:inline">Restart</span>
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="replay-step-back"
                    aria-label="Step back"
                    disabled={replayCursor <= 0}
                    onClick={() => {
                      setIsReplayPlaying(false);
                      setReplayCursor((c) => Math.max(0, c - 1));
                    }}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 px-2"
                  >
                    <SkipBack className="w-3.5 h-3.5" />
                  </Button>
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="replay-step-forward"
                    aria-label="Step forward"
                    disabled={replayCursor >= recordedPlay.steps.length}
                    onClick={() => {
                      setIsReplayPlaying(false);
                      setReplayCursor((c) => Math.min(recordedPlay.steps.length, c + 1));
                    }}
                    className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 px-2"
                  >
                    <SkipForward className="w-3.5 h-3.5" />
                  </Button>
                  <div className="flex items-center gap-1">
                    {([0.5, 1, 2] as const).map((spd) => (
                      <button
                        key={spd}
                        type="button"
                        data-testid={`replay-speed-${spd}`}
                        onClick={() => setReplaySpeed(spd)}
                        className={cn(
                          "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-2 py-0.5 rounded-control text-sm font-mono font-bold border touch-manipulation cursor-pointer",
                          replaySpeed === spd
                            ? "bg-emerald-700 text-white border-emerald-600"
                            : "bg-surface border-border text-muted hover:text-foreground"
                        )}
                      >
                        {spd}x
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex flex-1 min-w-[160px] items-center gap-2">
                  <input
                    type="range"
                    min={0}
                    max={recordedPlay.steps.length}
                    step={1}
                    value={replayCursor}
                    data-testid="replay-scrubber"
                    aria-label="Replay step scrubber"
                    onChange={(e) => {
                      setIsReplayPlaying(false);
                      setReplayCursor(Number(e.target.value));
                    }}
                    className="flex-1 accent-primary cursor-pointer"
                  />
                  <span data-testid="replay-step-label" className="text-xs font-mono font-bold tabular-metric text-foreground whitespace-nowrap">
                    Step {replayCursor}/{recordedPlay.steps.length}
                  </span>
                  {activeReplayStep && (
                    <Badge
                      data-testid="replay-outcome-badge"
                      variant="outline"
                      className="text-xs font-mono uppercase px-1.5 py-0.5 whitespace-nowrap"
                    >
                      {activeReplayStep.outcome}
                    </Badge>
                  )}
                  <Button
                    variant="secondary"
                    size="sm"
                    data-testid="replay-exit"
                    onClick={handleExitReplay}
                    className="min-h-[44px] sm:min-h-0 sm:h-7 text-sm font-bold gap-1"
                  >
                    <Square className="w-3 h-3" />
                    <span>Exit</span>
                  </Button>
                </div>
              </div>
            )}

            {/* Play, Pause, Replay Controls Bar */}
            <div className="w-full max-w-full min-w-0 shrink-0 flex flex-wrap lg:flex-nowrap items-center justify-between gap-1.5 lg:gap-1 mb-1 py-1.5 border-b border-border/60 lg:overflow-x-auto no-scrollbar">
              <div className="w-full lg:w-auto min-w-0 flex flex-wrap lg:flex-nowrap items-center gap-1 lg:gap-0.5 lg:shrink-0">
                <Button
                  variant={isPlaying ? "secondary" : "primary"}
                  size="sm"
                  disabled={isReplayMode}
                  onClick={() => setIsPlaying(!isPlaying)}
                  className={cn(
                    "min-h-[44px] sm:min-h-0 sm:h-7 text-sm min-w-[68px] lg:min-w-0 sm:px-2 lg:px-1.5 gap-1 rounded-control transition-colors duration-150 touch-manipulation",
                    isPlaying
                      ? "bg-surface-2 hover:bg-surface-hover text-foreground border border-primary font-bold"
                      : "bg-emerald-700 hover:bg-emerald-800 text-white font-semibold shadow-sm border border-emerald-600/80"
                  )}
                >
                  {isPlaying ? (
                    <>
                      <Pause className="w-3.5 h-3.5" /> {t["improve.pause"] || "Pause"}
                    </>
                  ) : (
                    <>
                      <Play className="w-3.5 h-3.5 fill-current play-icon-optical" /> {t["improve.play"] || "Play"}
                    </>
                  )}
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleReset}
                  disabled={isPlaying || isReplayMode}
                  className="min-h-[44px] sm:min-h-0 sm:h-7 sm:px-2 lg:px-1.5 text-sm font-bold gap-1 touch-manipulation"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Replay</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="undo-pass"
                  onClick={handleUndoPass}
                  disabled={undoStack.length === 0 || isPlaying || isReplayMode}
                  title="Undo pass (Ctrl+Z)"
                  className="min-h-[44px] sm:min-h-0 sm:h-7 sm:px-1.5 text-sm font-bold gap-1 whitespace-nowrap touch-manipulation"
                >
                  <Undo className="w-3 h-3" />
                  <span>Undo pass</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="run-this-on-play-btn"
                  onClick={handleStartReplay}
                  className="text-sm font-bold px-2.5 lg:px-1.5 py-1 min-h-[44px] sm:min-h-0 sm:h-7 rounded-control bg-surface-2 hover:bg-surface-hover text-foreground border border-border gap-1 whitespace-nowrap touch-manipulation"
                >
                  <Play className="w-3 h-3 text-primary play-icon-optical" />
                  <span>Run This on Play</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={handleNewSeed}
                  disabled={isPlaying || isReplayMode}
                  data-testid="new-seed-btn"
                  title={`Seed: ${playSeed}`}
                  className="min-h-[44px] sm:min-h-0 sm:h-7 sm:px-2 lg:px-1.5 text-sm font-bold gap-1 whitespace-nowrap touch-manipulation"
                >
                  <span>{t["simulate.newSeed"] || "New seed"}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="shortcuts-help-btn"
                  aria-label="Keyboard shortcuts"
                  title="Keyboard shortcuts (?)"
                  onClick={() => setShortcutsOpen(true)}
                  className="min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 sm:px-1.5 text-sm font-bold touch-manipulation"
                >
                  <HelpCircle className="w-3.5 h-3.5" aria-hidden="true" />
                  <span className="sr-only sm:not-sr-only sm:ml-0.5">?</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="mobile-controls-btn"
                  onClick={() => setMobileControlsOpen(true)}
                  className="lg:hidden min-h-[44px] sm:min-h-0 sm:h-7 text-sm font-bold gap-1 touch-manipulation"
                >
                  <SlidersHorizontal className="w-3.5 h-3.5 text-primary" />
                  <span>{t["simulate.controlsTitle"] || "Controls"}</span>
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  data-testid="sim-swap-mode-btn"
                  aria-pressed={swapMode}
                  onClick={() => {
                    setSwapMode((prev) => !prev);
                    setSwapSourcePlayerId(null);
                    setSelectedPasserId(null);
                  }}
                  disabled={isPlaying || isReplayMode}
                  className={cn(
                    "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 sm:h-7 sm:px-2 lg:px-1.5 text-sm font-bold gap-1 whitespace-nowrap touch-manipulation",
                    swapMode
                      ? "bg-emerald-700 hover:bg-emerald-800 text-white border-emerald-600 font-semibold"
                      : "bg-surface-2 hover:bg-surface-hover text-foreground border-border"
                  )}
                  title="Tap two players to swap positions"
                >
                  <span>{swapMode ? "Swap: ON" : "Swap"}</span>
                </Button>
                {isDemoMode && (
                  <>
                    <Badge
                      data-testid="demo-mode-badge"
                      variant="warn"
                      className="text-xs font-bold px-1.5 py-0.5 whitespace-nowrap"
                    >
                      Demo
                    </Badge>
                    <Button
                      variant="secondary"
                      size="sm"
                      data-testid="reset-demo-btn"
                      onClick={() => void applyDemoPreset()}
                      disabled={isPlaying || isReplayMode}
                      className="min-h-[44px] sm:min-h-0 sm:h-7 sm:px-2 lg:px-1.5 text-sm font-bold gap-1 whitespace-nowrap touch-manipulation"
                    >
                      <RotateCcw className="w-3 h-3" />
                      <span>Reset demo</span>
                    </Button>
                  </>
                )}
              </div>

              <div className="w-full lg:w-auto min-w-0 flex flex-wrap lg:flex-nowrap items-center gap-1 lg:gap-0.5 lg:shrink-0">
                {/* Small Score Counter */}
                <div
                  data-testid="score-counter"
                  className="px-2 lg:px-1.5 py-0.5 rounded-badge bg-surface-2 border border-border text-xs font-mono tabular-nums font-black flex items-center gap-1 whitespace-nowrap"
                >
                  <span className="text-accent">{t["simulate.own"] || "Own"}</span>
                  <span className="text-foreground">{displayOwnScore}</span>
                  <span className="text-muted">-</span>
                  <span className="text-foreground">{displayOppScore}</span>
                  <span className="text-warn">{t["simulate.opp"] || "Opp"}</span>
                </div>
                <button
                  type="button"
                  data-testid="reset-score-btn"
                  disabled={isReplayMode}
                  onClick={() => {
                    setOwnScore(0);
                    setOppScore(0);
                    const emptyUndo = clearUndoStack();
                    undoStackRef.current = emptyUndo;
                    setUndoStack(emptyUndo);
                  }}
                  className="min-h-[44px] sm:min-h-0 px-2 lg:px-1.5 py-0.5 rounded-control bg-transparent border border-transparent text-sm font-semibold text-muted hover:text-foreground transition-colors whitespace-nowrap touch-manipulation cursor-pointer"
                >
                  {t["simulate.resetScore"] || "Reset score"}
                </button>
                <span className="text-xs font-mono tabular-nums text-muted whitespace-nowrap">
                  Step {isReplayMode ? replayCursor : currentStepIdx + 1} of {isReplayMode ? recordedPlay.steps.length : steps.length || 1}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    aria-label="1x simulation speed"
                    onClick={() => setSpeed(1)}
                    className={cn(
                      "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-1.5 py-0.5 rounded-control text-sm font-bold border",
                      speed === 1 ? "bg-primary text-on-primary border-primary" : "border-border text-muted"
                    )}
                  >
                    1x
                  </button>
                  <button
                    type="button"
                    aria-label="2x simulation speed"
                    onClick={() => setSpeed(2)}
                    className={cn(
                      "min-h-[44px] min-w-[44px] sm:min-h-0 sm:min-w-0 px-1.5 py-0.5 rounded-control text-sm font-bold border",
                      speed === 2 ? "bg-primary text-on-primary border-primary" : "border-border text-muted"
                    )}
                  >
                    2x
                  </button>
                </div>
              </div>
            </div>

            {/* Team Ratings Strip (shown above pitch on mobile/tablet; in right controls panel on desktop lg:) */}
            <div className="lg:hidden w-full">
              <SimRatingsStrip
                ownLabel={t["simulate.own"] || "Own"}
                oppLabel={t["simulate.opp"] || "Opp"}
                passingLabel={t["simulate.passing"] || "Passing"}
                pressLabel={t["simulate.press"] || "Press"}
                finishingLabel={t["simulate.finishing"] || "Finishing"}
                defenceLabel={t["simulate.defence"] || "Defence"}
                own={ratingsStrip.own}
                opp={ratingsStrip.opp}
              />
            </div>

            {/* Pitch Container with exact 105:68 FIFA Aspect Ratio sized by real free space */}
            <div
              ref={simPitchWrapperRef}
              className="w-full lg:flex-1 lg:min-h-0 flex items-center justify-center relative z-0 overflow-hidden"
              style={isPortrait && simPitchSize ? { minHeight: `${simPitchSize.height}px` } : undefined}
            >
              <div
                data-testid="sim-pitch"
                data-match-format={activeMatchFormat}
                data-goal-pulse={goalPulse ? "true" : "false"}
                data-last-pass-mode={sequenceHistory[sequenceHistory.length - 1]?.passMode ?? ""}
                data-last-pass-target={sequenceHistory[sequenceHistory.length - 1]?.toPlayer?.id ?? ""}
                data-last-pass-chance={lastPassChancePct ?? ""}
                data-replay-mode={isReplayMode ? "true" : "false"}
                data-replay-step={isReplayMode ? String(replayCursor) : undefined}
                data-replay-outcome={isReplayMode ? (activeReplayStep?.outcome ?? "initial") : undefined}
                className={cn(
                  "relative mx-auto rounded-inner border border-emerald-500/30 bg-[#163a22] shadow-2xl overflow-hidden select-none transition-colors scroll-mt-[72px] scroll-mb-[84px]",
                  isDraggingBall ? "touch-none" : "touch-manipulation",
                  goalPulse && !prefersReducedMotion && "animate-goal-border-pulse",
                  !simPitchSize && "w-full aspect-[68/105] sm:aspect-[105/68]"
                )}
                data-eval-ms={isHydrated ? laneEvalMemo.evalMs.toFixed(3) : undefined}
                onClick={() => {
                  setHoveredLaneId(null);
                  setPinnedLaneId(null);
                  setPinnedZonePlayerId(null);
                }}
                style={
                  simPitchSize
                    ? {
                      width: `${simPitchSize.width}px`,
                      height: `${simPitchSize.height}px`,
                      containerType: "inline-size",
                    }
                    : {
                      containerType: "inline-size",
                    }
                }
                ref={pitchRef}
                onPointerMove={handlePitchPointerMove}
                onPointerUp={handlePitchPointerUp}
                onPointerCancel={handlePitchPointerCancel}
              >
                {/* Turf Mowing Stripes */}
                <div
                  className="absolute inset-0 opacity-20 pointer-events-none"
                  style={{
                    backgroundImage:
                      `repeating-linear-gradient(${isPortrait ? "0deg" : "90deg"}, transparent, transparent 40px, rgba(0,0,0,0.25) 40px, rgba(0,0,0,0.25) 80px)`,
                  }}
                />

                {/* Tactical Pitch Markings SVG */}
                <svg
                  className="absolute inset-0 w-full h-full"
                  viewBox="0 0 100 100"
                  preserveAspectRatio="none"
                  style={{ pointerEvents: !isReplayMode && (activePathways.length > 0 || (!isDemoMode && visibleSecondaryLanes.length > 0) || showZones) && !isDraggingBall ? "auto" : "none" }}
                >
                  <defs>
                    <marker id="arrow-gold" viewBox="0 0 5 5" refX="4.2" refY="2.5" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                      <path d="M 0 0.6 L 5 2.5 L 0 4.4 L 1.3 2.5 Z" fill="#fbbf24" />
                    </marker>
                    <marker id="arrow-cyan" viewBox="0 0 5 5" refX="4.2" refY="2.5" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                      <path d="M 0 0.6 L 5 2.5 L 0 4.4 L 1.3 2.5 Z" fill="#22d3ee" />
                    </marker>
                    <marker id="arrow-defensive" viewBox="0 0 5 5" refX="4.2" refY="2.5" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                      <path d="M 0 0.6 L 5 2.5 L 0 4.4 L 1.3 2.5 Z" fill={PASS_TIER_COLORS.defensive.stroke} />
                    </marker>
                    <marker id="arrow-fair" viewBox="0 0 5 5" refX="4.2" refY="2.5" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                      <path d="M 0 0.6 L 5 2.5 L 0 4.4 L 1.3 2.5 Z" fill={PASS_TIER_COLORS.fair.stroke} />
                    </marker>
                    <marker id="arrow-risky" viewBox="0 0 5 5" refX="4.2" refY="2.5" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                      <path d="M 0 0.6 L 5 2.5 L 0 4.4 L 1.3 2.5 Z" fill={PASS_TIER_COLORS.risky.stroke} />
                    </marker>
                    <marker id="arrow-super-risky" viewBox="0 0 5 5" refX="4.2" refY="2.5" markerWidth="5" markerHeight="5" markerUnits="userSpaceOnUse" orient="auto-start-reverse">
                      <path d="M 0 0.6 L 5 2.5 L 0 4.4 L 1.3 2.5 Z" fill={PASS_TIER_COLORS.super_risky.stroke} />
                    </marker>
                  </defs>

                  {/* Pitch Border */}
                  <g transform={isPortrait ? "translate(0, 100) rotate(-90)" : undefined}>
                    <SimPitchMarkings format={activeMatchFormat} />

                    {/* Own-Team Dynamic Home Zones Overlay (toggled by Show zones) */}
                    {showZones && dynamicZonesOverlay.length > 0 && (
                      <g data-testid="dynamic-zones-overlay">
                        {dynamicZonesOverlay.map((z) => {
                          const isPos = z.delta >= 0;
                          const stroke = isPos ? "rgba(34, 211, 238, 0.7)" : "rgba(251, 191, 36, 0.8)";
                          const fill = isPos ? "rgba(34, 211, 238, 0.08)" : "rgba(251, 191, 36, 0.08)";
                          const isActive = activeZonePlayerId === z.playerId;
                          return (
                            <g key={`zone_${z.playerId}`}>
                              <ellipse
                                data-testid={`zone-circle-${z.playerId}`}
                                cx={z.anchorPct.x}
                                cy={z.anchorPct.y}
                                rx={z.rxPct}
                                ry={z.ryPct}
                                fill={fill}
                                stroke={stroke}
                                strokeWidth={isActive ? "0.65" : "0.35"}
                                strokeDasharray="1.8 1.2"
                                pointerEvents="none"
                              />
                              <line
                                x1={z.anchorPct.x}
                                y1={z.anchorPct.y}
                                x2={z.playerPct.x}
                                y2={z.playerPct.y}
                                stroke={stroke}
                                strokeWidth="0.28"
                                strokeDasharray="0.9 0.9"
                                opacity={0.7}
                                pointerEvents="none"
                              />
                              <g
                                data-testid={`zone-anchor-${z.playerId}`}
                                role="button"
                                tabIndex={0}
                                aria-label={`${z.playerName} ${z.position} zone, radius ${Math.round(z.radiusM)}m, delta ${z.delta >= 0 ? "+" : ""}${z.delta.toFixed(1)}`}
                                onMouseEnter={() => setHoveredZonePlayerId(z.playerId)}
                                onMouseLeave={() =>
                                  setHoveredZonePlayerId((prev) => (prev === z.playerId ? null : prev))
                                }
                                onFocus={() => setHoveredZonePlayerId(z.playerId)}
                                onBlur={() =>
                                  setHoveredZonePlayerId((prev) => (prev === z.playerId ? null : prev))
                                }
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setPinnedZonePlayerId((prev) =>
                                    prev === z.playerId ? null : z.playerId
                                  );
                                }}
                                onKeyDown={(e) => {
                                  if (e.key === "Enter" || e.key === " ") {
                                    e.preventDefault();
                                    setPinnedZonePlayerId((prev) =>
                                      prev === z.playerId ? null : z.playerId
                                    );
                                  }
                                }}
                                style={{ cursor: "pointer", scrollMarginBottom: "84px" }}
                              >
                                <circle
                                  cx={z.anchorPct.x}
                                  cy={z.anchorPct.y}
                                  r="2.4"
                                  fill="transparent"
                                />
                                <circle
                                  cx={z.anchorPct.x}
                                  cy={z.anchorPct.y}
                                  r={isActive ? "1.1" : "0.75"}
                                  fill={isPos ? "#22d3ee" : "#fbbf24"}
                                  stroke="#0f172a"
                                  strokeWidth="0.25"
                                />
                              </g>
                            </g>
                          );
                        })}
                      </g>
                    )}

                    {/* 4-Tier Tactical Pathway Arrows (Defensive, Fair, Risky, Super Risky) */}
                    {!isReplayMode && (activePathways.length > 0 || (!isDemoMode && visibleSecondaryLanes.length > 0)) && !isDraggingBall && !isAnimatingPass && !isPlayEnded &&
                      (() => {
                        const allTokens = [
                          ...userPlayers.map((p) => ({ x: p.x, y: p.y })),
                          ...opponentPlayers.map((o) => ({ x: o.x, y: o.y })),
                        ];
                        const placedPills: Array<{ x: number; y: number }> = [];

                        const primaryNodes = activePathways.map((pathway, pIdx) => {
                          const target = pathway.target_player ?? activeUserPlayers.find((p) => p.id === pathway.to_player_id);
                          const from = activeUserPlayers.find((p) => p.id === pathway.from_player_id) || ballHolder;
                          if (!from || !target) return null;

                          const dx = target.x - from.x;
                          const dy = target.y - from.y;
                          const dist = Math.hypot(dx, dy);
                          if (dist < 2.0) return null;

                          const pitchW = simPitchSize?.width ?? (isPortrait ? 361 : 821);
                          const pitchH = simPitchSize?.height ?? (isPortrait ? 557 : 531);
                          const arrow = computeSvgLaneArrow({
                            fromPct: from,
                            targetPct: target,
                            pitchWidthPx: pitchW,
                            pitchHeightPx: pitchH,
                            isPortrait,
                            kind: "primary",
                          });
                          if (!arrow.visible) return null;
                          const { x1, y1, x2, y2, shaftEndX, shaftEndY, strokeWidth: arrowStrokeWidth, polygonPoints } = arrow;

                          const c = PASS_TIER_COLORS[pathway.risk_level] || PASS_TIER_COLORS.fair;
                          const isSelected = selectedPathwayId === pathway.id;

                          const sign = pIdx % 2 === 0 ? 1 : -1;
                          const pillPos = placePillWithoutOverlap(x1, y1, x2, y2, allTokens, placedPills, sign);
                          // Offset % pill cleanly to the side of short vertical lines so it never covers the shaft or arrowhead
                          const isShortVertical = Math.abs(dx) < 6 && dist < 24;
                          const midX = isShortVertical
                            ? (x1 + x2) / 2 + (from.x < 50 ? 5.2 : -5.2)
                            : pillPos.x;
                          const midY = isShortVertical ? (y1 + y2) / 2 : pillPos.y;
                          placedPills.push({ x: midX, y: midY });

                          const pillW = 6.8;
                          const pillH = 2.8;
                          const laneMeta = laneDetailsMap.get(pathway.id);
                          const tierLabel = laneMeta?.riskTier || pathway.risk_level;
                          const deliveryLabel = laneMeta?.passType || pathway.pass_mode;
                          const actionPrefix = deliveryLabel === "cross" ? "Cross to" : "Pass to";

                          return (
                            <g
                              key={`pathway_${pathway.id}`}
                              role="button"
                              tabIndex={0}
                              aria-label={`${actionPrefix} ${target.name}, ${pathway.success_prob}%, ${tierLabel}`}
                              data-testid={`lane-${pathway.to_player_id}`}
                              data-from-id={pathway.from_player_id}
                              data-delivery={deliveryLabel}
                              data-tier={tierLabel}
                              data-ev={laneMeta?.expectedValue !== undefined ? laneMeta.expectedValue.toFixed(3) : undefined}
                              className="group/lane cursor-pointer outline-none focus-visible:outline-none"
                              onMouseEnter={() => setHoveredLaneId(pathway.id)}
                              onMouseLeave={() => setHoveredLaneId((prev) => (prev === pathway.id ? null : prev))}
                              onFocus={() => setHoveredLaneId(pathway.id)}
                              onBlur={() => setHoveredLaneId((prev) => (prev === pathway.id ? null : prev))}
                              onClick={(e) => {
                                e.stopPropagation();
                                setPinnedLaneId(null);
                                handleSelectPathway(pathway);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === "Enter" || e.key === " ") {
                                  e.preventDefault();
                                  e.stopPropagation();
                                  handleSelectPathway(pathway);
                                }
                              }}
                              style={{ cursor: "pointer", scrollMarginBottom: "84px" }}
                            >
                              {/* Hit target */}
                              <line x1={x1} y1={y1} x2={x2} y2={y2} stroke="transparent" strokeWidth="5" />
                              <line
                                x1={x1} y1={y1}
                                x2={shaftEndX} y2={shaftEndY}
                                stroke={c.stroke}
                                strokeWidth={arrowStrokeWidth}
                                vectorEffect="non-scaling-stroke"
                                strokeDasharray={pathway.pass_mode === "through_ball" ? "4 3" : undefined}
                                opacity={isSelected ? 1 : 0.92}
                                className="transition-all duration-150 ease-out group-hover/lane:opacity-100 group-focus-visible/lane:opacity-100 group-active/lane:opacity-75 group-hover/lane:[filter:drop-shadow(0_0_4px_currentColor)] group-focus-visible/lane:[filter:drop-shadow(0_0_5px_#10b981)]"
                              />
                              {polygonPoints && (
                                <polygon
                                  data-testid={`lane-head-${pathway.to_player_id}`}
                                  points={polygonPoints}
                                  fill={c.stroke}
                                  stroke="none"
                                  opacity={isSelected ? 1 : 0.92}
                                />
                              )}
                              {/* Percentage only pill (tap to toggle tooltip, >=44px hit target) */}
                              <g
                                data-testid={`lane-pill-${pathway.to_player_id}`}
                                transform={isPortrait ? `rotate(90 ${midX} ${midY})` : undefined}
                                style={{ scrollMarginBottom: "84px" }}
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setHoveredLaneId(null);
                                  setPinnedLaneId((prev) => (prev === pathway.id ? null : pathway.id));
                                }}
                              >
                                <rect
                                  x={midX - 7} y={midY - 6.5}
                                  width={14} height={13}
                                  fill="transparent"
                                />
                                <rect
                                  x={midX - pillW / 2} y={midY - pillH / 2}
                                  width={pillW} height={pillH}
                                  rx={0.5} ry={0.5}
                                  fill={c.bg}
                                  stroke={c.stroke}
                                  strokeWidth="0.3"
                                  className="shadow-sm transition-opacity duration-150 group-hover/lane:opacity-95 group-active/lane:opacity-75"
                                />
                                <text
                                  x={midX} y={midY + 0.6}
                                  fill={c.text}
                                  fontSize="1.6"
                                  fontWeight="bold"
                                  textAnchor="middle"
                                  className="font-mono select-none"
                                >
                                  {pathway.success_prob}%
                                </text>
                              </g>
                            </g>
                          );
                        });

                        const showSecondary =
                          !isDemoMode &&
                          !isPlaying &&
                          !isShooting &&
                          !shotBallTarget &&
                          !lostPossessionPopup &&
                          Boolean(ballHolder) &&
                          visibleSecondaryLanes.length > 0;

                        return (
                          <>
                            {primaryNodes}
                            {showSecondary && ballHolder && (
                              <SecondaryLanes
                                lanes={visibleSecondaryLanes}
                                fromPlayer={ballHolder}
                                userPlayers={activeUserPlayers}
                                allTokens={allTokens}
                                initialPlacedPills={placedPills}
                                isPortrait={isPortrait}
                                pitchWidthPx={simPitchSize?.width}
                                pitchHeightPx={simPitchSize?.height}
                                prefersReducedMotion={prefersReducedMotion}
                                tierColors={PASS_TIER_COLORS}
                                riskTierToLevel={RISK_TIER_TO_LEVEL}
                                onSelectLane={(fromId, toId) => {
                                  const mode = resolveUiPassMode(fromId, toId);
                                  executePassStep(fromId, toId, mode);
                                }}
                              />
                            )}
                          </>
                        );
                      })()
                    }

                    {/* Legacy Passing Options Arrows */}
                    {activePathways.length === 0 && ballHolder && !isAnimatingPass &&
                      passingOptions.map((opt, oIdx) => {
                        const target = opt.targetPlayer;
                        if (!target) return null;
                        const dx = target.x - ballHolder.x;
                        const dy = target.y - ballHolder.y;
                        const dist = Math.hypot(dx, dy);
                        if (dist < 2.0) return null;

                        const pitchW = simPitchSize?.width ?? (isPortrait ? 361 : 821);
                        const pitchH = simPitchSize?.height ?? (isPortrait ? 557 : 531);
                        const legacyArrow = computeSvgLaneArrow({
                          fromPct: ballHolder,
                          targetPct: target,
                          pitchWidthPx: pitchW,
                          pitchHeightPx: pitchH,
                          isPortrait,
                          kind: "primary",
                        });
                        if (!legacyArrow.visible) return null;
                        const { x1, y1, x2, y2, shaftEndX, shaftEndY, strokeWidth: legacyStrokeWidth, polygonPoints } = legacyArrow;
                        const ux = dx / dist;
                        const uy = dy / dist;

                        const isGold = opt.arrowType === "solid_gold";
                        const strokeColor = isGold ? "#22c55e" : "#38bdf8";
                        const perpX = -uy;
                        const perpY = ux;
                        const sign = oIdx % 2 === 0 ? 1 : -1;
                        const perpDist = Math.abs(dx) < 6 && dist < 24 ? 5.2 : 2.6;
                        const midX = (x1 + x2) / 2 + perpX * perpDist * sign;
                        const midY = (y1 + y2) / 2 + perpY * perpDist * sign;

                        return (
                          <g key={`arrow_${opt.targetPlayerId || opt.rank}`}>
                            <line
                              x1={x1} y1={y1}
                              x2={shaftEndX} y2={shaftEndY}
                              stroke={strokeColor}
                              strokeWidth={legacyStrokeWidth}
                              vectorEffect="non-scaling-stroke"
                              strokeDasharray={isGold ? undefined : "4 3"}
                              opacity={isGold ? 0.95 : 0.85}
                            />
                            {polygonPoints && (
                              <polygon
                                points={polygonPoints}
                                fill={strokeColor}
                                stroke="none"
                                opacity={isGold ? 0.95 : 0.85}
                              />
                            )}
                            <g transform={isPortrait ? `rotate(90 ${midX} ${midY})` : undefined}>
                              <rect
                                x={midX - 3.2} y={midY - 1.4}
                                width="6.4" height="2.8"
                                rx="0.5" ry="0.5"
                                fill="rgba(15, 23, 42, 0.9)"
                                stroke={strokeColor}
                                strokeWidth="0.25"
                              />
                              <text
                                x={midX} y={midY + 0.6}
                                fill={strokeColor}
                                fontSize="1.8"
                                fontWeight="bold"
                                textAnchor="middle"
                                className="font-mono select-none"
                              >
                                {opt.probability}%
                              </text>
                            </g>
                          </g>
                        );
                      })}

                    {/* Interception trajectory & marker */}
                    {displayInterceptionBanner && (
                      <g data-testid="interception-point" pointerEvents="none">
                        <line
                          x1={displayInterceptionBanner.from.x}
                          y1={displayInterceptionBanner.from.y}
                          x2={displayInterceptionBanner.point.x}
                          y2={displayInterceptionBanner.point.y}
                          stroke="#fb7185"
                          strokeWidth={1.3}
                          vectorEffect="non-scaling-stroke"
                          strokeDasharray="3 2"
                        />
                        <line
                          x1={displayInterceptionBanner.point.x}
                          y1={displayInterceptionBanner.point.y}
                          x2={displayInterceptionBanner.to.x}
                          y2={displayInterceptionBanner.to.y}
                          stroke="rgba(251,113,133,0.35)"
                          strokeWidth={0.9}
                          vectorEffect="non-scaling-stroke"
                          strokeDasharray="2 2"
                        />
                        <circle
                          cx={displayInterceptionBanner.point.x}
                          cy={displayInterceptionBanner.point.y}
                          r="2.4"
                          fill="rgba(244,63,94,0.28)"
                          stroke="#fb7185"
                          strokeWidth="0.6"
                        />
                        <line
                          x1={displayInterceptionBanner.point.x - 1.2}
                          y1={displayInterceptionBanner.point.y - 1.2}
                          x2={displayInterceptionBanner.point.x + 1.2}
                          y2={displayInterceptionBanner.point.y + 1.2}
                          stroke="#fff1f2"
                          strokeWidth="0.55"
                        />
                        <line
                          x1={displayInterceptionBanner.point.x + 1.2}
                          y1={displayInterceptionBanner.point.y - 1.2}
                          x2={displayInterceptionBanner.point.x - 1.2}
                          y2={displayInterceptionBanner.point.y + 1.2}
                          stroke="#fff1f2"
                          strokeWidth="0.55"
                        />
                      </g>
                    )}

                    {/* Aiming Line while dragging ball (skip when hoveredGoal: rendered by precision shoot vector overlay) */}
                    {isDraggingBall && ballHolder && dragPos && !hoveredGoal && (() => {
                      const hoveredOpt = hoveredTargetId ? dragOptionsMap.get(hoveredTargetId) : undefined;
                      const previewTier = hoveredOpt
                        ? PASS_TIER_COLORS[RISK_TIER_TO_LEVEL[hoveredOpt.evaluation.riskTier]]
                        : null;
                      const previewStroke = previewTier ? previewTier.stroke : "#fbbf24";
                      const pitchW = simPitchSize?.width ?? (isPortrait ? 361 : 821);
                      const pitchH = simPitchSize?.height ?? (isPortrait ? 557 : 531);
                      const dragArrow = computeSvgLaneArrow({
                        fromPct: ballHolder,
                        targetPct: dragPos,
                        pitchWidthPx: pitchW,
                        pitchHeightPx: pitchH,
                        isPortrait,
                        kind: "drag_preview",
                      });
                      const midX = (ballHolder.x + dragPos.x) / 2;
                      const midY = (ballHolder.y + dragPos.y) / 2;
                      return (
                        <g>
                          {dragArrow.visible && (
                            <>
                              <line
                                data-testid={hoveredOpt ? "drag-option-preview-lane" : undefined}
                                x1={dragArrow.x1}
                                y1={dragArrow.y1}
                                x2={dragArrow.shaftEndX}
                                y2={dragArrow.shaftEndY}
                                stroke={previewStroke}
                                strokeWidth={dragArrow.strokeWidth}
                                vectorEffect="non-scaling-stroke"
                                strokeDasharray={
                                  hoveredOpt?.passMode === "through_ball" || (!hoveredTargetId && !hoveredGoal)
                                    ? "4 3"
                                    : undefined
                                }
                              />
                              {dragArrow.polygonPoints && (
                                <polygon
                                  points={dragArrow.polygonPoints}
                                  fill={previewStroke}
                                  stroke="none"
                                />
                              )}
                            </>
                          )}
                          <circle
                            cx={dragPos.x}
                            cy={dragPos.y}
                            r="3.2"
                            fill={hoveredGoal ? "rgba(255,255,255,0.35)" : "rgba(251,191,36,0.3)"}
                            stroke={previewStroke}
                            strokeWidth="0.8"
                          />
                          {hoveredOpt && previewTier && (
                            <g data-testid="drag-option-preview-odds" pointerEvents="none">
                              <rect
                                x={midX - 5.2}
                                y={midY - 2.6}
                                width={10.4}
                                height={5.2}
                                rx={2.2}
                                fill={previewTier.bg}
                                stroke={previewTier.stroke}
                                strokeWidth={0.4}
                              />
                              <text
                                x={midX}
                                y={midY + 0.9}
                                textAnchor="middle"
                                fill={previewTier.text}
                                fontSize="2.8"
                                fontWeight="800"
                              >
                                {hoveredOpt.chancePct}%
                              </text>
                            </g>
                          )}
                        </g>
                      );
                    })()}

                    {/* Free-kick 4-man wall indicator */}
                    {scenarioMode === "free_kick" && !isAnimatingPass && (() => {
                      const wallOpps = oppPlayersForRender.filter((o) => o.position !== "GK" && o.role !== "GK").slice(0, 4);
                      if (wallOpps.length < 2) return null;
                      const first = wallOpps[0];
                      const last = wallOpps[wallOpps.length - 1];
                      return (
                        <line
                          data-testid="free-kick-wall"
                          x1={first.x}
                          y1={first.y}
                          x2={last.x}
                          y2={last.y}
                          stroke="#fbbf24"
                          strokeWidth="1.4"
                          strokeDasharray="1.5 1.2"
                          opacity={0.85}
                        />
                      );
                    })()}
                  </g>
                </svg>

                {/* Precision Needle Shoot Vector & Goal-Mouth Target Reticle (Pixel-space SVG + Dark-Glass Pill) */}
                {!isReplayMode &&
                  shotMetrics &&
                  ballHolder &&
                  !isShooting &&
                  !shotBallTarget &&
                  !isPlayEnded &&
                  (!isDraggingBall || hoveredGoal) && (() => {
                    const isDragPreviewShoot = isDraggingBall && hoveredGoal;
                    const pitchW = simPitchSize?.width ?? (isPortrait ? 361 : 821);
                    const pitchH = simPitchSize?.height ?? (isPortrait ? 557 : 531);
                    const goalLogical = { x: 98.2, y: 50 };
                    const shooterDisp = toDisplayCoords(ballHolder.x, ballHolder.y, isPortrait);
                    const goalDisp = toDisplayCoords(goalLogical.x, goalLogical.y, isPortrait);

                    const sx = (shooterDisp.x / 100) * pitchW;
                    const sy = (shooterDisp.y / 100) * pitchH;
                    const gx = (goalDisp.x / 100) * pitchW;
                    const gy = (goalDisp.y / 100) * pitchH;

                    const dx = gx - sx;
                    const dy = gy - sy;
                    const dist = Math.hypot(dx, dy);
                    const ux = dist > 1e-6 ? dx / dist : 1;
                    const uy = dist > 1e-6 ? dy / dist : 0;

                    const tokenRadiusPx = Math.min(46, Math.max(24, 0.045 * pitchW)) / 2 + 2;
                    const startTrim = dist > tokenRadiusPx + 14 ? tokenRadiusPx : 0;
                    const endTrim = dist > 14 ? 4 : 0;
                    const x1 = sx + ux * startTrim;
                    const y1 = sy + uy * startTrim;
                    const x2 = gx - ux * endTrim;
                    const y2 = gy - uy * endTrim;

                    const midPctX = (shooterDisp.x + goalDisp.x) / 2;
                    const midPctY = (shooterDisp.y + goalDisp.y) / 2;

                    return (
                      <>
                        <svg
                          className="absolute inset-0 w-full h-full pointer-events-none z-[18]"
                          viewBox={`0 0 ${pitchW} ${pitchH}`}
                          preserveAspectRatio="none"
                        >
                          <defs>
                            <linearGradient
                              id="shoot-laser-grad"
                              gradientUnits="userSpaceOnUse"
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                            >
                              <stop offset="0%" stopColor="#ffffff" />
                              <stop offset="55%" stopColor="#fbbf24" />
                              <stop offset="100%" stopColor="#f43f5e" />
                            </linearGradient>
                            <marker
                              id="shoot-needle-head"
                              viewBox="0 0 14 14"
                              refX="12"
                              refY="7"
                              markerWidth="10"
                              markerHeight="10"
                              orient="auto"
                            >
                              <path d="M 0 2.5 L 13 7 L 0 11.5 L 3.2 7 Z" fill="#f43f5e" stroke="#ffffff" strokeWidth="0.9" />
                            </marker>
                          </defs>

                          {/* Subtle goal mouth frame highlight */}
                          {!isDragPreviewShoot && (
                            <line
                              x1={x1}
                              y1={y1}
                              x2={x2}
                              y2={y2}
                              stroke="transparent"
                              strokeWidth={16}
                              className="pointer-events-auto cursor-pointer"
                              onMouseEnter={() => setShotTooltipOpen(true)}
                              onMouseLeave={() => setShotTooltipOpen(false)}
                              onClick={(e) => {
                                e.stopPropagation();
                                handleTakeShot();
                              }}
                            />
                          )}

                          {/* 1px dark backing stroke for contrast on green grass */}
                          <line
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="rgba(2, 6, 23, 0.78)"
                            strokeWidth={3}
                            strokeDasharray={isDragPreviewShoot ? "5 3" : undefined}
                            strokeLinecap="round"
                          />

                          {/* High-contrast 2px white-to-gold/coral needle vector */}
                          <line
                            data-testid="shoot-laser-line"
                            x1={x1}
                            y1={y1}
                            x2={x2}
                            y2={y2}
                            stroke="url(#shoot-laser-grad)"
                            strokeWidth={2}
                            strokeDasharray={isDragPreviewShoot ? "5 3" : undefined}
                            markerEnd="url(#shoot-needle-head)"
                            style={{ filter: "drop-shadow(0 0 6px rgba(255,255,255,0.85))" }}
                          />

                          {/* Goal-mouth 10px concentric target reticle + 4 hairline tick marks */}
                          <g
                            data-testid="shoot-target-reticle"
                            className={isDragPreviewShoot ? undefined : "pointer-events-auto cursor-pointer"}
                            onMouseEnter={isDragPreviewShoot ? undefined : () => setShotTooltipOpen(true)}
                            onMouseLeave={isDragPreviewShoot ? undefined : () => setShotTooltipOpen(false)}
                            onClick={
                              isDragPreviewShoot
                                ? undefined
                                : (e) => {
                                    e.stopPropagation();
                                    handleTakeShot();
                                  }
                            }
                          >
                            <circle cx={gx} cy={gy} r={14} fill="transparent" />
                            <circle
                              cx={gx}
                              cy={gy}
                              r={5}
                              fill="rgba(244, 63, 94, 0.10)"
                              stroke="#f59e0b"
                              strokeWidth={1}
                            />
                            <circle
                              cx={gx}
                              cy={gy}
                              r={2.2}
                              fill="none"
                              stroke="#f43f5e"
                              strokeWidth={0.9}
                            />
                            <circle cx={gx} cy={gy} r={0.9} fill="#f59e0b" />
                            <line x1={gx} y1={gy - 8.5} x2={gx} y2={gy - 4} stroke="#f59e0b" strokeWidth={0.9} />
                            <line x1={gx} y1={gy + 4} x2={gx} y2={gy + 8.5} stroke="#f59e0b" strokeWidth={0.9} />
                            <line x1={gx - 8.5} y1={gy} x2={gx - 4} y2={gy} stroke="#f59e0b" strokeWidth={0.9} />
                            <line x1={gx + 4} y1={gy} x2={gx + 8.5} y2={gy} stroke="#f59e0b" strokeWidth={0.9} />
                          </g>
                        </svg>

                        {/* Compact Dark-Glass Shoot X% Pill */}
                        {!isDragPreviewShoot && (
                          <button
                            type="button"
                            data-testid="shoot-option"
                            aria-label={`Shoot, ${shotMetrics.chance}%, ${shotMetrics.riskTier}`}
                            onMouseEnter={() => setShotTooltipOpen(true)}
                            onMouseLeave={() => setShotTooltipOpen(false)}
                            onFocus={() => setShotTooltipOpen(true)}
                            onBlur={() => setShotTooltipOpen(false)}
                            onClick={(e) => {
                              e.stopPropagation();
                              handleTakeShot();
                            }}
                            style={{
                              left: `${midPctX}%`,
                              top: `${midPctY}%`,
                            }}
                            className="absolute z-[26] -translate-x-1/2 -translate-y-1/2 inline-flex items-center gap-1 whitespace-nowrap bg-zinc-950/90 border border-rose-500/70 text-amber-300 text-sm font-mono tabular-nums px-2.5 py-0.5 rounded-full shadow-lg hover:border-amber-400 hover:text-amber-200 hover:scale-105 active:scale-95 transition-all cursor-pointer"
                          >
                            <Crosshair className="w-3 h-3 text-rose-400 shrink-0" aria-hidden="true" />
                            <span>
                              {t["simulate.shoot"] || "Shoot"} {shotMetrics.chance}%
                            </span>
                          </button>
                        )}
                      </>
                    );
                  })()}

                {/* Lane Tooltip (Hover, Focus, or Tap; viewport & pitch edge clamped) */}
                {activeTooltipInfo && (
                  <div
                    ref={laneTooltipRef}
                    data-testid="lane-tooltip"
                    className={cn(
                      "absolute z-40 pointer-events-none px-3 py-2 rounded-xl bg-slate-950/95 border border-white/20 shadow-2xl backdrop-blur-md text-[clamp(10px,1.25cqi,12px)] min-w-[175px] max-w-[min(245px,62cqi)] transition-opacity duration-150",
                      !laneTooltipPos && (
                        (isPortrait ? activeTooltipInfo.anchor.y >= 22 : activeTooltipInfo.anchor.y > 60)
                          ? "-translate-y-[calc(100%+18px)]"
                          : "translate-y-[14px]"
                      ),
                      !laneTooltipPos && (
                        activeTooltipInfo.anchor.x > 72
                          ? "-translate-x-[85%]"
                          : activeTooltipInfo.anchor.x < 28
                            ? "-translate-x-[15%]"
                            : "-translate-x-1/2"
                      )
                    )}
                    style={
                      laneTooltipPos
                        ? { left: `${laneTooltipPos.left}px`, top: `${laneTooltipPos.top}px` }
                        : { left: `${activeTooltipInfo.anchor.x}%`, top: `${activeTooltipInfo.anchor.y}%` }
                    }
                  >
                    <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-white/10">
                      <span className="font-bold text-white truncate">
                        {activeTooltipInfo.targetName}
                      </span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span
                          data-testid="lane-tooltip-prob"
                          className="font-mono font-black tabular-metric text-emerald-300 text-xs"
                        >
                          {activeTooltipInfo.pathway.success_prob}%
                        </span>
                        <span
                          data-testid="lane-tooltip-type"
                          className="px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold bg-white/10 text-slate-200"
                        >
                          {activeTooltipInfo.passType === "throughBall" || activeTooltipInfo.pathway.pass_mode === "through_ball"
                            ? "Through Ball"
                            : "Pass"}
                        </span>
                        <span
                          data-testid="lane-tooltip-tier"
                          className="px-1.5 py-0.5 rounded-badge text-xs font-mono font-black uppercase"
                          style={{
                            backgroundColor: PASS_TIER_COLORS[RISK_TIER_TO_LEVEL[activeTooltipInfo.riskTier]].bg,
                            color: PASS_TIER_COLORS[RISK_TIER_TO_LEVEL[activeTooltipInfo.riskTier]].text,
                          }}
                        >
                          {`${t["simulate.tierLabel"] || "Tier"}: ${activeTooltipInfo.riskTier}`}
                        </span>
                      </div>
                    </div>
                    <ul className="space-y-0.5 text-slate-300 font-mono text-sm">
                      {activeTooltipInfo.reasons.slice(0, 3).map((r) => (
                        <li key={r.key} className="flex items-center justify-between gap-2">
                          <span className="truncate">{formatEngineReason(r)}</span>
                          <span
                            className={cn(
                              "shrink-0 font-bold",
                              r.signedImpact >= 0 ? "text-emerald-400" : "text-rose-400"
                            )}
                          >
                            {r.signedImpact >= 0 ? "+" : ""}
                            {r.signedImpact.toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Shot Tooltip (top 3 reasons) */}
                {shotTooltipOpen && shotMetrics && ballHolder && !isShooting && !shotBallTarget && (() => {
                  const shotAnchor = toDisplayCoords((ballHolder.x + 98.2) / 2, (ballHolder.y + 50) / 2, isPortrait);
                  return (
                    <div
                      data-testid="shot-tooltip"
                      className={cn(
                        "absolute z-40 pointer-events-none px-3 py-2 rounded-xl bg-slate-950/95 border border-white/20 shadow-2xl backdrop-blur-md text-xs min-w-[175px] max-w-[230px] -translate-x-1/2",
                        isPortrait || shotAnchor.y > 60 ? "-translate-y-[calc(100%+18px)]" : "translate-y-[16px]"
                      )}
                      style={{
                        left: `${shotAnchor.x}%`,
                        top: `${shotAnchor.y}%`,
                      }}
                    >
                      <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-white/10">
                        <span className="font-bold text-white">
                          {t["simulate.shoot"] || "Shoot"} · EV {shotMetrics.expectedValue.toFixed(2)}
                        </span>
                        <span className="px-1.5 py-0.5 rounded text-xs font-mono font-black uppercase bg-white/15 text-white">
                          {`${t["simulate.tierLabel"] || "Tier"}: ${shotMetrics.riskTier}`}
                        </span>
                      </div>
                      <ul className="space-y-0.5 text-slate-300 font-mono text-sm">
                        {shotMetrics.reasons.slice(0, 3).map((r) => (
                          <li key={r.key} className="flex items-center justify-between gap-2">
                            <span className="truncate">{formatEngineReason(r)}</span>
                            <span
                              className={cn(
                                "shrink-0 font-bold",
                                r.signedImpact >= 0 ? "text-emerald-400" : "text-rose-400"
                              )}
                            >
                              {r.signedImpact >= 0 ? "+" : ""}
                              {r.signedImpact.toFixed(2)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    </div>
                  );
                })()}

                {/* Dynamic Home Zone Tooltip */}
                {activeZoneTooltip && (
                  <div
                    data-testid="zone-tooltip"
                    className={cn(
                      "absolute z-40 pointer-events-none px-3 py-2 rounded-xl bg-slate-950/95 border border-cyan-400/35 shadow-2xl backdrop-blur-md text-xs min-w-[165px] max-w-[220px]",
                      activeZoneTooltip.displayAnchor.y > 60
                        ? "-translate-y-[calc(100%+12px)]"
                        : "translate-y-[10px]",
                      activeZoneTooltip.displayAnchor.x > 72
                        ? "-translate-x-[85%]"
                        : activeZoneTooltip.displayAnchor.x < 28
                          ? "-translate-x-[15%]"
                          : "-translate-x-1/2"
                    )}
                    style={{
                      left: `${activeZoneTooltip.displayAnchor.x}%`,
                      top: `${activeZoneTooltip.displayAnchor.y}%`,
                    }}
                  >
                    <div className="flex items-center justify-between gap-2 pb-1 mb-1 border-b border-white/10">
                      <span className="font-bold text-white truncate">
                        {activeZoneTooltip.playerName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded text-xs font-mono font-black uppercase bg-cyan-500/20 text-cyan-200 shrink-0">
                        {activeZoneTooltip.position} ({activeZoneTooltip.roleGroup})
                      </span>
                    </div>
                    <div className="space-y-0.5 text-slate-300 font-mono tabular-metric text-xs">
                      <div className="flex justify-between gap-2">
                        <span>Radius</span>
                        <span className="text-white font-bold tabular-metric">{activeZoneTooltip.radiusM.toFixed(1)}m</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Offset</span>
                        <span className="text-white font-bold tabular-metric">{activeZoneTooltip.distanceM.toFixed(1)}m</span>
                      </div>
                      <div className="flex justify-between gap-2">
                        <span>Zone delta</span>
                        <span
                          className={cn(
                            "font-bold",
                            activeZoneTooltip.delta >= 0 ? "text-emerald-400" : "text-amber-300"
                          )}
                        >
                          {activeZoneTooltip.delta >= 0 ? "+" : ""}
                          {activeZoneTooltip.delta.toFixed(1)}
                        </span>
                      </div>
                    </div>
                  </div>
                )}

                {/* Interception Banner */}
                {displayInterceptionBanner && (
                  <div
                    data-testid="interception-banner"
                    className="absolute top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-control border font-mono font-black text-xs shadow-2xl backdrop-blur-md bg-rose-500/95 text-white border-rose-200 flex items-center gap-2 whitespace-nowrap"
                  >
                    <span>
                      {displayInterceptionBanner.interceptorId
                        ? `${(t["simulate.interceptedBy"] || "Intercepted by {name}").replace(
                          "{name}",
                          displayInterceptionBanner.name
                        )}, ${displayInterceptionBanner.chance}% chance`
                        : `Pass lost, ${displayInterceptionBanner.chance}% chance`}
                    </span>
                  </div>
                )}

                {!isReplayMode && lostPossessionPopup && (
                  <PossessionLostPopup
                    interceptorName={lostPossessionPopup.interceptorName}
                    fromName={lostPossessionPopup.fromName}
                    toName={lostPossessionPopup.toName}
                    chancePct={lostPossessionPopup.chancePct}
                    onLane={lostPossessionPopup.onLane}
                    astrayTemplate={t["simulate.passAstray"]}
                    canUndo={undoStack.length > 0 && !isPlaying}
                    prefersReducedMotion={prefersReducedMotion}
                    onClose={() => setLostPossessionPopup(null)}
                    onUndo={handleUndoPass}
                  />
                )}

                {/* Short Shot Result Banner (Part 6) */}
                {displayShotResult && (
                  <div
                    data-testid="shot-result-banner"
                    className={cn(
                      "absolute top-3 left-1/2 -translate-x-1/2 z-50 px-4 py-1.5 rounded-control border font-mono font-black text-xs shadow-2xl backdrop-blur-md flex items-center gap-2 animate-in fade-in zoom-in-95",
                      displayShotResult.outcome === "goal"
                        ? "bg-emerald-500/95 text-slate-950 border-emerald-200"
                        : displayShotResult.outcome === "saved"
                          ? "bg-amber-400/95 text-slate-950 border-amber-200"
                          : "bg-slate-900/95 text-white border-white/30"
                    )}
                  >
                    <span>
                      {displayShotResult.outcome === "goal"
                        ? t["simulate.goal"] || "Goal!"
                        : displayShotResult.outcome === "saved"
                          ? t["simulate.saved"] || "Saved"
                          : displayShotResult.outcome === "blocked"
                            ? t["simulate.blocked"] || "Blocked"
                            : t["simulate.offTarget"] || "Off Target"}
                    </span>
                    <span className="opacity-75">({displayShotResult.chance}%)</span>
                  </div>
                )}

                {!isReplayMode && !prefersReducedMotion && shotOutcomeOverlay && (
                  <ShotOutcomeOverlay
                    key={shotOutcomeOverlay.key}
                    outcome={shotOutcomeOverlay.outcome}
                    fading={shotOutcomeOverlay.fading}
                  />
                )}

                {/* Animated & Draggable Inline SVG Football (22px, at holder's feet, below name label in z-order) */}
                {(() => {
                  const ballDisplayPos = toDisplayCoords(ballPos.x, ballPos.y, isPortrait);
                  const isCenteredBall =
                    isDraggingBall ||
                    isAnimatingPass ||
                    isReturning ||
                    isShooting ||
                    Boolean(shotBallTarget) ||
                    isPlayEnded ||
                    Boolean(displayInterceptionBanner) ||
                    (isReplayMode && activeReplayStep?.actionType === "shot");
                  return (
                    <div
                      ref={ballOuterRef}
                      data-testid="sim-ball"
                      className={cn(
                        "absolute select-none touch-none min-w-[44px] min-h-[44px] flex items-center justify-center",
                        isReplayMode ? "cursor-default pointer-events-none" : "cursor-grab active:cursor-grabbing pointer-events-auto",
                        isDraggingBall || isAnimatingPass || isReturning || isShooting || shotBallTarget ? "z-40" : "z-[25]"
                      )}
                      style={{
                        left: `${ballDisplayPos.x}%`,
                        top: `${ballDisplayPos.y}%`,
                        scrollMarginTop: "72px",
                        scrollMarginBottom: "84px",
                        transform: isCenteredBall
                          ? "translate3d(-50%, -50%, 0)"
                          : "translate3d(calc(-50% + 14px), calc(-50% + 12px), 0)",
                        transition: isDraggingBall || noBallTransition || prefersReducedMotion
                          ? "none"
                          : isShooting || shotBallTarget
                            ? "left 500ms ease-out, top 500ms ease-out, transform 200ms ease-out"
                            : displayInterceptionBanner
                              ? "left 480ms ease-out, top 480ms ease-out, transform 200ms ease-out"
                              : "left 600ms ease-in-out, top 600ms ease-in-out, transform 200ms ease-out",
                      }}
                      onPointerDown={handleBallPointerDown}
                      onPointerMove={handleBallPointerMove}
                      onPointerUp={handleBallPointerUp}
                      onPointerCancel={handleBallPointerCancel}
                      title={isReplayMode ? "Replay mode" : "Drag to pass"}
                    >
                      <div className="relative flex items-center justify-center">
                        <div
                          className={cn(
                            "absolute -inset-1.5 rounded-full pointer-events-none transition-opacity",
                            isPlaying || isAnimatingPass || isReturning
                              ? "bg-emerald-300/65 blur-[4px] opacity-100"
                              : "bg-white/35 blur-[2px] opacity-85"
                          )}
                        />
                        <svg
                          ref={ballSvgRef}
                          width="22"
                          height="22"
                          viewBox="0 0 24 24"
                          className="w-[clamp(18px,2.4cqi,26px)] h-[clamp(18px,2.4cqi,26px)] transition-transform duration-150 hover:scale-105 active:scale-95"
                          style={{ filter: "drop-shadow(0 3px 6px rgba(0, 0, 0, 0.7))" }}
                        >
                          <defs>
                            <radialGradient id="football-shade" cx="35%" cy="30%" r="70%">
                              <stop offset="0%" stopColor="#ffffff" />
                              <stop offset="65%" stopColor="#f8fafc" />
                              <stop offset="100%" stopColor="#cbd5e1" />
                            </radialGradient>
                            <clipPath id="football-clip">
                              <circle cx="12" cy="12" r="8" />
                            </clipPath>
                          </defs>
                          <circle cx="12" cy="12" r="8" fill="url(#football-shade)" />
                          <g clipPath="url(#football-clip)">
                            <line x1="12" y1="8.8" x2="12" y2="4.5" stroke="#0f172a" strokeWidth="0.9" />
                            <line x1="15" y1="11" x2="19.2" y2="9.6" stroke="#0f172a" strokeWidth="0.9" />
                            <line x1="13.9" y1="14.6" x2="16.4" y2="18.2" stroke="#0f172a" strokeWidth="0.9" />
                            <line x1="10.1" y1="14.6" x2="7.6" y2="18.2" stroke="#0f172a" strokeWidth="0.9" />
                            <line x1="9" y1="11" x2="4.8" y2="9.6" stroke="#0f172a" strokeWidth="0.9" />
                            <polygon points="12,8.8 15,11 13.9,14.6 10.1,14.6 9,11" fill="#0f172a" />
                            <polygon points="12,4.5 14.5,3.4 13.5,1 10.5,1 9.5,3.4" fill="#0f172a" />
                            <polygon points="19.2,9.6 21.4,8.2 22.5,11 20.4,12.8" fill="#0f172a" />
                            <polygon points="16.4,18.2 19.6,17 20.5,19.8 17.6,21.8" fill="#0f172a" />
                            <polygon points="7.6,18.2 6.4,21.8 3.5,19.8 4.4,17" fill="#0f172a" />
                            <polygon points="4.8,9.6 3.6,12.8 1.5,11 2.6,8.2" fill="#0f172a" />
                          </g>
                          <circle cx="12" cy="12" r="8" fill="none" stroke="#0f172a" strokeWidth="1.2" />
                        </svg>
                      </div>
                    </div>
                  );
                })()}

                {/* 11 User Players */}
                {userPlayers.map((p) => {
                  const hasBall =
                    !(isReplayMode ? Boolean(displayInterceptionBanner) : isPlayEnded || Boolean(interceptionBanner)) &&
                    p.id === displayHolderId;
                  const isHoveredTarget = !isReplayMode && p.id === hoveredTargetId;
                  const isSelectedPasser = !isReplayMode && p.id === selectedPasserId;
                  const isSwapSource = !isReplayMode && swapMode && p.id === swapSourcePlayerId;
                  const displayPos = toDisplayCoords(p.x, p.y, isPortrait);

                  return (
                    <div
                      key={`user_${p.id}`}
                      data-testid={`user-player-${p.id}`}
                      data-position={p.position}
                      data-ball-holder={hasBall ? "true" : "false"}
                      data-swap-selected={isSwapSource ? "true" : "false"}
                      className={cn(
                        "absolute z-20 group select-none min-w-[44px] min-h-[44px] flex items-center justify-center rounded-lg touch-manipulation focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                        isReplayMode ? "cursor-default pointer-events-none" : "cursor-pointer"
                      )}
                      style={{
                        left: `${displayPos.x}%`,
                        top: `${displayPos.y}%`,
                        scrollMarginTop: "72px",
                        scrollMarginBottom: "84px",
                        transform:
                          activeFormatCfg.tokenScale !== 1
                            ? `translate3d(-50%, -50%, 0) scale(${activeFormatCfg.tokenScale})`
                            : "translate3d(-50%, -50%, 0)",
                        transition: prefersReducedMotion
                          ? "none"
                          : "left 600ms cubic-bezier(0.4, 0, 0.2, 1), top 600ms cubic-bezier(0.4, 0, 0.2, 1)",
                      }}
                      onClick={(e) => {
                        e.stopPropagation();
                        handlePlayerClick(p.id);
                      }}
                    >
                      <div className="relative flex flex-col items-center">
                        {hasBall && (
                          <div className="absolute -inset-2 rounded-full border-2 border-amber-400 opacity-75 pointer-events-none" />
                        )}
                        {isSelectedPasser && (
                          <div className="absolute -inset-2.5 rounded-full border-2 border-amber-400 ring-2 ring-amber-400/50 pointer-events-none" />
                        )}
                        {isSwapSource && (
                          <div className="absolute -inset-2.5 rounded-full border-2 border-cyan-300 ring-4 ring-cyan-300/75 shadow-[0_0_20px_rgba(34,211,238,0.8)] pointer-events-none" />
                        )}
                        {isHoveredTarget && (
                          <div className="absolute -inset-2.5 rounded-full border-2 border-amber-300 opacity-90 pointer-events-none" />
                        )}
                        <div className="relative">
                          <div
                            style={{ width: "clamp(24px, 4.5cqi, 46px)", height: "clamp(24px, 4.5cqi, 46px)" }}
                            className={cn(
                              "rounded-full flex items-center justify-center font-black text-[clamp(10px,1.4cqi,13px)] text-slate-950 transition-transform duration-150 ease-out group-hover:scale-110 group-active:scale-95 overflow-hidden",
                              "border-[3px] border-[#22D3EE] shadow-[0_0_12px_rgba(34,211,238,0.55)]",
                              hasBall
                                ? "bg-amber-400 scale-110"
                                : isHoveredTarget
                                  ? "bg-amber-300 scale-125 ring-4 ring-amber-400/80"
                                  : "bg-emerald-400"
                            )}
                          >
                            {!isGeneratedAvatarUrl(p.avatarUrl) ? (
                              <img src={p.avatarUrl} alt={p.name} width={44} height={44} className="w-full h-full object-cover object-top" />
                            ) : (
                              <InitialsAvatar name={p.name} size={44} className="w-full h-full" />
                            )}
                          </div>
                          {p.leadershipRole === "captain" && (
                            <span className="absolute -top-2 -right-2 w-[22px] h-[22px] rounded-full flex items-center justify-center text-xs font-mono font-black bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-[0_0_12px_rgba(251,191,36,0.95)] border border-amber-200 ring-2 ring-slate-950 z-30">
                              C
                            </span>
                          )}
                          {p.leadershipRole === "vice_captain" && (
                            <span className="absolute -top-2 -right-2 w-[22px] h-[22px] rounded-full flex items-center justify-center text-xs font-mono font-black bg-gradient-to-br from-white via-slate-100 to-slate-300 text-slate-950 shadow-[0_0_12px_rgba(255,255,255,0.9)] border border-white ring-2 ring-slate-950 z-30">
                              VC
                            </span>
                          )}
                        </div>
                        <div
                          className={cn(
                            "relative z-30 mt-0.5 px-1 py-0.2 rounded-badge bg-slate-950/85 backdrop-blur-sm border border-white/20 text-xs font-bold text-white whitespace-nowrap shadow select-none",
                            hasBall || isSelectedPasser || isHoveredTarget ? "block" : "hidden sm:block"
                          )}
                        >
                          {p.name ? p.name.split(" ").pop() : "?"}
                        </div>
                        {isDraggingBall && !isReplayMode && !isPlayEnded && (() => {
                          const dragOpt = dragOptionsMap.get(p.id);
                          if (!dragOpt) return null;
                          const tierColor =
                            PASS_TIER_COLORS[RISK_TIER_TO_LEVEL[dragOpt.evaluation.riskTier]];
                          return (
                            <span
                              data-testid={`drag-option-badge-${p.id}`}
                              style={{
                                backgroundColor: tierColor.bg,
                                borderColor: tierColor.stroke,
                                color: tierColor.text,
                              }}
                              className="mt-0.5 px-1.5 py-0.2 rounded-badge border text-xs font-black leading-tight whitespace-nowrap shadow pointer-events-none select-none z-40"
                            >
                              {dragOpt.chancePct}%
                            </span>
                          );
                        })()}
                      </div>
                    </div>
                  );
                })}

                {/* 11 Opponent Players */}
                {(() => {
                  const wallIds =
                    scenarioMode === "free_kick"
                      ? new Set(
                        oppPlayersForRender
                          .filter((o) => o.position !== "GK" && o.role !== "GK")
                          .slice(0, 4)
                          .map((o) => o.id)
                      )
                      : null;
                  return oppPlayersForRender.map((opp) => {
                    const isWallToken = wallIds?.has(opp.id) ?? false;
                    const oppDisplayPos = toDisplayCoords(opp.x, opp.y, isPortrait);
                    return (
                      <div
                        key={`opp_${opp.id}`}
                        data-testid={isWallToken ? "free-kick-wall-token" : undefined}
                        className="absolute z-10 pointer-events-none"
                        style={{
                          left: `${oppDisplayPos.x}%`,
                          top: `${oppDisplayPos.y}%`,
                          transform:
                          activeFormatCfg.tokenScale !== 1
                            ? `translate3d(-50%, -50%, 0) scale(${activeFormatCfg.tokenScale})`
                            : "translate3d(-50%, -50%, 0)",
                          transition: prefersReducedMotion
                            ? "none"
                            : "left 600ms cubic-bezier(0.4, 0, 0.2, 1), top 600ms cubic-bezier(0.4, 0, 0.2, 1)",
                        }}
                      >
                        <div className="relative flex flex-col items-center">
                          <div
                            style={{ width: "clamp(20px, 3.8cqi, 38px)", height: "clamp(20px, 3.8cqi, 38px)" }}
                            className={cn(
                              "rounded-full border-[3px] border-[#FBBF24] bg-rose-700 flex items-center justify-center font-bold text-xs text-white shadow-[0_0_12px_rgba(251,191,36,0.55)]",
                              isWallToken && "ring-2 ring-amber-300",
                              displayBlockedDefenderId === opp.id && "ring-4 ring-rose-300 scale-125",
                              displayInterceptionBanner?.interceptorId === opp.id && "ring-4 ring-rose-400 scale-125"
                            )}
                          >
                            <span>{opp.number}</span>
                          </div>
                          <div className="hidden sm:block mt-0.5 px-1 py-0.2 rounded-badge text-xs font-bold uppercase tracking-wider whitespace-nowrap select-none bg-slate-950/75 text-rose-200">
                            {opp.name}
                          </div>
                        </div>
                      </div>
                    );
                  });
                })()}
              </div>
            </div>

            {/* Lane Legend Strip (always visible below pitch, never covers tokens) */}
            <div
              data-testid="lane-legend"
              className="relative z-20 bg-background w-full shrink-0 mt-1 py-1.5 border-t border-border/60 flex flex-wrap items-center justify-between gap-2 text-xs font-mono"
            >
              <div className="flex flex-wrap items-center gap-2 sm:gap-3">
                {(["defensive", "fair", "risky", "super_risky"] as const).map((level) => {
                  const c = PASS_TIER_COLORS[level];
                  return (
                    <div
                      key={level}
                      data-testid={`legend-tier-${level}`}
                      className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded-badge border"
                      style={{ backgroundColor: c.bg, borderColor: c.stroke }}
                    >
                      <span
                        className="w-3.5 h-1 rounded-badge inline-block"
                        style={{ backgroundColor: c.stroke }}
                      />
                      <span className="font-bold" style={{ color: c.text }}>
                        {(t as Record<string, string>)[c.labelKey] || c.fallbackLabel}
                      </span>
                    </div>
                  );
                })}
              </div>
              <div className="hidden lg:flex items-center gap-2 text-xs font-mono font-bold text-muted ml-auto mr-1">
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#22D3EE]" />
                  <span>Own</span>
                </span>
                <span className="inline-flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-[#FBBF24]" />
                  <span>Opp</span>
                </span>
                <span className="px-2 py-0.5 rounded-badge bg-surface-2 border border-primary/40 text-primary">
                  {currentStep?.phase || "Buildup"}
                </span>
              </div>
              {!isDemoMode && (
                <div className="flex items-center gap-1.5">
                  <span className="hidden sm:inline-flex items-center gap-1.5 px-2 py-0.5 rounded-badge border border-white/15 bg-slate-900/70 text-slate-300 opacity-75">
                    <span className="w-3 h-0.5 rounded-badge bg-slate-300 inline-block" />
                    <span>{t["simulate.secondaryLanesLegend"] || "More options"}</span>
                  </span>
                  <button
                    type="button"
                    data-testid="all-options-toggle"
                    aria-pressed={showAllSecondaryLanes}
                    onClick={() => setShowAllSecondaryLanes((prev) => !prev)}
                    className={cn(
                      "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[44px] rounded-control border text-sm font-bold transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400 focus-visible:ring-offset-2 focus-visible:ring-offset-slate-950",
                      showAllSecondaryLanes
                        ? "bg-emerald-950/90 border-emerald-400/70 text-emerald-200"
                        : "bg-slate-900 border-white/20 text-slate-100 hover:bg-slate-800"
                    )}
                  >
                    <span>{t["simulate.allOptions"] || "All options"}</span>
                  </button>
                </div>
              )}
              <button
                type="button"
                data-testid="show-zones-toggle"
                aria-pressed={showZones}
                onClick={() => {
                  setShowZones((prev) => {
                    if (prev) {
                      setHoveredZonePlayerId(null);
                      setPinnedZonePlayerId(null);
                    }
                    return !prev;
                  });
                }}
                className={cn(
                  "inline-flex items-center gap-1.5 px-2.5 py-1 min-h-[44px] sm:min-h-[28px] rounded-control border text-sm font-bold transition-colors",
                  showZones
                    ? "bg-cyan-950/90 border-cyan-400/70 text-cyan-200"
                    : "bg-slate-900 border-white/20 text-slate-100 hover:bg-slate-800"
                )}
              >
                {showZones ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                <span>{t["simulate.showZones"] || "Show zones"}</span>
              </button>
            </div>

            {isHydrated && !firstVisitHintDismissed && (
              <div
                data-testid="simulate-first-visit-hint"
                className="w-full shrink-0 mt-1 px-3 py-1.5 rounded-xl bg-surface-2/80 border border-border text-sm text-foreground flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
              >
                <span className="leading-snug">
                  {t["simulate.firstVisitHint"] ||
                    "Tap or drag a lane to pass. Tiers show odds: Defensive (78%+), Fair (58%+), Risky (35%+), Super Risky (<35%)."}
                </span>
                <button
                  type="button"
                  data-testid="dismiss-simulate-hint"
                  onClick={dismissFirstVisitHint}
                  className="min-h-[44px] sm:min-h-0 px-3 py-1 rounded-control bg-surface border border-border hover:bg-surface-hover text-foreground font-bold text-sm shrink-0 transition-colors cursor-pointer touch-manipulation"
                >
                  {t["simulate.dismissHint"] || "Got it"}
                </button>
              </div>
            )}

            {/* Coaching Insight Strip + Team Ring Legend (mobile/tablet; condensed into panel + legend on desktop) */}
            <div className="lg:hidden w-full shrink-0 mt-1 py-1.5 border-t border-border/60 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 overflow-hidden min-w-0">
                <Compass className="w-3.5 h-3.5 text-primary shrink-0" />
                <p className="text-sm font-medium text-foreground/90 truncate">
                  {displayInsight
                    .split(/\s+/)
                    .slice(0, 7)
                    .join(" ")}
                </p>
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-2 text-xs font-mono font-bold text-muted">
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#22D3EE] shadow-[0_0_6px_rgba(34,211,238,0.8)]" />
                    <span>Own</span>
                  </span>
                  <span className="inline-flex items-center gap-1">
                    <span className="w-2.5 h-2.5 rounded-full bg-[#FBBF24] shadow-[0_0_6px_rgba(251,191,36,0.8)]" />
                    <span>Opp</span>
                  </span>
                </div>
                <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-badge bg-surface-2 border border-primary/40 text-primary shrink-0">
                  {currentStep?.phase || "Buildup"}
                </span>
              </div>
            </div>
          </div>

          {/* Mobile/Tablet (< 1024px) Bottom Sheet Backdrop for Controls */}
          {mobileControlsOpen && (
            <div
              aria-hidden="true"
              onClick={() => setMobileControlsOpen(false)}
              className="fixed inset-0 z-[60] bg-slate-950/70 backdrop-blur-sm lg:hidden"
            />
          )}

          {/* RIGHT: Collapsible Control Panel (Bottom Sheet on < 1024px) */}
          <div
            ref={mobileControlsRef}
            role={mobileControlsOpen ? "dialog" : undefined}
            aria-modal={mobileControlsOpen ? "true" : undefined}
            aria-label={mobileControlsOpen ? "Simulation Controls" : undefined}
            tabIndex={mobileControlsOpen ? -1 : undefined}
            data-testid="simulate-controls-panel"
            className={cn(
              "shrink-0 transition-[width] duration-200 flex-col gap-2.5 focus:outline-none",
              mobileControlsOpen
                ? "flex fixed inset-x-0 bottom-[52px] md:bottom-0 z-[70] border bg-surface shadow-2xl rounded-t-modal max-h-[72dvh] overflow-y-auto border-border p-4 pb-6"
                : "hidden lg:flex lg:border-l lg:border-border/60 lg:h-full lg:overflow-y-auto",
              controlPanelCollapsed && !mobileControlsOpen ? "lg:w-10 p-1.5 items-center" : "lg:w-[236px] lg:pl-4 lg:py-1"
            )}
          >
            <div
              className={cn(
                "w-full flex items-center justify-between pb-1.5 border-b border-border/60",
                mobileControlsOpen && "sticky top-0 z-20 -mx-4 -mt-4 px-4 pt-4 pb-2 bg-surface lg:static lg:m-0 lg:p-0 lg:pb-1.5"
              )}
            >
              {(!controlPanelCollapsed || mobileControlsOpen) && (
                <div className="flex items-center gap-2">
                  <Activity className="w-4 h-4 text-primary" />
                  <span className="text-sm font-bold text-foreground">
                    {t["simulate.controlsTitle"] || "Controls"}
                  </span>
                </div>
              )}
              <button
                type="button"
                onClick={() => setMobileControlsOpen(false)}
                className="lg:hidden min-w-[44px] min-h-[44px] rounded-xl hover:bg-surface-2 text-muted hover:text-foreground transition-colors ml-auto flex items-center justify-center"
                aria-label="Close controls"
              >
                <ChevronDown className="w-5 h-5" />
              </button>
              <button
                type="button"
                data-testid="toggle-controls-panel"
                aria-label={controlPanelCollapsed ? "Expand controls panel" : "Collapse controls panel"}
                onClick={() => setControlPanelCollapsed(!controlPanelCollapsed)}
                className="hidden lg:flex min-w-[32px] min-h-[32px] items-center justify-center p-1 rounded-lg hover:bg-surface-2 text-muted hover:text-foreground transition-colors ml-auto"
                title={controlPanelCollapsed ? "Expand panel" : "Collapse panel"}
              >
                {controlPanelCollapsed ? (
                  <PanelRightOpen className="w-4 h-4" />
                ) : (
                  <PanelRightClose className="w-4 h-4" />
                )}
              </button>
            </div>

            {(!controlPanelCollapsed || mobileControlsOpen) && (
              <div className="space-y-3 w-full">
                <div className="hidden lg:block">
                  <SimRatingsStrip
                    stacked
                    ownLabel={t["simulate.own"] || "Own"}
                    oppLabel={t["simulate.opp"] || "Opp"}
                    passingLabel={t["simulate.passing"] || "Passing"}
                    pressLabel={t["simulate.press"] || "Press"}
                    finishingLabel={t["simulate.finishing"] || "Finishing"}
                    defenceLabel={t["simulate.defence"] || "Defence"}
                    own={ratingsStrip.own}
                    opp={ratingsStrip.opp}
                  />
                </div>
                {/* Match Format (locked badge for active team; switcher only in unassigned/sandbox mode) */}
                <div className="space-y-1">
                  {hasActiveTeam || isDemoMode ? (
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        Match Format
                      </span>
                      <span
                        data-testid="sim-format-locked-badge"
                        className="px-2.5 py-1 rounded-control bg-primary/15 text-primary border border-primary/40 text-sm font-mono font-black"
                      >
                        {activeFormatCfg.label}
                      </span>
                    </div>
                  ) : (
                    <>
                      <label className="text-sm font-semibold text-foreground">
                        Match Format
                      </label>
                      <div role="group" aria-label="Match Format" className="grid grid-cols-4 gap-1">
                        {MATCH_FORMATS.map((fmt) => {
                          const active = activeMatchFormat === fmt;
                          return (
                            <button
                              key={fmt}
                              type="button"
                              data-testid={`sim-format-pill-${fmt}`}
                              aria-pressed={active}
                              onClick={() => handleSimulateFormatSwitch(fmt)}
                              className={cn(
                                "min-h-[44px] min-w-[44px] px-1 py-1 rounded-control text-sm font-sans font-black border transition-colors touch-manipulation cursor-pointer flex items-center justify-center",
                                active
                                  ? "bg-primary text-[var(--on-primary)] border-primary shadow-sm"
                                  : "bg-surface-2 text-muted border-border hover:text-foreground hover:border-primary/50"
                              )}
                            >
                              {fmt}
                            </button>
                          );
                        })}
                      </div>
                    </>
                  )}
                </div>
                {/* Match Scenario */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.matchScenarioLabel"] || "Match Scenario"}
                  </label>
                  <select
                    aria-label={t["simulate.matchScenarioLabel"] || "Match Scenario"}
                    value={scenarioMode}
                    onChange={(e) => {
                      const m = e.target.value as SimScenarioMode;
                      handleModeSwitch(m);
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="open_play">
                      {activeMatchFormat === "11v11"
                        ? (t["simulate.openPlay11v11"] || "Open Play (11v11)")
                        : `Open Play (${activeFormatCfg.label})`}
                    </option>
                  </select>
                </div>

                {/* Tactical Style */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.tacticalStyleLabel"] || "Tactical Style"}
                  </label>
                  <select
                    aria-label={t["simulate.tacticalStyleLabel"] || "Tactical Style"}
                    value={playstyle}
                    onChange={(e) => {
                      const s = e.target.value as SimPlaystyle;
                      handlePlaystyleSwitch(s);
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {PLAYSTYLES.map((ps) => (
                      <option key={ps.id} value={ps.id}>
                        {t[`simulate.playstyle.${ps.id}`] || ps.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Opponent Shape */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.opponentShapeLabel"] || "Opponent Shape"}
                  </label>
                  <select
                    aria-label={t["simulate.opponentShapeLabel"] || "Opponent Shape"}
                    value={opponentShape}
                    onChange={(e) => {
                      handleOpponentShapeSwitch(e.target.value as OpponentShape);
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {formatOpponentShapes.map((opp) => (
                      <option key={opp.id} value={opp.id}>
                        {opp.name}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Opponent Level */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.opponentLevelLabel"] || "Opponent level"}
                  </label>
                  <select
                    aria-label={t["simulate.opponentLevelLabel"] || "Opponent level"}
                    value={opponentStrength}
                    onChange={(e) => {
                      const val = e.target.value as OpponentStrengthPreset;
                      setOpponentStrength(val);
                      persistSimulateSetting({ opponentStrength: val });
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {OPPONENT_STRENGTHS.map((str) => (
                      <option key={str} value={str}>
                        {t[`opponent.level.${str}`] || str}
                      </option>
                    ))}
                  </select>
                  <p
                    data-testid="opponent-strength-hint"
                    className="text-sm text-muted leading-tight"
                  >
                    {`Opponent strength ${ENGINE_CONFIG.adapter.opponentStrengthPresets[opponentStrength] ?? 74
                      } (rates fitted to StatsBomb data)`}
                  </p>
                </div>

                {/* Preset (Playbook Scenario) */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.presetLabel"] || "Preset"}
                  </label>
                  <select
                    aria-label={t["simulate.presetLabel"] || "Preset Scenario"}
                    value={selectedScenarioId}
                    onChange={(e) => {
                      const sc = formatScenarios.find((s) => s.id === e.target.value);
                      if (sc) handleApplyScenario(sc);
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    {formatScenarios.map((sc) => (
                      <option key={sc.id} value={sc.id}>
                        {sc.title}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Pass Delivery */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.passDeliveryLabel"] || "Pass Delivery"}
                  </label>
                  <select
                    aria-label={t["simulate.passDeliveryLabel"] || "Pass Delivery"}
                    value={passTypeMode}
                    onChange={(e) => {
                      const val = e.target.value as "auto" | "feet" | "through";
                      setPassTypeMode(val);
                      persistSimulateSetting({ passTypeMode: val });
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="auto">{t["simulate.passDelivery.auto"] || "Auto (Calculated)"}</option>
                    <option value="feet">{t["simulate.passDelivery.feet"] || "Pass to Feet"}</option>
                    <option value="through">{t["simulate.passDelivery.through"] || "Through Ball"}</option>
                  </select>
                </div>

                {/* Pass Risk */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.passRiskLabel"] || "Pass Risk"}
                  </label>
                  <select
                    aria-label={t["simulate.passRiskLabel"] || "Pass Risk"}
                    value={passRisk}
                    onChange={(e) => {
                      const val = e.target.value;
                      setPassRisk(val);
                      persistSimulateSetting({ passRisk: val });
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="balanced">{t["simulate.passRisk.balanced"] || "Balanced Risk"}</option>
                    <option value="safe">{t["simulate.passRisk.safe"] || "Safe Circulation"}</option>
                    <option value="high">{t["simulate.passRisk.high"] || "High Risk (Penetrative)"}</option>
                  </select>
                </div>

                {/* Tempo */}
                <div className="space-y-1">
                  <label className="text-sm font-semibold text-foreground">
                    {t["simulate.tempoLabel"] || "Tempo"}
                  </label>
                  <select
                    aria-label={t["simulate.tempoLabel"] || "Tempo"}
                    value={tempo}
                    onChange={(e) => {
                      const val = e.target.value;
                      setTempo(val);
                      persistSimulateSetting({ tempo: val });
                    }}
                    className="w-full min-h-[44px] sm:min-h-0 sm:h-9 px-2.5 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground focus:outline-none focus:border-primary cursor-pointer"
                  >
                    <option value="normal">{t["simulate.tempo.normal"] || "Normal (90-95 BPM)"}</option>
                    <option value="high">{t["simulate.tempo.high"] || "High Tempo (Direct & Rapid)"}</option>
                    <option value="controlled">{t["simulate.tempo.controlled"] || "Controlled (Patient Build)"}</option>
                  </select>
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Keyboard Shortcuts Help Dialog */}
      {shortcutsRendered && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4",
            shortcutsExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
          )}
          onClick={() => setShortcutsOpen(false)}
        >
          <div
            ref={shortcutsDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="shortcuts-dialog-title"
            data-testid="shortcuts-dialog"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "w-full max-w-sm rounded-modal border border-white/15 bg-surface p-5 shadow-2xl space-y-4 focus:outline-none",
              shortcutsExiting ? "animate-modal-out" : "animate-modal-in"
            )}
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-2.5">
              <h2 id="shortcuts-dialog-title" className="text-base font-black text-foreground">
                Keyboard Shortcuts
              </h2>
              <button
                type="button"
                aria-label="Close shortcuts"
                data-testid="close-shortcuts-btn"
                onClick={() => setShortcutsOpen(false)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-white/10 transition-colors duration-150 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <ul className="space-y-2 text-sm">
              {[
                { key: "Space", desc: "Play / Pause" },
                { key: "S", desc: "Shoot" },
                { key: "R", desc: "Replay sequence" },
                { key: "N", desc: "New seed" },
                { key: "Z", desc: "Toggle zones" },
                { key: "← / →", desc: "Previous / Next step" },
                { key: "?", desc: "Show or hide shortcuts" },
                { key: "Esc", desc: "Close dialog" },
              ].map((item) => (
                <li key={item.key} className="flex items-center justify-between gap-3">
                  <span className="text-muted">{item.desc}</span>
                  <kbd className="px-2 py-0.5 rounded-badge bg-surface-2 border border-white/15 font-mono font-bold text-foreground text-sm">
                    {item.key}
                  </kbd>
                </li>
              ))}
            </ul>
          </div>
        </div>
      )}

      {/* Demo Mode Overwrite Confirmation for Existing Real Team */}
      {demoConfirmRendered && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Load Demo Mode?"
          data-testid="demo-confirm-dialog"
          className={cn(
            "fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4",
            demoConfirmExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
          )}
        >
          <div
            ref={demoConfirmRef}
            tabIndex={-1}
            className={cn(
              "w-full max-w-md rounded-modal border border-amber-400/40 bg-surface p-5 shadow-2xl space-y-3 focus:outline-none",
              demoConfirmExiting ? "animate-modal-out" : "animate-modal-in"
            )}
          >
            <h2 className="text-base font-bold text-foreground">Load Demo Mode?</h2>
            <p className="text-sm text-muted">
              Active team <span className="font-semibold text-foreground">{session?.team?.name}</span> is currently loaded. Loading demo mode will switch to the Seed XI and demo tactical settings.
            </p>
            <div className="flex items-center justify-end gap-2 pt-2">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setDemoConfirmOpen(false)}
              >
                Keep My Team
              </Button>
              <Button
                size="sm"
                onClick={() => void applyDemoPreset()}
                className="bg-amber-400 text-slate-950 hover:bg-amber-300 font-bold"
              >
                Load Demo
              </Button>
            </div>
          </div>
        </div>
      )}
      {/* Huge 3D Detailed Particle Football Goal Celebration Overlay */}
      {goalCelebration?.active && (
        <div
          data-testid="goal-celebration-overlay"
          aria-live="polite"
          className={cn(
            "pointer-events-none fixed inset-0 z-40 flex items-center justify-center transition-all duration-500 ease-out",
            goalCelebration.fading
              ? "opacity-0 scale-110"
              : "opacity-100 scale-100 animate-in zoom-in-75 fade-in duration-300"
          )}
        >
          <div className="relative flex flex-col items-center justify-center">
            <DetailedParticleFootball
              size={200}
              spinSpeed={2.2}
              outerHalo
              glow={1.3}
              className="relative z-10 drop-shadow-[0_16px_40px_rgba(16,185,129,0.45)]"
            />
            <div className="relative z-20 -mt-3 px-5 py-1.5 rounded-full bg-slate-950/90 border border-emerald-400/80 shadow-[0_0_24px_rgba(16,185,129,0.55)] backdrop-blur-md flex items-center gap-2.5">
              <span className="text-lg font-black tracking-widest text-emerald-300 font-mono">
                GOAL!
              </span>
              <span className="text-xs font-mono font-bold text-amber-300 tabular-metric">
                {goalCelebration.chance}% xG
              </span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

"use client";

import React, { useState, useEffect, useMemo, useCallback, useRef, memo } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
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
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TacticalLoader } from "@/components/tactical-loader";
import { LanguageSelector } from "@/components/language-selector";
import { getStoredLanguage } from "@/lib/languages";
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
  ChevronDown,
  ChevronUp,
  Globe,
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
  GitBranch,
  Undo,
  Network,
  Share2,
  Database,
  Code2,
} from "lucide-react";
import { cn } from "@/lib/utils";

type SimScenarioMode = "open_play" | "throw_in" | "free_kick";
type SimPlaystyle = "tiki_taka" | "gegenpressing" | "possession" | "counter_attack" | "low_block";
type OpponentShape = "5_4_1" | "4_4_2" | "4_3_3" | "3_5_2";
type ThrowInZone = "attacking_third" | "midfield" | "defensive_escape";
type FreeKickType = "direct" | "indirect" | "cross" | "trick";

interface PlaystyleOption {
  id: SimPlaystyle;
  name: string;
  shortDesc: string;
  tag: string;
}

interface TacticalManagerOption {
  name: string;
  role: string;
  shortDesc: string;
  defaultPlaystyle: SimPlaystyle;
  avatar: string;
  tag: string;
}

const PLAYSTYLES: PlaystyleOption[] = [
  { id: "tiki_taka", name: "Tiki-Taka", shortDesc: "Short triangles & central overloads", tag: "Triangles & Overload" },
  { id: "gegenpressing", name: "Gegenpressing", shortDesc: "High press & vertical break", tag: "High Press & Direct" },
  { id: "possession", name: "Possession Control", shortDesc: "Circulation & pitch width", tag: "Control & Width" },
  { id: "counter_attack", name: "Counter-Attack", shortDesc: "Direct transitions & wing sprints", tag: "Vertical Transitions" },
  { id: "low_block", name: "Low Block & Break", shortDesc: "Compact shield & long release", tag: "Compact Shield" },
];

const TACTICAL_MANAGERS: TacticalManagerOption[] = [
  {
    name: "Brian Clough",
    role: "Balanced Mode & Pragmatic Simplicity",
    shortDesc: "Direct, no-nonsense simplicity & decisive purposeful transitions",
    defaultPlaystyle: "counter_attack",
    avatar: "/images/Brian%20Clough.jpg",
    tag: "Balanced & Direct",
  },
  {
    name: "Pep Guardiola",
    role: "Possession Control & Tiki-Taka",
    shortDesc: "Positional play, third-man triangles & half-space overloads",
    defaultPlaystyle: "tiki_taka",
    avatar: "/images/Pep%20Guardiola.jpg",
    tag: "Tiki-Taka Triangles",
  },
  {
    name: "José Mourinho",
    role: "Counter-Attack & Low Block",
    shortDesc: "Compact mid/low block, vertical transition traps & ruthless space exploitation",
    defaultPlaystyle: "low_block",
    avatar: "/images/Jose%20Mourinho.jpg",
    tag: "Low Block & Break",
  },
  {
    name: "Ralf Rangnick",
    role: "Gegenpressing Architect",
    shortDesc: "6-second counter-press rule, vertical ball-hunting & high defensive line",
    defaultPlaystyle: "gegenpressing",
    avatar: "/images/Ralf%20Rangnick.jpg",
    tag: "6s Gegenpress",
  },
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

export default function SimulatePage() {
  const { session, loginDemo } = useAuth();
  const currentTeamId = session?.team?.id || "team_demo";

  // Scenario Mode Controls
  const [scenarioMode, setScenarioMode] = useState<SimScenarioMode>("open_play");
  const [opponentShape, setOpponentShape] = useState<OpponentShape>("4_4_2");
  const [throwInZone, setThrowInZone] = useState<ThrowInZone>("midfield");
  const [freeKickType, setFreeKickType] = useState<FreeKickType>("direct");

  // Tactical Intelligence & Match Scenarios State
  const [selectedScenarioId, setSelectedScenarioId] = useState<string>("low_block");
  const [activeTab, setActiveTab] = useState<"pitch" | "playbook" | "rangnick">("pitch");

  const {
    region: userCountry,
    setRegion: setUserCountry,
    language: userLanguage,
    setLanguage: setUserLanguage,
    selectedManager,
    setSelectedManager,
    playstyle,
    setPlaystyle,
    t,
  } = useAppStore();

  const [coachQuery, setCoachQuery] = useState("");
  const [coachLoading, setCoachLoading] = useState(false);
  const [coachResponse, setCoachResponse] = useState<RangnickAdvisorResponse | null>(null);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const stored = localStorage.getItem("meshmat_selected_region");
      if (stored) setUserCountry(stored);
      const storedLang = localStorage.getItem("meshmat_preferred_language");
      if (storedLang) setUserLanguage(storedLang);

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

  const currentScenario = useMemo(
    () => OPPOSITION_SCENARIOS.find((s) => s.id === selectedScenarioId) || OPPOSITION_SCENARIOS[0],
    [selectedScenarioId]
  );

  // Simulation State
  const [loading, setLoading] = useState<boolean>(false);
  const [stepLoading, setStepLoading] = useState<boolean>(false);
  const [simError, setSimError] = useState<string | null>(null);
  const [simData, setSimData] = useState<SimulateResponse | null>(null);
  const [currentStepIdx, setCurrentStepIdx] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<1 | 2>(1);

  // Manual interactive pass & drag-and-drop state
  const [passTypeMode, setPassTypeMode] = useState<"auto" | "feet" | "through">("auto");
  const [isDraggingBall, setIsDraggingBall] = useState<boolean>(false);
  const [dragPos, setDragPos] = useState<{ x: number; y: number } | null>(null);
  const [hoveredTargetId, setHoveredTargetId] = useState<string | null>(null);
  const [throughTargetId, setThroughTargetId] = useState<string | null>(null);
  const [selectedPasserId, setSelectedPasserId] = useState<string | null>(null);
  const [selectedPathwayId, setSelectedPathwayId] = useState<string | null>(null);
  const [sequenceHistory, setSequenceHistory] = useState<SequenceStep[]>([]);
  const [isAnimatingPass, setIsAnimatingPass] = useState<boolean>(false);
  const [isTraceDrawerOpen, setIsTraceDrawerOpen] = useState<boolean>(false);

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
  const [manualOptions, setManualOptions] = useState<any[] | null>(null);
  const [manualInsight, setManualInsight] = useState<string | null>(null);

  const pitchRef = useRef<HTMLDivElement>(null);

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
        setSimData(res);
        setCurrentStepIdx(0);
        setIsPlaying(false);
      } catch (err: any) {
        console.warn("Simulation call failed, falling back to local model", err);
        setSimError(err?.message || "Tactical simulator service temporarily degraded; using cached match engine.");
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
    pathwayPrefetchCache.current.clear();
    setInteractiveStep(null);
    setManualHolderId(null);
    setManualBallPos(null);
    setManualOptions(null);
    setManualInsight(null);
    setIsDraggingBall(false);
    setDragPos(null);
    setHoveredTargetId(null);
    setThroughTargetId(null);
    setSelectedPasserId(null);
    setSelectedPathwayId(null);
    setSequenceHistory([]);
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

  // Ball & Player coordinates for current step (or interactive step override)
  const activeUserPlayers = interactiveStep?.userPlayers || currentStep?.userPlayers || [];
  const opponentPlayers = interactiveStep?.opponentPlayers || currentStep?.opponentPlayers || [];
  const rawPassingOptions = interactiveStep?.passingOptions || currentStep?.passingOptions || [];

  const activeHolderId =
    selectedPasserId ||
    interactiveStep?.ballHolderId ||
    manualHolderId ||
    currentStep?.ballHolderId ||
    activeUserPlayers[0]?.id;

  const ballHolder = activeUserPlayers.find((p) => p.id === activeHolderId) || activeUserPlayers[0];

  const handleApplyScenario = useCallback(
    (sc: OppositionScenario) => {
      clearManualPass();
      setSelectedScenarioId(sc.id);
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

  // Tactical Coach AI Interaction (4 Managers)
  const handleAskCoach = async (overrideQuery?: string) => {
    const q = overrideQuery ?? coachQuery;
    setCoachLoading(true);
    try {
      const res = await api.askCoachRangnick(currentTeamId, {
        query: q,
        coach: selectedManager,
        country: userCountry,
        language: userLanguage,
        playstyle,
        formation: "4-3-3",
        opponentShape,
      });
      setCoachResponse(res);
    } catch {
      // Deterministic fallback matching selected manager's principles
      const isLowBlock = q.toLowerCase().includes("block") || opponentShape === "5_4_1";
      const isPress = q.toLowerCase().includes("press") || opponentShape === "4_3_3";

      const headline = `${selectedManager}: Masterclass against ${opponentShape.replace('_', '-')} (${userCountry})`;
      const directives = [
        `1. Decisive execution: Establish direct, high-impact tactical discipline with Jaap Stam and Thiago Silva.`,
        `2. Target pocket play: Find Ji-Sung Park in the transition pocket before their block shifts.`,
        `3. Rapid penetration: Strike directly into the stride of Edinson Cavani in under 8 seconds.`,
      ];

      setCoachResponse({
        status: "ok",
        coach: selectedManager,
        title: "Tactical Masterclass",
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
    const targetOpp = (params?.opponentShape || coachResponse?.tacticalParameters?.opponentShape || "5_4_1") as OpponentShape;
    const targetNum = params?.ballHolderNumber || coachResponse?.tacticalParameters?.ballHolderNumber || 7;

    setPlaystyle(targetStyle);
    setOpponentShape(targetOpp);
    setScenarioMode("open_play");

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
  };

  // 4-Tier Tactical Pathways for active ball carrier
  const activePathways: TacticalPathway[] = useMemo(() => {
    const list =
      interactiveStep?.pathways ??
      (manualOptions && manualOptions.length === 0
        ? []
        : currentStep?.pathways || simData?.initialPathways || []);
    // CRITICAL FIX: Only render pathways that originate from the active ball carrier!
    // Prevents frozen/stale arrows when possession moves from Player A to Player B
    return (list || []).filter((pw) => pw.from_player_id === activeHolderId);
  }, [interactiveStep?.pathways, manualOptions, currentStep?.pathways, simData?.initialPathways, activeHolderId]);

  // Fallback local Markov pass calculator
  const handleLocalPassToPlayer = useCallback(
    (targetId: string) => {
      if (!ballHolder || targetId === ballHolder.id) return;
      const targetPlayer = activeUserPlayers.find((u) => u.id === targetId);
      if (!targetPlayer) return;

      setManualHolderId(targetId);
      setManualBallPos({ x: targetPlayer.x + 1.8, y: targetPlayer.y + 2.0 });

      const teammates = activeUserPlayers.filter((u) => u.id !== targetId);
      const scored = teammates.map((receiver) => {
        const dx = receiver.x - targetPlayer.x;
        const dy = receiver.y - targetPlayer.y;
        const dist = Math.hypot(dx, dy);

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

      const freshPathways: TacticalPathway[] = [
        {
          id: `local_pw_def_${targetId}`,
          from_player_id: targetId,
          to_player_id: scored[0]?.targetPlayerId || targetId,
          target_player: scored[0]?.targetPlayer,
          pass_mode: "pass",
          risk_level: "defensive",
          target_coords: { x: scored[0]?.targetPlayer?.x || 50, y: scored[0]?.targetPlayer?.y || 50 },
          success_prob: Math.min(Math.max(Math.round(82 + (scored[0]?.synergy || 70) * 0.15), 80), 96),
          cosine_fit: 0.88,
          tactical_reason: "Defensive • Safe Retention",
          label: `Safe Recycle to ${scored[0]?.targetPlayer?.name || "teammate"}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: `local_pw_fair_${targetId}`,
          from_player_id: targetId,
          to_player_id: scored[1]?.targetPlayerId || scored[0]?.targetPlayerId || targetId,
          target_player: scored[1]?.targetPlayer || scored[0]?.targetPlayer,
          pass_mode: "pass",
          risk_level: "fair",
          target_coords: { x: scored[1]?.targetPlayer?.x || 50, y: scored[1]?.targetPlayer?.y || 50 },
          success_prob: Math.min(Math.max(Math.round(72 + (scored[1]?.synergy || 70) * 0.12), 70), 88),
          cosine_fit: 0.82,
          tactical_reason: "Fair • Progressive Circulation",
          label: `Balanced Progression to ${scored[1]?.targetPlayer?.name || "midfielder"}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: `local_pw_risky_${targetId}`,
          from_player_id: targetId,
          to_player_id: scored[2]?.targetPlayerId || scored[0]?.targetPlayerId || targetId,
          target_player: scored[2]?.targetPlayer || scored[0]?.targetPlayer,
          pass_mode: "pass",
          risk_level: "risky",
          target_coords: { x: scored[2]?.targetPlayer?.x || 50, y: scored[2]?.targetPlayer?.y || 50 },
          success_prob: Math.min(Math.max(Math.round(62 + (scored[2]?.synergy || 65) * 0.1), 58), 79),
          cosine_fit: 0.74,
          tactical_reason: "Risky • Line-Breaking Penetration",
          label: `Line-Breaker to ${scored[2]?.targetPlayer?.name || "forward"}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: `local_pw_super_${targetId}`,
          from_player_id: targetId,
          to_player_id: scored[scored.length - 1]?.targetPlayerId || targetId,
          target_player: scored[scored.length - 1]?.targetPlayer,
          pass_mode: "through_ball",
          risk_level: "super_risky",
          target_coords: { x: scored[scored.length - 1]?.targetPlayer?.x || 50, y: scored[scored.length - 1]?.targetPlayer?.y || 50 },
          success_prob: Math.min(Math.max(Math.round(48 + (scored[scored.length - 1]?.synergy || 60) * 0.08), 45), 66),
          cosine_fit: 0.65,
          tactical_reason: "Super Risky • Final Third Through-Ball",
          label: `Killer Through-Ball to ${scored[scored.length - 1]?.targetPlayer?.name || "runner"}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
      ];

      setInteractiveStep((prev) => ({
        userPlayers: prev?.userPlayers || activeUserPlayers,
        opponentPlayers: prev?.opponentPlayers || [],
        ballPos: { x: targetPlayer.x + 1.8, y: targetPlayer.y + 2.0 },
        ballHolderId: targetId,
        passingOptions: ranked,
        pathways: freshPathways,
        insight: `⚡ Interactive Pass: Ball transferred to ${targetPlayer.name} (#${targetPlayer.number}, ${targetPlayer.position}) — Recalculated tactical passing pathways radiating from new ball carrier.`,
      }));

      setManualOptions(ranked);
      setManualInsight(
        `⚡ Interactive Pass: Ball transferred to ${targetPlayer.name} (#${targetPlayer.number}, ${targetPlayer.position}) — Recalculated 14D Markov passing lanes.`
      );
    },
    [ballHolder, activeUserPlayers]
  );

  // Predictive Pathway Prefetching: background warm top pathways with Promise.allSettled
  useEffect(() => {
    if (!activePathways || activePathways.length === 0 || !activeHolderId) return;

    const uncachedPathways = activePathways.filter((pw) => {
      const cacheKey = `${currentTeamId}:${pw.from_player_id}:${pw.to_player_id}:${pw.pass_mode}:${playstyle}:${opponentShape}`;
      return !pathwayPrefetchCache.current.has(cacheKey);
    });

    if (uncachedPathways.length === 0) return;

    let isMounted = true;
    const prefetchPromises = uncachedPathways.map(async (pw) => {
      const cacheKey = `${currentTeamId}:${pw.from_player_id}:${pw.to_player_id}:${pw.pass_mode}:${playstyle}:${opponentShape}`;
      const res = await api.simulateStep(currentTeamId, {
        fromPlayerId: pw.from_player_id,
        toPlayerId: pw.to_player_id,
        passMode: pw.pass_mode,
        dropCoords: pw.target_coords,
        playstyle,
        opponentShape,
        currentUserPlayers: activeUserPlayers,
        currentOppPlayers: opponentPlayers,
      });
      return { cacheKey, res };
    });

    Promise.allSettled(prefetchPromises).then((results) => {
      if (!isMounted) return;
      results.forEach((r) => {
        if (r.status === "fulfilled" && r.value) {
          pathwayPrefetchCache.current.set(r.value.cacheKey, r.value.res);
        }
      });
    });

    return () => {
      isMounted = false;
    };
  }, [activePathways, activeHolderId, currentTeamId, playstyle, opponentShape, activeUserPlayers, opponentPlayers]);

  // Micro-Optimized Graph + Vector + Pitch-Control Step Execution
  const executePassStep = useCallback(
    async (
      fromId: string,
      toId: string,
      passMode: "pass" | "through_ball",
      dropCoords?: { x: number; y: number },
      pathwayContext?: TacticalPathway
    ) => {
      if (!toId || fromId === toId) return;

      // 1. CRITICAL FIX: Immediately erase all previous passing arrows and pills from Player A,
      // and immediately set ball carrier to Player B!
      const immediateTarget = activeUserPlayers.find((p) => p.id === toId);
      const immediateTargetPos = immediateTarget
        ? { x: immediateTarget.x + 1.8, y: immediateTarget.y + 2.0 }
        : (dropCoords || { x: 50, y: 50 });

      setInteractiveStep((prev) => ({
        userPlayers: prev?.userPlayers || activeUserPlayers,
        opponentPlayers: prev?.opponentPlayers || opponentPlayers,
        ballPos: immediateTargetPos,
        ballHolderId: toId,
        passingOptions: [], // IMMEDIATELY ERASED
        pathways: [],       // IMMEDIATELY ERASED
        insight: `⚡ Ball transferred to ${immediateTarget?.name || "teammate"} — Recalculating tactical passing pathways...`,
      }));
      setManualHolderId(toId);
      setManualBallPos(immediateTargetPos);
      setManualOptions([]);
      setSelectedPasserId(null);
      setSelectedPathwayId(null);

      setStepLoading(true);
      setIsAnimatingPass(true);
      try {
        const cacheKey = `${currentTeamId}:${fromId}:${toId}:${passMode}:${playstyle}:${opponentShape}`;
        let res: SimulateStepResponse;

        if (pathwayPrefetchCache.current.has(cacheKey)) {
          res = pathwayPrefetchCache.current.get(cacheKey)!;
        } else {
          res = await api.simulateStep(currentTeamId, {
            fromPlayerId: fromId,
            toPlayerId: toId,
            passMode,
            dropCoords,
            playstyle,
            opponentShape,
            currentUserPlayers: activeUserPlayers,
            currentOppPlayers: opponentPlayers,
          });
          pathwayPrefetchCache.current.set(cacheKey, res);
        }

        const newStepData = {
          userPlayers: res.userPlayers,
          opponentPlayers: res.opponentPlayers,
          ballPos: res.ballPos,
          ballHolderId: res.toPlayerId,
          passingOptions: res.passingOptions,
          pathways: res.pathways || [],
          insight: res.insight,
        };

        setInteractiveStep(newStepData);
        setManualHolderId(res.toPlayerId);
        setManualBallPos({ x: res.ballPos.x, y: res.ballPos.y });
        setManualOptions(res.passingOptions);
        setManualInsight(res.insight);
        setSelectedPasserId(null);
        setSelectedPathwayId(pathwayContext?.id || null);

        // Record step in sequence history
        const pFrom = activeUserPlayers.find((p) => p.id === fromId) || activeUserPlayers[0];
        const pTo = activeUserPlayers.find((p) => p.id === toId) || activeUserPlayers[0];

        const node: SequenceStep = {
          stepIndex: sequenceHistory.length + 1,
          fromPlayer: pFrom,
          toPlayer: pTo,
          passMode,
          pathwayId: pathwayContext?.id,
          riskLevel: pathwayContext?.risk_level,
          userPlayers: res.userPlayers,
          opponentPlayers: res.opponentPlayers,
          ballPos: res.ballPos,
          ballHolderId: res.toPlayerId,
          pathways: res.pathways || [],
          insight: res.insight,
        };

        setSequenceHistory((prev) => [...prev, node]);
      } catch (err) {
        console.warn("Step API execution error, falling back locally", err);
        handleLocalPassToPlayer(toId);
      } finally {
        setStepLoading(false);
        setTimeout(() => {
          setIsAnimatingPass(false);
        }, 700);
      }
    },
    [currentTeamId, playstyle, opponentShape, activeUserPlayers, opponentPlayers, sequenceHistory.length, handleLocalPassToPlayer]
  );

  // Two-Tap ("Both Players") Tap/Click Handler: Tap A to select passer, Tap B to pass to B!
  const handlePlayerClick = useCallback(
    (clickedPlayerId: string) => {
      // If user is currently dragging ball, ignore player click to avoid conflict
      if (isDraggingBall) return;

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

      const passerPlayer = activeUserPlayers.find((u) => u.id === selectedPasserId) || ballHolder;
      let chosenMode: "pass" | "through_ball" = "pass";
      if (passTypeMode === "through") {
        chosenMode = "through_ball";
      } else if (passTypeMode === "auto") {
        if (targetPlayer.x - passerPlayer.x > 8.0) {
          chosenMode = "through_ball";
        } else {
          chosenMode = "pass";
        }
      } else {
        chosenMode = "pass";
      }

      executePassStep(selectedPasserId, clickedPlayerId, chosenMode);
    },
    [isDraggingBall, selectedPasserId, activeUserPlayers, ballHolder, passTypeMode, executePassStep]
  );

  // Double-click teammate pass execution
  const handleTeammateDoubleClick = useCallback(
    (targetId: string) => {
      const fromId = selectedPasserId || activeHolderId;
      if (!fromId || targetId === fromId) return;
      const targetPlayer = activeUserPlayers.find((u) => u.id === targetId);
      if (!targetPlayer) return;

      const passerPlayer = activeUserPlayers.find((u) => u.id === fromId) || ballHolder;
      let chosenMode: "pass" | "through_ball" = "pass";
      if (passTypeMode === "through") {
        chosenMode = "through_ball";
      } else if (passTypeMode === "auto") {
        if (targetPlayer.x - passerPlayer.x > 8.0) {
          chosenMode = "through_ball";
        } else {
          chosenMode = "pass";
        }
      } else {
        chosenMode = "pass";
      }

      executePassStep(fromId, targetId, chosenMode);
    },
    [selectedPasserId, activeHolderId, activeUserPlayers, ballHolder, passTypeMode, executePassStep]
  );

  // Execute one of the 4 Tactical Pathways
  const handleSelectPathway = useCallback(
    (pathway: TacticalPathway) => {
      executePassStep(
        pathway.from_player_id,
        pathway.to_player_id,
        pathway.pass_mode,
        pathway.target_coords,
        pathway
      );
    },
    [executePassStep]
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
  }, [clearManualPass]);

  // Drag-and-Drop Ball Coordinates & Magnet Snapping
  const updateDragCoordinates = useCallback(
    (clientX: number, clientY: number) => {
      if (!pitchRef.current) return;
      const rect = pitchRef.current.getBoundingClientRect();
      const px = Math.min(Math.max(((clientX - rect.left) / rect.width) * 100, 4), 96);
      const py = Math.min(Math.max(((clientY - rect.top) / rect.height) * 100, 4), 96);
      setDragPos({ x: px, y: py });

      const fromId = selectedPasserId || ballHolder.id;
      const teammates = activeUserPlayers.filter((p) => p.id !== fromId);

      // Check magnet snap to teammate (within 7.5% radius)
      let closestTeammate: SimPlayerCoordinates | null = null;
      let minDist = 7.5;

      for (const t of teammates) {
        const d = Math.hypot(t.x - px, t.y - py);
        if (d < minDist) {
          minDist = d;
          closestTeammate = t;
        }
      }

      if (closestTeammate) {
        setHoveredTargetId(closestTeammate.id);
        setThroughTargetId(null);
      } else {
        setHoveredTargetId(null);
        // Find leading runner in space ahead of pass line
        const passerPlayer = activeUserPlayers.find((p) => p.id === fromId) || ballHolder;
        const forwardTeammates = teammates.filter((t) => px > passerPlayer.x - 4);
        if (forwardTeammates.length > 0) {
          const bestRunner = forwardTeammates.reduce((best, cur) => {
            const dCur = Math.hypot(cur.x - px, cur.y - py);
            const dBest = Math.hypot(best.x - px, best.y - py);
            return dCur < dBest ? cur : best;
          }, forwardTeammates[0]);
          setThroughTargetId(bestRunner.id);
        } else if (teammates.length > 0) {
          setThroughTargetId(teammates[0].id);
        }
      }
    },
    [selectedPasserId, ballHolder, activeUserPlayers]
  );

  const handleBallPointerDown = (e: React.PointerEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setSelectedPasserId(null);
    setIsDraggingBall(true);
    updateDragCoordinates(e.clientX, e.clientY);
  };

  const handlePitchPointerMove = (e: React.PointerEvent) => {
    if (!isDraggingBall) return;
    updateDragCoordinates(e.clientX, e.clientY);
  };

  const handlePitchPointerUp = (e: React.PointerEvent) => {
    if (!isDraggingBall) return;
    setIsDraggingBall(false);

    const fromId = selectedPasserId || ballHolder.id;

    if (hoveredTargetId && ballHolder) {
      executePassStep(fromId, hoveredTargetId, "pass");
    } else if (throughTargetId && dragPos && ballHolder) {
      executePassStep(fromId, throughTargetId, "through_ball", dragPos);
    }

    setHoveredTargetId(null);
    setThroughTargetId(null);
    setDragPos(null);
  };

  // Ball position: anchored beside active ball carrier feet when not dragging
  const ballPos =
    isDraggingBall && dragPos
      ? dragPos
      : manualBallPos ||
        (ballHolder
          ? { x: ballHolder.x + 1.8, y: ballHolder.y + 2.0 }
          : currentStep?.ballPos || { x: 50, y: 50 });

  const userPlayers = activeUserPlayers;
  const passingOptions = manualOptions || rawPassingOptions;

  // Set-piece assignments summary
  const setPieceAssignments = simData?.setPieceAssignments;

  return (
    <div className="w-[96%] max-w-[1440px] mx-auto px-4 sm:px-6 py-6 space-y-6 overflow-x-hidden">
      {/* Global Tactical Loader with rotating Football Tips */}
      <TacticalLoader
        isLoading={loading}
        delayMs={150}
        label={`Simulating ${scenarioMode.replace("_", " ").toUpperCase()} with 14D ML Engine...`}
      />

      {/* Inline Graceful Fallback Banner if server returns transient error */}
      {simError && (
        <div className="p-3.5 rounded-2xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs flex items-center justify-between gap-3 backdrop-blur-md">
          <div className="flex items-center gap-2.5">
            <Sparkles className="w-4 h-4 text-amber-400 shrink-0" />
            <span>{simError}</span>
          </div>
          <Button
            variant="outline"
            size="sm"
            onClick={() => fetchSimulation()}
            className="text-[11px] h-7 px-2.5 border-amber-400/40 text-amber-300 hover:bg-amber-400/10"
          >
            Retry
          </Button>
        </div>
      )}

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

        {/* Mode Selector & Playbook Tab Selector */}
        <div className="flex flex-wrap items-center gap-2 self-start lg:self-auto">
          <button
            onClick={() => setActiveTab("rangnick")}
            className={cn(
              "flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all duration-200 border",
              activeTab === "rangnick"
                ? "bg-amber-400 text-slate-950 border-amber-400 shadow-md font-black"
                : "bg-surface-2 text-muted hover:text-foreground border-white/10"
            )}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>4 Tactical Managers</span>
          </button>

          <button
            onClick={() => setActiveTab("playbook")}
            className={cn(
              "flex items-center gap-2 px-3.5 py-2 rounded-2xl text-xs font-bold transition-all duration-200 border",
              activeTab === "playbook"
                ? "bg-primary text-slate-950 border-primary shadow-md font-black"
                : "bg-surface-2 text-muted hover:text-foreground border-white/10"
            )}
          >
            <Compass className="w-3.5 h-3.5" />
            <span>Tactical Playbook</span>
          </button>

          <div className="flex items-center p-1 rounded-2xl bg-surface-2 border border-white/10">
            <button
              onClick={() => {
                setActiveTab("pitch");
                handleModeSwitch("open_play");
              }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200",
                activeTab === "pitch" && scenarioMode === "open_play"
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <Activity className="w-3.5 h-3.5" />
              <span>Open Play</span>
            </button>
            <button
              onClick={() => {
                setActiveTab("pitch");
                handleModeSwitch("throw_in");
              }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200",
                activeTab === "pitch" && scenarioMode === "throw_in"
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <Zap className="w-3.5 h-3.5" />
              <span>Throw-Ins</span>
            </button>
            <button
              onClick={() => {
                setActiveTab("pitch");
                handleModeSwitch("free_kick");
              }}
              className={cn(
                "flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200",
                activeTab === "pitch" && scenarioMode === "free_kick"
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <Target className="w-3.5 h-3.5" />
              <span>Free-Kicks</span>
            </button>
          </div>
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

      {/* 4 European Opposition Match Scenarios */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Compass className="w-4 h-4 text-primary" />
            <span className="text-xs font-black uppercase tracking-wider text-foreground">
              Tactical Playbook • 4 Elite Opposition Scenarios
            </span>
          </div>
          <span className="text-[11px] text-muted">
            1-Click: auto-aligns shape, counter-playstyle & ball carrier
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          {OPPOSITION_SCENARIOS.map((sc) => {
            const isSelected = selectedScenarioId === sc.id;
            return (
              <button
                key={sc.id}
                onClick={() => handleApplyScenario(sc)}
                className={cn(
                  "p-3 rounded-2xl text-left transition-all duration-200 border flex flex-col justify-between gap-2 group relative overflow-hidden",
                  isSelected
                    ? "bg-primary/10 border-primary shadow-[0_0_20px_rgba(16,185,129,0.2)] ring-1 ring-primary/50"
                    : "bg-surface hover:bg-surface-2 border-white/10 hover:border-white/20"
                )}
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-1.5">
                    <span
                      className={cn(
                        "text-[10px] font-mono font-bold px-1.5 py-0.5 rounded-md border uppercase",
                        isSelected
                          ? "bg-primary text-slate-950 border-primary"
                          : "bg-surface-2 text-muted border-white/10 group-hover:text-foreground"
                      )}
                    >
                      {sc.badge}
                    </span>
                    {isSelected && (
                      <span className="flex h-2 w-2 rounded-full bg-primary animate-ping" />
                    )}
                  </div>
                  <h4 className="text-xs font-extrabold text-foreground group-hover:text-primary transition-colors">
                    {sc.title}
                  </h4>
                  <p className="text-[11px] text-muted leading-snug line-clamp-2">
                    {sc.tagline}
                  </p>
                </div>

                <div className="pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-muted font-mono">
                  <span>vs {sc.opponentShape.replace(/_/g, "-")}</span>
                  <span className="text-primary font-bold">Counter: {sc.playstyle.replace(/_/g, " ")}</span>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live European Coaching Cue Strip for Active Scenario */}
      {currentScenario && (
        <div className="p-3 rounded-2xl bg-gradient-to-r from-primary/10 via-surface to-surface-2 border border-primary/30 shadow-md flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3 text-xs">
          <div className="flex items-center gap-2.5 shrink-0">
            <div className="w-8 h-8 rounded-xl bg-primary/20 border border-primary/40 flex items-center justify-center text-primary font-black shadow-inner">
              <Zap className="w-4 h-4" />
            </div>
            <div>
              <span className="text-[10px] font-mono uppercase tracking-wider text-primary font-bold block">
                Coach Live Cue • {currentScenario.title}
              </span>
              <span className="text-xs font-bold text-foreground">
                Target: {currentScenario.targetRole} ({currentScenario.targetFactor})
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 flex-1">
            <div className="px-2.5 py-1.5 rounded-xl bg-surface-2/80 border border-white/10 flex items-start gap-2">
              <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-blue-500/20 text-blue-300 shrink-0">
                Setup
              </span>
              <span className="text-[11px] text-foreground font-medium truncate" title={currentScenario.setupCue}>
                {currentScenario.setupCue}
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-surface-2/80 border border-white/10 flex items-start gap-2">
              <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-amber-500/20 text-amber-300 shrink-0">
                Trigger
              </span>
              <span className="text-[11px] text-foreground font-medium truncate" title={currentScenario.triggerCue}>
                {currentScenario.triggerCue}
              </span>
            </div>
            <div className="px-2.5 py-1.5 rounded-xl bg-surface-2/80 border border-white/10 flex items-start gap-2">
              <span className="text-[9px] font-black uppercase tracking-wider px-1.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 shrink-0">
                Key Pass
              </span>
              <span className="text-[11px] text-foreground font-medium truncate" title={currentScenario.keyPassCue}>
                {currentScenario.keyPassCue}
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 4 Legendary Tactical Managers + Real LLM Advisor View */}
      {activeTab === "rangnick" && (
        <div className="p-6 rounded-3xl bg-surface border border-white/15 shadow-2xl space-y-6 animate-in fade-in duration-200">
          {/* Manager Selector Cards (4 Legends) */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Users className="w-3.5 h-3.5 text-amber-400" />
                Select Tactical Manager
              </span>
              <span className="text-[11px] font-mono font-bold text-amber-400 px-2.5 py-0.5 rounded-full bg-amber-400/10 border border-amber-400/30">
                {coachResponse?.quota?.remaining ?? 5} / 5 Daily Coach Queries Remaining
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
              {TACTICAL_MANAGERS.map((mgr) => {
                const isSelected = selectedManager === mgr.name;
                return (
                  <button
                    key={mgr.name}
                    type="button"
                    onClick={() => {
                      setSelectedManager(mgr.name);
                      setPlaystyle(mgr.defaultPlaystyle);
                    }}
                    className={cn(
                      "p-3 rounded-2xl border text-left flex items-center gap-3 transition-all duration-200 select-none",
                      isSelected
                        ? "bg-amber-400/15 border-amber-400 shadow-[0_0_20px_rgba(251,191,36,0.3)] ring-2 ring-amber-400/50"
                        : "bg-surface-2 hover:bg-white/[0.08] border-white/10 text-muted hover:text-foreground"
                    )}
                  >
                    <img
                      src={mgr.avatar}
                      alt={mgr.name}
                      className="w-12 h-12 rounded-xl object-cover object-top border border-white/20 shrink-0 shadow-md"
                    />
                    <div className="flex flex-col truncate">
                      <span className={cn("text-xs font-extrabold truncate", isSelected ? "text-amber-300" : "text-foreground")}>
                        {mgr.name}
                      </span>
                      <span className="text-[10px] text-muted truncate">{mgr.tag}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="flex flex-col lg:flex-row items-stretch gap-6 pt-2">
            {/* Commanding Manager Portrait Frame */}
            <div className="relative shrink-0 flex justify-center">
              <img
                src={TACTICAL_MANAGERS.find(m => m.name === selectedManager)?.avatar || "/images/Brian%20Clough.jpg"}
                alt={selectedManager}
                className="min-h-[400px] md:min-h-[480px] w-full md:w-[320px] object-cover object-top rounded-2xl border border-white/15 shadow-2xl"
              />
              <div className="absolute bottom-3 inset-x-3 p-3 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/10 text-center">
                <p className="text-xs font-black uppercase tracking-wider text-amber-400">
                  {selectedManager}
                </p>
                <p className="text-[10px] text-slate-300 font-mono">
                  {TACTICAL_MANAGERS.find(m => m.name === selectedManager)?.role || "Tactical Director"}
                </p>
              </div>
            </div>

            {/* Tactical Intelligence Briefing Card & Directives */}
            <div className="flex-1 flex flex-col justify-between space-y-5">
              <div className="space-y-3">
                {/* Header & Badges */}
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-3">
                  <div>
                    <h2 className="text-xl sm:text-2xl font-black text-foreground tracking-tight flex items-center gap-2">
                      <span>{selectedManager} • Tactical Masterclass</span>
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                        {coachResponse?.quota?.mode === "llm_groq" ? "GROQ LLM LIVE" : "TACTICAL AI"}
                      </span>
                    </h2>
                    <p className="text-xs text-muted">
                      Personalized to {userCountry} • {playstyle.replace('_', ' ')} • vs {opponentShape.replace('_', '-')} Block
                    </p>
                  </div>

                  <div className="flex items-center gap-2">
                    <LanguageSelector
                      variant="badge"
                      value={userLanguage}
                      onChange={(lang) => {
                        setUserLanguage(lang);
                      }}
                    />
                    <Badge variant="primary" size="sm">
                      {userCountry} XI
                    </Badge>
                    <Badge variant="outline" size="sm" className="font-mono">
                      vs {opponentShape.replace('_', '-')} Block
                    </Badge>
                  </div>
                </div>

                {/* Quick Scenario Buttons */}
                <div className="space-y-1.5">
                  <span className="text-[11px] font-mono uppercase text-muted font-bold">
                    Quick Tactical Scenarios:
                  </span>
                  <div className="flex flex-wrap gap-2">
                    {[
                      { label: "Break 5-4-1 Low Block", query: "How do we break down a rigid 5-4-1 low block and score?" },
                      { label: "High-Press Counter-Measures", query: "How do we beat aggressive front-three pressing without panic clearances?" },
                      { label: "Lethal Vertical Transitions", query: "How do we structure our vertical transitions within 6-8 seconds of winning the ball?" },
                      { label: "Midfield Circulation & Diamonds", query: "How do we control midfield space and create third-man combinations?" },
                    ].map((btn) => (
                      <button
                        key={btn.label}
                        onClick={() => handleAskCoach(btn.query)}
                        disabled={coachLoading}
                        className="px-3 py-1.5 rounded-xl bg-surface-2 border border-white/10 hover:border-amber-400/50 hover:text-amber-300 text-xs font-bold transition-all text-muted"
                      >
                        {btn.label}
                      </button>
                    ))}
                  </div>
                </div>

                {/* Interactive Input Box */}
                <div className="flex items-center gap-2 pt-1">
                  <input
                    type="text"
                    value={coachQuery}
                    onChange={(e) => setCoachQuery(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        handleAskCoach();
                      }
                    }}
                    placeholder={`Ask ${selectedManager}: e.g. How do we break a low block or counter-press?`}
                    className="flex-1 px-4 py-2.5 rounded-2xl bg-surface-2 border border-white/10 text-xs sm:text-sm text-foreground focus:outline-none focus:border-amber-400 placeholder:text-muted"
                  />
                  <Button
                    onClick={() => handleAskCoach()}
                    disabled={coachLoading}
                    variant="primary"
                    size="sm"
                    className="h-10 px-4 rounded-2xl font-bold bg-amber-400 hover:bg-amber-300 text-slate-950"
                  >
                    {coachLoading ? "Thinking..." : "Ask Coach"}
                  </Button>
                </div>
              </div>

              {/* Manager's Directives Briefing Card */}
              <div className="p-5 rounded-2xl bg-slate-950/90 border border-amber-400/30 space-y-4 shadow-xl">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/10 pb-2 gap-2">
                  <span className="text-xs font-mono font-bold text-amber-300 uppercase tracking-wider flex items-center gap-1.5 truncate">
                    <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                    <span className="truncate">{coachResponse?.headline || `${selectedManager}: Tactical Masterclass for ${userCountry}`}</span>
                  </span>
                  <div className="flex items-center gap-2 shrink-0">
                    <span className="text-[10px] px-2 py-0.5 rounded-md bg-amber-400/20 text-amber-300 font-mono font-bold border border-amber-400/40 flex items-center gap-1">
                      <Globe className="w-3 h-3 text-amber-400" />
                      <span>{coachResponse?.language || userLanguage}</span>
                    </span>
                    <span className="text-[10px] text-muted font-mono hidden md:inline">
                      Directives • Tactical Blueprint
                    </span>
                  </div>
                </div>

                {/* Directives in Large Zoomed-in Typography */}
                <div className="space-y-3">
                  {(coachResponse?.directives || [
                    `1. Decisive execution: Establish direct, high-impact tactical discipline with Jaap Stam and Thiago Silva.`,
                    `2. Target pocket play: Find Ji-Sung Park in the transition pocket before their block shifts.`,
                    `3. Rapid penetration: Strike directly into the stride of Edinson Cavani in under 8 seconds.`
                  ]).map((directive, idx) => (
                    <p
                      key={idx}
                      className="text-base sm:text-xl md:text-2xl leading-relaxed font-medium text-slate-100 tracking-tight"
                    >
                      {directive}
                    </p>
                  ))}
                </div>

                {/* "Run This Play on Pitch" 1-Click Action Button */}
                <div className="pt-3 border-t border-white/10 flex flex-col sm:flex-row items-center justify-between gap-3">
                  <span className="text-xs text-slate-400 font-mono">
                    Ready to execute: Counter {coachResponse?.tacticalParameters?.playstyle || playstyle} vs {coachResponse?.tacticalParameters?.opponentShape || opponentShape}
                  </span>
                  <Button
                    onClick={() => handleRunCoachPlay()}
                    variant="primary"
                    size="md"
                    className="w-full sm:w-auto px-6 py-2.5 rounded-xl font-black text-sm bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 shadow-lg shadow-amber-400/20 gap-2"
                  >
                    <Play className="w-4 h-4 fill-current" />
                    <span>Run This Play on Pitch</span>
                  </Button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Main Pitch & Tactical Visualization Area with Atmospheric Stretford End Backdrop */}
      <div
        className="relative rounded-3xl overflow-hidden border border-white/15 bg-slate-950 shadow-2xl p-4 sm:p-6 md:p-8 bg-cover bg-center"
        style={{ backgroundImage: "url('/images/stretford%20end.jpg')" }}
      >
        {/* Subtle moody dark-vignette stadium backdrop overlay */}
        <div className="absolute inset-0 bg-slate-950/75 pointer-events-none" />

        {/* Animated Green Pitch Canvas */}
        <div
          ref={pitchRef}
          onPointerMove={handlePitchPointerMove}
          onPointerUp={handlePitchPointerUp}
          onPointerCancel={handlePitchPointerUp}
          className="relative w-full aspect-[16/9] max-h-[580px] mx-auto bg-[#1a472a] select-none overflow-hidden touch-none rounded-2xl border border-emerald-500/30 shadow-inner"
        >
          {/* Turf Mowing Stripes */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.25) 40px, rgba(0,0,0,0.25) 80px)",
            }}
          />

          {/* Corner Legend — 4 Pathway Risk Levels */}
          <div className="absolute top-3 left-3 z-30 flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15 text-[10px] font-mono shadow-lg select-none max-w-[90%]">
            <div className="flex items-center gap-1">
              <div className="w-3 h-1 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
              <span className="text-emerald-300 font-bold">Defensive</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1 rounded-full bg-cyan-400 shadow-[0_0_6px_#06b6d4]" />
              <span className="text-cyan-300 font-bold">Fair</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]" />
              <span className="text-amber-300 font-bold">Risky</span>
            </div>
            <div className="flex items-center gap-1">
              <div className="w-3 h-1 rounded-full bg-rose-500 shadow-[0_0_6px_#f43f5e]" />
              <span className="text-rose-300 font-bold">Super Risky</span>
            </div>
            <span className="text-white/20">|</span>
            <div className="flex items-center gap-1">
              <div className="w-3.5 h-0.5 border-t-2 border-amber-400" />
              <span className="text-amber-300">Top Pass</span>
            </div>
          </div>

          {/* Tactical Pitch Markings SVG */}
          <svg className="absolute inset-0 w-full h-full" viewBox="0 0 100 100" preserveAspectRatio="none" style={{ pointerEvents: activePathways.length > 0 && !isDraggingBall ? "auto" : "none" }}>
            <defs>
              {/* Razor-sharp Tapered Arrowheads */}
              <marker id="arrow-gold" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 L 2.5 5 Z" fill="#fbbf24" />
              </marker>
              <marker id="arrow-cyan" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 L 2.5 5 Z" fill="#22d3ee" />
              </marker>
              <marker id="arrow-defensive" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 L 2.5 5 Z" fill="#10b981" />
              </marker>
              <marker id="arrow-fair" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 L 2.5 5 Z" fill="#06b6d4" />
              </marker>
              <marker id="arrow-risky" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 L 2.5 5 Z" fill="#f59e0b" />
              </marker>
              <marker id="arrow-super-risky" viewBox="0 0 10 10" refX="7" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
                <path d="M 0 1.5 L 9 5 L 0 8.5 L 2.5 5 Z" fill="#f43f5e" />
              </marker>
              {/* Filter glows */}
              <filter id="gold-glow" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="0.6" floodColor="#fbbf24" floodOpacity="0.8" />
              </filter>
              <filter id="glow-defensive" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="0.7" floodColor="#10b981" floodOpacity="0.9" />
              </filter>
              <filter id="glow-fair" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="0.7" floodColor="#06b6d4" floodOpacity="0.9" />
              </filter>
              <filter id="glow-risky" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="0.7" floodColor="#f59e0b" floodOpacity="0.9" />
              </filter>
              <filter id="glow-super-risky" x="-20%" y="-20%" width="140%" height="140%">
                <feDropShadow dx="0" dy="0" stdDeviation="0.7" floodColor="#f43f5e" floodOpacity="0.9" />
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

            {/* 4-Tier Tactical Pathway Arrows (Defensive, Fair, Risky, Super Risky) */}
            {activePathways.length > 0 && !isDraggingBall && !isAnimatingPass &&
              activePathways.map((pathway, pIdx) => {
                const target = pathway.target_player ?? activeUserPlayers.find((p) => p.id === pathway.to_player_id);
                const from = activeUserPlayers.find((p) => p.id === pathway.from_player_id) || ballHolder;
                if (!from || !target) return null;

                const dx = target.x - from.x;
                const dy = target.y - from.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 4.0) return null;

                // Perimeter trim by player token radius along unit vector
                const startOffset = 2.8;
                const endOffset = 3.2;
                const ux = dx / dist;
                const uy = dy / dist;

                const x1 = from.x + ux * startOffset;
                const y1 = from.y + uy * startOffset;
                const x2 = target.x - ux * endOffset;
                const y2 = target.y - uy * endOffset;

                const colorMap: Record<string, { stroke: string; marker: string; filter: string; text: string; bg: string }> = {
                  defensive: { stroke: "#10b981", marker: "url(#arrow-defensive)", filter: "url(#glow-defensive)", text: "#34d399", bg: "rgba(6,78,59,0.9)" },
                  fair: { stroke: "#06b6d4", marker: "url(#arrow-fair)", filter: "url(#glow-fair)", text: "#38bdf8", bg: "rgba(8,51,68,0.9)" },
                  risky: { stroke: "#f59e0b", marker: "url(#arrow-risky)", filter: "url(#glow-risky)", text: "#fbbf24", bg: "rgba(69,26,3,0.9)" },
                  super_risky: { stroke: "#f43f5e", marker: "url(#arrow-super-risky)", filter: "url(#glow-super-risky)", text: "#fb7185", bg: "rgba(76,5,25,0.9)" },
                };
                const c = colorMap[pathway.risk_level] || colorMap.fair;
                const isSelected = selectedPathwayId === pathway.id;

                // Perpendicular normal vector for offset (±2.2% normal offset)
                const nx = -uy;
                const ny = ux;
                const sign = (pIdx % 2 === 0 ? 1 : -1);
                // Stagger along orthogonal offsets to guarantee zero pill overlap
                const normalOffset = sign * (3.8 + pIdx * 2.5);
                const midT = 0.35 + pIdx * 0.15;

                let mx = x1 + (x2 - x1) * midT + nx * normalOffset;
                let my = y1 + (y2 - y1) * midT + ny * normalOffset;

                // Clamp pills away from player token coordinates so 94% / 71% pills NEVER sit on top of player circles
                const allTokens = [...activeUserPlayers, ...opponentPlayers];
                for (const pl of allTokens) {
                  const dPl = Math.hypot(mx - pl.x, my - pl.y);
                  if (dPl < 5.0) {
                    const pushAngle = Math.atan2(my - pl.y, mx - pl.x);
                    mx = pl.x + Math.cos(pushAngle) * 5.4;
                    my = pl.y + Math.sin(pushAngle) * 5.4;
                  }
                }
                mx = Math.min(Math.max(mx, 6.0), 94.0);
                my = Math.min(Math.max(my, 6.0), 94.0);

                return (
                  <g
                    key={`pathway_${pathway.id}`}
                    onClick={() => handleSelectPathway(pathway)}
                    style={{ cursor: "pointer" }}
                  >
                    {/* Click target area (wider invisible stroke) */}
                    <line
                      x1={x1} y1={y1}
                      x2={x2} y2={y2}
                      stroke="transparent"
                      strokeWidth="5"
                    />
                    <line
                      x1={x1} y1={y1}
                      x2={x2} y2={y2}
                      stroke={c.stroke}
                      strokeWidth={isSelected ? "1.3" : "0.85"}
                      strokeDasharray={pathway.pass_mode === "through_ball" ? "2.2,1.4" : undefined}
                      markerEnd={c.marker}
                      filter={c.filter}
                      opacity={isSelected ? 1 : 0.88}
                    />
                    {/* Compact Micro-Pill for percentage */}
                    <rect
                      x={mx - 3.2} y={my - 1.4}
                      width="6.4" height="2.8"
                      rx="1.4" ry="1.4"
                      fill={c.bg}
                      stroke={c.stroke}
                      strokeWidth="0.25"
                      className="shadow-sm"
                    />
                    <text
                      x={mx} y={my + 0.6}
                      fill={c.text}
                      fontSize="1.8"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="font-mono select-none"
                    >
                      {pathway.success_prob}%
                    </text>
                  </g>
                );
              })
            }

            {/* Legacy Markov Pass Arrows when no pathway mode active */}
            {activePathways.length === 0 && ballHolder && !isAnimatingPass &&
              passingOptions.map((opt, oIdx) => {
                const target = opt.targetPlayer;
                if (!target) return null;
                const dx = target.x - ballHolder.x;
                const dy = target.y - ballHolder.y;
                const dist = Math.hypot(dx, dy);
                if (dist < 4.0) return null;

                const ux = dx / dist;
                const uy = dy / dist;
                const x1 = ballHolder.x + ux * 2.8;
                const y1 = ballHolder.y + uy * 2.8;
                const x2 = target.x - ux * 3.2;
                const y2 = target.y - uy * 3.2;

                const isGold = opt.arrowType === "solid_gold";
                const strokeColor = isGold ? "#fbbf24" : "#22d3ee";
                const nx = -uy;
                const ny = ux;
                const sign = (oIdx % 2 === 0 ? 1 : -1);
                // Stagger along orthogonal offsets and distinct arc intervals to guarantee zero overlap between 72.5% and 54.6% pills
                const radialSpread = 3.6 + oIdx * 2.8;
                const normalOffset = sign * radialSpread;
                const midT = 0.38 + oIdx * 0.16;
                let mx = x1 + (x2 - x1) * midT + nx * normalOffset;
                let my = y1 + (y2 - y1) * midT + ny * normalOffset;
                for (const pl of [...activeUserPlayers, ...opponentPlayers]) {
                  if (Math.hypot(mx - pl.x, my - pl.y) < 5.0) {
                    const pushAngle = Math.atan2(my - pl.y, mx - pl.x);
                    mx = pl.x + Math.cos(pushAngle) * 5.4;
                    my = pl.y + Math.sin(pushAngle) * 5.4;
                  }
                }
                mx = Math.min(Math.max(mx, 6.0), 94.0);
                my = Math.min(Math.max(my, 6.0), 94.0);

                return (
                  <g key={`arrow_${opt.targetPlayerId || opt.rank}`}>
                    <line
                      x1={x1} y1={y1}
                      x2={x2} y2={y2}
                      stroke={strokeColor}
                      strokeWidth={isGold ? "0.9" : "0.55"}
                      strokeDasharray={isGold ? undefined : "1.8,1.2"}
                      markerEnd={isGold ? "url(#arrow-gold)" : "url(#arrow-cyan)"}
                      filter={isGold ? "url(#gold-glow)" : undefined}
                      opacity={isGold ? 0.95 : 0.75}
                    />
                    {/* Compact Micro-Pill for percentage */}
                    <rect
                      x={mx - 3.2} y={my - 1.4}
                      width="6.4" height="2.8"
                      rx="1.4" ry="1.4"
                      fill="rgba(15, 23, 42, 0.9)"
                      stroke={strokeColor}
                      strokeWidth="0.25"
                    />
                    <text
                      x={mx} y={my + 0.6}
                      fill={strokeColor}
                      fontSize="1.8"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="font-mono select-none"
                    >
                      {opt.probability}%
                    </text>
                  </g>
                );
              })}

            {/* Live Aiming Line & Target Crosshair while dragging ball */}
            {isDraggingBall && ballHolder && dragPos && (
              <g>
                <line
                  x1={ballHolder.x}
                  y1={ballHolder.y}
                  x2={dragPos.x}
                  y2={dragPos.y}
                  stroke="#fbbf24"
                  strokeWidth="1.2"
                  strokeDasharray={hoveredTargetId ? undefined : "2,1.5"}
                  markerEnd="url(#arrow-gold)"
                  filter="url(#gold-glow)"
                />
                <circle
                  cx={dragPos.x}
                  cy={dragPos.y}
                  r="3.2"
                  fill="rgba(251,191,36,0.3)"
                  stroke="#fbbf24"
                  strokeWidth="0.8"
                  className="animate-pulse"
                />
                <text
                  x={dragPos.x}
                  y={dragPos.y - 4.5}
                  fill="#fbbf24"
                  fontSize="2.4"
                  fontWeight="bold"
                  textAnchor="middle"
                  className="font-mono select-none drop-shadow"
                >
                  {hoveredTargetId ? "🎯 Crisp Pass to Feet" : "⚡ Through Ball into Space"}
                </text>
              </g>
            )}
          </svg>

          {/* Interactive Draggable Football Token (Anchored at ball carrier feet) */}
          {ballHolder && (
            <div
              className={cn(
                "absolute z-40 select-none cursor-grab active:cursor-grabbing transition-transform duration-200 ease-out",
                isDraggingBall ? "scale-125 z-50 pointer-events-none" : "hover:scale-115"
              )}
              style={{
                left: `${ballPos.x}%`,
                top: `${ballPos.y}%`,
                transform: "translate3d(-50%, -50%, 0)",
                touchAction: "none",
              }}
              onPointerDown={handleBallPointerDown}
              title="Drag ball to teammate for pass, or into open space for through-ball"
            >
              <div className="relative flex items-center justify-center">
                {/* Golden Pulse Ring */}
                <div className="absolute -inset-2 rounded-full border border-amber-400 animate-ping opacity-75 pointer-events-none" />
                <div className="absolute -inset-1 rounded-full border border-amber-300/60 pointer-events-none" />

                {/* Football Sphere (w-6 h-6) */}
                <div className="w-6 h-6 rounded-full bg-gradient-to-br from-white via-slate-100 to-slate-300 border-2 border-slate-900 shadow-[0_4px_14px_rgba(0,0,0,0.7)] flex items-center justify-center relative overflow-hidden">
                  <div className="w-2 h-2 bg-slate-900 rotate-45 rounded-[2px]" />
                  <div className="absolute top-0.5 right-0.5 w-1 h-1 bg-slate-900 rounded-full opacity-60" />
                  <div className="absolute bottom-0.5 left-0.5 w-1 h-1 bg-slate-900 rounded-full opacity-60" />
                </div>

                {/* Drag Grip Indicator */}
                <div className="absolute -bottom-1 -right-1 w-3.5 h-3.5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[8px] font-black border border-white shadow">
                  ⚡
                </div>
              </div>
            </div>
          )}

          {/* 11 User Players (GPU-Accelerated translate3d) */}
          {userPlayers.map((p) => {
            const hasBall = p.id === activeHolderId;
            const isHoveredTarget = p.id === hoveredTargetId;
            const isThroughTarget = p.id === throughTargetId;
            const isCaptain = p.leadershipRole === "captain";
            const isViceCaptain = p.leadershipRole === "vice_captain";
            const isSelectedPasser = p.id === selectedPasserId;

            return (
              <div
                key={`user_${p.id}`}
                className="absolute z-20 transition-transform duration-500 ease-out cursor-pointer group select-none"
                style={{
                  left: `${p.x}%`,
                  top: `${p.y}%`,
                  transform: "translate3d(-50%, -50%, 0)",
                }}
                onClick={(e) => {
                  e.stopPropagation();
                  handlePlayerClick(p.id);
                }}
                onDoubleClick={(e) => {
                  e.stopPropagation();
                  handleTeammateDoubleClick(p.id);
                }}
                title={selectedPasserId ? `Pass from #${selectedPasserId} → ${p.name}` : `Tap to select ${p.name} as passer`}
              >
                <div className="relative flex flex-col items-center">
                  {/* Ball possession pulse aura */}
                  {hasBall && (
                    <div className="absolute -inset-2 rounded-full border-2 border-amber-400 animate-ping opacity-75 pointer-events-none" />
                  )}

                  {/* Selected Passer gold ring + pulsing halo */}
                  {isSelectedPasser && (
                    <>
                      <div className="absolute -inset-3 rounded-full border-2 border-amber-400 animate-pulse ring-4 ring-amber-400/50 pointer-events-none" />
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.5 rounded-md bg-amber-400 text-slate-950 text-[8px] font-black whitespace-nowrap shadow pointer-events-none z-50">
                        PASSER
                      </div>
                    </>
                  )}

                  {/* Drag Target Highlight */}
                  {isHoveredTarget && (
                    <div className="absolute -inset-3 rounded-full border-2 border-amber-400 animate-pulse ring-4 ring-amber-400/40 pointer-events-none" />
                  )}
                  {isThroughTarget && isDraggingBall && (
                    <div className="absolute -inset-3 rounded-full border-2 border-cyan-400 animate-pulse ring-4 ring-cyan-400/40 pointer-events-none" />
                  )}

                  {/* Token */}
                  <div
                    className={cn(
                      "w-8 h-8 sm:w-9 sm:h-9 rounded-full flex items-center justify-center font-black text-[11px] sm:text-xs text-slate-950 shadow-lg border-2 transition-transform duration-200 group-hover:scale-110 relative overflow-hidden",
                      hasBall
                        ? "bg-amber-400 border-white shadow-[0_0_16px_rgba(251,191,36,0.8)] scale-110"
                        : isHoveredTarget
                        ? "bg-amber-300 border-white shadow-[0_0_16px_rgba(251,191,36,0.9)] scale-115"
                        : isThroughTarget && isDraggingBall
                        ? "bg-cyan-300 border-white shadow-[0_0_16px_rgba(34,211,238,0.9)] scale-115"
                        : "bg-emerald-400 border-white/90 shadow-[0_4px_12px_rgba(16,185,129,0.5)]"
                    )}
                  >
                    {p.avatarUrl ? (
                      <img
                        src={p.avatarUrl}
                        alt={p.name}
                        className="w-full h-full object-cover"
                      />
                    ) : (
                      <span>{p.number}</span>
                    )}

                    {/* Corner Jersey Number Badge if Photo Exists */}
                    {p.avatarUrl && (
                      <span className="absolute bottom-0 right-0 px-1 py-0.2 rounded-tl bg-slate-950/85 text-[8px] font-black font-mono text-amber-300 border-t border-l border-white/20">
                        {p.number}
                      </span>
                    )}

                    {/* Captaincy Armband Badges with high-contrast dark ring */}
                    {isCaptain && (
                      <span
                        title="Captain (C)"
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gradient-to-r from-amber-400 via-amber-300 to-yellow-500 text-slate-950 text-[9px] font-black flex items-center justify-center border border-amber-200 ring-2 ring-slate-950 shadow-md z-30"
                      >
                        C
                      </span>
                    )}
                    {isViceCaptain && (
                      <span
                        title="Vice-Captain (VC)"
                        className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-gradient-to-r from-slate-100 via-white to-slate-300 text-slate-950 text-[8px] font-black flex items-center justify-center border border-white ring-2 ring-slate-950 shadow-md z-30"
                      >
                        VC
                      </span>
                    )}
                  </div>

                  {/* Name Tag / Target Tag */}
                  <div className="mt-1 px-1.5 py-0.5 rounded-md bg-slate-950/85 backdrop-blur-sm border border-white/20 text-[10px] font-bold text-white whitespace-nowrap shadow select-none">
                    {isHoveredTarget ? "RECEIVE" : isThroughTarget && isDraggingBall ? "SPRINT" : p.name.split(" ").pop()}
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
                {/* Pressing Trigger Crimson Ping */}
                {(opp.isPressing || opp.reactionRole === "Pressing Trigger") && (
                  <div className="absolute -inset-2 rounded-full border-2 border-rose-500 animate-ping opacity-80" />
                )}

                <div
                  className={cn(
                    "w-6 h-6 sm:w-7 sm:h-7 rounded-full border-2 flex items-center justify-center font-bold text-[10px] sm:text-[11px] text-white shadow-md transition-all duration-300",
                    opp.isPressing || opp.reactionRole === "Pressing Trigger"
                      ? "bg-rose-600 border-rose-300 ring-2 ring-rose-500 shadow-[0_0_16px_rgba(244,63,94,0.8)] scale-110"
                      : opp.isCoverShadow || opp.reactionRole === "Cover Shadow"
                      ? "bg-amber-600/90 border-amber-300 ring-1 ring-amber-400"
                      : "bg-rose-500/90 border-white/70 shadow-[0_4px_12px_rgba(244,63,94,0.4)]"
                  )}
                >
                  <span>{opp.number}</span>
                </div>
                <div
                  className={cn(
                    "mt-0.5 px-1 py-0.2 rounded text-[8px] sm:text-[9px] font-bold uppercase tracking-wider whitespace-nowrap select-none",
                    opp.isPressing || opp.reactionRole === "Pressing Trigger"
                      ? "bg-rose-600 text-white shadow"
                      : opp.isCoverShadow || opp.reactionRole === "Cover Shadow"
                      ? "bg-amber-500 text-slate-950 font-black shadow"
                      : "bg-slate-950/75 text-rose-200"
                  )}
                >
                  {opp.isPressing || opp.reactionRole === "Pressing Trigger"
                    ? "PRESS"
                    : opp.isCoverShadow || opp.reactionRole === "Cover Shadow"
                    ? "COVER"
                    : opp.name}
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

      {/* ── Play Sequence Timeline & 4-Tier Pathway Choice Cards ── */}
      {activePathways.length > 0 && (
        <div className="space-y-3">
          {/* Sequence Timeline breadcrumbs */}
          {sequenceHistory.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 px-4 py-2.5 rounded-2xl bg-surface border border-white/10 shadow-sm">
              <GitBranch className="w-4 h-4 text-primary shrink-0" />
              <span className="text-[11px] font-black uppercase tracking-wider text-muted mr-1">Sequence:</span>
              {sequenceHistory.map((step, idx) => {
                const riskColors: Record<string, string> = {
                  defensive: "bg-emerald-500/20 text-emerald-300 border-emerald-500/40",
                  fair: "bg-cyan-500/20 text-cyan-300 border-cyan-500/40",
                  risky: "bg-amber-500/20 text-amber-300 border-amber-500/40",
                  super_risky: "bg-rose-500/20 text-rose-300 border-rose-500/40",
                };
                const colorClass = step.riskLevel ? riskColors[step.riskLevel] : "bg-surface-2 text-muted border-white/20";
                return (
                  <React.Fragment key={`seq_${idx}`}>
                    {idx > 0 && <ArrowRight className="w-3 h-3 text-muted shrink-0" />}
                    <span className={cn("px-2 py-0.5 rounded-lg text-[10px] font-black border whitespace-nowrap", colorClass)}>
                      Step {idx + 1}: {step.fromPlayer?.name?.split(" ").pop()} → {step.toPlayer?.name?.split(" ").pop()}
                    </span>
                  </React.Fragment>
                );
              })}
              <div className="ml-auto flex items-center gap-1.5">
                <Button variant="ghost" size="sm" onClick={handleUndoStep} className="text-[11px] text-muted hover:text-foreground gap-1 h-7 px-2">
                  <Undo className="w-3 h-3" /> Undo
                </Button>
                <Button variant="ghost" size="sm" onClick={handleResetSequence} className="text-[11px] text-muted hover:text-foreground gap-1 h-7 px-2">
                  <RotateCcw className="w-3 h-3" /> Reset
                </Button>
              </div>
            </div>
          )}

          {/* 4 Pathway Choice Cards */}
          <div className="space-y-1.5">
            <div className="flex items-center justify-between px-1">
              <h3 className="text-xs font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-primary" />
                Choose Your Tactical Pathway
              </h3>
              <span className="text-[11px] text-muted font-mono">
                {ballHolder ? `Ball: ${ballHolder.name} (#${ballHolder.number})` : ""}
              </span>
            </div>
            <div className="grid grid-cols-2 lg:grid-cols-4 gap-2.5">
              {activePathways.map((pathway) => {
                const riskMeta: Record<string, { label: string; color: string; bg: string; border: string; icon: React.ReactNode }> = {
                  defensive: { label: "Defensive", color: "text-emerald-300", bg: "bg-emerald-500/10", border: "border-emerald-500/40", icon: <Shield className="w-3.5 h-3.5 text-emerald-400" /> },
                  fair: { label: "Fair", color: "text-cyan-300", bg: "bg-cyan-500/10", border: "border-cyan-500/40", icon: <TrendingUp className="w-3.5 h-3.5 text-cyan-400" /> },
                  risky: { label: "Risky", color: "text-amber-300", bg: "bg-amber-500/10", border: "border-amber-500/40", icon: <Zap className="w-3.5 h-3.5 text-amber-400" /> },
                  super_risky: { label: "Super Risky", color: "text-rose-300", bg: "bg-rose-500/10", border: "border-rose-500/40", icon: <Flame className="w-3.5 h-3.5 text-rose-400" /> },
                };
                const meta = riskMeta[pathway.risk_level] || riskMeta.fair;
                const isSelected = selectedPathwayId === pathway.id;
                const targetPlayer = pathway.target_player ?? activeUserPlayers.find((p) => p.id === pathway.to_player_id);
                return (
                  <button
                    key={`card_${pathway.id}`}
                    onClick={() => handleSelectPathway(pathway)}
                    disabled={stepLoading || isAnimatingPass}
                    className={cn(
                      "p-3 rounded-2xl border text-left transition-all duration-200 hover:scale-[1.02] active:scale-[0.98] disabled:opacity-50 disabled:cursor-not-allowed space-y-2",
                      meta.bg,
                      meta.border,
                      isSelected ? "ring-2 ring-offset-1 ring-offset-background scale-[1.02] shadow-lg" : "shadow-sm"
                    )}
                  >
                    {/* Header */}
                    <div className="flex items-center justify-between gap-1">
                      <div className="flex items-center gap-1.5">
                        {meta.icon}
                        <span className={cn("text-[10px] font-black uppercase tracking-wider", meta.color)}>
                          {meta.label}
                        </span>
                      </div>
                      <span className={cn("text-sm font-black font-mono", meta.color)}>
                        {pathway.success_prob}%
                      </span>
                    </div>
                    {/* Target */}
                    <div>
                      <p className="text-xs font-bold text-foreground truncate">
                        {pathway.label}
                      </p>
                      <p className="text-[11px] text-muted truncate">
                        → {targetPlayer?.name || pathway.to_player_id}
                        {pathway.pass_mode === "through_ball" ? " (Through)" : ""}
                      </p>
                    </div>
                    {/* Tactical Reason */}
                    <p className="text-[10px] text-muted/80 leading-tight line-clamp-2">
                      {pathway.tactical_reason}
                    </p>
                    {/* Execute button */}
                    <div className={cn("flex items-center justify-between pt-1 border-t", meta.border)}>
                      <span className="text-[10px] text-muted font-mono">{pathway.cosine_fit}% fit</span>
                      <span className={cn("text-[10px] font-black flex items-center gap-0.5", meta.color)}>
                        Execute <ArrowRight className="w-3 h-3" />
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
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

        {/* Pass Type Pill Toggle */}
        <div className="flex items-center gap-1.5 text-xs font-medium">
          <span className="text-[11px] font-mono text-muted uppercase tracking-wider flex items-center gap-1">
            <Zap className="w-3.5 h-3.5 text-amber-400" /> Pass Type:
          </span>
          <div className="flex items-center p-0.5 rounded-xl bg-surface-2 border border-white/10 shadow-inner">
            <button
              onClick={() => setPassTypeMode("auto")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-200",
                passTypeMode === "auto"
                  ? "bg-amber-400 text-slate-950 font-black shadow-sm"
                  : "text-muted hover:text-foreground"
              )}
              title="Auto: Passes to feet or leads into space depending on receiver position"
            >
              Auto (ML)
            </button>
            <button
              onClick={() => setPassTypeMode("feet")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-200",
                passTypeMode === "feet"
                  ? "bg-amber-400 text-slate-950 font-black shadow-sm"
                  : "text-muted hover:text-foreground"
              )}
              title="Pass to Feet: Direct crisp pass into receiver's stride"
            >
              Pass to Feet
            </button>
            <button
              onClick={() => setPassTypeMode("through")}
              className={cn(
                "px-2.5 py-1 rounded-lg text-[11px] font-bold transition-all duration-200",
                passTypeMode === "through"
                  ? "bg-amber-400 text-slate-950 font-black shadow-sm"
                  : "text-muted hover:text-foreground"
              )}
              title="Through Ball: Leading pass into vacated attacking channel"
            >
              Through Ball
            </button>
          </div>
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

      {/* Collapsible Neo4j Graph & Vector Trace Drawer */}
      <div className="rounded-2xl border border-white/10 bg-surface overflow-hidden shadow-lg transition-all duration-300">
        <button
          onClick={() => setIsTraceDrawerOpen(!isTraceDrawerOpen)}
          className="w-full p-3.5 flex items-center justify-between bg-surface-2 hover:bg-surface-2/80 transition-colors text-left"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-7 h-7 rounded-lg bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center text-emerald-400">
              <Network className="w-4 h-4" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
                  Neo4j Graph & Vector Trace
                </h3>
                <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20 py-0 px-1.5 font-mono">
                  {simData?.graphTrace?.elite_alignment?.alignment_pct ?? 88}% Alignment
                </Badge>
                {simData?.cached && (
                  <Badge variant="outline" className="text-[10px] bg-amber-500/10 text-amber-400 border-amber-500/20 py-0 px-1.5 font-mono">
                    LRU Cached
                  </Badge>
                )}
              </div>
              <p className="text-[11px] text-muted truncate max-w-[280px] sm:max-w-xl">
                {simData?.graphTrace?.chain_label || "Multi-hop passing triangles & Cypher chemistry trace"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="text-[10px] font-mono text-muted hidden sm:inline">
              {isTraceDrawerOpen ? "Hide Trace" : "Inspect Cypher"}
            </span>
            {isTraceDrawerOpen ? (
              <ChevronUp className="w-4 h-4 text-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted" />
            )}
          </div>
        </button>

        {isTraceDrawerOpen && (
          <div className="p-4 space-y-4 border-t border-white/10 bg-surface/95">
            {/* Top Stat Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-surface-2 border border-white/5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted font-medium">
                  <Database className="w-3.5 h-3.5 text-primary" />
                  <span>Graph Chemistry Triangles</span>
                </div>
                <p className="text-lg font-black font-mono text-foreground">
                  {simData?.graphTrace?.passing_triangles?.length ?? 1} Traversed
                </p>
                <p className="text-[10px] text-muted truncate">
                  Avg Chem: {simData?.graphTrace?.best_triangle ? (simData.graphTrace.best_triangle.avg_chemistry * 100).toFixed(0) : "85"}%
                </p>
              </div>

              <div className="p-3 rounded-xl bg-surface-2 border border-white/5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted font-medium">
                  <Flame className="w-3.5 h-3.5 text-amber-400" />
                  <span>Tactical Benchmark</span>
                </div>
                <p className="text-sm font-bold text-amber-400 truncate">
                  {simData?.graphTrace?.elite_alignment?.system_name || "Tiki-Taka"} vs {simData?.graphTrace?.elite_alignment?.block_name || "4-4-2 Mid-Block"}
                </p>
                <p className="text-[10px] text-muted truncate">
                  Exploits: {simData?.graphTrace?.elite_alignment?.exploits_zone || "Half-Space Overload"}
                </p>
              </div>

              <div className="p-3 rounded-xl bg-surface-2 border border-white/5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted font-medium">
                  <Zap className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Prefetch Cache Status</span>
                </div>
                <p className="text-sm font-black font-mono text-cyan-400">
                  {pathwayPrefetchCache.current.size} Pathways Cached
                </p>
                <p className="text-[10px] text-muted">
                  Promise.allSettled background prefetch active
                </p>
              </div>
            </div>

            {/* Active Synergy Chain */}
            {simData?.graphTrace?.chain_label && (
              <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1.5">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Active Graph Synergy Chain:</span>
                </div>
                <p className="text-xs font-mono text-foreground/90 bg-black/30 p-2 rounded-lg border border-white/5">
                  {simData.graphTrace.chain_label}
                </p>
              </div>
            )}

            {/* Live Cypher Query Trace */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between text-[11px] text-muted font-medium">
                <span className="flex items-center gap-1.5">
                  <Code2 className="w-3.5 h-3.5 text-primary" />
                  Live Graph Cypher Traversal
                </span>
                <span className="font-mono text-[10px] text-muted">Relate / Neo4j AuraDB</span>
              </div>
              <pre className="p-3 rounded-xl bg-black/60 border border-white/10 font-mono text-[11px] text-emerald-400 overflow-x-auto leading-relaxed">
{simData?.graphTrace?.cypher_query || `MATCH (carrier:Player {id: "${activeHolderId}", teamId: "${currentTeamId}"})
      -[r1:SYNERGIZES_WITH]->(support:Player {teamId: "${currentTeamId}"})
      -[r2:SYNERGIZES_WITH]->(runner:Player {teamId: "${currentTeamId}"})
WHERE carrier.id <> support.id AND support.id <> runner.id AND carrier.id <> runner.id
RETURN carrier.name, support.name, runner.name, (r1.chemistry_score + r2.chemistry_score) / 2.0 AS avg_chemistry
ORDER BY avg_chemistry DESC LIMIT 5`}
              </pre>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

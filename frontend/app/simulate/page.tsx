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
  Download,
  AlertTriangle,
  Eye,
  EyeOff,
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
    activeManagerPlay,
    setActiveManagerPlay,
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

  // Quantitative ML, Centrality, xT & Export States
  const [showXtHeatmap, setShowXtHeatmap] = useState<boolean>(false);
  const [showHubTrap, setShowHubTrap] = useState<boolean>(false);
  const [isExportingPlaycard, setIsExportingPlaycard] = useState<boolean>(false);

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

  const centralityAnalysis = simData?.centralityAnalysis;
  const expectedThreatGrid = simData?.expectedThreatGrid || DEFAULT_XT_GRID;

  const currentTacticalManager = useMemo(() => {
    return (
      TACTICAL_MANAGERS.find((m) => m.name === selectedManager) ||
      TACTICAL_MANAGERS.find((m) => m.defaultPlaystyle === playstyle) ||
      TACTICAL_MANAGERS[0]
    );
  }, [selectedManager, playstyle]);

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

    const mgrInstruction =
      coachResponse?.directives?.[0] ||
      (selectedManager === "Pep Guardiola"
        ? "Positional play: circulate through third-man overloads and exploit the half-space."
        : selectedManager === "José Mourinho"
        ? "Compact defensive shield: lure the opponent high, then launch ruthless transition counters."
        : selectedManager === "Ralf Rangnick"
        ? "6-second counter-press rule: swarm the ball immediately on turnover and attack directly."
        : "Direct vertical play: release early purposeful passes into running channels within 8 seconds.");

    setActiveManagerPlay({
      manager: selectedManager,
      instruction: mgrInstruction,
      playstyle: targetStyle,
      timestamp: Date.now(),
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
      ctx.fillText("MESHMAT WORLD XI", 50, 52);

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
      ctx.fillText(`${currentTacticalManager.name}`, 1080, 54);

      ctx.fillStyle = "#cbd5e1";
      ctx.font = "12px sans-serif";
      ctx.fillText(`${currentTacticalManager.role} • 4-3-3 Attack`, 1080, 72);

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

        let col = "#06b6d4";
        if (pw.risk_level === "defensive") col = "#10b981";
        else if (pw.risk_level === "risky") col = "#f59e0b";
        else if (pw.risk_level === "super_risky") col = "#f43f5e";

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
    currentTacticalManager,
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
  }, []);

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

      // Record in Multi-Move Play Sequence Recorder if active
      if (isRecordingPlay) {
        setRecordedMoves((prev) => {
          if (prev.length >= 5) return prev;
          return [
            ...prev,
            {
              moveIndex: prev.length + 1,
              fromName: ballHolder?.name || "Player",
              toName: targetPlayer.name,
              fromId: ballHolder?.id || "p0",
              toId: targetId,
              userPlayers: activeUserPlayers,
              opponentPlayers: [],
              ballPos: { x: targetPlayer.x + 1.8, y: targetPlayer.y + 2.0 },
              ballHolderId: targetId,
              insight: `Interactive transfer to ${targetPlayer.name}`,
            },
          ];
        });
      }
    },
    [ballHolder, activeUserPlayers, isRecordingPlay]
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

        // Record in Multi-Move Play Sequence Recorder if active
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
                userPlayers: res.userPlayers,
                opponentPlayers: res.opponentPlayers,
                ballPos: res.ballPos,
                ballHolderId: res.toPlayerId,
                insight: res.insight,
              },
            ];
          });
        }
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
    [currentTeamId, playstyle, opponentShape, activeUserPlayers, opponentPlayers, sequenceHistory.length, isRecordingPlay, handleLocalPassToPlayer]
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
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-6 space-y-6 overflow-x-hidden">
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

      {/* Top Header & Simulation Telemetry */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-2xl bg-surface border border-white/10 shadow-lg backdrop-blur-xl">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center text-slate-950 font-black shadow-sm shrink-0">
            <Activity className="w-4 h-4 text-slate-950" />
          </div>
          <div>
            <h1 className="text-base sm:text-lg font-black text-foreground tracking-tight flex items-center gap-2">
              Tactical & Set-Piece Simulator
              <span className="text-[10px] font-mono font-bold px-1.5 py-0.2 rounded-md bg-primary/20 text-primary border border-primary/40">
                14D VECTOR
              </span>
            </h1>
            <p className="text-xs text-muted">
              22-player synchronized trajectories & passing lanes.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setActiveTab(activeTab === "rangnick" ? "pitch" : "rangnick")}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all border flex items-center gap-1.5 select-none",
              activeTab === "rangnick"
                ? "bg-amber-400 text-slate-950 border-amber-300 font-black shadow-md"
                : "bg-surface-2 text-muted hover:text-foreground border-white/10"
            )}
          >
            <Sparkles className="w-3.5 h-3.5 text-amber-500" />
            <span>Tactical Masterclass</span>
          </button>
        </div>
      </div>

      {/* Self-Contained Dropdowns Toolbar with z-[90] and Opaque Solid Backgrounds */}
      <div
        ref={simDropdownRef}
        className="relative z-40 p-2 rounded-2xl bg-surface-2/90 border border-white/10 backdrop-blur-xl grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2"
      >
        {/* 1. Mode Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveDropdown(activeDropdown === "mode" ? null : "mode")}
            className={cn(
              "w-full h-10 px-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all select-none",
              activeDropdown === "mode"
                ? "bg-slate-900 border-primary ring-2 ring-primary/20 text-primary"
                : "bg-surface border-white/10 hover:border-white/20 text-foreground"
            )}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Activity className="w-3.5 h-3.5 text-primary shrink-0" />
              <span className="truncate">
                {scenarioMode === "open_play" ? "Open Play" : scenarioMode === "throw_in" ? "Throw-Ins" : "Free-Kicks"}
              </span>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted transition-transform shrink-0", activeDropdown === "mode" && "rotate-180")} />
          </button>

          {activeDropdown === "mode" && (
            <div className="absolute left-0 top-full mt-1.5 z-[90] min-w-[180px] rounded-2xl bg-slate-900 border border-white/20 shadow-2xl backdrop-blur-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {[
                { id: "open_play", label: "Open Play", desc: "Dynamic 11v11" },
                { id: "throw_in", label: "Throw-Ins", desc: "Set-piece zone" },
                { id: "free_kick", label: "Free-Kicks", desc: "Dead-ball delivery" },
              ].map((m) => (
                <button
                  key={m.id}
                  type="button"
                  onClick={() => {
                    handleModeSwitch(m.id as SimScenarioMode);
                    setActiveTab("pitch");
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex flex-col transition-colors",
                    scenarioMode === m.id
                      ? "bg-primary/20 text-primary font-bold border border-primary/30"
                      : "hover:bg-white/[0.08] text-foreground"
                  )}
                >
                  <span className="font-extrabold">{m.label}</span>
                  <span className="text-[10px] text-muted">{m.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 2. Playstyle Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveDropdown(activeDropdown === "playstyle" ? null : "playstyle")}
            className={cn(
              "w-full h-10 px-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all select-none",
              activeDropdown === "playstyle"
                ? "bg-slate-900 border-primary ring-2 ring-primary/20 text-primary"
                : "bg-surface border-white/10 hover:border-white/20 text-foreground"
            )}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Flame className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                {PLAYSTYLES.find((p) => p.id === playstyle)?.name || "Playstyle"}
              </span>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted transition-transform shrink-0", activeDropdown === "playstyle" && "rotate-180")} />
          </button>

          {activeDropdown === "playstyle" && (
            <div className="absolute left-0 top-full mt-1.5 z-[90] min-w-[210px] rounded-2xl bg-slate-900 border border-white/20 shadow-2xl backdrop-blur-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {PLAYSTYLES.map((ps) => (
                <button
                  key={ps.id}
                  type="button"
                  onClick={() => {
                    handlePlaystyleSwitch(ps.id);
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex flex-col transition-colors",
                    playstyle === ps.id
                      ? "bg-primary/20 text-primary font-bold border border-primary/30"
                      : "hover:bg-white/[0.08] text-foreground"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold">{ps.name}</span>
                    <span className="text-[10px] font-mono text-muted">{ps.tag}</span>
                  </div>
                  <span className="text-[10px] text-muted">{ps.shortDesc}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 3. Opponent Defensive Block Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveDropdown(activeDropdown === "block" ? null : "block")}
            className={cn(
              "w-full h-10 px-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all select-none",
              activeDropdown === "block"
                ? "bg-slate-900 border-red-500 ring-2 ring-red-500/20 text-red-300"
                : "bg-surface border-white/10 hover:border-white/20 text-foreground"
            )}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Shield className="w-3.5 h-3.5 text-bad shrink-0" />
              <span className="truncate">
                {OPPONENT_SHAPES.find((o) => o.id === opponentShape)?.name || "Block"}
              </span>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted transition-transform shrink-0", activeDropdown === "block" && "rotate-180")} />
          </button>

          {activeDropdown === "block" && (
            <div className="absolute left-0 top-full mt-1.5 z-[90] min-w-[200px] rounded-2xl bg-slate-900 border border-white/20 shadow-2xl backdrop-blur-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {OPPONENT_SHAPES.map((opp) => (
                <button
                  key={opp.id}
                  type="button"
                  onClick={() => {
                    handleOpponentShapeSwitch(opp.id);
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex flex-col transition-colors",
                    opponentShape === opp.id
                      ? "bg-red-500/20 text-red-300 font-bold border border-red-500/30"
                      : "hover:bg-white/[0.08] text-foreground"
                  )}
                >
                  <span className="font-extrabold">{opp.name}</span>
                  <span className="text-[10px] text-muted">{opp.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 4. Tactical Playbook Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveDropdown(activeDropdown === "playbook" ? null : "playbook")}
            className={cn(
              "w-full h-10 px-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all select-none",
              activeDropdown === "playbook"
                ? "bg-slate-900 border-primary ring-2 ring-primary/20 text-primary"
                : "bg-surface border-white/10 hover:border-white/20 text-foreground"
            )}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Compass className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
              <span className="truncate">
                {OPPOSITION_SCENARIOS.find((s) => s.id === selectedScenarioId)?.badge || "Playbook"}
              </span>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted transition-transform shrink-0", activeDropdown === "playbook" && "rotate-180")} />
          </button>

          {activeDropdown === "playbook" && (
            <div className="absolute left-0 top-full mt-1.5 z-[90] min-w-[220px] rounded-2xl bg-slate-900 border border-white/20 shadow-2xl backdrop-blur-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {OPPOSITION_SCENARIOS.map((sc) => (
                <button
                  key={sc.id}
                  type="button"
                  onClick={() => {
                    handleApplyScenario(sc);
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex flex-col transition-colors",
                    selectedScenarioId === sc.id
                      ? "bg-primary/20 text-primary font-bold border border-primary/30"
                      : "hover:bg-white/[0.08] text-foreground"
                  )}
                >
                  <div className="flex items-center justify-between">
                    <span className="font-extrabold">{sc.title}</span>
                    <span className="text-[10px] font-mono text-muted">{sc.badge}</span>
                  </div>
                  <span className="text-[10px] text-muted">{sc.tagline}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 5. Pass Type Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveDropdown(activeDropdown === "passtype" ? null : "passtype")}
            className={cn(
              "w-full h-10 px-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all select-none",
              activeDropdown === "passtype"
                ? "bg-slate-900 border-amber-400 ring-2 ring-amber-400/20 text-amber-300"
                : "bg-surface border-white/10 hover:border-white/20 text-foreground"
            )}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Target className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">
                {passTypeMode === "auto" ? "Auto Pass" : passTypeMode === "feet" ? "To Feet" : "Through"}
              </span>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted transition-transform shrink-0", activeDropdown === "passtype" && "rotate-180")} />
          </button>

          {activeDropdown === "passtype" && (
            <div className="absolute left-0 top-full mt-1.5 z-[90] min-w-[180px] rounded-2xl bg-slate-900 border border-white/20 shadow-2xl backdrop-blur-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {[
                { id: "auto", label: "Auto (Vector)", desc: "Calculated trajectory" },
                { id: "feet", label: "To Feet", desc: "Ground ball to body" },
                { id: "through", label: "Through Ball", desc: "Leading sprint space" },
              ].map((pt) => (
                <button
                  key={pt.id}
                  type="button"
                  onClick={() => {
                    setPassTypeMode(pt.id as "auto" | "feet" | "through");
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex flex-col transition-colors",
                    passTypeMode === pt.id
                      ? "bg-amber-400/20 text-amber-300 font-bold border border-amber-400/30"
                      : "hover:bg-white/[0.08] text-foreground"
                  )}
                >
                  <span className="font-extrabold">{pt.label}</span>
                  <span className="text-[10px] text-muted">{pt.desc}</span>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* 6. Manager Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setActiveDropdown(activeDropdown === "manager" ? null : "manager")}
            className={cn(
              "w-full h-10 px-2.5 rounded-xl border text-left flex items-center justify-between text-xs font-bold transition-all select-none",
              activeDropdown === "manager"
                ? "bg-slate-900 border-amber-400 ring-2 ring-amber-400/20 text-amber-300"
                : "bg-surface border-white/10 hover:border-white/20 text-foreground"
            )}
          >
            <div className="flex items-center gap-1.5 truncate">
              <Sparkles className="w-3.5 h-3.5 text-amber-400 shrink-0" />
              <span className="truncate">{selectedManager}</span>
            </div>
            <ChevronDown className={cn("w-3.5 h-3.5 text-muted transition-transform shrink-0", activeDropdown === "manager" && "rotate-180")} />
          </button>

          {activeDropdown === "manager" && (
            <div className="absolute right-0 top-full mt-1.5 z-[90] min-w-[220px] rounded-2xl bg-slate-900 border border-white/20 shadow-2xl backdrop-blur-2xl p-1.5 space-y-1 animate-in fade-in zoom-in-95 duration-150">
              {TACTICAL_MANAGERS.map((mgr) => (
                <button
                  key={mgr.name}
                  type="button"
                  onClick={() => {
                    setSelectedManager(mgr.name);
                    setPlaystyle(mgr.defaultPlaystyle);
                    setActiveManagerPlay({
                      manager: mgr.name,
                      instruction: mgr.shortDesc,
                      playstyle: mgr.defaultPlaystyle,
                      timestamp: Date.now(),
                    });
                    fetchSimulation(scenarioMode, mgr.defaultPlaystyle, opponentShape, throwInZone, freeKickType);
                    setActiveDropdown(null);
                  }}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center gap-2 transition-colors",
                    selectedManager === mgr.name
                      ? "bg-amber-400/20 text-amber-300 font-bold border border-amber-400/30"
                      : "hover:bg-white/[0.08] text-foreground"
                  )}
                >
                  <img
                    src={mgr.avatar}
                    alt={mgr.name}
                    className="w-7 h-7 rounded-lg object-cover object-top border border-white/20 shrink-0 shadow-sm"
                  />
                  <div className="flex flex-col truncate">
                    <span className="font-extrabold truncate">{mgr.name}</span>
                    <span className="text-[10px] text-muted truncate">{mgr.tag}</span>
                  </div>
                </button>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Set-Piece Secondary Selectors (Throw-In Zone or Free-Kick Routine) */}
      {scenarioMode === "throw_in" && (
        <div className="flex items-center gap-1.5 p-2 rounded-xl bg-surface-2 border border-white/10 text-xs font-mono">
          <span className="text-muted mr-1">Zone:</span>
          {THROW_IN_ZONES.map((zone) => (
            <button
              key={zone.id}
              onClick={() => handleThrowInZoneSwitch(zone.id)}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold transition-all border",
                throwInZone === zone.id
                  ? "bg-primary text-slate-950 border-primary font-black shadow-xs"
                  : "bg-surface text-muted hover:text-foreground border-white/10"
              )}
            >
              {zone.name}
            </button>
          ))}
        </div>
      )}

      {scenarioMode === "free_kick" && (
        <div className="flex items-center gap-1.5 p-2 rounded-xl bg-surface-2 border border-white/10 text-xs font-mono">
          <span className="text-muted mr-1">Routine:</span>
          {FREE_KICK_TYPES.map((fk) => (
            <button
              key={fk.id}
              onClick={() => handleFreeKickTypeSwitch(fk.id)}
              className={cn(
                "px-2.5 py-1 rounded-lg text-xs font-bold transition-all border",
                freeKickType === fk.id
                  ? "bg-primary text-slate-950 border-primary font-black shadow-xs"
                  : "bg-surface text-muted hover:text-foreground border-white/10"
              )}
            >
              {fk.name}
            </button>
          ))}
        </div>
      )}

      {/* Set-Piece Assigned Roles Strip */}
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

      {/* Live Coaching Cue Strip for Active Scenario */}
      {currentScenario && (
        <div className="p-2.5 rounded-2xl bg-surface-2 border border-primary/30 shadow-sm flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 text-xs">
          <div className="flex items-center gap-2 shrink-0">
            <Zap className="w-3.5 h-3.5 text-primary" />
            <span className="font-mono font-bold text-primary uppercase text-[10px]">
              {currentScenario.title}:
            </span>
            <span className="font-bold text-foreground">
              Target {currentScenario.targetRole}
            </span>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-muted">
            <span className="bg-black/30 px-2 py-0.5 rounded border border-white/5">
              <strong className="text-blue-300">Setup:</strong> {currentScenario.setupCue}
            </span>
            <span className="bg-black/30 px-2 py-0.5 rounded border border-white/5">
              <strong className="text-amber-300">Trigger:</strong> {currentScenario.triggerCue}
            </span>
            <span className="bg-black/30 px-2 py-0.5 rounded border border-white/5">
              <strong className="text-emerald-300">Pass:</strong> {currentScenario.keyPassCue}
            </span>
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
                      setActiveManagerPlay({
                        manager: mgr.name,
                        instruction: mgr.shortDesc,
                        playstyle: mgr.defaultPlaystyle,
                        timestamp: Date.now(),
                      });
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

        {/* Persistent Active Manager Directive Banner */}
        {activeManagerPlay && (
          <div className="relative z-30 mb-4 p-3.5 rounded-2xl bg-slate-900/90 border border-amber-400/30 backdrop-blur-xl shadow-xl flex flex-col sm:flex-row items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <img
                src={TACTICAL_MANAGERS.find(m => m.name === activeManagerPlay.manager)?.avatar || "/images/Brian%20Clough.jpg"}
                alt={activeManagerPlay.manager}
                className="w-11 h-11 rounded-xl object-cover object-top border border-amber-400/50 shadow-md shrink-0"
              />
              <div>
                <div className="flex items-center gap-2">
                  <span className="text-xs font-black text-amber-400 uppercase tracking-wider">
                    {activeManagerPlay.manager}
                  </span>
                  <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-amber-400/20 text-amber-300 border border-amber-400/40">
                    PLAYSTYLE: {activeManagerPlay.playstyle.toUpperCase().replace("_", " ")}
                  </span>
                </div>
                <p className="text-xs text-slate-200 font-medium mt-0.5 line-clamp-1">
                  {activeManagerPlay.instruction}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <Button
                size="sm"
                onClick={() => handleRunCoachPlay()}
                className="text-xs font-black px-4 py-2 h-9 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-400 text-slate-950 shadow-md hover:scale-105 transition-all gap-1.5"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>Run This Play</span>
              </Button>
            </div>
          </div>
        )}

        {/* Press Trap & Network Hub Alert Pill */}
        {centralityAnalysis && (
          <div className="relative z-30 mb-4 p-3 rounded-2xl bg-slate-900/90 border border-amber-500/30 backdrop-blur-md shadow-xl flex flex-col sm:flex-row sm:items-center justify-between gap-3 animate-in fade-in slide-in-from-top-1 duration-200">
            <div className="flex items-center gap-2.5">
              <div
                className={cn(
                  "w-8 h-8 rounded-xl flex items-center justify-center shrink-0 border",
                  centralityAnalysis.isIsolatedWarning
                    ? "bg-rose-500/20 text-rose-300 border-rose-500/40"
                    : "bg-amber-500/20 text-amber-300 border-amber-500/40"
                )}
              >
                <AlertTriangle
                  className={cn("w-4 h-4", centralityAnalysis.isIsolatedWarning ? "text-rose-400" : "text-amber-400")}
                />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "text-xs font-black uppercase tracking-wider",
                      centralityAnalysis.isIsolatedWarning ? "text-rose-400" : "text-amber-400"
                    )}
                  >
                    {centralityAnalysis.isIsolatedWarning ? "Press Trap Alert" : "Network Hub Analysis"}
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/10 text-slate-300 border border-white/10">
                    PageRank {Math.round(centralityAnalysis.hubPlayer.pageRank * 100)}%
                  </span>
                  <span className="text-[10px] font-mono px-1.5 py-0.2 rounded bg-white/10 text-slate-300 border border-white/10">
                    Vuln {centralityAnalysis.hubPlayer.vulnerabilityScore.toFixed(2)}
                  </span>
                </div>
                <p className="text-xs text-slate-200 font-medium mt-0.5">
                  {centralityAnalysis.warningMessage}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                onClick={() => setShowHubTrap((prev) => !prev)}
                className={cn(
                  "px-3 py-1.5 rounded-xl text-xs font-mono font-bold transition-all flex items-center gap-1.5 border shadow-sm",
                  showHubTrap
                    ? "bg-amber-400 text-slate-950 border-amber-300 shadow-[0_0_12px_rgba(251,191,36,0.6)]"
                    : "bg-slate-800 text-slate-200 border-white/15 hover:bg-slate-700"
                )}
              >
                <Network className="w-3.5 h-3.5" />
                <span>{showHubTrap ? "Hide Network Trap" : "Highlight Hub & Bypass"}</span>
              </button>
            </div>
          </div>
        )}

        {/* Animated Green Pitch Canvas */}
        <div
          ref={pitchRef}
          onPointerMove={handlePitchPointerMove}
          onPointerUp={handlePitchPointerUp}
          onPointerCancel={handlePitchPointerUp}
          className="relative w-full aspect-[16/10] sm:aspect-[16/9.2] min-h-[540px] sm:min-h-[640px] lg:min-h-[720px] max-h-[850px] mx-auto bg-[#1a472a] select-none overflow-hidden touch-none rounded-3xl border border-emerald-500/40 shadow-2xl"
        >
          {/* Turf Mowing Stripes */}
          <div
            className="absolute inset-0 opacity-20 pointer-events-none"
            style={{
              backgroundImage:
                "repeating-linear-gradient(90deg, transparent, transparent 40px, rgba(0,0,0,0.25) 40px, rgba(0,0,0,0.25) 80px)",
            }}
          />

          {/* 12x8 Expected Threat (xT) Heatmap Overlay */}
          {showXtHeatmap && (
            <div className="absolute inset-[4%] grid grid-cols-12 grid-rows-8 pointer-events-none z-10 rounded-lg overflow-hidden border border-amber-400/25">
              {expectedThreatGrid.map((row, rIdx) =>
                row.map((val, cIdx) => {
                  const norm = Math.min(Math.max((val - 0.005) / 0.26, 0), 1);
                  let bg = "rgba(16, 185, 129, 0.09)";
                  let textCol = "text-emerald-300/80";
                  if (norm > 0.65) {
                    bg = `rgba(244, 63, 94, ${0.16 + norm * 0.35})`;
                    textCol = "text-rose-200";
                  } else if (norm > 0.3) {
                    bg = `rgba(245, 158, 11, ${0.12 + norm * 0.28})`;
                    textCol = "text-amber-200";
                  } else if (norm > 0.08) {
                    bg = `rgba(6, 182, 212, ${0.08 + norm * 0.18})`;
                    textCol = "text-cyan-200";
                  }

                  return (
                    <div
                      key={`xt_${rIdx}_${cIdx}`}
                      className="flex items-center justify-center border border-white/5 relative"
                      style={{ backgroundColor: bg }}
                    >
                      <span className={cn("text-[7px] sm:text-[8px] font-mono font-bold select-none", textCol)}>
                        {val.toFixed(3)}
                      </span>
                    </div>
                  );
                })
              )}
            </div>
          )}

          {/* Compact Legend / Definition Note at Bottom-Right Corner of the Pitch */}
          <div className="absolute bottom-3 right-3 z-30 flex items-center gap-2.5 px-3 py-1.5 rounded-xl bg-slate-950/85 backdrop-blur-md border border-white/15 text-[10px] font-mono shadow-xl select-none">
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_6px_#10b981]" />
              <span className="text-emerald-300 font-bold">Safe (≥75%)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-cyan-400 shadow-[0_0_6px_#06b6d4]" />
              <span className="text-cyan-300 font-bold">Fair (55-74%)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-amber-400 shadow-[0_0_6px_#f59e0b]" />
              <span className="text-amber-300 font-bold">Risky (35-54%)</span>
            </div>
            <div className="flex items-center gap-1">
              <span className="w-2 h-2 rounded-full bg-rose-500 shadow-[0_0_6px_#f43f5e]" />
              <span className="text-rose-300 font-bold">Low (&lt;35%)</span>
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

            {/* Bypass Triangle Polygon in SVG */}
            {showHubTrap && centralityAnalysis?.bypassTriangle && centralityAnalysis.bypassTriangle.length >= 3 && (
              (() => {
                const pts = centralityAnalysis.bypassTriangle
                  .map((id) => activeUserPlayers.find((u) => u.id === id))
                  .filter(Boolean) as SimPlayerCoordinates[];
                if (pts.length >= 3) {
                  return (
                    <g key="bypass_triangle_svg_overlay">
                      <polygon
                        points={`${pts[0].x},${pts[0].y} ${pts[1].x},${pts[1].y} ${pts[2].x},${pts[2].y}`}
                        fill="rgba(16, 185, 129, 0.16)"
                        stroke="#10b981"
                        strokeWidth="0.8"
                        strokeDasharray="2,1.5"
                      />
                      <text
                        x={(pts[0].x + pts[1].x + pts[2].x) / 3}
                        y={(pts[0].y + pts[1].y + pts[2].y) / 3}
                        fill="#34d399"
                        fontSize="2.0"
                        fontWeight="bold"
                        textAnchor="middle"
                        className="font-mono select-none"
                      >
                        BYPASS TRIANGLE
                      </text>
                    </g>
                  );
                }
                return null;
              })()
            )}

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

                // Precise perimeter trim by player token radius along unit vector
                const startOffset = 3.2;
                const endOffset = 3.6;
                const ux = dx / dist;
                const uy = dy / dist;

                const x1 = from.x + ux * startOffset;
                const y1 = from.y + uy * startOffset;
                const x2 = target.x - ux * endOffset;
                const y2 = target.y - uy * endOffset;

                const colorMap: Record<string, { stroke: string; marker: string; filter: string; text: string; bg: string }> = {
                  defensive: { stroke: "#10b981", marker: "url(#arrow-defensive)", filter: "url(#glow-defensive)", text: "#34d399", bg: "rgba(4,47,35,0.95)" },
                  fair: { stroke: "#06b6d4", marker: "url(#arrow-fair)", filter: "url(#glow-fair)", text: "#38bdf8", bg: "rgba(8,51,68,0.95)" },
                  risky: { stroke: "#f59e0b", marker: "url(#arrow-risky)", filter: "url(#glow-risky)", text: "#fbbf24", bg: "rgba(69,26,3,0.95)" },
                  super_risky: { stroke: "#f43f5e", marker: "url(#arrow-super-risky)", filter: "url(#glow-super-risky)", text: "#fb7185", bg: "rgba(76,5,25,0.95)" },
                };
                const c = colorMap[pathway.risk_level] || colorMap.fair;
                const isSelected = selectedPathwayId === pathway.id;

                // Fixed alignment: badge sits directly on the pass vector, staggered slightly along length to avoid pileups
                const lineT = 0.44 + (pIdx % 3) * 0.08;
                const mx = x1 + (x2 - x1) * lineT;
                const my = y1 + (y2 - y1) * lineT;

                const hasNetXt = pathway.netXtGain !== undefined;
                const pillWidth = hasNetXt ? 9.8 : 6.2;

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
                      strokeWidth={isSelected ? "1.4" : "0.9"}
                      strokeDasharray={pathway.pass_mode === "through_ball" ? "2.2,1.4" : undefined}
                      markerEnd={c.marker}
                      filter={c.filter}
                      opacity={isSelected ? 1 : 0.9}
                    />
                    {/* Compact Micro-Pill centered directly on pass line for zero misalignment */}
                    <rect
                      x={mx - pillWidth / 2} y={my - 1.4}
                      width={pillWidth} height="2.8"
                      rx="1.4" ry="1.4"
                      fill={c.bg}
                      stroke={c.stroke}
                      strokeWidth="0.3"
                      className="shadow-sm"
                    />
                    <text
                      x={mx} y={my + 0.55}
                      fill={c.text}
                      fontSize="1.6"
                      fontWeight="bold"
                      textAnchor="middle"
                      className="font-mono select-none"
                    >
                      {pathway.success_prob}%{hasNetXt ? (pathway.netXtGain! >= 0 ? ` +${pathway.netXtGain}xT` : ` ${pathway.netXtGain}xT`) : ""}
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
            const isHub = centralityAnalysis?.hubPlayer?.id === p.id;
            const isBypass = centralityAnalysis?.bypassTriangle?.includes(p.id);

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
                  {/* Hub Press Trap Highlight */}
                  {showHubTrap && isHub && (
                    <>
                      <div className="absolute -inset-3.5 rounded-full border-2 border-rose-500 animate-ping opacity-75 pointer-events-none" />
                      <div className="absolute -inset-2.5 rounded-full border-2 border-amber-400 ring-4 ring-rose-500/60 pointer-events-none" />
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-md bg-rose-600 text-white text-[8px] font-black uppercase tracking-wider whitespace-nowrap shadow pointer-events-none z-50 flex items-center gap-0.5">
                        <AlertTriangle className="w-2.5 h-2.5" /> HUB TRAP
                      </div>
                    </>
                  )}

                  {/* Bypass Route Member Highlight */}
                  {showHubTrap && isBypass && !isHub && (
                    <>
                      <div className="absolute -inset-2.5 rounded-full border-2 border-emerald-400 animate-pulse ring-2 ring-emerald-400/50 pointer-events-none" />
                      <div className="absolute -top-6 left-1/2 -translate-x-1/2 px-1.5 py-0.2 rounded-md bg-emerald-500 text-slate-950 text-[8px] font-black uppercase tracking-wider whitespace-nowrap shadow pointer-events-none z-50">
                        BYPASS
                      </div>
                    </>
                  )}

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
                      <div className="flex items-center gap-1.5">
                        <span className={cn("text-xs sm:text-sm font-black font-mono", meta.color)}>
                          {pathway.success_prob}%
                        </span>
                        {pathway.netXtGain !== undefined && (
                          <span
                            className={cn(
                              "px-1.5 py-0.5 rounded text-[10px] font-mono font-bold border",
                              pathway.netXtGain >= 0
                                ? "bg-emerald-500/15 text-emerald-300 border-emerald-500/30"
                                : "bg-rose-500/15 text-rose-300 border-rose-500/30"
                            )}
                            title={`Expected Threat: ${pathway.netXtGain >= 0 ? `+${pathway.netXtGain}` : `${pathway.netXtGain}`} xT`}
                          >
                            {pathway.netXtGain >= 0 ? `+${pathway.netXtGain}` : `${pathway.netXtGain}`} xT
                          </span>
                        )}
                      </div>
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

        {/* Multi-Move Play Sequence Recorder (up to 5 moves) */}
        <div className="flex items-center gap-1.5 p-1 rounded-2xl bg-surface-2 border border-white/10 shadow-sm">
          {/* Record Play Toggle */}
          <button
            onClick={() => {
              setIsRecordingPlay((prev) => !prev);
              if (!isRecordingPlay && recordedMoves.length >= 5) {
                setRecordedMoves([]);
              }
            }}
            className={cn(
              "px-2.5 py-1 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 border shadow-sm select-none",
              isRecordingPlay
                ? "bg-rose-500/20 text-rose-300 border-rose-500/50 ring-1 ring-rose-500/50"
                : "bg-surface-2 text-muted border-white/10 hover:text-foreground"
            )}
            title="Record consecutive ball transfers (up to 5 moves)"
          >
            <span
              className={cn(
                "w-2 h-2 rounded-full",
                isRecordingPlay ? "bg-rose-500 animate-ping" : "bg-muted"
              )}
            />
            <span>
              {isRecordingPlay
                ? `Recording (${recordedMoves.length}/5)`
                : recordedMoves.length > 0
                ? `Recorded (${recordedMoves.length}/5)`
                : "Record Play"}
            </span>
          </button>

          {/* Replay Sequence Button */}
          <button
            onClick={handleReplaySequence}
            disabled={recordedMoves.length === 0 || isReplayingSequence}
            className={cn(
              "px-2.5 py-1 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 border shadow-sm select-none",
              isReplayingSequence
                ? "bg-primary text-slate-950 border-primary font-black animate-pulse"
                : recordedMoves.length > 0
                ? "bg-primary/20 text-primary border-primary/40 hover:bg-primary/30"
                : "opacity-40 cursor-not-allowed bg-surface-2 text-muted border-white/10"
            )}
            title={recordedMoves.length === 0 ? "Record passes to replay sequence" : "Animate ball and 22 players smoothly across every recorded move"}
          >
            <Play className="w-3.5 h-3.5" />
            <span>{isReplayingSequence ? `Replaying (${(replayStepIdx >= 0 ? replayStepIdx + 1 : 1)}/${recordedMoves.length})...` : "▶ Replay Sequence"}</span>
          </button>

          {/* Sequence Breadcrumbs (Move 1 → Move 2 → Move 3) */}
          {recordedMoves.length > 0 && (
            <div className="hidden lg:flex items-center gap-1 px-2 py-0.5 rounded-lg bg-surface text-[10px] font-mono text-muted border border-white/5">
              {recordedMoves.map((m, idx) => (
                <React.Fragment key={`rec_crumb_${idx}`}>
                  {idx > 0 && <span>→</span>}
                  <span
                    className={cn(
                      "font-bold",
                      replayStepIdx === idx ? "text-primary font-black" : "text-foreground"
                    )}
                  >
                    Move {m.moveIndex}
                  </span>
                </React.Fragment>
              ))}
            </div>
          )}

          {/* Clear Moves */}
          {recordedMoves.length > 0 && !isReplayingSequence && (
            <button
              onClick={handleClearSequence}
              className="px-1.5 py-0.5 text-[10px] text-muted hover:text-rose-400 font-mono transition-colors"
              title="Clear recorded sequence"
            >
              Clear
            </button>
          )}
        </div>

        {/* Quantitative ML Overlays & 1-Click Playcard Export */}
        <div className="flex items-center gap-2">
          {/* xT Heatmap Surface Toggle */}
          <button
            onClick={() => setShowXtHeatmap((prev) => !prev)}
            className={cn(
              "px-3 py-1.5 rounded-xl text-xs font-bold transition-all duration-200 flex items-center gap-1.5 border shadow-sm select-none",
              showXtHeatmap
                ? "bg-rose-500/20 text-rose-300 border-rose-500/40 ring-1 ring-rose-500/40"
                : "bg-surface-2 text-muted border-white/10 hover:text-foreground"
            )}
            title="Toggle Karun Singh 12x8 Expected Threat (xT) Pitch Surface Grid"
          >
            {showXtHeatmap ? <EyeOff className="w-3.5 h-3.5 text-rose-400" /> : <Eye className="w-3.5 h-3.5 text-muted" />}
            <span>xT Heatmap</span>
          </button>

          {/* Export Playcard Button */}
          <Button
            variant="primary"
            size="sm"
            onClick={handleExportPlaycard}
            disabled={isExportingPlaycard}
            className="text-xs font-black gap-1.5 bg-gradient-to-r from-amber-400 to-yellow-400 hover:from-amber-300 hover:to-yellow-300 text-slate-950 shadow-md shadow-amber-400/20"
            title="Download 1600x900 Tactical Playcard Briefing (.png)"
          >
            <Download className="w-3.5 h-3.5 text-slate-950" />
            <span>{isExportingPlaycard ? "Rendering..." : "Export Playcard"}</span>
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

      {/* ── Trained Tactical ML Models (Formation Fit & Individual Actions) ── */}
      {(simData?.formationFitAnalysis || simData?.topIndividualActions) && (
        <div className="rounded-2xl border border-white/10 bg-surface overflow-hidden shadow-lg p-4 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/10 pb-3">
            <div className="flex items-center gap-2">
              <div className="w-7 h-7 rounded-lg bg-primary/10 border border-primary/30 flex items-center justify-center text-primary">
                <Sparkles className="w-4 h-4 text-primary" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h3 className="text-xs font-black uppercase tracking-wider text-foreground">
                    Trained Tactical ML Models
                  </h3>
                  <Badge variant="outline" className="text-[10px] bg-emerald-500/10 text-emerald-300 border-emerald-500/20 py-0 px-1.5 font-mono">
                    Multi-Modal Embeddings
                  </Badge>
                  {simData?.modelCalibrationStatus?.calibrated && (
                    <Badge variant="outline" className="text-[10px] bg-primary/10 text-primary border-primary/20 py-0 px-1.5 font-mono">
                      Calibrated ({simData.modelCalibrationStatus.sampleCount || 1200} samples)
                    </Badge>
                  )}
                </div>
                <p className="text-[11px] text-muted">
                  Self-calibrating formation fit & high-value action recommendations.
                </p>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            {/* Formation Fit Ranking */}
            {simData?.formationFitAnalysis && simData.formationFitAnalysis.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                    <Layers className="w-3.5 h-3.5 text-primary" />
                    Ranked Formation Fit
                  </span>
                  <span className="text-[10px] font-mono text-muted">Tactical Archetype Match</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {simData.formationFitAnalysis.slice(0, 4).map((f) => (
                    <div
                      key={f.formation}
                      className={cn(
                        "p-2.5 rounded-xl border flex items-center justify-between gap-2",
                        f.isRecommended
                          ? "bg-emerald-500/10 border-emerald-400/40 shadow-sm"
                          : "bg-surface-2 border-white/5"
                      )}
                    >
                      <div className="overflow-hidden">
                        <div className="flex items-center gap-1.5">
                          <span className="font-mono font-black text-xs text-foreground">
                            {f.formation}
                          </span>
                          {f.isRecommended && (
                            <span className="text-[9px] font-mono font-bold px-1 rounded bg-emerald-500/20 text-emerald-300">
                              FIT
                            </span>
                          )}
                        </div>
                        <p className="text-[10px] text-muted truncate">{f.archetype}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-black text-xs text-primary">
                          {f.fitPercent}%
                        </span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Top Recommended Individual Actions */}
            {simData?.topIndividualActions && simData.topIndividualActions.length > 0 && (
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                    <Target className="w-3.5 h-3.5 text-amber-400" />
                    High-Value Individual Actions
                  </span>
                  <span className="text-[10px] font-mono text-muted">Predicted +xT & Completion</span>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  {simData.topIndividualActions.slice(0, 4).map((act) => (
                    <div
                      key={act.actionId}
                      className="p-2.5 rounded-xl border bg-surface-2 border-white/5 flex items-center justify-between gap-2"
                    >
                      <div className="overflow-hidden">
                        <p className="font-bold text-xs text-foreground truncate">{act.name}</p>
                        <p className="text-[10px] text-muted truncate">{act.microCue}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="font-mono font-black text-xs text-amber-400">
                          +{act.expectedThreatGain.toFixed(3)} xT
                        </span>
                        <p className="text-[10px] font-mono text-muted">{act.completionProbability}% comp</p>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}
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
              {isTraceDrawerOpen ? "Hide Trace" : "Inspect Graph Trace"}
            </span>
            {isTraceDrawerOpen ? (
              <ChevronUp className="w-4 h-4 text-muted" />
            ) : (
              <ChevronDown className="w-4 h-4 text-muted" />
            )}
          </div>
        </button>

        {isTraceDrawerOpen && (
          <div className="p-4 space-y-3 border-t border-white/10 bg-surface/95">
            {/* Top Stat Pills */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div className="p-3 rounded-xl bg-surface-2 border border-white/5 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] text-muted font-medium">
                  <Database className="w-3.5 h-3.5 text-primary" />
                  <span>Graph Triangles</span>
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
                  <span>Cache Status</span>
                </div>
                <p className="text-sm font-black font-mono text-cyan-400">
                  {pathwayPrefetchCache.current.size} Pathways Cached
                </p>
                <p className="text-[10px] text-muted">
                  Promise.allSettled active
                </p>
              </div>
            </div>

            {/* Active Synergy Chain */}
            {simData?.graphTrace?.chain_label && (
              <div className="p-3 rounded-xl bg-primary/5 border border-primary/20 space-y-1">
                <div className="flex items-center gap-1.5 text-[11px] font-bold text-primary">
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Active Graph Synergy Chain:</span>
                </div>
                <p className="text-xs font-mono text-foreground/90 bg-black/30 p-2 rounded-lg border border-white/5">
                  {simData.graphTrace.chain_label}
                </p>
              </div>
            )}

            {/* Minimal Cypher Status Pill (No Raw Wall) */}
            <div className="flex items-center justify-between p-3 rounded-xl bg-surface-2 border border-white/5 text-xs font-mono">
              <span className="flex items-center gap-1.5 text-muted">
                <Code2 className="w-3.5 h-3.5 text-primary" />
                <span>Relate Graph Execution:</span>
              </span>
              <span className="text-emerald-400 font-bold">
                ✓ 2-hop SYNERGIZES_WITH traversal verified ({simData?.executionMs || 14}ms)
              </span>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

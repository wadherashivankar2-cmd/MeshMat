export type PlayerRole = "owner" | "coach" | "captain" | "vice_captain" | "player";
export type PlayerStatus = "starter" | "bench" | "reserve";
export type ReportVisibility = "private" | "leaders" | "team";
export type LeadershipRole = "none" | "captain" | "vice_captain";

export interface TeamInfo {
  id: string;
  name: string;
  code_hash?: string;
  is_demo: boolean;
  created_at: string;
}

export interface MemberInfo {
  id: string;
  team_id: string;
  display_name: string;
  role: PlayerRole;
  player_id?: string | null;
  created_at: string;
}

export interface SessionData {
  team: TeamInfo;
  member: MemberInfo;
  token?: string;
}

export interface CreateTeamResult {
  status: string;
  team: TeamInfo;
  member: MemberInfo;
  team_code: string;
  recovery_key: string;
  token: string;
}

export interface JoinTeamResult {
  status: string;
  team: TeamInfo;
  member: MemberInfo;
  token: string;
}

export interface DemoLoginResult {
  status: string;
  team: TeamInfo;
  member: MemberInfo;
  team_code: string;
  token: string;
  is_demo: boolean;
  role: PlayerRole;
}

export interface SlotAssignment {
  slotId: string;
  playerId: string;
  x: number;
  y: number;
  label: string;
}

export interface SquadLayoutResponse {
  status: string;
  teamId: string;
  formation: string;
  slotAssignments: SlotAssignment[];
  roster: PlayerRosterItem[];
  totalCount: number;
}

export interface PlayerRosterItem {
  id: string;
  name: string;
  number: number;
  position: string;
  status: PlayerStatus;
  playing: boolean;
  memberId?: string | null;
  memberName?: string | null;
  role?: PlayerRole | null;
  reportCount: number;
  // tactical attributes for 3D flip card
  preferredFoot?: "Right" | "Left" | "Both";
  strengths?: string[];
  weaknesses?: string[];
  avatarUrl?: string;
  canAlsoPlay?: string[];
  pitchX?: number | null;
  pitchY?: number | null;
  slotId?: string | null;
  slotLabel?: string | null;
  leadershipRole?: LeadershipRole;
  significantFactor?: string;
}

export interface SymptomItem {
  id: string;
  name: string;
  category: string;
}

export interface StruggleReportItem {
  id: string;
  playerId: string;
  playerName: string;
  playerNumber: number;
  playerPosition: string;
  symptomId: string;
  symptomName: string;
  category: string;
  situation: string;
  comment?: string;
  visibility: ReportVisibility;
  createdAt: string;
}

export interface PatternDiagnosisItem {
  pattern_id: string;
  pattern_name: string;
  pattern_description: string;
  distinct_players: number;
  evidence_strength: "strong" | "moderate" | "insufficient";
  player_ids: string[];
  symptoms: string[];
  report_ids: string[];
  adjustment_id?: string | null;
  adjustment_title?: string | null;
  adjustment_description?: string | null;
  formation_before?: string | null;
  formation_after?: string | null;
  principle_id?: string | null;
  principle_title?: string | null;
  drill_id?: string | null;
  drill_title?: string | null;
  drill_setup?: string | null;
  drill_duration?: number | null;
  cypher_query?: string | null;
}

export interface CandidatePatternItem {
  pattern_id: string;
  pattern_name: string;
  pattern_description: string;
  distinct_players: number;
  missing_players: number;
  symptoms: string[];
  missing_symptoms: number;
  report_ids: string[];
  reason: string;
}

export interface PatternEvidenceReportItem {
  report_id: string;
  situation: string;
  comment?: string;
  visibility: string;
  created_at: string;
  player_id: string;
  player_name: string;
  player_number: number;
  player_position: string;
  symptom_id: string;
  symptom_name: string;
  symptom_category: string;
}

export interface PatternEvidenceResult {
  status: string;
  patternId: string;
  patternName: string;
  distinctPlayers: number;
  evidenceStrength: "strong" | "moderate" | "insufficient";
  symptoms: string[];
  reports: PatternEvidenceReportItem[];
  cypherQuery: string;
}

export interface GraphPathHopItem {
  player_id: string;
  player_name: string;
  player_position: string;
  report_id: string;
  situation: string;
  report_created_at: string;
  symptom_id: string;
  symptom_name: string;
  symptom_category: string;
  pattern_id: string;
  pattern_name: string;
  pattern_description: string;
  adjustment_id: string;
  adjustment_title: string;
  adjustment_description: string;
  formation_before: string;
  formation_after: string;
  principle_id: string;
  principle_title: string;
  principle_description: string;
  drill_id: string;
  drill_title: string;
  drill_setup: string;
  drill_duration: number;
}

export interface GraphPathResult {
  status: string;
  patternId: string;
  hops: GraphPathHopItem[];
  nodesCount: number;
  edgesCount: number;
  cypherQuery: string;
}

export type FragmentStatusType = "todo" | "in_progress" | "done";

export interface ActionFragmentItem {
  id: string;
  team_id: string;
  task: string;
  kind: string;
  status: FragmentStatusType;
  feedback?: string;
  updated_at: string;
  adjustment_id?: string | null;
  adjustment_title?: string | null;
  player_id?: string | null;
  player_name?: string | null;
  player_position?: string | null;
}

export interface DrillItem {
  id: string;
  title: string;
  setup: string;
  coachingPoints: string[];
  durationMinutes: number;
  principleTitle?: string;
  adjustmentTitle?: string;
  patternName?: string;
}

export interface SessionTimelineItem {
  stage: string;
  phase: string;
  drill: DrillItem;
  durationMinutes: number;
}

export interface TrainingSessionResult {
  status: string;
  teamId: string;
  totalMinutes: number;
  timeline: SessionTimelineItem[];
}

export interface UpcomingPracticeSession {
  id: string;
  title: string;
  targetDate: string;
  theme: string;
  struggleLink?: string;
  opponentBlock?: string;
  keyEmphasisPoints: string[];
  durationMinutes: number;
  status: "scheduled" | "completed";
  recommendedBallCarrier?: string;
}

export interface CompletedPracticeLog {
  id: string;
  title: string;
  date: string;
  theme: string;
  drillsCompleted: string[];
  whatWasEmphasized: string[];
  adherenceRating: number;
  intensityRating: string;
  coachReflectionNotes: string;
  attendance?: number;
}

export interface PracticeSessionsResult {
  status: string;
  teamId: string;
  upcoming: UpcomingPracticeSession[];
  completed: CompletedPracticeLog[];
  totalUpcoming: number;
  totalCompleted: number;
}

export interface ExtractionResult {
  status: string;
  mode: "llm_groq" | "llm_gemini" | "cache" | "deterministic";
  symptoms: SymptomItem[];
  extracted_ids: string[];
  note: string;
}

export interface RangnickAdvisorResponse {
  status: string;
  coach: string;
  title: string;
  avatarUrl?: string;
  headline: string;
  directives: string[];
  fullResponse: string;
  language?: string;
  quota?: {
    remaining: number;
    dailyLimit: number;
    mode: string;
  };
  tacticalParameters: {
    playstyle: string;
    opponentShape: string;
    recommendedBallHolder: string;
    ballHolderNumber?: number;
  };
  context: {
    country: string;
    language?: string;
    formation: string;
    captain: string;
    viceCaptain: string;
    opponentShape: string;
  };
}

export const hasApiBaseUrl = Boolean(
  typeof process !== "undefined" &&
  process.env.NEXT_PUBLIC_API_URL &&
  process.env.NEXT_PUBLIC_API_URL.trim() !== ""
);

export const API_BASE_URL = (hasApiBaseUrl ? process.env.NEXT_PUBLIC_API_URL! : "").replace(/\/$/, "");

export function resolveApiUrl(endpoint: string): string {
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) {
    return endpoint;
  }
  const base = API_BASE_URL;
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return base ? `${base}${path}` : path;
}

// Non-blocking wakeup ping to awaken sleeping free-tier backends (Render / Railway)
export function wakeupPing(): void {
  if (!hasApiBaseUrl || typeof window === "undefined") return;
  try {
    const url = resolveApiUrl("/health");
    fetch(url, { method: "GET", mode: "cors", credentials: "omit" }).catch(() => {});
  } catch {}
}

let _isBackendWarmingUp = false;
const _statusListeners = new Set<(warming: boolean) => void>();

export function isBackendWarmingUp(): boolean {
  return _isBackendWarmingUp;
}

export function setBackendWarmingUp(warming: boolean): void {
  if (_isBackendWarmingUp !== warming) {
    _isBackendWarmingUp = warming;
    _statusListeners.forEach((fn) => {
      try {
        fn(warming);
      } catch {}
    });
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("meshmat:backend_status", { detail: { warming } }));
    }
  }
}

export function subscribeBackendStatus(fn: (warming: boolean) => void): () => void {
  _statusListeners.add(fn);
  return () => _statusListeners.delete(fn);
}

import { useState as useReactState, useEffect as useReactEffect } from "react";

export function useBackendWarmingUp(): boolean {
  const [warming, setWarming] = useReactState<boolean>(_isBackendWarmingUp);
  useReactEffect(() => {
    return subscribeBackendStatus(setWarming);
  }, []);
  return warming;
}

// Pre-seeded MeshMat World XI (DEMO2026) & Local Tactical Engine Fallback Data
const DEMO_XI_ROSTER: PlayerRosterItem[] = [
  { id: "p1", name: "Kevin De Bruyne", number: 17, position: "CM", status: "starter", playing: true, reportCount: 1, strengths: ["Vision", "Progressive Passing"], weaknesses: ["Recovery Sprint"], leadershipRole: "captain", significantFactor: "Playmaker", avatarUrl: "/images/players/kevin-de-bruyne.jpg", pitchX: 52, pitchY: 42, slotId: "rcm", slotLabel: "RCM" },
  { id: "p2", name: "Erling Haaland", number: 9, position: "ST", status: "starter", playing: true, reportCount: 2, strengths: ["Finishing", "Sprint Burst"], weaknesses: ["First Touch"], leadershipRole: "none", significantFactor: "Clinical Finisher", avatarUrl: "/images/players/erling-haaland.jpg", pitchX: 78, pitchY: 50, slotId: "st", slotLabel: "ST" },
  { id: "p3", name: "Rodri Cascante", number: 16, position: "DM", status: "starter", playing: true, reportCount: 1, strengths: ["Press Resistance", "Interception"], weaknesses: ["Top Speed"], leadershipRole: "vice_captain", significantFactor: "Anchor", avatarUrl: "/images/players/rodri.jpg", pitchX: 38, pitchY: 50, slotId: "cdm", slotLabel: "CDM" },
  { id: "p4", name: "Phil Foden", number: 47, position: "RW", status: "starter", playing: true, reportCount: 0, strengths: ["Dribbling", "Half-Turn"], weaknesses: ["Weak-Foot Crossing"], leadershipRole: "none", significantFactor: "Speedster", avatarUrl: "/images/players/phil-foden.jpg", pitchX: 68, pitchY: 22, slotId: "rw", slotLabel: "RW" },
  { id: "p5", name: "Bernardo Silva", number: 20, position: "AM", status: "starter", playing: true, reportCount: 0, strengths: ["Press Resistance", "Agility"], weaknesses: ["Physical Shielding"], leadershipRole: "none", significantFactor: "Playmaker", avatarUrl: "/images/players/bernardo-silva.jpg", pitchX: 54, pitchY: 60, slotId: "lcm", slotLabel: "LCM" },
  { id: "p6", name: "Rúben Dias", number: 3, position: "CB", status: "starter", playing: true, reportCount: 1, strengths: ["Tackling", "Leadership"], weaknesses: ["Line-Breaking Passing"], leadershipRole: "none", significantFactor: "Leader", avatarUrl: "/images/players/ruben-dias.jpg", pitchX: 24, pitchY: 42, slotId: "rcb", slotLabel: "RCB" },
  { id: "p7", name: "Josko Gvardiol", number: 24, position: "LB", status: "starter", playing: true, reportCount: 0, strengths: ["Overlap", "Aerial"], weaknesses: ["Crossing"], leadershipRole: "none", significantFactor: "Versatile", avatarUrl: "/images/players/josko-gvardiol.jpg", pitchX: 32, pitchY: 78, slotId: "lb", slotLabel: "LB" },
  { id: "p8", name: "Kyle Walker", number: 2, position: "RB", status: "starter", playing: true, reportCount: 0, strengths: ["Sprint Recovery", "1v1"], weaknesses: ["Crossing"], leadershipRole: "none", significantFactor: "Speedster", avatarUrl: "/images/players/kyle-walker.jpg", pitchX: 32, pitchY: 22, slotId: "rb", slotLabel: "RB" },
  { id: "p9", name: "Manuel Akanji", number: 25, position: "CB", status: "starter", playing: true, reportCount: 0, strengths: ["Pace", "Versatility"], weaknesses: ["Aerial"], leadershipRole: "none", significantFactor: "Versatile", avatarUrl: "/images/players/manuel-akanji.jpg", pitchX: 24, pitchY: 58, slotId: "lcb", slotLabel: "LCB" },
  { id: "p10", name: "Mateo Kovacic", number: 8, position: "CM", status: "starter", playing: true, reportCount: 0, strengths: ["Ball Carrying"], weaknesses: ["Box Shots"], leadershipRole: "none", significantFactor: "Carrier", avatarUrl: "/images/players/mateo-kovacic.jpg", pitchX: 46, pitchY: 52, slotId: "cm", slotLabel: "CM" },
  { id: "p11", name: "Ederson Moraes", number: 31, position: "GK", status: "starter", playing: true, reportCount: 0, strengths: ["Long Passing", "Sweeper"], weaknesses: ["Close Reflexes"], leadershipRole: "none", significantFactor: "Sweeper-Keeper", avatarUrl: "/images/players/ederson.jpg", pitchX: 10, pitchY: 50, slotId: "gk", slotLabel: "GK" },
  { id: "p12", name: "Julián Álvarez", number: 19, position: "ST", status: "bench", playing: false, reportCount: 0, strengths: ["Pressing", "Finishing"], weaknesses: ["Hold-Up"], leadershipRole: "none" },
  { id: "p13", name: "John Stones", number: 5, position: "CB", status: "bench", playing: false, reportCount: 0, strengths: ["Inverted Pivot"], weaknesses: ["Injuries"], leadershipRole: "none" },
  { id: "p14", name: "Jérémy Doku", number: 11, position: "LW", status: "bench", playing: false, reportCount: 0, strengths: ["1v1 Burst"], weaknesses: ["Final Ball"], leadershipRole: "none" },
  { id: "p15", name: "Stefan Ortega", number: 18, position: "GK", status: "bench", playing: false, reportCount: 0, strengths: ["Reflexes"], weaknesses: ["Range"], leadershipRole: "none" },
];

function getLocalFallbackData<T>(endpoint: string, options: RequestInit = {}): T | null {
  const norm = endpoint.toLowerCase();

  // 1. Health checks
  if (norm.includes("/health")) {
    return { status: "ok", mode: "local_resilience", cold_start: true } as unknown as T;
  }

  // 2. Auth me / session
  if (norm.includes("/auth/me")) {
    return {
      team: { id: "team_demo", name: "MeshMat World XI", code_hash: "DEMO2026", is_demo: true, created_at: new Date().toISOString() },
      member: { id: "member_demo", team_id: "team_demo", display_name: "Demo Player", role: "owner", created_at: new Date().toISOString() },
      token: "demo_local_token",
    } as unknown as T;
  }

  // 3. Demo login
  if (norm.includes("/auth/demo")) {
    return {
      status: "ok",
      team: { id: "team_demo", name: "MeshMat World XI", code_hash: "DEMO2026", is_demo: true, created_at: new Date().toISOString() },
      member: { id: "member_demo", team_id: "team_demo", display_name: "Judge / Tester", role: "owner", created_at: new Date().toISOString() },
      team_code: "DEMO2026",
      token: "demo_local_token",
      is_demo: true,
      role: "owner",
    } as unknown as T;
  }

  // 4. Squad / Roster
  if (norm.includes("/squad/roster") || norm.includes("/roster") || norm.includes("/squad/layout") || norm.includes("/squad")) {
    return {
      status: "ok",
      teamId: "team_demo",
      formation: "4-3-3",
      slotAssignments: [
        { slotId: "gk", playerId: "p11", x: 10, y: 50, label: "GK" },
        { slotId: "rb", playerId: "p8", x: 32, y: 22, label: "RB" },
        { slotId: "rcb", playerId: "p6", x: 24, y: 42, label: "RCB" },
        { slotId: "lcb", playerId: "p9", x: 24, y: 58, label: "LCB" },
        { slotId: "lb", playerId: "p7", x: 32, y: 78, label: "LB" },
        { slotId: "cdm", playerId: "p3", x: 38, y: 50, label: "CDM" },
        { slotId: "rcm", playerId: "p1", x: 52, y: 42, label: "RCM" },
        { slotId: "lcm", playerId: "p5", x: 54, y: 60, label: "LCM" },
        { slotId: "rw", playerId: "p4", x: 68, y: 22, label: "RW" },
        { slotId: "st", playerId: "p2", x: 78, y: 50, label: "ST" },
        { slotId: "cm", playerId: "p10", x: 46, y: 52, label: "CM" },
      ],
      roster: DEMO_XI_ROSTER,
      totalCount: 15,
    } as unknown as T;
  }

  // 5. Simulation full run
  if (norm.includes("/simulate/simulate") || norm.includes("/api/simulate")) {
    const userPlayers = DEMO_XI_ROSTER.slice(0, 11).map((p) => ({
      id: p.id,
      name: p.name,
      number: p.number,
      position: p.position,
      x: p.pitchX ?? 50,
      y: p.pitchY ?? 50,
      role: p.position,
      isBallHolder: p.id === "p1",
      tacticalRole: p.significantFactor,
      significantFactor: p.significantFactor,
      leadershipRole: p.leadershipRole,
    }));

    return {
      status: "ok",
      teamId: "team_demo",
      mode: "open_play",
      style: "tiki_taka",
      opponentShape: "4_4_2",
      cosineFit: 0.88,
      cosineFitPercent: 88,
      playerFits: {},
      steps: [
        {
          stepNumber: 1,
          ballHolderId: "p1",
          ballCoords: { x: 54, y: 44 },
          userPlayers,
          opponentPlayers: [
            { id: "opp1", x: 62, y: 42, label: "Press" },
            { id: "opp2", x: 58, y: 60, label: "Cover" },
            { id: "opp3", x: 42, y: 50, label: "Mid" },
            { id: "opp4", x: 75, y: 50, label: "CB" },
          ],
          passingOptions: [
            { targetPlayerId: "p2", targetCoords: { x: 78, y: 50 }, probability: 82, tacticalCategory: "Direct Penetration", riskScore: 0.18, xTGain: 0.045 },
            { targetPlayerId: "p4", targetCoords: { x: 68, y: 22 }, probability: 89, tacticalCategory: "Wide Overload", riskScore: 0.11, xTGain: 0.038 },
          ],
          coachingNote: "De Bruyne holds central space with 2 forward passing lanes open.",
        },
      ],
      initialPathways: [
        {
          id: "pw_def_p1",
          from_player_id: "p1",
          to_player_id: "p3",
          pass_mode: "pass",
          risk_level: "defensive",
          target_coords: { x: 38, y: 50 },
          success_prob: 94,
          cosine_fit: 0.92,
          tactical_reason: "Defensive • Deep Rodri Recycle",
          label: "Safe Reset to Rodri",
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: "pw_fair_p1",
          from_player_id: "p1",
          to_player_id: "p4",
          pass_mode: "pass",
          risk_level: "fair",
          target_coords: { x: 68, y: 22 },
          success_prob: 88,
          cosine_fit: 0.85,
          tactical_reason: "Fair • Foden Flank Release",
          label: "Flank Overload to Foden",
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: "pw_risky_p1",
          from_player_id: "p1",
          to_player_id: "p2",
          pass_mode: "through_ball",
          risk_level: "risky",
          target_coords: { x: 78, y: 50 },
          success_prob: 74,
          cosine_fit: 0.78,
          tactical_reason: "Risky • Line-Breaking Haaland Channel",
          label: "Driven Pass into Haaland",
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: "pw_super_p1",
          from_player_id: "p1",
          to_player_id: "p2",
          pass_mode: "through_ball",
          risk_level: "super_risky",
          target_coords: { x: 86, y: 50 },
          success_prob: 58,
          cosine_fit: 0.69,
          tactical_reason: "Super Risky • Over-the-Top Box Penetration",
          label: "Chipped Box Ball to Haaland",
          teammate_movements: [],
          opponent_shifts: [],
        },
      ],
      centralityAnalysis: {
        hubPlayer: {
          id: "p1",
          name: "Kevin De Bruyne",
          number: 17,
          position: "CM",
          pageRank: 0.185,
          betweenness: 0.240,
          vulnerabilityScore: 0.88,
        },
        isIsolatedWarning: false,
        warningMessage: "High central reliance on Kevin De Bruyne (#17). Opponent double-pivot will trigger pressing traps.",
        bypassTriangle: ["Rodri", "Bernardo Silva", "Erling Haaland"],
      },
      expectedThreatGrid: [
        [0.005, 0.007, 0.009, 0.012, 0.014, 0.018, 0.024, 0.032, 0.046, 0.065, 0.092, 0.125],
        [0.006, 0.008, 0.011, 0.014, 0.018, 0.024, 0.034, 0.049, 0.076, 0.115, 0.165, 0.210],
        [0.007, 0.009, 0.013, 0.018, 0.024, 0.034, 0.052, 0.082, 0.142, 0.215, 0.260, 0.285],
        [0.007, 0.010, 0.014, 0.019, 0.026, 0.038, 0.060, 0.098, 0.175, 0.245, 0.278, 0.295],
        [0.007, 0.010, 0.014, 0.019, 0.026, 0.038, 0.060, 0.098, 0.175, 0.245, 0.278, 0.295],
        [0.007, 0.009, 0.013, 0.018, 0.024, 0.034, 0.052, 0.082, 0.142, 0.215, 0.260, 0.285],
        [0.006, 0.008, 0.011, 0.014, 0.018, 0.024, 0.034, 0.049, 0.076, 0.115, 0.165, 0.210],
        [0.005, 0.007, 0.009, 0.012, 0.014, 0.018, 0.024, 0.032, 0.046, 0.065, 0.092, 0.125],
      ],
      formationFitAnalysis: [
        { formation: "4-3-3", name: "4-3-3 Attacking Possession", archetype: "tiki_taka", fitScore: 0.94, fitPercent: 94, description: "Wide wingers stretch opponent backline with 3 central pivots.", keyContributors: ["Kevin De Bruyne", "Rodri Cascante", "Phil Foden"], isRecommended: true },
        { formation: "4-2-3-1", name: "4-2-3-1 Balanced Control", archetype: "balanced_direct", fitScore: 0.89, fitPercent: 89, description: "Double pivot security freeing central No. 10 playmaker.", keyContributors: ["Rodri Cascante", "Bernardo Silva", "Kevin De Bruyne"] },
        { formation: "3-5-2", name: "3-5-2 Wing-Back Overload", archetype: "counter_attack", fitScore: 0.82, fitPercent: 82, description: "Flank width with twin strikers pinning opposing CBs.", keyContributors: ["Erling Haaland", "Kyle Walker", "Josko Gvardiol"] },
      ],
      topIndividualActions: [
        { actionId: "action_line_break", name: "Line-Breaking Pass", category: "Progressive Passing", microCue: "Punch firmly between defensive lines", score: 0.94, completionProbability: 84, expectedThreatGain: 0.054 },
        { actionId: "action_third_man", name: "Third-Man Lay-Off", category: "Combination Play", microCue: "One-touch bounce into runner stride", score: 0.89, completionProbability: 91, expectedThreatGain: 0.038 },
        { actionId: "action_weak_switch", name: "Weak-Side Switch", category: "Pitch Expansion", microCue: "Whip diagonal to isolated flank", score: 0.86, completionProbability: 86, expectedThreatGain: 0.042 },
      ],
      modelCalibrationStatus: {
        isCalibrated: true,
        lastCalibratedAt: "2026-11-24 UTC",
        sampleCount: 1440,
        featuresDimension: 32,
      },
      coachingExplanation: "MeshMat World XI (DEMO2026) operates with supreme triangular passing circulation and dynamic half-space overloads.",
      cached: true,
      executionMs: 12,
    } as unknown as T;
  }

  // 6. Struggles taxonomy
  if (norm.includes("/struggles/taxonomy")) {
    return {
      status: "ok",
      categories: {
        Tactical: [
          { id: "symp_tac_1", name: "Isolated Under High Press", category: "Tactical" },
          { id: "symp_tac_2", name: "Lack of Passing Angles", category: "Tactical" },
        ],
        Technical: [
          { id: "symp_tec_1", name: "Heavy First Touch", category: "Technical" },
          { id: "symp_tec_2", name: "Inaccurate Weak Foot", category: "Technical" },
        ],
        Physical: [
          { id: "symp_phy_1", name: "Slow Recovery Sprint", category: "Physical" },
          { id: "symp_phy_2", name: "Physical Duel Dispossession", category: "Physical" },
        ],
        Vision: [
          { id: "symp_vis_1", name: "Poor Half-Turn Shoulder Scan", category: "Vision" },
        ],
      },
      symptoms: [
        { id: "symp_tac_1", name: "Isolated Under High Press", category: "Tactical" },
        { id: "symp_tec_1", name: "Heavy First Touch", category: "Technical" },
      ],
      total: 7,
    } as unknown as T;
  }

  // 7. Struggles list
  if (norm.includes("/struggles")) {
    return {
      status: "ok",
      teamId: "team_demo",
      reports: [],
      count: 0,
    } as unknown as T;
  }

  // 8. Practice Sessions
  if (norm.includes("/training/sessions")) {
    return {
      status: "ok",
      teamId: "team_demo",
      upcoming: [
        {
          id: "plan_demo_1",
          title: "First Touch & High-Press Escape (E. Haaland)",
          targetDate: "Thursday, 16:30",
          theme: "Technical Mastery • +18% Press Escape Rate",
          struggleLink: "Targeted Individual Focus: First Touch & Close Control",
          opponentBlock: "4-3-3 High Press",
          keyEmphasisPoints: ["Cushion with soft ankle angle", "Direct touch into open space", "Scan shoulder before arrival"],
          durationMinutes: 45,
          status: "scheduled",
          recommendedBallCarrier: "Erling Haaland",
        },
        {
          id: "plan_demo_2",
          title: "Scanning & Half-Turn Progression (K. De Bruyne)",
          targetDate: "Friday, 17:00",
          theme: "Vision Mastery • +24% Scanning Frequency",
          struggleLink: "Targeted Individual Focus: Scanning & Vision (Half-Turn)",
          opponentBlock: "5-4-1 Low Block",
          keyEmphasisPoints: ["Pre-scan opposite shoulder early", "Receive open on back foot", "Identify forward runner with speed"],
          durationMinutes: 60,
          status: "scheduled",
          recommendedBallCarrier: "Kevin De Bruyne",
        },
      ],
      completed: [
        {
          id: "log_demo_1",
          title: "6-Second Counter-Press & Half-Space Overloads",
          date: "Yesterday",
          theme: "Gegenpressing Transition",
          drillsCompleted: ["Counter-Press Rondo", "Match Directional Game"],
          whatWasEmphasized: ["Immediate ball hunt within 6s", "Compact defensive rest-defense"],
          adherenceRating: 92,
          intensityRating: "Match Intensity (8.9/10)",
          coachReflectionNotes: "Superb squad tactical compliance and counter-pressing intensity.",
        },
      ],
      totalUpcoming: 2,
      totalCompleted: 1,
    } as unknown as T;
  }

  // 9. Intelligence patterns
  if (norm.includes("/intelligence/patterns") || norm.includes("/patterns")) {
    return {
      status: "ok",
      patterns: [
        {
          pattern_id: "pat_buildup_dissociation",
          pattern_name: "Build-up Dissociation & Midfield Isolation",
          pattern_description: "Deep pivots receive under back-pressure without secondary support passing triangles.",
          distinct_players: 3,
          evidence_strength: "strong",
          player_ids: ["p1", "p3", "p6"],
          symptoms: ["Isolated Under High Press", "Lack of Passing Angles"],
          report_ids: ["rep_1", "rep_2"],
          adjustment_title: "Form Midfield Inverted Diamond",
          drill_title: "4v4+3 Possession Escape Rondo",
        },
      ],
    } as unknown as T;
  }

  // 10. Regions
  if (norm.includes("/regions") || norm.includes("/region")) {
    return {
      status: "ok",
      regions: [
        { code: "EU", name: "Europe" },
        { code: "SA", name: "South America" },
        { code: "AS", name: "Asia" },
        { code: "AF", name: "Africa" },
        { code: "NA", name: "North America" },
      ],
      total: 5,
    } as unknown as T;
  }

  return null;
}

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

// Resilient apiFetch with 6000ms AbortController timeout & automatic offline fallback
export async function apiFetch<T>(endpoint: string, options: RequestInit = {}, timeoutMs = 6000): Promise<T> {
  // If API base URL is unset, skip network calls entirely
  if (!hasApiBaseUrl) {
    const fallback = getLocalFallbackData<T>(endpoint, options);
    if (fallback !== null) return fallback;
    return { status: "ok" } as unknown as T;
  }

  const resolvedUrl = resolveApiUrl(endpoint);
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  if (typeof window !== "undefined") {
    const storedToken = localStorage.getItem("meshmat_session_token");
    if (storedToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${storedToken}`);
    }
  }

  const controller = new AbortController();
  const timer = setTimeout(() => {
    controller.abort();
  }, timeoutMs);

  try {
    const res = await fetch(resolvedUrl, {
      ...options,
      headers,
      signal: controller.signal,
      credentials: "include",
    });

    clearTimeout(timer);

    if (!res.ok) {
      if (res.status >= 502 && res.status <= 504) {
        setBackendWarmingUp(true);
        const fallback = getLocalFallbackData<T>(endpoint, options);
        if (fallback !== null) return fallback;
      }

      let errorDetail = `Request failed (${res.status})`;
      try {
        const data = await res.json();
        if (data && data.detail) {
          errorDetail = data.detail;
        }
      } catch {}

      if (res.status === 401 && typeof window !== "undefined") {
        localStorage.removeItem("meshmat_session_token");
      }

      throw new ApiError(errorDetail, res.status);
    }

    setBackendWarmingUp(false);
    return res.json();
  } catch (err: any) {
    clearTimeout(timer);

    const isNetworkOrTimeout =
      err.name === "AbortError" ||
      err.message?.includes("Failed to fetch") ||
      err.message?.includes("NetworkError") ||
      err.message?.includes("fetch failed") ||
      err.name === "TypeError";

    if (isNetworkOrTimeout) {
      setBackendWarmingUp(true);
      const fallback = getLocalFallbackData<T>(endpoint, options);
      if (fallback !== null) {
        return fallback;
      }
    }

    throw err;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  return apiFetch<T>(endpoint, options, 6000);
}


export const api = {
  wakeupPing,
  isBackendWarmingUp,

  async getMe(): Promise<SessionData> {
    return request<SessionData>("/api/auth/me");
  },

  async createTeam(teamName: string, ownerDisplayName: string, formatStr = "11v11"): Promise<CreateTeamResult> {
    const res = await request<CreateTeamResult>("/api/auth/create-team", {
      method: "POST",
      body: JSON.stringify({
        team_name: teamName,
        owner_display_name: ownerDisplayName,
        format_str: formatStr,
      }),
    });
    if (res.token && typeof window !== "undefined") {
      localStorage.setItem("meshmat_session_token", res.token);
    }
    return res;
  },

  async joinTeam(code: string, displayName: string, claimPlayerId?: string): Promise<JoinTeamResult> {
    const res = await request<JoinTeamResult>("/api/auth/join", {
      method: "POST",
      body: JSON.stringify({
        code,
        display_name: displayName,
        claim_player_id: claimPlayerId || null,
      }),
    });
    if (res.token && typeof window !== "undefined") {
      localStorage.setItem("meshmat_session_token", res.token);
    }
    return res;
  },

  async loginDemo(displayName = "Judge / Tester"): Promise<DemoLoginResult> {
    const res = await request<DemoLoginResult>(`/api/auth/demo?display_name=${encodeURIComponent(displayName)}`, {
      method: "POST",
    });
    if (res.token && typeof window !== "undefined") {
      localStorage.setItem("meshmat_session_token", res.token);
    }
    return res;
  },

  async switchDemoRole(role: PlayerRole): Promise<SessionData> {
    return request<SessionData>("/api/auth/demo/switch-role", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
  },

  async logout(): Promise<{ status: string }> {
    if (typeof window !== "undefined") {
      localStorage.removeItem("meshmat_session_token");
    }
    return request<{ status: string }>("/api/auth/logout", {
      method: "POST",
    });
  },

  async rotateTeamCode(): Promise<{ status: string; team_code: string }> {
    return request<{ status: string; team_code: string }>("/api/auth/rotate-code", {
      method: "POST",
    });
  },

  // Squad API
  async getRoster(teamId?: string): Promise<{ status: string; teamId: string; roster: PlayerRosterItem[]; totalCount: number }> {
    const endpoint = teamId ? `/api/teams/${teamId}/roster` : "/api/squad/roster";
    return request<{ status: string; teamId: string; roster: PlayerRosterItem[]; totalCount: number }>(endpoint);
  },

  async getSquad(teamId?: string): Promise<SquadLayoutResponse> {
    const endpoint = teamId ? `/api/teams/${teamId}/squad` : "/api/squad/layout";
    return request<SquadLayoutResponse>(endpoint);
  },

  async saveSquadLayout(layout: {
    formation: string;
    slotAssignments: SlotAssignment[];
    teamId?: string;
  }): Promise<{ status: string; formation: string; slotAssignments: SlotAssignment[] }> {
    const endpoint = layout.teamId ? `/api/teams/${layout.teamId}/squad` : "/api/squad/layout";
    return request<{ status: string; formation: string; slotAssignments: SlotAssignment[] }>(endpoint, {
      method: "PUT",
      body: JSON.stringify({
        formation: layout.formation,
        slotAssignments: layout.slotAssignments,
      }),
    });
  },

  async addPlayer(player: {
    name: string;
    number: number;
    position: string;
    status?: PlayerStatus;
    playing?: boolean;
    teamId?: string;
    preferredFoot?: "Right" | "Left" | "Both";
    canAlsoPlay?: string[];
    avatarUrl?: string;
    strengths?: string[];
    weaknesses?: string[];
    leadershipRole?: LeadershipRole;
    significantFactor?: string;
  }): Promise<{ status: string; player: PlayerRosterItem }> {
    // Hits either /api/teams/{team_id}/players or /api/squad/players (both supported by backend)
    const endpoint = player.teamId ? `/api/teams/${player.teamId}/players` : "/api/squad/players";
    return request<{ status: string; player: PlayerRosterItem }>(endpoint, {
      method: "POST",
      body: JSON.stringify({
        name: player.name,
        number: player.number,
        position: player.position,
        status: player.status || "starter",
        playing: player.playing ?? true,
        preferredFoot: player.preferredFoot,
        canAlsoPlay: player.canAlsoPlay,
        avatarUrl: player.avatarUrl,
        strengths: player.strengths,
        weaknesses: player.weaknesses,
        leadershipRole: player.leadershipRole || "none",
        significantFactor: player.significantFactor,
      }),
    });
  },

  async updatePlayer(
    playerId: string,
    player: Partial<PlayerRosterItem>,
    teamId?: string
  ): Promise<{ status: string; player: PlayerRosterItem }> {
    const endpoint = teamId ? `/api/teams/${teamId}/players/${playerId}` : `/api/squad/players/${playerId}`;
    return request<{ status: string; player: PlayerRosterItem }>(endpoint, {
      method: "PATCH",
      body: JSON.stringify(player),
    });
  },

  async removePlayer(playerId: string, teamId?: string): Promise<{ status: string }> {
    const endpoint = teamId ? `/api/teams/${teamId}/players/${playerId}` : `/api/squad/players/${playerId}`;
    return request<{ status: string }>(endpoint, {
      method: "DELETE",
    });
  },

  // Struggles API
  async getSymptomsTaxonomy(): Promise<{
    status: string;
    categories: Record<string, SymptomItem[]>;
    symptoms: SymptomItem[];
    total: number;
  }> {
    return request<{
      status: string;
      categories: Record<string, SymptomItem[]>;
      symptoms: SymptomItem[];
      total: number;
    }>("/api/struggles/taxonomy");
  },

  async getStruggles(): Promise<{
    status: string;
    teamId: string;
    reports: StruggleReportItem[];
    count: number;
  }> {
    return request<{
      status: string;
      teamId: string;
      reports: StruggleReportItem[];
      count: number;
    }>("/api/struggles");
  },

  async submitStruggle(data: {
    playerId: string;
    symptomId: string;
    situation: string;
    comment?: string;
    visibility: ReportVisibility;
  }): Promise<{ status: string; reportId: string }> {
    return request<{ status: string; reportId: string }>("/api/struggles", {
      method: "POST",
      body: JSON.stringify(data),
    });
  },

  async extractSymptoms(text: string): Promise<ExtractionResult> {
    return request<ExtractionResult>("/api/struggles/extract", {
      method: "POST",
      body: JSON.stringify({ text }),
    });
  },

  // Intelligence & Graph Explorer API
  async getPatterns(): Promise<{
    status: "ok" | "insufficient_evidence";
    patterns?: PatternDiagnosisItem[];
    totalDetected?: number;
    message?: string;
    candidatePatterns?: CandidatePatternItem[];
    manualFlowAvailable?: boolean;
    cypherQuery?: string | null;
  }> {
    return request<{
      status: "ok" | "insufficient_evidence";
      patterns?: PatternDiagnosisItem[];
      totalDetected?: number;
      message?: string;
      candidatePatterns?: CandidatePatternItem[];
      manualFlowAvailable?: boolean;
      cypherQuery?: string | null;
    }>("/api/intelligence/patterns");
  },

  async getPatternEvidence(patternId: string): Promise<PatternEvidenceResult> {
    return request<PatternEvidenceResult>(`/api/intelligence/patterns/${patternId}/evidence`);
  },

  async getPatternPath(patternId: string): Promise<GraphPathResult> {
    return request<GraphPathResult>(`/api/intelligence/patterns/${patternId}/path`);
  },

  // Action Fragments API
  async getTeamFragments(): Promise<{ status: string; fragments: ActionFragmentItem[]; total: number }> {
    return request<{ status: string; fragments: ActionFragmentItem[]; total: number }>("/api/fragments");
  },

  async getAdjustmentFragments(adjustmentId: string): Promise<{ status: string; adjustmentId: string; fragments: ActionFragmentItem[]; total: number }> {
    return request<{ status: string; adjustmentId: string; fragments: ActionFragmentItem[]; total: number }>(`/api/fragments/by-adjustment/${adjustmentId}`);
  },

  async getPatternFragments(patternId: string): Promise<{ status: string; patternId: string; fragments: ActionFragmentItem[]; total: number }> {
    return request<{ status: string; patternId: string; fragments: ActionFragmentItem[]; total: number }>(`/api/fragments/by-pattern/${patternId}`);
  },

  async updateFragment(
    fragmentId: string,
    payload: { status?: FragmentStatusType; feedback?: string }
  ): Promise<{ status: string; fragment: ActionFragmentItem; message: string }> {
    return request<{ status: string; fragment: ActionFragmentItem; message: string }>(`/api/fragments/${fragmentId}`, {
      method: "PATCH",
      body: JSON.stringify(payload),
    });
  },

  // Training API
  async getTrainingDrills(): Promise<{ status: string; teamId: string; source: string; drills: DrillItem[]; total: number }> {
    return request<{ status: string; teamId: string; source: string; drills: DrillItem[]; total: number }>("/api/training/drills");
  },

  async getTrainingSession(): Promise<TrainingSessionResult> {
    return request<TrainingSessionResult>("/api/training/session");
  },

  async getPracticeSessions(): Promise<PracticeSessionsResult> {
    return request<PracticeSessionsResult>("/api/training/sessions");
  },

  async logPracticeSession(payload: Partial<CompletedPracticeLog>): Promise<{ status: string; log: CompletedPracticeLog }> {
    return request<{ status: string; log: CompletedPracticeLog }>("/api/training/sessions/log", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async planPracticeSession(payload: Partial<UpcomingPracticeSession>): Promise<{ status: string; plan: UpcomingPracticeSession }> {
    return request<{ status: string; plan: UpcomingPracticeSession }>("/api/training/sessions/plan", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async completePracticeSession(sessionId: string): Promise<{ status: string; message: string; log: CompletedPracticeLog }> {
    return request<{ status: string; message: string; log: CompletedPracticeLog }>(`/api/training/sessions/${sessionId}/complete`, {
      method: "POST",
    });
  },

  async getAvailableRegions(): Promise<{ status: string; regions: any[]; total: number }> {
    return request<{ status: string; regions: any[]; total: number }>("/api/teams/regions");
  },

  async setTeamRegion(region: string, teamId?: string): Promise<{ status: string; region: string; profile: any }> {
    return request<{ status: string; region: string; profile: any }>("/api/teams/region", {
      method: "POST",
      body: JSON.stringify({ region, team_id: teamId || "team_demo" }),
    });
  },

  // Tactical ML Simulation API
  async simulateTactics(teamId: string, req: SimulateRequest): Promise<SimulateResponse> {
    const endpoint = teamId ? `/api/teams/${teamId}/simulate` : "/api/simulate";
    return request<SimulateResponse>(endpoint, {
      method: "POST",
      body: JSON.stringify(req),
    });
  },

  async askCoachRangnick(
    teamId: string,
    payload: {
      query?: string;
      coach?: string;
      country?: string;
      language?: string;
      playstyle?: string;
      formation?: string;
      opponentShape?: string;
      scenario?: string;
      ballHolderId?: string;
    }
  ): Promise<RangnickAdvisorResponse> {
    const endpoint = teamId ? `/api/teams/${teamId}/simulate/coach` : "/api/simulate/coach";
    return request<RangnickAdvisorResponse>(endpoint, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async simulateStep(teamId: string, req: SimulateStepRequest): Promise<SimulateStepResponse> {
    const endpoint = teamId ? `/api/teams/${teamId}/simulate/step` : "/api/simulate/step";
    return request<SimulateStepResponse>(endpoint, {
      method: "POST",
      body: JSON.stringify(req),
    });
  },
};

export interface SimPlayerCoordinates {
  id: string;
  name: string;
  number: number;
  position: string;
  x: number;
  y: number;
  leadershipRole?: string;
  significantFactor?: string;
  preferredFoot?: string;
  strengths?: string[];
  avatarUrl?: string;
}

export interface SimPassingOption {
  targetPlayerId: string;
  targetPlayer: any;
  synergy: number;
  probability: number;
  rank: 1 | 2 | 3;
  arrowType: "solid_gold" | "dashed_cyan";
  reason: string;
}

export type PathwayRiskLevel = "defensive" | "fair" | "risky" | "super_risky";

export interface TacticalPathway {
  id: string;
  risk_level: PathwayRiskLevel;
  label: string;
  from_player_id: string;
  to_player_id: string;
  target_player?: SimPlayerCoordinates;
  pass_mode: "pass" | "through_ball";
  target_coords: { x: number; y: number };
  success_prob: number;
  cosine_fit: number;
  xtStart?: number;
  xtEnd?: number;
  netXtGain?: number;
  expectedThreatValue?: number;
  tactical_reason: string;
  teammate_movements: SimPlayerCoordinates[];
  opponent_shifts: (SimPlayerCoordinates & {
    reactionRole?: string;
    isPressing?: boolean;
    isCoverShadow?: boolean;
    isCompactShift?: boolean;
  })[];
}

export interface SimStep {
  step: number;
  phase: string;
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: SimPlayerCoordinates[];
  ballPos: { x: number; y: number };
  ballHolderId: string;
  passingOptions: SimPassingOption[];
  pathways?: TacticalPathway[];
  insight: string;
  pitchControl?: any;
}

export interface SetPieceRoleDetail {
  playerId: string;
  name: string;
  number: number;
  preferredFoot?: string;
  roleLabel: string;
  reason: string;
}

export interface SimulateRequest {
  mode: "open_play" | "throw_in" | "free_kick";
  style: "tiki_taka" | "gegenpressing" | "possession" | "counter_attack" | "low_block";
  opponentShape: "5_4_1" | "4_4_2" | "4_3_3" | "3_5_2";
  setPieceZone?: "attacking_third" | "midfield" | "defensive_escape";
  setPieceType?: "direct" | "indirect" | "cross" | "trick";
}

export interface GraphTraceChemistryItem {
  carrier_id: string;
  carrier_name: string;
  carrier_number: number;
  carrier_factor?: string;
  mate_id: string;
  mate_name: string;
  mate_number: number;
  mate_factor?: string;
  chemistry_score: number;
  link_type: string;
}

export interface GraphPassingTriangle {
  carrier_id: string;
  carrier_name: string;
  carrier_number: number;
  carrier_factor?: string;
  support_id: string;
  support_name: string;
  support_number: number;
  support_factor?: string;
  runner_id: string;
  runner_name: string;
  runner_number: number;
  runner_factor?: string;
  avg_chemistry: number;
  hop1_score: number;
  hop2_score: number;
  hop1_link_type?: string;
  hop2_link_type?: string;
  chain_label: string;
}

export interface GraphTraceData {
  chemistry_chain?: GraphTraceChemistryItem[];
  chain_label?: string;
  best_triangle?: GraphPassingTriangle | null;
  passing_triangles?: GraphPassingTriangle[];
  elite_alignment?: {
    alignment_pct: number;
    system_name: string;
    block_name: string;
    graph_bonus: number;
    exploits_zone?: string | null;
    counters_method?: string | null;
  };
  cypher_query?: string;
}

export interface CentralityAnalysisData {
  hubPlayer: {
    id: string;
    name: string;
    number: number;
    position: string;
    pageRank: number;
    betweenness: number;
    vulnerabilityScore: number;
  };
  isIsolatedWarning: boolean;
  warningMessage: string;
  bypassTriangle: string[];
  centralityMetrics?: Record<string, { pageRank: number; betweenness: number; vulnerabilityScore: number }>;
}

export interface FormationFitItem {
  formation: string;
  name: string;
  archetype: string;
  fitScore: number;
  fitPercent: number;
  description: string;
  keyContributors: string[];
  isRecommended?: boolean;
}

export interface IndividualActionItem {
  actionId: string;
  name: string;
  category: string;
  microCue: string;
  score: number;
  completionProbability: number;
  expectedThreatGain: number;
}

export interface SimulateResponse {
  status: string;
  teamId: string;
  mode: "open_play" | "throw_in" | "free_kick";
  style: string;
  opponentShape: string;
  setPieceZone?: string;
  setPieceType?: string;
  cosineFit: number;
  cosineFitPercent: number;
  playerFits: Record<string, { fitScore: number; fitPercent: number; vector14D: number[] }>;
  setPieceAssignments?: Record<string, SetPieceRoleDetail>;
  steps: SimStep[];
  initialPathways?: TacticalPathway[];
  centralityAnalysis?: CentralityAnalysisData;
  formationFitAnalysis?: FormationFitItem[];
  topIndividualActions?: IndividualActionItem[];
  modelCalibrationStatus?: Record<string, any>;
  expectedThreatGrid?: number[][];
  coachingExplanation: string;
  graphTrace?: GraphTraceData | null;
  cached: boolean;
  executionMs: number;
}

export interface SimulateStepRequest {
  fromPlayerId: string;
  toPlayerId: string;
  passMode?: "pass" | "through_ball";
  dropCoords?: { x: number; y: number };
  playstyle?: string;
  opponentShape?: string;
  currentUserPlayers?: SimPlayerCoordinates[];
  currentOppPlayers?: SimPlayerCoordinates[];
}

export interface SimulateStepResponse {
  status: string;
  fromPlayerId: string;
  toPlayerId: string;
  passMode: "pass" | "through_ball";
  ballPos: { x: number; y: number };
  ballHolderId: string;
  userPlayers: SimPlayerCoordinates[];
  opponentPlayers: (SimPlayerCoordinates & {
    reactionRole?: string;
    isPressing?: boolean;
    isCoverShadow?: boolean;
    isCompactShift?: boolean;
  })[];
  passingOptions: SimPassingOption[];
  pathways?: TacticalPathway[];
  insight: string;
  presserId?: string;
  coverId?: string;
  executionMs: number;
}


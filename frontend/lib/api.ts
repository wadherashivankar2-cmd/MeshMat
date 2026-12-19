export type PlayerRole = "owner" | "coach" | "captain" | "vice_captain" | "player";
export type PlayerStatus = "starter" | "bench" | "reserve";
export type AvailabilityStatus = "playing" | "sub" | "out";
export type ReportVisibility = "private" | "leaders" | "team";
export type LeadershipRole = "none" | "captain" | "vice_captain";

export interface PlayerAvailabilityRecord {
  playerId: string;
  status: AvailabilityStatus;
  updatedAt: string;
}

export interface TeamAvailabilityResponse {
  status: string;
  teamId: string;
  availability: Record<string, PlayerAvailabilityRecord>;
  records: PlayerAvailabilityRecord[];
  counts: {
    playing: number;
    sub: number;
    out: number;
  };
}

export interface TeamInfo {
  id: string;
  name: string;
  code_hash?: string;
  is_demo: boolean;
  format?: "5v5" | "7v7" | "9v9" | "11v11";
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

export interface LoggedWeaknessItem {
  id: string;
  playerId: string;
  playerName: string;
  position: string;
  weaknessText: string;
  matchedDrillId: string;
  matchedDrillTitle: string;
  timestamp: string;
  status: "open" | "resolved";
}

export interface TeamChatMessage {
  id: string;
  teamId: string;
  senderName: string;
  senderRole: string;
  text: string;
  timestamp: string;
}

export interface WeeklyLogEntry {
  id: string;
  teamId: string;
  authorName: string;
  authorRole: string;
  weekLabel: string;
  sessionsCompleted: number;
  focusArea: string;
  availability: "Available" | "Limited" | "Unavailable";
  notes: string;
  timestamp: string;
}

export function parseApiOrigins(raw?: string): string[] {
  if (!raw || typeof raw !== "string") return [];
  const seen = new Set<string>();
  const out: string[] = [];
  for (const part of raw.split(",")) {
    const cleaned = part.trim().replace(/\/+$/, "");
    if (cleaned && !seen.has(cleaned)) {
      seen.add(cleaned);
      out.push(cleaned);
    }
  }
  return out;
}

export function getConfiguredApiOrigins(): string[] {
  if (typeof process === "undefined") return [];
  const multi = parseApiOrigins(process.env.NEXT_PUBLIC_API_URLS);
  if (multi.length > 0) return multi;
  const base = parseApiOrigins(process.env.NEXT_PUBLIC_API_BASE_URL);
  if (base.length > 0) return base;
  return parseApiOrigins(process.env.NEXT_PUBLIC_API_URL);
}

export const API_ORIGINS: string[] = getConfiguredApiOrigins();
export const hasApiBaseUrl = API_ORIGINS.length > 0;
export const API_BASE_URL = API_ORIGINS[0] ?? "";

export interface OriginHealthState {
  origin: string;
  ewmaLatencyMs: number;
  currentWeight: number;
  successCount: number;
  failureCount: number;
  consecutiveFailures: number;
  circuitOpenUntil: number;
  lastSuccessAt: number;
  lastFailureAt: number;
}

const CIRCUIT_BREAKER_COOLDOWN_MS = 30_000;
const DEFAULT_EWMA_LATENCY_MS = 120;
const _originHealthMap = new Map<string, OriginHealthState>();
const _inFlightGetRequests = new Map<string, Promise<unknown>>();

function getOrCreateOriginState(origin: string): OriginHealthState {
  let state = _originHealthMap.get(origin);
  if (!state) {
    state = {
      origin,
      ewmaLatencyMs: DEFAULT_EWMA_LATENCY_MS,
      currentWeight: 0,
      successCount: 0,
      failureCount: 0,
      consecutiveFailures: 0,
      circuitOpenUntil: 0,
      lastSuccessAt: 0,
      lastFailureAt: 0,
    };
    _originHealthMap.set(origin, state);
  }
  return state;
}

function getEffectiveOriginWeight(state: OriginHealthState): number {
  const latencyScore = 1000 / Math.max(40, state.ewmaLatencyMs);
  const penalty = state.consecutiveFailures > 0 ? 0.25 : 1;
  return Math.max(1, Math.round(latencyScore * penalty * 10));
}

/**
 * Selects ordered backend origins using smooth health-weighted round-robin.
 * Origins with an open 30s circuit breaker are moved to the back as last-resort fallbacks
 * only if all healthy nodes are exhausted.
 */
export function selectOrderedOrigins(origins: string[] = getConfiguredApiOrigins()): string[] {
  if (origins.length <= 1) return [...origins];
  const now = Date.now();
  const healthy: OriginHealthState[] = [];
  const circuitOpen: OriginHealthState[] = [];

  for (const origin of origins) {
    const state = getOrCreateOriginState(origin);
    if (now >= state.circuitOpenUntil) {
      healthy.push(state);
    } else {
      circuitOpen.push(state);
    }
  }

  let primary: OriginHealthState | null = null;
  if (healthy.length > 0) {
    let totalWeight = 0;
    for (const s of healthy) {
      const w = getEffectiveOriginWeight(s);
      s.currentWeight += w;
      totalWeight += w;
      if (!primary || s.currentWeight > primary.currentWeight) {
        primary = s;
      }
    }
    if (primary) {
      primary.currentWeight -= totalWeight;
    }
  }

  const remainingHealthy = healthy
    .filter((s) => s !== primary)
    .sort((a, b) => a.ewmaLatencyMs - b.ewmaLatencyMs);

  const sortedOpen = circuitOpen.sort((a, b) => a.circuitOpenUntil - b.circuitOpenUntil);
  const ordered = [
    ...(primary ? [primary] : []),
    ...remainingHealthy,
    ...sortedOpen,
  ];
  return ordered.map((s) => s.origin);
}

export function recordOriginSuccess(origin: string, latencyMs: number): void {
  if (!origin) return;
  const state = getOrCreateOriginState(origin);
  const clamped = Math.max(1, latencyMs);
  state.ewmaLatencyMs =
    state.successCount === 0
      ? clamped
      : Math.round(state.ewmaLatencyMs * 0.7 + clamped * 0.3);
  state.successCount += 1;
  state.consecutiveFailures = 0;
  state.circuitOpenUntil = 0;
  state.lastSuccessAt = Date.now();
}

export function recordOriginFailure(origin: string): void {
  if (!origin) return;
  const now = Date.now();
  const state = getOrCreateOriginState(origin);
  state.failureCount += 1;
  state.consecutiveFailures += 1;
  state.lastFailureAt = now;
  state.circuitOpenUntil = now + CIRCUIT_BREAKER_COOLDOWN_MS;
}

export function getOriginHealthSnapshot(): OriginHealthState[] {
  return getConfiguredApiOrigins().map((o) => ({ ...getOrCreateOriginState(o) }));
}

export function resetLoadBalancerState(): void {
  _originHealthMap.clear();
  _inFlightGetRequests.clear();
}

export function resolveApiUrl(endpoint: string, originOverride?: string): string {
  if (endpoint.startsWith("http://") || endpoint.startsWith("https://")) {
    return endpoint;
  }
  const base = (originOverride ?? API_BASE_URL).replace(/\/+$/, "");
  const path = endpoint.startsWith("/") ? endpoint : `/${endpoint}`;
  return base ? `${base}${path}` : path;
}

// Non-blocking wakeup ping to awaken sleeping free-tier backends (Render / Railway)
export function wakeupPing(): void {
  const origins = getConfiguredApiOrigins();
  if (origins.length === 0 || typeof window === "undefined") return;
  for (const origin of origins) {
    try {
      const url = resolveApiUrl("/healthz", origin);
      fetch(url, { method: "GET", mode: "cors", credentials: "omit" }).catch(() => {});
    } catch {}
  }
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

export const SLOW_REQUEST_THRESHOLD_MS = 3000;

interface ActiveRequestEntry {
  startedAt: number;
  slow: boolean;
  timer: ReturnType<typeof setTimeout>;
}

let _nextRequestId = 0;
let _slowRequestSince: number | null = null;
const _activeRequests = new Map<number, ActiveRequestEntry>();
const _slowListeners = new Set<(sinceMs: number | null) => void>();

function syncSlowRequestState(): void {
  let earliestSlowStart: number | null = null;
  _activeRequests.forEach((entry) => {
    if (entry.slow && (earliestSlowStart === null || entry.startedAt < earliestSlowStart)) {
      earliestSlowStart = entry.startedAt;
    }
  });
  if (_slowRequestSince !== earliestSlowStart) {
    _slowRequestSince = earliestSlowStart;
    _slowListeners.forEach((fn) => {
      try {
        fn(earliestSlowStart);
      } catch {}
    });
  }
}

function beginSlowRequestTracking(): number {
  const reqId = ++_nextRequestId;
  const startedAt = Date.now();
  const entry: ActiveRequestEntry = {
    startedAt,
    slow: false,
    timer: setTimeout(() => {
      const current = _activeRequests.get(reqId);
      if (current) {
        current.slow = true;
        syncSlowRequestState();
      }
    }, SLOW_REQUEST_THRESHOLD_MS),
  };
  _activeRequests.set(reqId, entry);
  return reqId;
}

function endSlowRequestTracking(reqId: number): void {
  const entry = _activeRequests.get(reqId);
  if (!entry) return;
  clearTimeout(entry.timer);
  _activeRequests.delete(reqId);
  syncSlowRequestState();
}

export function getSlowRequestSince(): number | null {
  return _slowRequestSince;
}

export function subscribeSlowRequest(fn: (sinceMs: number | null) => void): () => void {
  _slowListeners.add(fn);
  return () => _slowListeners.delete(fn);
}

export function useSlowRequestSince(): number | null {
  const [sinceMs, setSinceMs] = useReactState<number | null>(_slowRequestSince);
  useReactEffect(() => {
    setSinceMs(_slowRequestSince);
    return subscribeSlowRequest(setSinceMs);
  }, []);
  return sinceMs;
}

export function resetSlowRequestTracker(): void {
  _activeRequests.forEach((entry) => {
    clearTimeout(entry.timer);
  });
  _activeRequests.clear();
  syncSlowRequestState();
}

import { SAMPLE_NEUTRAL_XI } from "./neutral-squad";
import {
  getStoredSquad,
  generateTeamCode,
  generateRecoveryKey,
  saveStoredTeam,
  findStoredTeamByCode,
  getStoredSession,
  setStoredSession,
  clearStoredSession,
} from "./v2-store";
import { getOpponent11 } from "./opponent-shapes";
import { getFormatOpponents, getFormatSeedSquad } from "./simulate/format-engine";
import { normalizeMatchFormat } from "./formats";

function getLocalFallbackData<T>(endpoint: string, options: RequestInit = {}): T | null {
  const norm = endpoint.toLowerCase();

  // 1. Health checks
  if (norm.includes("/health")) {
    return { status: "ok", mode: "local_resilience", cold_start: true } as unknown as T;
  }

  // 2. Auth me / session
  if (norm.includes("/auth/me")) {
    if (typeof window === "undefined") return null as unknown as T;
    const storedSession = getStoredSession();
    if (storedSession && storedSession.team) {
      return storedSession as unknown as T;
    }
    if (!localStorage.getItem("meshmat_session_token")) {
      return null as unknown as T;
    }
    return {
      team: { id: "team_demo", name: "MeshMat Squad", code_hash: "DEMO", is_demo: true, created_at: new Date().toISOString() },
      member: { id: "member_demo", team_id: "team_demo", display_name: "Coach", role: "owner", created_at: new Date().toISOString() },
      token: "demo_local_token",
    } as unknown as T;
  }

  // 2b. Create Team (local storage generation)
  if (norm.includes("/auth/create-team")) {
    let body: any = {};
    try {
      if (options.body && typeof options.body === "string") {
        body = JSON.parse(options.body);
      }
    } catch {}
    const now = new Date().toISOString();
    const teamId = `team_${Date.now().toString(36)}`;
    const teamCode = generateTeamCode();
    const recoveryKey = generateRecoveryKey();
    const teamName = (body.team_name || "MeshMat Squad").trim();
    const ownerName = (body.owner_display_name || "Owner").trim();
    const formatStr = body.format_str || "11v11";
    const team = {
      id: teamId,
      name: teamName,
      code_hash: teamCode,
      is_demo: false,
      format: formatStr,
      created_at: now,
    };
    const member = {
      id: `member_${Date.now().toString(36)}`,
      team_id: teamId,
      display_name: ownerName,
      role: "owner" as PlayerRole,
      created_at: now,
    };
    const token = `local_${teamCode}_${Date.now().toString(36)}`;
    saveStoredTeam({
      team,
      team_code: teamCode,
      recovery_key: recoveryKey,
      owner_name: ownerName,
      format: formatStr,
    });
    setStoredSession({ team, member, token });
    if (typeof window !== "undefined") {
      localStorage.setItem("meshmat_session_token", token);
    }
    return {
      status: "ok",
      team,
      member,
      team_code: teamCode,
      recovery_key: recoveryKey,
      token,
    } as unknown as T;
  }

  // 2c. Join Team with Code (local lookup)
  if (norm.includes("/auth/join")) {
    let body: any = {};
    try {
      if (options.body && typeof options.body === "string") {
        body = JSON.parse(options.body);
      }
    } catch {}
    const code = (body.code || "").trim().toUpperCase();
    const displayName = (body.display_name || "Player").trim();
    const now = new Date().toISOString();

    const found = findStoredTeamByCode(code);
    if (found) {
      const member = {
        id: `member_${Date.now().toString(36)}`,
        team_id: found.team.id,
        display_name: displayName,
        role: "player" as PlayerRole,
        created_at: now,
      };
      const token = `local_${code}_${Date.now().toString(36)}`;
      setStoredSession({ team: found.team, member, token });
      if (typeof window !== "undefined") {
        localStorage.setItem("meshmat_session_token", token);
      }
      return {
        status: "ok",
        team: found.team,
        member,
        token,
      } as unknown as T;
    }

    if (code === "DEMO") {
      const team = { id: "team_demo", name: "MeshMat Squad", code_hash: "DEMO", is_demo: true, created_at: now };
      const member = { id: `member_${Date.now().toString(36)}`, team_id: "team_demo", display_name: displayName, role: "player" as PlayerRole, created_at: now };
      const token = "demo_local_token";
      setStoredSession({ team, member, token });
      if (typeof window !== "undefined") {
        localStorage.setItem("meshmat_session_token", token);
      }
      return { status: "ok", team, member, token } as unknown as T;
    }

    throw new ApiError("Code not found on this device", 404);
  }

  // 3. Demo login
  if (norm.includes("/auth/demo")) {
    const now = new Date().toISOString();
    const team = { id: "team_demo", name: "MeshMat Squad", code_hash: "DEMO", is_demo: true, created_at: now };
    const member = { id: "member_demo", team_id: "team_demo", display_name: "Coach", role: "owner" as PlayerRole, created_at: now };
    const token = "demo_local_token";
    setStoredSession({ team, member, token });
    if (typeof window !== "undefined") {
      localStorage.setItem("meshmat_session_token", token);
    }
    return {
      status: "ok",
      team,
      member,
      team_code: "DEMO",
      token,
      is_demo: true,
      role: "owner",
    } as unknown as T;
  }

  // 4. Squad / Roster / Players
  if (norm.includes("/players") && (options.method === "POST" || options.method === "PATCH")) {
    let body: any = {};
    try {
      if (options.body && typeof options.body === "string") {
        body = JSON.parse(options.body);
      }
    } catch {}
    const idMatch = endpoint.match(/\/players\/([^/?]+)/);
    const playerId = idMatch?.[1] || `ply_${Date.now().toString(36)}`;
    const player = {
      id: playerId,
      name: (body.name || "Player").trim(),
      number: Number(body.number) || 16,
      position: (body.position || "CM").trim().toUpperCase(),
      status: body.status || "bench",
      playing: body.playing !== undefined ? Boolean(body.playing) : true,
      reportCount: 0,
      preferredFoot: body.preferredFoot || "Right",
      canAlsoPlay: Array.isArray(body.canAlsoPlay) ? body.canAlsoPlay : [],
      avatarUrl: body.avatarUrl || undefined,
      strengths: Array.isArray(body.strengths) ? body.strengths : [],
      weaknesses: Array.isArray(body.weaknesses) ? body.weaknesses : [],
      leadershipRole: body.leadershipRole || "none",
      significantFactor: body.significantFactor || undefined,
    };
    return { status: "ok", player } as unknown as T;
  }

  if (norm.includes("/squad/roster") || norm.includes("/roster") || norm.includes("/squad/layout") || norm.includes("/squad")) {
    return {
      status: "ok",
      teamId: "team_demo",
      formation: "4-3-3",
      slotAssignments: [],
      roster: [],
      totalCount: 0,
    } as unknown as T;
  }

  if (norm.includes("/improve/weaknesses")) {
    return { status: "ok", weaknesses: [] } as unknown as T;
  }
  if (norm.includes("/chat")) {
    return { status: "ok", messages: [] } as unknown as T;
  }
  if (norm.includes("/weekly-logs")) {
    return { status: "ok", logs: [] } as unknown as T;
  }
  if (norm.includes("/availability")) {
    const teamMatch = endpoint.match(/\/teams\/([^/?]+)\/availability(?:\/([^/?]+))?/);
    const fallbackTeamId = decodeURIComponent(teamMatch?.[1] || "team_demo");
    const storageKey = `meshmat:availability:${fallbackTeamId}`;
    let storedMap: Record<string, PlayerAvailabilityRecord> = {};
    if (typeof window !== "undefined") {
      try {
        const raw = localStorage.getItem(storageKey);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (parsed && typeof parsed === "object") storedMap = parsed;
        }
      } catch {}
    }

    if (options.method === "PUT" && teamMatch?.[2]) {
      const playerId = decodeURIComponent(teamMatch[2]);
      let nextStatus: AvailabilityStatus = "playing";
      try {
        if (options.body && typeof options.body === "string") {
          const parsedBody = JSON.parse(options.body);
          if (
            parsedBody?.status === "playing" ||
            parsedBody?.status === "sub" ||
            parsedBody?.status === "out"
          ) {
            nextStatus = parsedBody.status;
          }
        }
      } catch {}
      const record: PlayerAvailabilityRecord = {
        playerId,
        status: nextStatus,
        updatedAt: new Date().toISOString(),
      };
      storedMap[playerId] = record;
      if (typeof window !== "undefined") {
        try {
          localStorage.setItem(storageKey, JSON.stringify(storedMap));
        } catch {}
      }
      return { status: "ok", teamId: fallbackTeamId, record } as unknown as T;
    }

    const records = Object.values(storedMap);
    const counts = { playing: 0, sub: 0, out: 0 };
    for (const r of records) {
      if (r.status in counts) counts[r.status] += 1;
    }
    return {
      status: "ok",
      teamId: fallbackTeamId,
      availability: storedMap,
      records,
      counts,
    } as unknown as T;
  }

  // 5. Simulation full run
  if (norm.includes("/simulate/simulate") || norm.includes("/api/simulate")) {
    const storedSquad = getStoredSquad();
    const activeFmt = normalizeMatchFormat(storedSquad?.format);
    const fmtSeed = getFormatSeedSquad(activeFmt);
    const sourcePlayers = (storedSquad && storedSquad.players.length > 0)
      ? storedSquad.players
      : fmtSeed.starters;

    const midIdx = Math.min(5, Math.max(0, Math.floor(sourcePlayers.length / 2)));
    const userPlayers = sourcePlayers.map((rawP, idx) => {
      const p = rawP as any;
      return {
        id: p.id,
        name: p.name,
        number: p.number,
        position: p.position,
        x: p.x ?? p.pitchX ?? 50,
        y: p.y ?? p.pitchY ?? 50,
        role: p.position,
        isBallHolder: idx === midIdx || p.id === "ply_06",
        tacticalRole: p.significantFactor || "Playmaker",
        significantFactor: p.significantFactor || "Anchor",
        leadershipRole: p.leadershipRole,
        avatarUrl: p.avatarUrl,
      };
    });

    const ballHolder = userPlayers.find((p) => p.isBallHolder) || userPlayers[0];
    const target1 = userPlayers[userPlayers.length - 1] || userPlayers[0];
    const target2 = userPlayers[Math.max(0, userPlayers.length - 2)] || userPlayers[0];

    let oppShape = "4_4_2";
    try {
      if (options.body && typeof options.body === "string") {
        const bodyParsed = JSON.parse(options.body);
        if (bodyParsed.opponentShape) oppShape = bodyParsed.opponentShape;
      }
    } catch {}

    const opponentPlayers =
      activeFmt === "11v11" ? getOpponent11(oppShape) : getFormatOpponents(activeFmt, oppShape);

    return {
      status: "ok",
      teamId: "team_demo",
      mode: "open_play",
      style: "tiki_taka",
      opponentShape: oppShape as any,
      cosineFit: 0.88,
      cosineFitPercent: 88,
      playerFits: {},
      steps: [
        {
          stepNumber: 1,
          ballHolderId: ballHolder.id,
          ballCoords: { x: ballHolder.x, y: ballHolder.y },
          userPlayers,
          opponentPlayers,
          passingOptions: [
            { targetPlayerId: target1.id, targetCoords: { x: target1.x, y: target1.y }, probability: 82, tacticalCategory: "Direct Penetration", riskScore: 0.18, xTGain: 0.045 },
            { targetPlayerId: target2.id, targetCoords: { x: target2.x, y: target2.y }, probability: 89, tacticalCategory: "Wide Overload", riskScore: 0.11, xTGain: 0.038 },
          ],
          coachingNote: `${ballHolder.name} orchestrates build-up with forward passing options active.`,
        },
      ],
      initialPathways: [
        {
          id: "pw_def_p1",
          from_player_id: ballHolder.id,
          to_player_id: userPlayers[2]?.id || target1.id,
          pass_mode: "pass",
          risk_level: "defensive",
          target_coords: { x: userPlayers[2]?.x || 25, y: userPlayers[2]?.y || 42 },
          success_prob: 94,
          cosine_fit: 0.92,
          tactical_reason: "Defensive • Safe Retention",
          label: `Safe Reset to ${userPlayers[2]?.name || "Defense"}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: "pw_fair_p1",
          from_player_id: ballHolder.id,
          to_player_id: target2.id,
          pass_mode: "pass",
          risk_level: "fair",
          target_coords: { x: target2.x, y: target2.y },
          success_prob: 88,
          cosine_fit: 0.85,
          tactical_reason: "Fair • Flank Release",
          label: `Flank Pass to ${target2.name}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: "pw_risky_p1",
          from_player_id: ballHolder.id,
          to_player_id: target1.id,
          pass_mode: "through_ball",
          risk_level: "risky",
          target_coords: { x: target1.x, y: target1.y },
          success_prob: 74,
          cosine_fit: 0.78,
          tactical_reason: `Risky • Line-Breaking ${target1.name} Channel`,
          label: `Driven Pass into ${target1.name}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
        {
          id: "pw_super_p1",
          from_player_id: ballHolder.id,
          to_player_id: target1.id,
          pass_mode: "through_ball",
          risk_level: "super_risky",
          target_coords: { x: 86, y: 50 },
          success_prob: 58,
          cosine_fit: 0.69,
          tactical_reason: "Super Risky • Over-the-Top Box Penetration",
          label: `Chipped Box Ball to ${target1.name}`,
          teammate_movements: [],
          opponent_shifts: [],
        },
      ],
      centralityAnalysis: {
        hubPlayer: {
          id: ballHolder.id,
          name: ballHolder.name,
          number: ballHolder.number,
          position: ballHolder.position,
          pageRank: 0.185,
          betweenness: 0.240,
          vulnerabilityScore: 0.88,
        },
        isIsolatedWarning: false,
        warningMessage: `High central reliance on ${ballHolder.name} (#${ballHolder.number}). Opponent double-pivot will trigger pressing traps.`,
        bypassTriangle: [
          userPlayers[2]?.name || "Center Back",
          userPlayers[6]?.name || "Playmaker",
          target1.name,
        ],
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
        { formation: "4-3-3", name: "4-3-3 Attacking Possession", archetype: "tiki_taka", fitScore: 0.94, fitPercent: 94, description: "Wide wingers stretch opponent backline with 3 central pivots.", keyContributors: ["Kiro", "Mika", "Juno"], isRecommended: true },
        { formation: "4-2-3-1", name: "4-2-3-1 Balanced Control", archetype: "balanced_direct", fitScore: 0.89, fitPercent: 89, description: "Double pivot security freeing central No. 10 playmaker.", keyContributors: ["Kiro", "Oro", "Mika"] },
        { formation: "3-5-2", name: "3-5-2 Wing-Back Overload", archetype: "counter_attack", fitScore: 0.82, fitPercent: 82, description: "Flank width with twin strikers pinning opposing CBs.", keyContributors: ["Bex", "Rin", "Vel"] },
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
      coachingExplanation: "Squad operates with supreme triangular passing circulation and dynamic half-space overloads.",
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

  // 8. Practice Sessions - starts empty
  if (norm.includes("/training/sessions")) {
    return {
      status: "ok",
      teamId: "team_demo",
      upcoming: [],
      completed: [],
      totalUpcoming: 0,
      totalCompleted: 0,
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

async function executeApiFetch<T>(
  endpoint: string,
  options: RequestInit = {},
  timeoutMs = 6000
): Promise<T> {
  const origins = getConfiguredApiOrigins();
  // If no API origins are configured and endpoint is relative, skip network calls
  const isAbsoluteEndpoint = endpoint.startsWith("http://") || endpoint.startsWith("https://");
  if (origins.length === 0 && !isAbsoluteEndpoint) {
    const fallback = getLocalFallbackData<T>(endpoint, options);
    if (fallback !== null) return fallback;
    return { status: "ok" } as unknown as T;
  }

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

  const candidateOrigins = isAbsoluteEndpoint ? [""] : selectOrderedOrigins(origins);
  let lastError: unknown = null;
  const slowTrackId = beginSlowRequestTracking();

  try {
    for (let i = 0; i < candidateOrigins.length; i++) {
      const origin = candidateOrigins[i];
      const resolvedUrl = isAbsoluteEndpoint ? endpoint : resolveApiUrl(endpoint, origin);
      const controller = new AbortController();
      const timer = setTimeout(() => {
        controller.abort();
      }, timeoutMs);
      const startedAt = typeof performance !== "undefined" ? performance.now() : Date.now();

      try {
        const res = await fetch(resolvedUrl, {
          ...options,
          headers,
          signal: options.signal ?? controller.signal,
          credentials: "include",
        });

        clearTimeout(timer);
        const elapsedMs = (typeof performance !== "undefined" ? performance.now() : Date.now()) - startedAt;

        if (!res.ok) {
          // Retry next origin on 5xx server/gateway errors
          if (res.status >= 500 && res.status <= 599) {
            recordOriginFailure(origin);
            lastError = new ApiError(`Server error (${res.status})`, res.status);
            if (i < candidateOrigins.length - 1) {
              continue;
            }
            setBackendWarmingUp(true);
            const fallback = getLocalFallbackData<T>(endpoint, options);
            if (fallback !== null) return fallback;
            throw lastError;
          }

          // 4xx means origin responded cleanly (do not trip circuit breaker)
          recordOriginSuccess(origin, elapsedMs);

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

        recordOriginSuccess(origin, elapsedMs);
        setBackendWarmingUp(false);
        return (await res.json()) as T;
      } catch (err: any) {
        clearTimeout(timer);

        const isNetworkOrTimeout =
          err?.name === "AbortError" ||
          err?.message?.includes("Failed to fetch") ||
          err?.message?.includes("NetworkError") ||
          err?.message?.includes("fetch failed") ||
          err?.name === "TypeError";

        if (isNetworkOrTimeout) {
          recordOriginFailure(origin);
          lastError = err;
          if (i < candidateOrigins.length - 1) {
            continue;
          }
          setBackendWarmingUp(true);
          const fallback = getLocalFallbackData<T>(endpoint, options);
          if (fallback !== null) {
            return fallback;
          }
        }

        throw err;
      }
    }

    throw lastError ?? new Error("All backend origins failed");
  } finally {
    endSlowRequestTracking(slowTrackId);
  }
}

// Resilient apiFetch with multi-origin failover, 30s circuit breaker, and in-flight GET coalescing
export async function apiFetch<T>(endpoint: string, options: RequestInit = {}, timeoutMs = 6000): Promise<T> {
  const method = (options.method || "GET").toUpperCase();
  const canCoalesce = method === "GET" && !options.signal && !options.body;

  if (!canCoalesce) {
    return executeApiFetch<T>(endpoint, options, timeoutMs);
  }

  const token =
    typeof window !== "undefined" ? localStorage.getItem("meshmat_session_token") || "" : "";
  const explicitAuth =
    options.headers instanceof Headers
      ? options.headers.get("Authorization") || ""
      : Array.isArray(options.headers)
        ? ""
        : ((options.headers as Record<string, string> | undefined)?.Authorization || "");
  const coalesceKey = `${method}:${endpoint}:${explicitAuth || token}`;

  const existing = _inFlightGetRequests.get(coalesceKey);
  if (existing) {
    return existing as Promise<T>;
  }

  const promise = executeApiFetch<T>(endpoint, options, timeoutMs).finally(() => {
    _inFlightGetRequests.delete(coalesceKey);
  });
  _inFlightGetRequests.set(coalesceKey, promise);
  return promise;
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
    clearStoredSession();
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
      body: JSON.stringify(teamId ? { region, team_id: teamId } : { region }),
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

  async getWeaknesses(): Promise<{ status: string; weaknesses: LoggedWeaknessItem[] }> {
    return request<{ status: string; weaknesses: LoggedWeaknessItem[] }>("/api/improve/weaknesses");
  },

  async logWeakness(payload: LoggedWeaknessItem): Promise<{ status: string; weakness: LoggedWeaknessItem }> {
    return request<{ status: string; weakness: LoggedWeaknessItem }>("/api/improve/weaknesses", {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async updateWeaknessStatus(id: string, status: "open" | "resolved"): Promise<{ status: string }> {
    return request<{ status: string }>(`/api/improve/weaknesses/${encodeURIComponent(id)}`, {
      method: "PATCH",
      body: JSON.stringify({ status }),
    });
  },

  async deleteWeakness(id: string): Promise<{ status: string }> {
    return request<{ status: string }>(`/api/improve/weaknesses/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
  },

  async getTeamChat(teamId: string): Promise<{ status: string; messages: TeamChatMessage[] }> {
    return request<{ status: string; messages: TeamChatMessage[] }>(`/api/teams/${encodeURIComponent(teamId)}/chat`);
  },

  async postTeamChat(
    teamId: string,
    payload: Omit<TeamChatMessage, "teamId">
  ): Promise<{ status: string; message: TeamChatMessage }> {
    return request<{ status: string; message: TeamChatMessage }>(`/api/teams/${encodeURIComponent(teamId)}/chat`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getTeamWeeklyLogs(teamId: string): Promise<{ status: string; logs: WeeklyLogEntry[] }> {
    return request<{ status: string; logs: WeeklyLogEntry[] }>(`/api/teams/${encodeURIComponent(teamId)}/weekly-logs`);
  },

  async postTeamWeeklyLog(
    teamId: string,
    payload: Omit<WeeklyLogEntry, "teamId">
  ): Promise<{ status: string; log: WeeklyLogEntry }> {
    return request<{ status: string; log: WeeklyLogEntry }>(`/api/teams/${encodeURIComponent(teamId)}/weekly-logs`, {
      method: "POST",
      body: JSON.stringify(payload),
    });
  },

  async getTeamAvailability(teamId: string): Promise<TeamAvailabilityResponse> {
    return request<TeamAvailabilityResponse>(
      `/api/teams/${encodeURIComponent(teamId)}/availability`,
      { cache: "no-store" }
    );
  },

  async setPlayerAvailability(
    teamId: string,
    playerId: string,
    status: AvailabilityStatus
  ): Promise<{ status: string; teamId: string; record: PlayerAvailabilityRecord }> {
    return request<{ status: string; teamId: string; record: PlayerAvailabilityRecord }>(
      `/api/teams/${encodeURIComponent(teamId)}/availability/${encodeURIComponent(playerId)}`,
      {
        method: "PUT",
        body: JSON.stringify({ status }),
      }
    );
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
  opponentShape: string;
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


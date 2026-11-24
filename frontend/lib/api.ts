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

class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.name = "ApiError";
    this.status = status;
  }
}

async function request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
  const headers = new Headers(options.headers || {});
  if (!headers.has("Content-Type") && options.body && typeof options.body === "string") {
    headers.set("Content-Type", "application/json");
  }

  // Dual auth resilience: attach token from localStorage if available
  if (typeof window !== "undefined") {
    const storedToken = localStorage.getItem("meshmat_session_token");
    if (storedToken && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${storedToken}`);
    }
  }

  const res = await fetch(endpoint, {
    ...options,
    headers,
    credentials: "include", // send cookies
  });

  if (!res.ok) {
    let errorDetail = `Request failed (${res.status})`;
    try {
      const data = await res.json();
      if (data && data.detail) {
        errorDetail = data.detail;
      }
    } catch {
      // ignore json parse error
    }

    // If 401 Unauthorized, purge stale token from storage
    if (res.status === 401 && typeof window !== "undefined") {
      localStorage.removeItem("meshmat_session_token");
    }

    throw new ApiError(errorDetail, res.status);
  }

  return res.json();
}

export const api = {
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
  async getRoster(): Promise<{ status: string; teamId: string; roster: PlayerRosterItem[]; totalCount: number }> {
    return request<{ status: string; teamId: string; roster: PlayerRosterItem[]; totalCount: number }>("/api/squad/roster");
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


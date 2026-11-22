export type PlayerRole = "owner" | "coach" | "captain" | "vice_captain" | "player";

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
    throw new ApiError(errorDetail, res.status);
  }

  return res.json();
}

export const api = {
  async getMe(): Promise<SessionData> {
    return request<SessionData>("/api/auth/me");
  },

  async createTeam(teamName: string, ownerDisplayName: string, formatStr = "11v11"): Promise<CreateTeamResult> {
    return request<CreateTeamResult>("/api/auth/create-team", {
      method: "POST",
      body: JSON.stringify({
        team_name: teamName,
        owner_display_name: ownerDisplayName,
        format_str: formatStr,
      }),
    });
  },

  async joinTeam(code: string, displayName: string, claimPlayerId?: string): Promise<JoinTeamResult> {
    return request<JoinTeamResult>("/api/auth/join", {
      method: "POST",
      body: JSON.stringify({
        code,
        display_name: displayName,
        claim_player_id: claimPlayerId || null,
      }),
    });
  },

  async loginDemo(displayName = "Judge / Tester"): Promise<DemoLoginResult> {
    return request<DemoLoginResult>(`/api/auth/demo?display_name=${encodeURIComponent(displayName)}`, {
      method: "POST",
    });
  },

  async switchDemoRole(role: PlayerRole): Promise<SessionData> {
    return request<SessionData>("/api/auth/demo/switch-role", {
      method: "POST",
      body: JSON.stringify({ role }),
    });
  },

  async logout(): Promise<{ status: string }> {
    return request<{ status: string }>("/api/auth/logout", {
      method: "POST",
    });
  },

  async rotateTeamCode(): Promise<{ status: string; team_code: string }> {
    return request<{ status: string; team_code: string }>("/api/auth/rotate-code", {
      method: "POST",
    });
  },
};

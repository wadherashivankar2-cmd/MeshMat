"use client";

import React, { createContext, useContext, useEffect, useRef, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { api, MemberInfo, PlayerRole, SessionData, TeamInfo } from "./api";
import { getFormatConfig, normalizeMatchFormat, type MatchFormat } from "./formats";
import {
  getStoredSession,
  setStoredSession,
  clearStoredSession,
  getStoredTeams,
  saveStoredTeam,
  setStoredSquad,
  clearStoredSquad,
  type LocalTeamRecord,
} from "./v2-store";

export type TokenDuration = "30d" | "2h";

export interface SessionTokenMeta {
  token: string;
  issuedAt: number;
  expiresAt: number;
  durationLabel: TokenDuration;
}

const TOKEN_META_STORAGE_KEY = "meshmat:session_token_meta";
export const INDEX_2H_STORAGE_KEY = "mm_index_2h";
export const INDEX_30D_STORAGE_KEY = "mm_index_30d";

const DURATION_MS: Record<TokenDuration, number> = {
  "30d": 30 * 24 * 60 * 60 * 1000,
  "2h": 2 * 60 * 60 * 1000,
};

function getBucketKey(tier: TokenDuration): string {
  return tier === "2h" ? INDEX_2H_STORAGE_KEY : INDEX_30D_STORAGE_KEY;
}

function inferTierFromToken(token?: string | null): TokenDuration | null {
  if (!token) return null;
  if (token.startsWith("mm_2h_")) return "2h";
  if (token.startsWith("mm_30d_")) return "30d";
  return null;
}

export function readWindowBucket(tier: TokenDuration, now = Date.now()): SessionTokenMeta[] {
  if (typeof window === "undefined") return [];
  const key = getBucketKey(tier);
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const active = parsed.filter(
      (item): item is SessionTokenMeta =>
        item &&
        typeof item.token === "string" &&
        typeof item.expiresAt === "number" &&
        item.durationLabel === tier &&
        item.expiresAt > now
    );
    if (active.length !== parsed.length) {
      localStorage.setItem(key, JSON.stringify(active));
    }
    return active;
  } catch {
    return [];
  }
}

export function writeWindowBucket(tier: TokenDuration, meta: SessionTokenMeta): void {
  if (typeof window === "undefined") return;
  const now = Date.now();
  const active = readWindowBucket(tier, now).filter((item) => item.token !== meta.token);
  if (meta.expiresAt > now) {
    active.push(meta);
  }
  try {
    localStorage.setItem(getBucketKey(tier), JSON.stringify(active));
  } catch {
    // ignore storage errors
  }
}

export function removeFromWindowBucket(tier: TokenDuration, token: string): void {
  if (typeof window === "undefined") return;
  const active = readWindowBucket(tier).filter((item) => item.token !== token);
  try {
    localStorage.setItem(getBucketKey(tier), JSON.stringify(active));
  } catch {
    // ignore storage errors
  }
}

export function resolveTokenFromPartitionedIndex(
  activeToken?: string | null,
  now = Date.now()
): SessionTokenMeta | null {
  const tier = inferTierFromToken(activeToken);
  if (tier && activeToken) {
    const bucket = readWindowBucket(tier, now);
    const match = bucket.find((item) => item.token === activeToken);
    if (match) return match;
  }
  return null;
}

export function generateSessionToken(duration: TokenDuration): SessionTokenMeta {
  let rand = "";
  if (typeof crypto !== "undefined" && typeof crypto.getRandomValues === "function") {
    const bytes = new Uint8Array(6);
    crypto.getRandomValues(bytes);
    rand = Array.from(bytes, (b) => b.toString(36).padStart(2, "0")).join("").slice(0, 10);
  } else {
    rand = Math.random().toString(36).slice(2, 12);
  }
  const issuedAt = Date.now();
  return {
    token: `mm_${duration}_${rand}`,
    issuedAt,
    expiresAt: issuedAt + DURATION_MS[duration],
    durationLabel: duration,
  };
}

export function getStoredTokenMeta(): SessionTokenMeta | null {
  if (typeof window === "undefined") return null;
  try {
    const activeToken = localStorage.getItem("meshmat_session_token");
    const indexed = resolveTokenFromPartitionedIndex(activeToken);
    if (indexed) {
      return indexed;
    }

    const raw = localStorage.getItem(TOKEN_META_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SessionTokenMeta>;
    if (
      typeof parsed.token !== "string" ||
      typeof parsed.expiresAt !== "number" ||
      (parsed.durationLabel !== "30d" && parsed.durationLabel !== "2h")
    ) {
      return null;
    }
    if (parsed.expiresAt <= Date.now()) {
      localStorage.removeItem(TOKEN_META_STORAGE_KEY);
      localStorage.removeItem("meshmat_session_token");
      removeFromWindowBucket(parsed.durationLabel, parsed.token);
      clearStoredSession();
      return null;
    }
    const meta = parsed as SessionTokenMeta;
    writeWindowBucket(meta.durationLabel, meta);
    return meta;
  } catch {
    return null;
  }
}

export function formatRemainingTtl(expiresAt: number): string {
  const diff = Math.max(0, expiresAt - Date.now());
  if (diff <= 0) return "Expired";
  const hours = diff / (60 * 60 * 1000);
  if (hours >= 24) {
    return `${Math.ceil(hours / 24)}d left`;
  }
  if (hours >= 1) {
    const h = Math.floor(hours);
    const m = Math.floor((diff % (60 * 60 * 1000)) / 60000);
    return m > 0 ? `${h}h ${m}m left` : `${h}h left`;
  }
  return `${Math.max(1, Math.ceil(diff / 60000))}m left`;
}

interface AuthContextType {
  session: SessionData | null;
  tokenMeta: SessionTokenMeta | null;
  teams: LocalTeamRecord[];
  loading: boolean;
  hydrated: boolean;
  error: string | null;
  createTeam: (
    teamName: string,
    ownerDisplayName: string,
    duration?: TokenDuration,
    format?: MatchFormat
  ) => Promise<{ team_code: string; recovery_key: string }>;
  joinTeam: (code: string, displayName: string) => Promise<void>;
  loginDemo: (displayName?: string) => Promise<void>;
  activateTokenSession: (duration: TokenDuration, teamId?: string) => Promise<void>;
  switchActiveTeam: (teamId: string) => Promise<void>;
  switchDemoRole: (role: PlayerRole) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const pathname = usePathname();
  const handledJoinRef = useRef<string | null>(null);
  const [session, setSession] = useState<SessionData | null>(null);
  const [tokenMeta, setTokenMeta] = useState<SessionTokenMeta | null>(null);
  const [teams, setTeams] = useState<LocalTeamRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const syncTeamsList = () => {
    setTeams(getStoredTeams());
  };

  const persistTokenMeta = (meta: SessionTokenMeta | null) => {
    const prevToken = tokenMeta?.token;
    const prevTier = tokenMeta?.durationLabel;
    setTokenMeta(meta);
    if (typeof window === "undefined") return;
    try {
      if (meta) {
        localStorage.setItem(TOKEN_META_STORAGE_KEY, JSON.stringify(meta));
        localStorage.setItem("meshmat_session_token", meta.token);
        writeWindowBucket(meta.durationLabel, meta);
      } else {
        localStorage.removeItem(TOKEN_META_STORAGE_KEY);
        if (prevToken && prevTier) {
          removeFromWindowBucket(prevTier, prevToken);
        }
      }
    } catch {
      // ignore storage errors
    }
  };

  const refreshSession = async () => {
    try {
      syncTeamsList();
      const hadRawMeta =
        typeof window !== "undefined" ? localStorage.getItem(TOKEN_META_STORAGE_KEY) : null;
      const validMeta = getStoredTokenMeta();
      if (hadRawMeta && !validMeta) {
        // Token expired and was automatically cleared
        setSession(null);
        setTokenMeta(null);
        setError(null);
        return;
      }
      setTokenMeta(validMeta);

      const data = await api.getMe();
      if (data && data.team) {
        setSession(data);
        setStoredSession({
          team: data.team,
          member: data.member,
          token: data.token || (typeof window !== "undefined" ? localStorage.getItem("meshmat_session_token") || "" : ""),
        });
        if (!data.team.is_demo) {
          saveStoredTeam({
            team: data.team,
            team_code: data.team.code_hash || "",
            recovery_key: "",
            owner_name: data.member?.display_name || "Owner",
            format: normalizeMatchFormat(data.team.format),
          });
        }
        syncTeamsList();
      } else {
        const local = getStoredSession();
        if (local && local.team) {
          setSession({ team: local.team, member: local.member, token: local.token });
        } else {
          setSession(null);
        }
      }
      setError(null);
    } catch {
      const local = getStoredSession();
      if (local && local.team) {
        setSession({ team: local.team, member: local.member, token: local.token });
      } else {
        setSession(null);
      }
    } finally {
      syncTeamsList();
      setLoading(false);
      setHydrated(true);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  // Auto-join deep-link: /?join=CODE or /squad?join=CODE
  useEffect(() => {
    if (!hydrated || typeof window === "undefined") return;
    if (pathname !== "/" && pathname !== "/squad") return;

    const params = new URLSearchParams(window.location.search);
    const rawJoin = params.get("join")?.trim().toUpperCase();
    if (!rawJoin || rawJoin.length < 3) return;
    if (handledJoinRef.current === rawJoin) return;
    handledJoinRef.current = rawJoin;

    let cancelled = false;
    const runDeepLinkJoin = async () => {
      try {
        await joinTeam(rawJoin, "Player");
      } catch {
        const allTeams = getStoredTeams();
        const localMatch = allTeams.find(
          (t) =>
            (t.team_code || t.team.code_hash || "").trim().toUpperCase() === rawJoin
        );
        if (localMatch) {
          await switchActiveTeam(localMatch.team.id);
          if (!getStoredTokenMeta()) {
            persistTokenMeta(generateSessionToken("30d"));
          }
        } else {
          const nowIso = new Date().toISOString();
          const meta = generateSessionToken("30d");
          const teamId = `team_${rawJoin.toLowerCase()}`;
          const nextTeam: TeamInfo = {
            id: teamId,
            name: `Squad ${rawJoin}`,
            code_hash: rawJoin,
            is_demo: false,
            created_at: nowIso,
          };
          const nextMember: MemberInfo = {
            id: `member_${rawJoin.toLowerCase()}`,
            team_id: teamId,
            display_name: "Player",
            role: "player",
            created_at: nowIso,
          };
          saveStoredTeam({
            team: nextTeam,
            team_code: rawJoin,
            recovery_key: "",
            owner_name: "Player",
            format: "11v11",
            formation: "4-3-3",
            updatedAt: nowIso,
          });
          setStoredSession({
            team: nextTeam,
            member: nextMember,
            token: meta.token,
          });
          persistTokenMeta(meta);
          syncTeamsList();
          setSession({ team: nextTeam, member: nextMember, token: meta.token });
        }
      }
      if (cancelled) return;
      if (pathname === "/") {
        router.replace("/squad");
      } else {
        window.history.replaceState({}, "", "/squad");
      }
    };

    void runDeepLinkJoin();
    return () => {
      cancelled = true;
    };
  }, [hydrated, pathname, router]);

  const createTeam = async (
    teamName: string,
    ownerDisplayName: string,
    duration: TokenDuration = "30d",
    format: MatchFormat = "11v11"
  ) => {
    setError(null);
    const normalizedFormat = normalizeMatchFormat(format);
    const fmtConfig = getFormatConfig(normalizedFormat);
    const defaultFormation = fmtConfig.formations[0];
    try {
      const res = await api.createTeam(teamName, ownerDisplayName, normalizedFormat);
      const teamWithFormat: TeamInfo = {
        ...res.team,
        format: normalizeMatchFormat(res.team?.format || normalizedFormat),
      };
      const nextSession: SessionData = {
        team: teamWithFormat,
        member: res.member,
        token: res.token,
      };
      saveStoredTeam({
        team: teamWithFormat,
        team_code: res.team_code,
        recovery_key: res.recovery_key,
        owner_name: ownerDisplayName,
        format: normalizedFormat,
        formation: defaultFormation.id,
        players: [],
        roster: [],
        updatedAt: new Date().toISOString(),
      });
      setStoredSquad({
        format: normalizedFormat,
        formationId: defaultFormation.id,
        formationName: defaultFormation.name,
        players: [],
        roster: [],
      });
      setStoredSession({
        team: teamWithFormat,
        member: res.member,
        token: res.token,
      });
      syncTeamsList();
      setSession(nextSession);
      const now = Date.now();
      persistTokenMeta({
        token: res.token,
        issuedAt: now,
        expiresAt: now + DURATION_MS[duration],
        durationLabel: duration,
      });
      return {
        team_code: res.team_code,
        recovery_key: res.recovery_key,
      };
    } catch (err: any) {
      const msg = err.message || "Failed to create team";
      setError(msg);
      throw new Error(msg);
    }
  };

  const joinTeam = async (code: string, displayName: string) => {
    setError(null);
    try {
      const res = await api.joinTeam(code, displayName);
      const resolvedTeam: TeamInfo = res.team ?? {
        id: res.member.team_id,
        name: "Joined Squad",
        code_hash: code.trim().toUpperCase(),
        is_demo: false,
        format: "11v11",
        created_at: res.member.created_at,
      };
      const resolvedFormat = normalizeMatchFormat(resolvedTeam.format);
      const nextSession: SessionData = {
        team: { ...resolvedTeam, format: resolvedFormat },
        member: res.member,
        token: res.token,
      };
      if (!resolvedTeam.is_demo) {
        saveStoredTeam({
          team: { ...resolvedTeam, format: resolvedFormat },
          team_code: code.trim().toUpperCase(),
          recovery_key: "",
          owner_name: displayName,
          format: resolvedFormat,
          updatedAt: new Date().toISOString(),
        });
      }
      setStoredSession({
        team: { ...resolvedTeam, format: resolvedFormat },
        member: res.member,
        token: res.token,
      });
      syncTeamsList();
      setSession(nextSession);
      const now = Date.now();
      persistTokenMeta({
        token: res.token,
        issuedAt: now,
        expiresAt: now + DURATION_MS["30d"],
        durationLabel: "30d",
      });
    } catch (err: any) {
      const msg = err.message || "Failed to join team";
      setError(msg);
      throw new Error(msg);
    }
  };

  const loginDemo = async (displayName?: string) => {
    setError(null);
    try {
      const res = await api.loginDemo(displayName);
      const nextSession: SessionData = {
        team: res.team,
        member: res.member,
        token: res.token,
      };
      setStoredSession({
        team: res.team,
        member: res.member,
        token: res.token,
      });
      setSession(nextSession);
    } catch (err: any) {
      const msg = err.message || "Failed to join demo team";
      setError(msg);
      throw new Error(msg);
    }
  };

  const activateTokenSession = async (duration: TokenDuration, teamId?: string) => {
    setError(null);
    if (!teamId) {
      throw new Error("Please select or create a team for your session.");
    }
    const meta = generateSessionToken(duration);
    const allTeams = getStoredTeams();
    const targetTeam = allTeams.find((t) => t.team.id === teamId);

    if (targetTeam) {
      const nowIso = new Date().toISOString();
      const nextMember: MemberInfo = {
        id: session?.member?.id || `member_${targetTeam.team.id}`,
        team_id: targetTeam.team.id,
        display_name: targetTeam.owner_name || session?.member?.display_name || "Owner",
        role: "owner",
        created_at: nowIso,
      };
      const nextSession: SessionData = {
        team: targetTeam.team,
        member: nextMember,
        token: meta.token,
      };
      const targetFmt = normalizeMatchFormat(targetTeam.format || targetTeam.team.format);
      const targetFmtCfg = getFormatConfig(targetFmt);
      const defaultFormation = targetFmtCfg.formations[0];
      if (Array.isArray(targetTeam.players) || Array.isArray(targetTeam.roster)) {
        setStoredSquad({
          format: targetFmt,
          formationId: targetTeam.formation || defaultFormation.id,
          formationName: targetTeam.formation || defaultFormation.name,
          captainId: targetTeam.captainId ?? null,
          viceCaptainId: targetTeam.viceCaptainId ?? null,
          players: targetTeam.players || [],
          roster: targetTeam.roster || [],
        });
      } else {
        setStoredSquad({
          format: targetFmt,
          formationId: defaultFormation.id,
          formationName: defaultFormation.name,
          players: [],
          roster: [],
        });
      }
      setStoredSession({
        team: targetTeam.team,
        member: nextMember,
        token: meta.token,
      });
      setSession(nextSession);
      persistTokenMeta(meta);
      syncTeamsList();
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent("meshmat:team-switched", { detail: { teamId: targetTeam.team.id } }));
      }
      return;
    }

    const storedSession = getStoredSession();
    const existing =
      session?.team?.id === teamId
        ? session
        : storedSession?.team?.id === teamId
          ? storedSession
          : null;

    if (existing && existing.team) {
      const nextSession: SessionData = {
        team: existing.team,
        member: existing.member,
        token: meta.token,
      };
      setStoredSession({
        team: existing.team,
        member: existing.member,
        token: meta.token,
      });
      setSession(nextSession);
      persistTokenMeta(meta);
      return;
    }

    if (teamId === "team_demo") {
      const res = await api.loginDemo("Demo Coach");
      const nextSession: SessionData = {
        team: res.team,
        member: res.member,
        token: meta.token,
      };
      setStoredSession({
        team: res.team,
        member: res.member,
        token: meta.token,
      });
      setSession(nextSession);
      persistTokenMeta(meta);
      return;
    }

    throw new Error("Selected team not found.");
  };

  const switchActiveTeam = async (teamId: string) => {
    const allTeams = getStoredTeams();
    const target = allTeams.find((t) => t.team.id === teamId);
    if (!target) return;

    const nowIso = new Date().toISOString();
    const token =
      tokenMeta?.token ||
      (typeof window !== "undefined" ? localStorage.getItem("meshmat_session_token") : null) ||
      `local_${target.team_code || target.team.id}`;

    const nextMember: MemberInfo = {
      id: session?.member?.id || `member_${target.team.id}`,
      team_id: target.team.id,
      display_name: target.owner_name || session?.member?.display_name || "Owner",
      role: "owner",
      created_at: nowIso,
    };

    const nextSession: SessionData = {
      team: target.team,
      member: nextMember,
      token,
    };

    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("meshmat_session_token", token);
      } catch { }
    }

    setStoredSession({
      team: target.team,
      member: nextMember,
      token,
    });

    // Restore team's squad layout into active v2 store
    const targetFmt = normalizeMatchFormat(target.format || target.team.format);
    const targetDefaultForm = getFormatConfig(targetFmt).formations[0];
    if (Array.isArray(target.players) || Array.isArray(target.roster)) {
      setStoredSquad({
        format: targetFmt,
        formationId: target.formation || targetDefaultForm.id,
        formationName: target.formation || targetDefaultForm.name,
        captainId: target.captainId ?? null,
        viceCaptainId: target.viceCaptainId ?? null,
        players: target.players || [],
        roster: target.roster || [],
      });
    } else {
      setStoredSquad({
        format: targetFmt,
        formationId: targetDefaultForm.id,
        formationName: targetDefaultForm.name,
        players: [],
        roster: [],
      });
    }

    setSession(nextSession);
    syncTeamsList();
    if (typeof window !== "undefined") {
      window.dispatchEvent(new CustomEvent("meshmat:team-switched", { detail: { teamId: target.team.id } }));
    }
  };

  const switchDemoRole = async (role: PlayerRole) => {
    try {
      const res = await api.switchDemoRole(role);
      setSession(res);
    } catch (err: any) {
      const msg = err.message || "Failed to switch role";
      setError(msg);
      throw new Error(msg);
    }
  };

  const logout = async () => {
    try {
      await api.logout();
    } catch {
      // ignore
    } finally {
      clearStoredSession();
      persistTokenMeta(null);
      setSession(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        tokenMeta,
        teams,
        loading,
        hydrated,
        error,
        createTeam,
        joinTeam,
        loginDemo,
        activateTokenSession,
        switchActiveTeam,
        switchDemoRole,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}

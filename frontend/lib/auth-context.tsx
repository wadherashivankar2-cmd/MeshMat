"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { api, MemberInfo, PlayerRole, SessionData, TeamInfo } from "./api";
import { getStoredSession, setStoredSession, clearStoredSession } from "./v2-store";

export type TokenDuration = "30d" | "2h";

export interface SessionTokenMeta {
  token: string;
  issuedAt: number;
  expiresAt: number;
  durationLabel: TokenDuration;
}

const TOKEN_META_STORAGE_KEY = "meshmat:session_token_meta";
const DURATION_MS: Record<TokenDuration, number> = {
  "30d": 30 * 24 * 60 * 60 * 1000,
  "2h": 2 * 60 * 60 * 1000,
};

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
      clearStoredSession();
      return null;
    }
    return parsed as SessionTokenMeta;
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
  loading: boolean;
  hydrated: boolean;
  error: string | null;
  createTeam: (teamName: string, ownerDisplayName: string) => Promise<{ team_code: string; recovery_key: string }>;
  joinTeam: (code: string, displayName: string) => Promise<void>;
  loginDemo: (displayName?: string) => Promise<void>;
  activateTokenSession: (duration: TokenDuration) => Promise<void>;
  switchDemoRole: (role: PlayerRole) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [tokenMeta, setTokenMeta] = useState<SessionTokenMeta | null>(null);
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const persistTokenMeta = (meta: SessionTokenMeta | null) => {
    setTokenMeta(meta);
    if (typeof window === "undefined") return;
    try {
      if (meta) {
        localStorage.setItem(TOKEN_META_STORAGE_KEY, JSON.stringify(meta));
        localStorage.setItem("meshmat_session_token", meta.token);
      } else {
        localStorage.removeItem(TOKEN_META_STORAGE_KEY);
      }
    } catch {
      // ignore storage errors
    }
  };

  const refreshSession = async () => {
    try {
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
      setLoading(false);
      setHydrated(true);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  const createTeam = async (teamName: string, ownerDisplayName: string) => {
    setError(null);
    try {
      const res = await api.createTeam(teamName, ownerDisplayName);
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

  const activateTokenSession = async (duration: TokenDuration) => {
    setError(null);
    const meta = generateSessionToken(duration);
    const existing = session?.team ? session : getStoredSession();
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
        loading,
        hydrated,
        error,
        createTeam,
        joinTeam,
        loginDemo,
        activateTokenSession,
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

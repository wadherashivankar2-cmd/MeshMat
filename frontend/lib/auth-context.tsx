"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { api, MemberInfo, PlayerRole, SessionData, TeamInfo } from "./api";
import { getStoredSession, setStoredSession, clearStoredSession } from "./v2-store";

interface AuthContextType {
  session: SessionData | null;
  loading: boolean;
  hydrated: boolean;
  error: string | null;
  createTeam: (teamName: string, ownerDisplayName: string) => Promise<{ team_code: string; recovery_key: string }>;
  joinTeam: (code: string, displayName: string) => Promise<void>;
  loginDemo: (displayName?: string) => Promise<void>;
  switchDemoRole: (role: PlayerRole) => Promise<void>;
  logout: () => Promise<void>;
  refreshSession: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [session, setSession] = useState<SessionData | null>(null);
  const [loading, setLoading] = useState(true);
  const [hydrated, setHydrated] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refreshSession = async () => {
    try {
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
      setSession(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
        hydrated,
        error,
        createTeam,
        joinTeam,
        loginDemo,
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

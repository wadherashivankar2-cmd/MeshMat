"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import { api, MemberInfo, PlayerRole, SessionData, TeamInfo } from "./api";

interface AuthContextType {
  session: SessionData | null;
  loading: boolean;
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
  const [error, setError] = useState<string | null>(null);

  const refreshSession = async () => {
    try {
      const data = await api.getMe();
      setSession(data);
      setError(null);
    } catch {
      setSession(null);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    refreshSession();
  }, []);

  const createTeam = async (teamName: string, ownerDisplayName: string) => {
    setError(null);
    try {
      const res = await api.createTeam(teamName, ownerDisplayName);
      setSession({
        team: res.team,
        member: res.member,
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
      setSession({
        team: res.team,
        member: res.member,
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
      setSession({
        team: res.team,
        member: res.member,
      });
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
      setSession(null);
    }
  };

  return (
    <AuthContext.Provider
      value={{
        session,
        loading,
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

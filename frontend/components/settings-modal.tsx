"use client";

import React, { useState, useEffect, useRef } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, formatRemainingTtl } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { CountrySelector } from "@/components/country-selector";
import { LanguageSelector } from "@/components/language-selector";
import { Theme } from "@/components/theme-switcher";
import { Credits } from "@/components/credits";
import { readV2Store, setStoredTheme, clearStoredSquad, deleteStoredTeam, resetAllAppData } from "@/lib/v2-store";
import { Button } from "@/components/ui/button";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { useAnimatedPresence } from "@/lib/use-animated-presence";
import {
  X,
  Settings,
  Globe,
  MapPin,
  Palette,
  Sliders,
  Info,
  Moon,
  Sun,
  Zap,
  LogOut,
  Users,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function SettingsModal({ isOpen, onClose }: SettingsModalProps) {
  const router = useRouter();
  const { session, tokenMeta, teams, createTeam, switchActiveTeam, logout, refreshSession } = useAuth();
  const {
    language,
    setLanguage,
    region,
    setRegion,
    tacticalSensitivity,
    setTacticalSensitivity,
    setActiveTeamId,
    t,
  } = useAppStore();
  const [showNewTeamForm, setShowNewTeamForm] = useState(false);
  const [newTeamName, setNewTeamName] = useState("");
  const [newOwnerName, setNewOwnerName] = useState("Coach");
  const [teamBusy, setTeamBusy] = useState(false);
  const [teamError, setTeamError] = useState<string | null>(null);

  const [currentTheme, setCurrentTheme] = useState<Theme>("dark");
  const modalRef = useRef<HTMLDivElement>(null);
  const { rendered, isExiting } = useAnimatedPresence(isOpen, 150);
  useDialogFocusTrap(isOpen, modalRef, onClose);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const v2 = readV2Store();
    const saved = v2.theme || (localStorage.getItem("meshmat_theme") as Theme) || "dark";
    if (["dark", "light", "vibrant"].includes(saved)) {
      setCurrentTheme(saved as Theme);
    }
  }, [isOpen]);

  // Keyboard shortcut: Escape to close
  useEffect(() => {
    if (!isOpen) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  const handleThemeChange = (newTheme: Theme) => {
    setCurrentTheme(newTheme);
    if (typeof window !== "undefined") {
      setStoredTheme(newTheme);
      localStorage.setItem("meshmat_theme", newTheme);
      document.documentElement.setAttribute("data-theme", newTheme);
      window.dispatchEvent(new Event("meshmat:theme_changed"));
    }
  };

  if (!rendered) return null;

  const getSensitivityLabel = (val: number) => {
    if (val < 45) return t["settings.sensitivityConservative"] || "Conservative Shield";
    if (val < 70) return t["settings.sensitivityBalanced"] || "Balanced Positional";
    if (val < 85) return t["settings.sensitivityHigh"] || "High-Intensity Press";
    return t["settings.sensitivityUltra"] || "Ultra Gegenpress";
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-[70] flex items-center justify-center p-4 sm:p-6 bg-black/75 backdrop-blur-md cursor-pointer",
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      )}
      onClick={onClose}
    >
      <div
        ref={modalRef}
        role="dialog"
        aria-modal="true"
        aria-label={t["settings.title"] || "Settings & About"}
        tabIndex={-1}
        className={cn(
          "relative w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-modal bg-surface border border-border shadow-2xl backdrop-blur-2xl p-5 sm:p-6 space-y-6 text-foreground cursor-default focus:outline-none",
          isExiting ? "animate-modal-out" : "animate-modal-in"
        )}
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between pb-4 border-b border-border">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-inner bg-primary-subtle text-primary border border-primary/40 flex items-center justify-center shadow-sm">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-xl font-black tracking-tight text-foreground">
                {t["settings.title"] || "Settings & About"}
              </h2>
              <p className="text-sm text-muted">
                Platform calibration & controls
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-white/[0.08] transition-colors shrink-0"
            aria-label="Close settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Territory & Localization */}
        <div className="space-y-4">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Globe className="w-4 h-4 text-primary" />
            <span>{t["settings.language"] || "Region & Language"}</span>
          </h3>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-sm font-bold text-foreground">{t["settings.country"] || "Selected Country"}</label>
              <CountrySelector
                value={region}
                onChange={(newReg) => setRegion(newReg)}
                label=""
              />
            </div>

            <div className="space-y-1.5">
              <label className="text-sm font-bold text-foreground">{t["settings.language"] || "Interface Language"}</label>
              <LanguageSelector
                value={language}
                onChange={(newLang) => setLanguage(newLang)}
                label=""
              />
            </div>
          </div>
        </div>

        {/* Visual Theme Mode */}
        <div className="space-y-3 pt-2 border-t border-border">
          <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
            <Palette className="w-4 h-4 text-accent" />
            <span>{t["settings.theme"] || "Theme Tokens"}</span>
          </h3>

          <div className="grid grid-cols-3 gap-3">
            <button
              type="button"
              onClick={() => handleThemeChange("dark")}
              className={cn(
                "p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all duration-200 select-none",
                currentTheme === "dark"
                  ? "bg-slate-900 border-primary ring-2 ring-primary/30 shadow-lg text-primary font-bold"
                  : "bg-surface-2 border-white/10 text-muted hover:text-foreground hover:border-white/20"
              )}
            >
              <div className="flex items-center justify-between">
                <Moon className="w-4 h-4" />
                <span className="w-2.5 h-2.5 rounded-full bg-slate-950 border border-white/20" />
              </div>
              <div>
                <div className="text-xs font-black">{t["settings.themeDark"] || "Dark"}</div>
                <div className="text-xs text-muted">Deep Pitch</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleThemeChange("light")}
              className={cn(
                "p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all duration-200 select-none",
                currentTheme === "light"
                  ? "bg-slate-100 border-emerald-600 ring-2 ring-emerald-600/30 shadow-lg text-emerald-700 font-bold"
                  : "bg-surface-2 border-white/10 text-muted hover:text-foreground hover:border-white/20"
              )}
            >
              <div className="flex items-center justify-between">
                <Sun className="w-4 h-4" />
                <span className="w-2.5 h-2.5 rounded-full bg-white border border-slate-300" />
              </div>
              <div>
                <div className="text-xs font-black">{t["settings.themeLight"] || "Light"}</div>
                <div className="text-xs text-muted">Clean Day</div>
              </div>
            </button>

            <button
              type="button"
              onClick={() => handleThemeChange("vibrant")}
              className={cn(
                "p-3 rounded-2xl border text-left flex flex-col gap-2 transition-all duration-200 select-none",
                currentTheme === "vibrant"
                  ? "bg-[#06291e] border-[#00E599] ring-2 ring-[#00E599]/30 shadow-lg text-[#00E599] font-bold"
                  : "bg-surface-2 border-white/10 text-muted hover:text-foreground hover:border-white/20"
              )}
            >
              <div className="flex items-center justify-between">
                <Zap className="w-4 h-4" />
                <span className="w-2.5 h-2.5 rounded-full bg-[#00E599] border border-white/30" />
              </div>
              <div>
                <div className="text-xs font-black">{t["settings.themeVibrant"] || "Vibrant"}</div>
                <div className="text-xs text-muted">Neon Emerald</div>
              </div>
            </button>
          </div>
        </div>

        {/* Tactical Simulation Sensitivity */}
        <div className="space-y-3 pt-2 border-t border-border">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-foreground flex items-center gap-1.5">
              <Sliders className="w-4 h-4 text-warn" />
              <span>{t["settings.sensitivity"] || "Tactical Sensitivity"}</span>
            </h3>
            <span className="text-sm font-mono font-black text-warn">
              {tacticalSensitivity}% ({getSensitivityLabel(tacticalSensitivity)})
            </span>
          </div>

          <div className="space-y-2">
            <input
              type="range"
              aria-label={t["settings.sensitivity"] || "Tactical Sensitivity"}
              min="25"
              max="100"
              step="5"
              value={tacticalSensitivity}
              onChange={(e) => setTacticalSensitivity(Number(e.target.value))}
              className="w-full h-2 bg-surface-2 rounded-lg appearance-none cursor-pointer accent-primary"
            />
            <div className="flex justify-between text-xs font-mono text-muted">
              <span>25% Shield</span>
              <span>50% Balanced</span>
              <span>75% High Press</span>
              <span>100% Ultra Gegenpress</span>
            </div>
          </div>
        </div>

        {/* Section 3b: Team Management */}
        <div
          data-testid="settings-team-management"
          className="space-y-3 pt-3 border-t border-white/10"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
              <Users className="w-3.5 h-3.5 text-primary" />
              <span>Team Management</span>
            </h3>
            <button
              type="button"
              data-testid="settings-new-team-btn"
              disabled={teamBusy}
              onClick={() => {
                setTeamError(null);
                setShowNewTeamForm((prev) => !prev);
              }}
              className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-primary/15 hover:bg-primary/25 text-primary border border-primary/30 text-sm font-bold uppercase tracking-wider transition-colors cursor-pointer"
            >
              <Plus className="w-3 h-3" />
              <span>New Team</span>
            </button>
          </div>

          {(() => {
            const realTeams = teams.filter((rec) => !rec.team.is_demo);
            if (
              session?.team &&
              !session.team.is_demo &&
              !realTeams.some((rec) => rec.team.id === session.team!.id)
            ) {
              realTeams.unshift({
                team: session.team,
                team_code: "",
                recovery_key: "",
                owner_name: session.member?.display_name || "Owner",
                format: "11v11",
                players: [],
                roster: [],
                formation: "4-3-3",
                updatedAt: new Date().toISOString(),
              });
            }
            const currentId = session?.team && !session.team.is_demo ? session.team.id : "";

            return realTeams.length > 0 ? (
              <div className="space-y-1.5">
                <label
                  htmlFor="settings-team-select"
                  className="text-sm text-muted block"
                >
                  Existing Teams
                </label>
                <select
                  id="settings-team-select"
                  data-testid="settings-team-select"
                  aria-label="Switch existing team"
                  value={currentId}
                  disabled={teamBusy}
                  onChange={async (e) => {
                    const nextId = e.target.value;
                    if (!nextId) return;
                    setTeamBusy(true);
                    setTeamError(null);
                    try {
                      await switchActiveTeam(nextId);
                      setActiveTeamId(nextId);
                      onClose();
                      router.push("/squad");
                    } catch (err) {
                      setTeamError(err instanceof Error ? err.message : "Could not switch team.");
                    } finally {
                      setTeamBusy(false);
                    }
                  }}
                  className="w-full px-3 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                >
                  {!currentId && <option value="">Select a saved team...</option>}
                  {realTeams.map((rec) => (
                    <option key={rec.team.id} value={rec.team.id}>
                      {rec.team.name}
                      {rec.team_code ? ` (${rec.team_code})` : ""}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <p className="text-sm text-muted">
                No saved custom teams yet. Create a team to switch between squads.
              </p>
            );
          })()}

          {showNewTeamForm && (
            <form
              data-testid="settings-new-team-form"
              onSubmit={async (e) => {
                e.preventDefault();
                const trimmedName = newTeamName.trim();
                const trimmedOwner = newOwnerName.trim() || "Coach";
                if (!trimmedName) {
                  setTeamError("Enter a team name.");
                  return;
                }
                setTeamBusy(true);
                setTeamError(null);
                try {
                  clearStoredSquad();
                  await createTeam(trimmedName, trimmedOwner);
                  setNewTeamName("");
                  setShowNewTeamForm(false);
                  onClose();
                  router.push("/squad");
                } catch (err) {
                  setTeamError(err instanceof Error ? err.message : "Failed to create team.");
                } finally {
                  setTeamBusy(false);
                }
              }}
              className="p-3 rounded-xl bg-surface-2 border border-border space-y-2.5"
            >
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Team name"
                  data-testid="settings-new-team-name"
                  placeholder="Team name (e.g. Northside FC)"
                  value={newTeamName}
                  onChange={(e) => setNewTeamName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-1 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
                <input
                  type="text"
                  aria-label="Your display name"
                  data-testid="settings-new-team-owner"
                  placeholder="Your display name"
                  value={newOwnerName}
                  onChange={(e) => setNewOwnerName(e.target.value)}
                  className="w-full px-3 py-2 rounded-lg bg-surface-1 border border-border text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-primary/50"
                />
              </div>
              <div className="flex items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setShowNewTeamForm(false)}
                >
                  Cancel
                </Button>
                <Button
                  type="submit"
                  variant="primary"
                  size="sm"
                  disabled={teamBusy}
                  data-testid="settings-new-team-submit"
                >
                  {teamBusy ? "Creating..." : "Create & Switch"}
                </Button>
              </div>
            </form>
          )}

          {teamError && (
            <p className="text-sm text-red-400" role="alert">
              {teamError}
            </p>
          )}
        </div>

        {/* Section 4: About Platform & Social Links */}
        <div className="space-y-3 pt-3 border-t border-white/10">
          <h3 className="text-xs font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Info className="w-3.5 h-3.5 text-cyan-400" />
            <span>{t["settings.about"] || "About MeshMat"}</span>
          </h3>

          <div className="p-4 rounded-2xl bg-surface-2 border border-white/10 space-y-3 text-sm leading-relaxed text-muted">
            <p>
              <strong className="text-foreground">MeshMat</strong> Tactical intelligence engine.
            </p>
            {tokenMeta && (
              <div
                data-testid="settings-token-info"
                className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-border/60 text-xs font-mono"
              >
                <span className="text-muted">
                  Session Token ({tokenMeta.durationLabel})
                </span>
                <span className="text-primary font-bold">
                  {formatRemainingTtl(tokenMeta.expiresAt)}
                </span>
              </div>
            )}
          </div>
        </div>

        {/* Section 5: Data and credits (compact) */}
        <Credits variant="compact" />

        {/* Section 6: Danger Zone (Hold 2.5s to confirm destructive actions) */}
        <div
          data-testid="settings-danger-zone"
          className="space-y-3 pt-3 border-t border-red-500/30"
        >
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-red-600 dark:text-red-400">
              Danger Zone
            </h3>
            <span className="text-sm text-muted">Hold 2.5s to confirm</span>
          </div>
          <div className="flex flex-wrap items-center gap-2.5">
            {session?.team && !session.team.is_demo && (
              <HoldToConfirmButton
                data-testid="settings-delete-team-btn"
                label="Delete Team"
                holdingLabel="Hold 2.5s..."
                durationMs={2500}
                onConfirm={async () => {
                  const doomedId = session.team!.id;
                  await logout();
                  deleteStoredTeam(doomedId);
                  await refreshSession();
                  onClose();
                  router.push("/");
                }}
                className="flex-1 min-w-[160px]"
              />
            )}
            <HoldToConfirmButton
              data-testid="settings-reset-data-btn"
              label="Reset App Data"
              holdingLabel="Hold 2.5s..."
              durationMs={2500}
              onConfirm={async () => {
                await logout();
                resetAllAppData();
                await refreshSession();
                onClose();
                router.push("/");
              }}
              className="flex-1 min-w-[160px]"
            />
          </div>
        </div>

        {/* Footer Action */}
        <div className="pt-2 flex items-center justify-between gap-3">
          {session?.team ? (
            <Button
              variant="outline"
              size="md"
              data-testid="settings-leave-team-btn"
              onClick={async () => {
                const prevSession = session;
                const prevStoreRaw = typeof window !== "undefined" ? localStorage.getItem("meshmat:v2:store") : null;
                const prevToken = typeof window !== "undefined" ? localStorage.getItem("meshmat_session_token") : null;
                const prevPath = typeof window !== "undefined" ? `${window.location.pathname}${window.location.search}` : "/squad";
                await logout();
                if (typeof window !== "undefined") {
                  window.dispatchEvent(
                    new CustomEvent("meshmat:team-left", {
                      detail: {
                        teamName: prevSession.team.name,
                        prevSession,
                        prevStoreRaw,
                        prevToken,
                        prevPath,
                      },
                    })
                  );
                }
                onClose();
                router.push("/");
              }}
              className="min-h-[44px] px-4 font-semibold text-sm rounded-control border-bad/40 text-bad hover:bg-bad/10 hover:border-bad gap-1.5 touch-manipulation"
            >
              <LogOut className="w-4 h-4" />
              <span>Leave Team</span>
            </Button>
          ) : (
            <div />
          )}
          <Button variant="primary" size="md" onClick={onClose} className="px-6 font-bold text-sm rounded-control">
            {t["btn.done"] || t.btnDone || "Done"}
          </Button>
        </div>

        {/* Legal Links */}
        <div className="pt-2 border-t border-border flex flex-wrap items-center justify-center gap-x-4 gap-y-1">
          <Link
            href="/privacy"
            onClick={onClose}
            className="min-h-[44px] px-2 inline-flex items-center text-sm text-muted hover:text-foreground underline-offset-2 hover:underline transition-colors touch-manipulation"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            onClick={onClose}
            className="min-h-[44px] px-2 inline-flex items-center text-sm text-muted hover:text-foreground underline-offset-2 hover:underline transition-colors touch-manipulation"
          >
            Terms
          </Link>
          <Link
            href="/cookies"
            onClick={onClose}
            className="min-h-[44px] px-2 inline-flex items-center text-sm text-muted hover:text-foreground underline-offset-2 hover:underline transition-colors touch-manipulation"
          >
            Cookies
          </Link>
        </div>
      </div>
    </div>
  );
}

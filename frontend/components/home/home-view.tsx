"use client";

import React, { useState, useEffect, useRef } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth, type TokenDuration } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";

const CreateTeamModal = dynamic(
  () => import("@/components/modals/create-team-modal").then((m) => m.CreateTeamModal),
  { ssr: false }
);
const JoinTeamModal = dynamic(
  () => import("@/components/modals/join-team-modal").then((m) => m.JoinTeamModal),
  { ssr: false }
);
const TokenTeamPickerModal = dynamic(
  () => import("@/components/modals/token-team-picker-modal").then((m) => m.TokenTeamPickerModal),
  { ssr: false }
);
const ClickMomentum = dynamic(
  () => import("@/components/fx/click-momentum").then((m) => m.ClickMomentum),
  { ssr: true }
);
const LiquidCursorReveal = dynamic(
  () => import("@/components/fx/liquid-cursor-reveal").then((m) => m.LiquidCursorReveal),
  { ssr: false }
);
import { HeroFootball } from "@/components/home/HeroFootball";
import { HeroPhotoPanel } from "@/components/home/HeroPhotoPanel";
import type { KeepyUppyBurstRequest } from "@/components/home/KeepyUppyOverlay";

const KeepyUppyOverlay = dynamic(
  () => import("@/components/home/KeepyUppyOverlay").then((m) => m.KeepyUppyOverlay),
  { ssr: false }
);
import { Play, Users, KeyRound, Clock } from "lucide-react";
import { motion } from "framer-motion";
import { TacticalLoader } from "@/components/tactical-loader";
import { api } from "@/lib/api";
import { SAMPLE_NEUTRAL_XI, SAMPLE_BENCH_RESERVES } from "@/lib/neutral-squad";
import { setStoredSquad, getStoredSquad, normalizePlayer } from "@/lib/v2-store";
import { getFormatConfig, normalizeMatchFormat } from "@/lib/formats";
import { triggerBlueprintReveal } from "@/components/fx/blueprint-reveal";
import { triggerKickTransition } from "@/components/ui/football-kick-transition";
import { isTeamEntryTransitionActive } from "@/components/TeamEntryFootballTransition";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.05,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 10 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.22,
      ease: [0.22, 1, 0.36, 1],
    },
  },
};

export function HomeView({ explicitHome = false }: { explicitHome?: boolean }) {
  const router = useRouter();
  const { session, tokenMeta, hydrated, loginDemo, joinTeam } = useAuth();
  const hasActiveTokenSession = Boolean(
    hydrated &&
      tokenMeta &&
      tokenMeta.expiresAt > Date.now() &&
      session?.team
  );
  const { region, setActiveTeamId, t } = useAppStore();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [createModalMounted, setCreateModalMounted] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [joinModalMounted, setJoinModalMounted] = useState(false);
  const [tokenPickerDuration, setTokenPickerDuration] = useState<TokenDuration | null>(null);
  const [tokenPickerMounted, setTokenPickerMounted] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(false);

  useEffect(() => {
    if (createModalOpen) setCreateModalMounted(true);
  }, [createModalOpen]);
  useEffect(() => {
    if (joinModalOpen) setJoinModalMounted(true);
  }, [joinModalOpen]);
  useEffect(() => {
    if (tokenPickerDuration !== null) setTokenPickerMounted(true);
  }, [tokenPickerDuration]);

  const brandLogoRef = useRef<HTMLButtonElement>(null);
  const [keepyUppyBurst, setKeepyUppyBurst] = useState<KeepyUppyBurstRequest | null>(null);

  // Zeigarnik loop: show unfilled pitch slot progress when a team exists with open positions
  const [pitchProgress, setPitchProgress] = useState<{ filled: number; total: number } | null>(null);
  useEffect(() => {
    if (!hydrated || !session?.team) {
      setPitchProgress(null);
      return;
    }
    const storedSquad = getStoredSquad();
    const fmt = normalizeMatchFormat(session.team.format || storedSquad?.format);
    const total = getFormatConfig(fmt).playerCount;
    const filled = Math.min(
      total,
      storedSquad?.players?.filter((p) => Boolean(p?.id && p?.name))?.length ?? 0
    );
    setPitchProgress(filled < total ? { filled, total } : null);
  }, [hydrated, session?.team]);

  // Inline Join with Code state
  const [joinCode, setJoinCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [codeError, setCodeError] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);

  // Auto-redirect logged-in users with an active 30-Day or 2-Hour token + team directly to /squad
  const [redirecting, setRedirecting] = useState(false);
  useEffect(() => {
    if (
      explicitHome ||
      !hasActiveTokenSession ||
      createModalOpen ||
      joinModalOpen ||
      Boolean(tokenPickerDuration) ||
      isTeamEntryTransitionActive()
    ) {
      return;
    }
    if (typeof window !== "undefined") {
      const params = new URLSearchParams(window.location.search);
      if (params.get("home") === "1") return;
    }
    setRedirecting(true);
    router.replace("/squad");
  }, [explicitHome, hasActiveTokenSession, createModalOpen, joinModalOpen, tokenPickerDuration, router]);

  // Non-blocking wakeup ping for cold-start backends
  useEffect(() => {
    api.wakeupPing();
  }, []);

  if (redirecting) {
    return <TacticalLoader isLoading={true} mode="fullscreen" delayMs={0} label="Entering Squad..." />;
  }

  const seedDemoSquadIfNeeded = () => {
    setActiveTeamId("team_demo");
    const allSeeds = [...SAMPLE_NEUTRAL_XI, ...SAMPLE_BENCH_RESERVES];
    const normalizedStarters = SAMPLE_NEUTRAL_XI.map((p, idx) =>
      normalizePlayer(
        {
          ...p,
          x: p.pitchX ?? 50,
          y: p.pitchY ?? 50,
        },
        idx
      )
    );
    const normalizedRoster = allSeeds.map((p, idx) => normalizePlayer(p, idx));
    setStoredSquad({
      format: "11v11",
      formationId: "4-3-3",
      formationName: "4-3-3 Attack",
      captainId: "ply_04",
      viceCaptainId: "ply_03",
      players: normalizedStarters,
      roster: normalizedRoster,
    });
    if (typeof window !== "undefined") {
      try {
        localStorage.setItem("meshmat:squad-roster:team_demo", JSON.stringify(allSeeds));
        localStorage.removeItem("meshmat:squad-layout:team_demo");
        localStorage.removeItem(`meshmat:squad-layout:team_demo_${region}`);
      } catch { }
    }
  };

  // One-click Launch Demo XI flow (replaces roster with exact 13 seed players: 11 starters + 2 bench)
  const handleLaunchDemoXI = async () => {
    setFullscreenLoading(true);
    try {
      await loginDemo("Demo Coach");
      seedDemoSquadIfNeeded();
      setFullscreenLoading(false);
      triggerBlueprintReveal();
      triggerKickTransition("/squad", router.push);
    } catch {
      setFullscreenLoading(false);
    }
  };

  // Open explicit team selection modal for 30d or 2h token (no silent assignment)
  const handleTokenSession = (duration: TokenDuration) => {
    setTokenPickerDuration(duration);
  };

  // Launch keepy-uppy footballs from the MeshMat brand logo
  const handleBrandLogoClick = () => {
    const el = brandLogoRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    setKeepyUppyBurst((prev) => ({
      x: rect.left + rect.width / 2,
      y: rect.top + rect.height / 2,
      tick: (prev?.tick ?? 0) + 1,
    }));
  };

  // Inline Join with Code submit
  const handleInlineJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (!code) {
      setCodeError("Enter your 4–8 character invite code");
      setShakeTick((t) => t + 1);
      return;
    }
    if (code.length < 4 || !/^[A-Z0-9-]+$/.test(code)) {
      setCodeError("Code not found — check the 4–8 character invite code");
      setShakeTick((t) => t + 1);
      return;
    }
    setJoinLoading(true);
    setCodeError(null);
    try {
      await joinTeam(code, "Player");
      triggerBlueprintReveal();
      triggerKickTransition("/squad", router.push);
    } catch (err: any) {
      setCodeError(err?.message || "Code not found — check the 6-character invite code");
      setShakeTick((t) => t + 1);
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <div
      data-fx-hero="true"
      className="min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-3.5rem)] lg:overflow-hidden w-full relative overflow-x-hidden bg-background text-foreground flex flex-col"
    >
      <LiquidCursorReveal />
      {keepyUppyBurst && <KeepyUppyOverlay burstRequest={keepyUppyBurst} />}

      {/* Home v2: Single-viewport centered brand + actions + symmetric two-column Starball & side panel */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="flex-1 min-h-0 w-full max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-6 pt-1 pb-1 lg:pt-1 lg:pb-0.5 flex flex-col gap-1.5 relative z-10"
      >
        {/* Top Half: Huge interactive MeshMat logo, heading, subtitle, and action rows */}
        <motion.section
          variants={itemVariants}
          className="w-full max-w-3xl mx-auto flex flex-col items-center text-center gap-1 sm:gap-1.5 lg:gap-1 relative z-10 shrink-0"
        >
          {/* Huge Top-Center Interactive MeshMat Brand Logo */}
          <button
            ref={brandLogoRef}
            type="button"
            data-testid="meshmat-brand-logo"
            onClick={handleBrandLogoClick}
            title="Click to launch footballs!"
            aria-label="MeshMat — click to launch juggling footballs"
            className="logo-lockup meshmat-brand-logo group justify-center px-3 py-0.5 rounded-inner cursor-pointer select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.97] transition-transform"
          >
            {/* Custom Pitch-Crest Emblem */}
            <svg
              viewBox="0 0 40 40"
              className="w-9 h-9 sm:w-11 sm:h-11 shrink-0 drop-shadow-[0_0_12px_rgba(16,185,129,0.45)] group-hover:scale-105 transition-transform duration-200"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="crest-bg" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#10b981" />
                  <stop offset="100%" stopColor="#059669" />
                </linearGradient>
              </defs>
              <path
                d="M20 2.5 L35 8.5 V20.5 C35 28.8 28.6 35.1 20 38 C11.4 35.1 5 28.8 5 20.5 V8.5 Z"
                fill="url(#crest-bg)"
                fillOpacity="0.18"
                stroke="#34d399"
                strokeWidth="2"
              />
              {/* Inner pitch markings */}
              <rect
                x="11.5"
                y="11"
                width="17"
                height="18"
                rx="1.5"
                fill="none"
                stroke="rgba(255,255,255,0.75)"
                strokeWidth="1.3"
              />
              <line
                x1="11.5"
                y1="20"
                x2="28.5"
                y2="20"
                stroke="rgba(255,255,255,0.65)"
                strokeWidth="1.2"
              />
              <circle
                cx="20"
                cy="20"
                r="3.3"
                fill="none"
                stroke="#34d399"
                strokeWidth="1.4"
              />
              <circle cx="20" cy="20" r="1.2" fill="#f59e0b" />
            </svg>

            <span className="meshmat-wordmark text-4xl sm:text-5xl font-black leading-none tracking-tight bg-gradient-to-r from-white via-emerald-200 to-emerald-400 bg-clip-text text-transparent">
              MeshMat
            </span>
          </button>

          <h1 className="text-center font-black tracking-tight leading-[1.03] text-[clamp(1.75rem,3vw,2.9rem)] text-foreground">
            {t["home.heroTitle"] ? (
              <>
                {t["home.heroTitle"].split(",")[0]},
                <br />
                <span className="bg-gradient-to-r from-primary via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                  {t["home.heroTitle"].split(",")[1]?.trim() || "simplified."}
                </span>
              </>
            ) : (
              <>
                Football tactics,
                <br />
                <span className="bg-gradient-to-r from-primary via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                  simplified.
                </span>
              </>
            )}
          </h1>

          <p className="text-sm sm:text-base text-muted font-normal leading-snug copy-clamp text-center">
            {t["home.heroSubtitle"] || "Tactical intelligence for football squads."}
          </p>

          {/* Primary Actions: 30-Day Token, 2-Hour Token, Launch Demo XI, Create Team */}
          <div className="w-full flex flex-col items-center gap-2">
            <div className="flex flex-wrap items-center justify-center gap-2 sm:gap-2.5">
              <ClickMomentum className="inline-flex">
                <button
                  type="button"
                  data-testid="token-30d-btn"
                  onClick={() => handleTokenSession("30d")}
                  className="min-h-[44px] h-11 px-4 sm:px-5 rounded-control bg-surface-2 hover:bg-surface-hover active:bg-surface active:brightness-90 active:shadow-inner text-foreground font-bold text-sm border border-border transition-[background-color,border-color,color] duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 touch-manipulation"
                >
                  <KeyRound className="w-4 h-4" />
                  <span>30-Day Token</span>
                </button>
              </ClickMomentum>

              <ClickMomentum className="inline-flex">
                <button
                  type="button"
                  data-testid="token-2h-btn"
                  onClick={() => handleTokenSession("2h")}
                  className="min-h-[44px] h-11 px-4 sm:px-5 rounded-control border border-border bg-surface-2 hover:bg-surface-hover active:bg-surface active:brightness-90 active:shadow-inner text-foreground font-bold text-sm transition-[background-color,border-color,color] duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 touch-manipulation"
                >
                  <Clock className="w-4 h-4 text-warn" />
                  <span>2-Hour Token</span>
                </button>
              </ClickMomentum>

              <ClickMomentum className="inline-flex">
                <button
                  type="button"
                  onClick={handleLaunchDemoXI}
                  className="min-h-[44px] h-11 px-4 sm:px-5 rounded-control border border-border bg-surface-2 hover:bg-surface-hover active:bg-surface active:brightness-90 active:shadow-inner text-foreground font-bold text-sm transition-[background-color,border-color,color] duration-150 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 touch-manipulation"
                >
                  <Play className="w-4 h-4 text-primary" />
                  <span>{t["home.launchDemo"] || "Launch Demo XI"}</span>
                </button>
              </ClickMomentum>

              {hydrated && session?.team ? (
                <>
                  <Link
                    href="/squad"
                    data-testid="home-open-squad-btn"
                    className="min-h-[44px] h-11 px-4 sm:px-5 rounded-control bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm border border-emerald-600/80 shadow-sm transition-colors duration-200 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 touch-manipulation"
                  >
                    <Users className="w-4 h-4" />
                    <span>Open Squad Board</span>
                  </Link>
                  <ClickMomentum className="inline-flex">
                    <button
                      type="button"
                      onClick={() => setCreateModalOpen(true)}
                      className="min-h-[44px] h-11 px-4 sm:px-5 rounded-control border border-border bg-surface-2 hover:bg-surface-hover text-foreground font-bold text-sm transition-colors duration-200 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 touch-manipulation"
                    >
                      <Users className="w-4 h-4 text-primary" />
                      <span>{t["home.createTeam"] || t.createTeamBtn || "Create Team"}</span>
                    </button>
                  </ClickMomentum>
                </>
              ) : (
                <ClickMomentum className="inline-flex">
                  <button
                    type="button"
                    onClick={() => setCreateModalOpen(true)}
                    className="min-h-[44px] h-11 px-4 sm:px-5 rounded-control bg-emerald-700 hover:bg-emerald-800 text-white font-semibold text-sm border border-emerald-600/80 shadow-sm transition-colors duration-200 flex items-center justify-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0 touch-manipulation"
                  >
                    <Users className="w-4 h-4" />
                    <span>{t["home.createTeam"] || t.createTeamBtn || "Create Team"}</span>
                  </button>
                </ClickMomentum>
              )}
            </div>

            {/* Join with Code: centered row with uppercase monospace input and Join button */}
            <form onSubmit={handleInlineJoin} className="w-full max-w-md flex flex-col items-center gap-1.5">
              <div
                key={shakeTick}
                className={`w-full flex items-center justify-center gap-2 ${codeError ? "animate-error-shake" : ""}`}
              >
                <input
                  type="text"
                  aria-label="Team join code"
                  aria-invalid={codeError ? "true" : "false"}
                  maxLength={8}
                  placeholder="4-8 char code"
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase());
                    if (codeError) setCodeError(null);
                  }}
                  className={`h-11 flex-1 min-w-0 sm:flex-none sm:w-52 px-4 rounded-control bg-surface border text-foreground placeholder:text-muted font-mono font-bold text-sm uppercase tracking-wider focus:outline-none focus:ring-2 ${
                    codeError
                      ? "border-bad focus:border-bad focus:ring-bad/40"
                      : "border-border focus:border-primary focus:ring-primary/40"
                  }`}
                />
                <button
                  type="submit"
                  disabled={joinLoading}
                  className={`min-h-[44px] h-11 px-5 rounded-control border text-sm font-bold transition-colors duration-200 disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5 shrink-0 touch-manipulation ${joinCode.trim().length >= 4
                    ? "bg-primary-subtle border-primary text-primary hover:bg-primary/20"
                    : "bg-surface-2 border-border text-foreground hover:bg-surface-hover hover:border-primary/70"
                    }`}
                >
                  <span>{joinLoading ? (t["home.joining"] || "Joining...") : (t["home.joinBtn"] || "Join")}</span>
                </button>
              </div>
              {codeError && (
                <p role="alert" className="text-sm text-bad font-medium text-center">
                  {codeError}
                </p>
              )}
            </form>
            <div className="flex flex-wrap items-center justify-center gap-3">
              <p className="text-sm text-muted copy-clamp">Codes work on this device.</p>
              {pitchProgress && (
                <Link
                  href="/squad"
                  data-testid="home-pitch-progress-pill"
                  className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2.5 px-3 py-1 rounded-full bg-surface-2/80 border border-border hover:border-primary/60 text-sm font-semibold text-foreground transition-colors touch-manipulation"
                >
                  <span className="tabular-metric">
                    {pitchProgress.filled}/{pitchProgress.total} Pitch Slots Filled
                  </span>
                  <span className="w-16 h-1 rounded-full bg-border overflow-hidden shrink-0" aria-hidden="true">
                    <span
                      className="block h-full bg-emerald-700 rounded-full transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]"
                      style={{ width: `${Math.round((pitchProgress.filled / pitchProgress.total) * 100)}%` }}
                    />
                  </span>
                </Link>
              )}
            </div>
          </div>
        </motion.section>

        {/* Bottom Half: Two equal, symmetric columns (Left: dots football, Right: generated-art side panel) */}
        <div
          data-testid="hero-bottom-grid"
          className="w-full flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch relative z-10"
        >
          <div
            data-testid="hero-left-col"
            className="w-full h-full flex items-center justify-center min-w-0 min-h-0"
          >
            <div className="w-full h-full flex items-center justify-center min-h-0">
              <HeroFootball />
            </div>
          </div>
          <div
            data-testid="hero-right-col"
            className="w-full h-full flex items-stretch min-w-0 min-h-0"
          >
            <HeroPhotoPanel />
          </div>
        </div>

        <footer
          aria-label="Legal and data attribution"
          className="w-full shrink-0 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-sm text-muted"
        >
          <Link
            href="/privacy"
            className="min-h-[44px] px-2 inline-flex items-center text-sm text-muted hover:text-foreground underline-offset-2 hover:underline transition-colors touch-manipulation"
          >
            Privacy
          </Link>
          <Link
            href="/terms"
            className="min-h-[44px] px-2 inline-flex items-center text-sm text-muted hover:text-foreground underline-offset-2 hover:underline transition-colors touch-manipulation"
          >
            Terms
          </Link>
          <Link
            href="/cookies"
            className="min-h-[44px] px-2 inline-flex items-center text-sm text-muted hover:text-foreground underline-offset-2 hover:underline transition-colors touch-manipulation"
          >
            Cookies
          </Link>
        </footer>
      </motion.div>

      {/* Modals & Loaders (lazy-loaded on first open) */}
      {(tokenPickerMounted || tokenPickerDuration !== null) && (
        <TokenTeamPickerModal
          duration={tokenPickerDuration}
          onClose={() => setTokenPickerDuration(null)}
          onStartLoading={() => setFullscreenLoading(true)}
        />
      )}
      {(createModalMounted || createModalOpen) && (
        <CreateTeamModal
          isOpen={createModalOpen}
          onClose={() => setCreateModalOpen(false)}
          onStartLoading={() => setFullscreenLoading(true)}
        />
      )}
      {(joinModalMounted || joinModalOpen) && (
        <JoinTeamModal
          isOpen={joinModalOpen}
          onClose={() => setJoinModalOpen(false)}
          onStartLoading={() => setFullscreenLoading(true)}
        />
      )}
      <TacticalLoader
        isLoading={fullscreenLoading}
        mode="fullscreen"
        delayMs={0}
      />
    </div>
  );
}

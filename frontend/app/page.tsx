"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";

const CreateTeamModal = dynamic(
  () => import("@/components/modals/create-team-modal").then((m) => m.CreateTeamModal),
  { ssr: false }
);
const JoinTeamModal = dynamic(
  () => import("@/components/modals/join-team-modal").then((m) => m.JoinTeamModal),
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
import { Sparkles, Users, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { TacticalLoader } from "@/components/tactical-loader";
import { Credits } from "@/components/credits";
import { api } from "@/lib/api";
import { SAMPLE_NEUTRAL_XI, SAMPLE_BENCH_RESERVES } from "@/lib/neutral-squad";
import { setStoredSquad, normalizePlayer } from "@/lib/v2-store";
import { triggerBlueprintReveal } from "@/components/fx/blueprint-reveal";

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
      duration: 0.4,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

export default function HomePage() {
  const router = useRouter();
  const { session, hydrated, loginDemo, joinTeam } = useAuth();
  const hasTeam = Boolean(hydrated && session?.team);
  const { region, setRegion, setActiveTeamId, t } = useAppStore();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Inline Join with Code state
  const [joinCode, setJoinCode] = useState("");
  const [joinLoading, setJoinLoading] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);

  // Non-blocking wakeup ping for cold-start backends
  useEffect(() => {
    api.wakeupPing();
  }, []);

  // One-click Launch Demo XI flow (replaces roster with exact 13 seed players: 11 starters + 2 bench)
  const handleLaunchDemoXI = async () => {
    setFullscreenLoading(true);
    try {
      await loginDemo("Demo Coach");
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
      triggerBlueprintReveal();
      router.push("/squad");
    } catch {
      setFullscreenLoading(false);
    }
  };

  // Inline Join with Code submit
  const handleInlineJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    const code = joinCode.trim().toUpperCase();
    if (code.length < 4) {
      setJoinError("Code must be at least 4 characters");
      return;
    }
    setJoinLoading(true);
    setJoinError(null);
    try {
      await joinTeam(code, "Player");
      triggerBlueprintReveal();
      router.push("/squad");
    } catch (err: any) {
      setJoinError(err?.message || "Invalid team code");
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <div
      data-fx-hero="true"
      className="min-h-[calc(100dvh-3.5rem)] lg:h-[calc(100dvh-3.5rem)] w-full relative overflow-x-hidden bg-background text-foreground flex flex-col justify-between"
    >
      <LiquidCursorReveal />
      {/* Faint radial emerald glow */}
      <div
        className="pointer-events-none absolute -top-32 left-0 sm:left-1/4 w-full max-w-[700px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12),transparent_70%)] blur-3xl z-0"
        aria-hidden="true"
      />

      {/* Main Split Hero: Left vertically centered text, Right full-height ~50% photo panel */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="flex-1 min-h-0 w-full grid grid-cols-1 lg:grid-cols-2 items-stretch relative z-10"
      >
        {/* Left Column: Top-aligned with even spacing */}
        <motion.section
          variants={itemVariants}
          className="order-2 lg:order-1 flex flex-col justify-start items-start space-y-4 lg:space-y-5 text-left px-5 sm:px-10 lg:px-14 pt-6 pb-5 lg:pt-10 lg:pb-6 relative z-10 min-h-0"
        >
          <div className="space-y-1">
            <h1 className="text-left font-black tracking-tight leading-[1.03] text-[clamp(2.15rem,4.3vw,4.25rem)] text-foreground">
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
          </div>

          <p className="text-base sm:text-lg text-[#8B98A5] font-normal leading-relaxed max-w-lg">
            {t["home.heroSubtitle"] || "Tactical intelligence for football squads."}
          </p>

          {/* Primary Actions: Continue to squad (if team exists), Launch Demo XI, Create Team */}
          <div className="w-full pt-1 space-y-4">
            <div className="flex flex-wrap items-center gap-3.5">
              {hasTeam && (
                <ClickMomentum className="inline-flex">
                  <Link
                    href="/squad"
                    data-testid="continue-to-squad-btn"
                    className="h-[52px] px-7 rounded-2xl bg-gradient-to-r from-cyan-400 via-emerald-400 to-emerald-500 text-slate-950 font-black text-[16px] border border-cyan-200/80 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_20px_rgba(34,211,238,0.35)] backdrop-blur-md hover:-translate-y-0.5 active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
                  >
                    <span>Continue to squad</span>
                    <ArrowRight className="w-4 h-4" />
                  </Link>
                </ClickMomentum>
              )}

              <ClickMomentum className="inline-flex">
                <button
                  type="button"
                  onClick={handleLaunchDemoXI}
                  className="h-[52px] px-7 rounded-2xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-black text-[16px] border border-emerald-300/70 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_20px_rgba(16,185,129,0.35)] backdrop-blur-md hover:-translate-y-0.5 hover:border-emerald-200 hover:shadow-[0_10px_26px_rgba(16,185,129,0.5)] active:scale-[0.98] transition-all duration-150 flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
                >
                  <Sparkles className="w-4 h-4 fill-slate-950" />
                  <span>{t["home.launchDemo"] || "Launch Demo XI"}</span>
                </button>
              </ClickMomentum>

              <ClickMomentum className="inline-flex">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="h-[52px] px-7 rounded-2xl border border-white/15 bg-surface-2/90 backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.45)] hover:bg-white/[0.08] hover:border-emerald-400/70 hover:-translate-y-0.5 hover:shadow-[0_8px_22px_rgba(16,185,129,0.2)] active:scale-[0.98] text-foreground font-bold text-[16px] transition-all duration-150 flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
                >
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>{t["home.createTeam"] || t.createTeamBtn || "Create Team"}</span>
                </button>
              </ClickMomentum>
            </div>

            {/* Join with Code: one row with 52px-tall uppercase monospace input and 52px Join button */}
            <form onSubmit={handleInlineJoin} className="w-full flex items-center gap-2.5">
              <input
                type="text"
                aria-label="Team join code"
                maxLength={8}
                placeholder="4-8 char code"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  setJoinError(null);
                }}
                className="h-[52px] flex-1 min-w-0 sm:flex-none sm:w-52 px-4 rounded-2xl bg-[#0F141B]/90 backdrop-blur-md border border-white/15 text-foreground placeholder:text-muted font-mono font-bold text-[15px] uppercase tracking-wider focus:outline-none focus:border-emerald-400 focus:ring-2 focus:ring-emerald-400/40 shadow-[0_6px_20px_rgba(0,0,0,0.35)]"
              />
              <button
                type="submit"
                disabled={joinLoading || joinCode.trim().length < 4}
                className={`h-[52px] px-7 rounded-2xl backdrop-blur-md shadow-[0_6px_20px_rgba(0,0,0,0.45)] border text-[16px] font-bold transition-all duration-150 disabled:opacity-40 disabled:cursor-not-allowed disabled:transform-none cursor-pointer flex items-center gap-1.5 shrink-0 ${joinCode.trim().length >= 4
                  ? "bg-emerald-500/20 border-emerald-400/80 text-emerald-200 shadow-[0_6px_20px_rgba(16,185,129,0.28)] hover:bg-emerald-500/30 hover:-translate-y-0.5 active:scale-[0.98]"
                  : "bg-surface-2/90 border-white/15 text-foreground hover:bg-white/[0.1] hover:border-emerald-400/70"
                  }`}
              >
                <span>{joinLoading ? (t["home.joining"] || "Joining...") : (t["home.joinBtn"] || "Join")}</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </form>
            <p className="text-[11px] text-muted pl-1">Codes work on this device.</p>
            {joinError && (
              <p className="text-[11px] text-red-400 font-medium pl-1">{joinError}</p>
            )}
          </div>

        </motion.section>

        {/* Right Column: 40vh mobile banner above text; full-height ~50% width panel on desktop */}
        <div className="order-1 lg:order-2 relative h-[40vh] min-h-[260px] lg:h-auto lg:min-h-full w-full overflow-hidden bg-[#0F141B]">
          {!imgError ? (
            <Image
              src="/images/cover.webp"
              alt="Tactical pitch cover"
              fill
              priority
              sizes="(max-width: 1024px) 100vw, 50vw"
              className="object-cover opacity-25"
              onError={() => setImgError(true)}
            />
          ) : (
            <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-[#0F141B] flex items-center justify-center">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg">
                M
              </div>
            </div>
          )}
          {/* Soft gradient edge blending left into background and bottom into strip */}
          <div
            className="pointer-events-none absolute inset-0 bg-gradient-to-r from-background via-background/35 to-transparent hidden lg:block"
            aria-hidden="true"
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-background/80 to-transparent"
            aria-hidden="true"
          />
          {/* Large GPU-composited Hero Football */}
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
          >
            <HeroFootball />
          </div>
        </div>
      </motion.div>

      {/* 3-STEP STRIP AT THE BOTTOM OF THE HERO */}
      <section className="w-full border-t border-white/10 bg-[#0F141B]/95 backdrop-blur-md px-6 sm:px-10 lg:px-16 py-2.5 relative z-20 shrink-0">
        <div className="max-w-7xl mx-auto grid grid-cols-3 gap-4 items-center">
          <ClickMomentum className="min-w-0">
            <div className="flex items-center gap-3 cursor-pointer">
              <div className="w-7 h-7 rounded-full bg-background border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shrink-0">
                1
              </div>
              <div className="min-w-0">
                <span className="block text-xs sm:text-sm font-bold text-foreground truncate">
                  {t["home.stepRoles"] || "Assign Roles"}
                </span>
                <span className="hidden sm:block text-[11px] text-[#8B98A5] truncate">
                  {t["home.stepRolesDesc"] || "Field starting XI"}
                </span>
              </div>
            </div>
          </ClickMomentum>

          <ClickMomentum className="min-w-0">
            <div className="flex items-center gap-3 cursor-pointer">
              <div className="w-7 h-7 rounded-full bg-background border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shrink-0">
                2
              </div>
              <div className="min-w-0">
                <span className="block text-xs sm:text-sm font-bold text-foreground truncate">
                  {t["home.stepManager"] || "Pick Manager"}
                </span>
                <span className="hidden sm:block text-[11px] text-[#8B98A5] truncate">
                  {t["home.stepManagerDesc"] || "Match philosophy"}
                </span>
              </div>
            </div>
          </ClickMomentum>

          <ClickMomentum className="min-w-0">
            <div className="flex items-center gap-3 cursor-pointer">
              <div className="w-7 h-7 rounded-full bg-background border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shrink-0">
                3
              </div>
              <div className="min-w-0">
                <span className="block text-xs sm:text-sm font-bold text-foreground truncate">
                  {t["home.stepSimulate"] || "Simulate Tactics"}
                </span>
                <span className="hidden sm:block text-[11px] text-[#8B98A5] truncate">
                  {t["home.stepSimulateDesc"] || "Test passing sequences"}
                </span>
              </div>
            </div>
          </ClickMomentum>
        </div>
      </section>

      <Credits variant="footer" />

      <footer className="pb-4 flex justify-center">
        <Link
          href="/intelligence"
          className="min-h-[44px] inline-flex items-center px-3 text-xs font-mono text-muted hover:text-foreground underline underline-offset-4 transition-colors"
        >
          Relate graph
        </Link>
      </footer>

      {/* Modals & Loaders */}
      <CreateTeamModal
        isOpen={createModalOpen}
        onClose={() => setCreateModalOpen(false)}
        onStartLoading={() => setFullscreenLoading(true)}
      />
      <JoinTeamModal
        isOpen={joinModalOpen}
        onClose={() => setJoinModalOpen(false)}
        onStartLoading={() => setFullscreenLoading(true)}
      />
      <TacticalLoader
        isLoading={fullscreenLoading}
        mode="fullscreen"
        delayMs={0}
      />
    </div>
  );
}

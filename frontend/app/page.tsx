"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { CreateTeamModal } from "@/components/modals/create-team-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import { Sparkles, Users, ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { TacticalLoader } from "@/components/tactical-loader";
import { api } from "@/lib/api";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { setStoredSquad, normalizePlayer } from "@/lib/v2-store";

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
  const { session, loginDemo, joinTeam } = useAuth();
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

  // One-click Launch Demo XI flow
  const handleLaunchDemoXI = async () => {
    setFullscreenLoading(true);
    try {
      await loginDemo("Demo Coach");
      setActiveTeamId("team_demo");
      const seededMap = [
        { slotId: "pos_1", playerId: "ply_dax", label: "GK", x: 10, y: 50 },
        { slotId: "pos_2", playerId: "ply_vel", label: "LB", x: 28, y: 18 },
        { slotId: "pos_3", playerId: "ply_tano", label: "LCB", x: 26, y: 38 },
        { slotId: "pos_4", playerId: "ply_zed", label: "RCB", x: 26, y: 62 },
        { slotId: "pos_5", playerId: "ply_rin", label: "RB", x: 28, y: 82 },
        { slotId: "pos_6", playerId: "ply_kiro", label: "DM", x: 44, y: 50 },
        { slotId: "pos_7", playerId: "ply_mika", label: "CM", x: 55, y: 36 },
        { slotId: "pos_8", playerId: "ply_oro", label: "AM", x: 62, y: 64 },
        { slotId: "pos_9", playerId: "ply_lio", label: "LW", x: 75, y: 20 },
        { slotId: "pos_10", playerId: "ply_juno", label: "RW", x: 75, y: 80 },
        { slotId: "pos_11", playerId: "ply_bex", label: "ST", x: 84, y: 50 },
      ];
      setStoredSquad({
        formationId: "4-3-3",
        formationName: "4-3-3 Attack",
        players: SAMPLE_NEUTRAL_XI.map((p, idx) =>
          normalizePlayer(
            {
              ...p,
              x: seededMap[idx]?.x ?? p.pitchX ?? 50,
              y: seededMap[idx]?.y ?? p.pitchY ?? 50,
            },
            idx
          )
        ),
      });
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
      router.push("/squad");
    } catch (err: any) {
      setJoinError(err?.message || "Invalid team code");
    } finally {
      setJoinLoading(false);
    }
  };

  return (
    <div className="min-h-[calc(100dvh-56px)] lg:h-[calc(100dvh-56px)] w-full relative overflow-hidden bg-background text-foreground flex flex-col justify-between">
      {/* Faint radial emerald glow */}
      <div
        className="pointer-events-none absolute -top-32 left-1/4 w-[700px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12),transparent_70%)] blur-3xl z-0"
        aria-hidden="true"
      />

      {/* Main Split Hero: Left vertically centered text, Right full-height ~50% photo panel */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="flex-1 min-h-0 w-full grid grid-cols-1 lg:grid-cols-2 items-stretch relative z-10"
      >
        {/* Left Column: Vertically centered, larger type */}
        <motion.section
          variants={itemVariants}
          className="flex flex-col justify-center items-start space-y-4 text-left px-6 sm:px-10 lg:px-16 py-6 lg:py-6 relative z-10 min-h-0"
        >
          <div className="space-y-1">
            <h1 className="text-left font-black tracking-tight leading-[1.03] text-[clamp(2.75rem,5.2vw,4.75rem)] text-foreground">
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

          {/* Primary Actions: Launch Demo XI, Create Team */}
          <div className="w-full pt-1 space-y-3.5">
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={handleLaunchDemoXI}
                className="h-[52px] px-7 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-black text-[16px] shadow-[0_4px_16px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 hover:shadow-[0_6px_22px_rgba(16,185,129,0.5)] transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
              >
                <Sparkles className="w-4 h-4 fill-slate-950" />
                <span>{t["home.launchDemo"] || "Launch Demo XI"}</span>
              </button>

              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="h-[52px] px-7 rounded-xl border border-white/15 bg-surface-2 hover:bg-white/[0.08] hover:border-emerald-400/60 text-foreground font-bold text-[16px] transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
              >
                <Users className="w-4 h-4 text-emerald-400" />
                <span>{t["home.createTeam"] || t.createTeamBtn || "Create Team"}</span>
              </button>
            </div>

            {/* Join with Code: one row with 52px-tall uppercase monospace input and 52px Join button */}
            <form onSubmit={handleInlineJoin} className="w-full flex items-center gap-2.5">
              <input
                type="text"
                maxLength={6}
                placeholder="6-character code"
                value={joinCode}
                onChange={(e) => {
                  setJoinCode(e.target.value.toUpperCase());
                  setJoinError(null);
                }}
                className="h-[52px] w-48 sm:w-52 px-4 rounded-xl bg-[#0F141B] border border-white/15 text-foreground placeholder:text-muted font-mono font-bold text-[15px] uppercase tracking-wider focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
              />
              <button
                type="submit"
                disabled={joinLoading || joinCode.trim().length === 0}
                className="h-[52px] px-7 rounded-xl bg-surface-2 hover:bg-white/[0.1] border border-white/15 hover:border-primary text-foreground text-[16px] font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1.5 shrink-0"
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

        {/* Right Column: Full-height ~50% width panel with object-cover and soft gradient edge */}
        <div className="relative min-h-[280px] lg:min-h-full w-full overflow-hidden bg-[#0F141B]">
          {!imgError ? (
            <Image
              src="/images/cover.jpg"
              alt="Tactical pitch cover"
              fill
              priority
              className="object-cover"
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
        </div>
      </motion.div>

      {/* 3-STEP STRIP AT THE BOTTOM OF THE HERO */}
      <section className="w-full border-t border-white/10 bg-[#0F141B]/95 backdrop-blur-md px-6 sm:px-10 lg:px-16 py-2.5 relative z-20 shrink-0">
        <div className="max-w-7xl mx-auto grid grid-cols-3 gap-4 items-center">
          <div className="flex items-center gap-3">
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

          <div className="flex items-center gap-3">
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

          <div className="flex items-center gap-3">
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
        </div>
      </section>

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

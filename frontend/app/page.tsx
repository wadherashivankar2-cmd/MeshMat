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
    <main className="min-h-[calc(100vh-56px)] relative overflow-hidden bg-background text-foreground flex flex-col justify-center">
      {/* Faint radial emerald glow at the top */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.14),transparent_70%)] blur-3xl -z-10"
        aria-hidden="true"
      />

      {/* Main Container: Full container width with 32px vertical gaps */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="w-full max-w-6xl mx-auto px-4 sm:px-6 py-6 sm:py-8 space-y-8 relative z-10 flex flex-col justify-between"
      >
        {/* HERO SECTION: 2-column grid across full container (about 40% text / 60% cover image) */}
        <motion.section
          variants={itemVariants}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
        >
          {/* Left Column (about 40% on desktop) */}
          <div className="lg:col-span-5 flex flex-col items-start space-y-4 text-left">
            <div className="space-y-1">
              <h1 className="text-left font-black tracking-tight leading-[1.06] text-[clamp(2.2rem,4vw,3.5rem)] text-foreground">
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

            <p className="text-sm sm:text-base text-[#8B98A5] font-normal leading-relaxed max-w-md">
              {t["home.heroSubtitle"] || "Tactical intelligence for football squads."}
            </p>

            {/* Three actions side by side: Launch Demo XI, Create Team, Join with Code */}
            <div className="w-full pt-1 space-y-3">
              <div className="flex flex-wrap items-center gap-2.5">
                {/* 1. Launch Demo XI button */}
                <button
                  type="button"
                  onClick={handleLaunchDemoXI}
                  className="h-11 px-4 rounded-xl bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-black text-xs sm:text-sm shadow-[0_4px_16px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 hover:shadow-[0_6px_22px_rgba(16,185,129,0.5)] transition-all flex items-center justify-center gap-1.5 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
                >
                  <Sparkles className="w-4 h-4 fill-slate-950" />
                  <span>{t["home.launchDemo"] || "Launch Demo XI"}</span>
                </button>

                {/* 2. Create Team button */}
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(true)}
                  className="h-11 px-4 rounded-xl border border-white/15 bg-surface-2 hover:bg-white/[0.08] hover:border-emerald-400/60 text-foreground font-bold text-xs sm:text-sm transition-all flex items-center justify-center gap-1.5 focus-visible:ring-2 focus-visible:ring-primary cursor-pointer shrink-0"
                >
                  <Users className="w-4 h-4 text-emerald-400" />
                  <span>{t["home.createTeam"] || t.createTeamBtn || "Create Team"}</span>
                </button>
              </div>

              {/* 3. Join with Code: inline 6-character input with a Join button right in the card */}
              <form onSubmit={handleInlineJoin} className="w-full max-w-sm flex items-center gap-2">
                <input
                  type="text"
                  maxLength={6}
                  placeholder={t["home.codePlaceholder"] || "Code"}
                  value={joinCode}
                  onChange={(e) => {
                    setJoinCode(e.target.value.toUpperCase());
                    setJoinError(null);
                  }}
                  className="h-10 w-32 px-3 rounded-xl bg-[#0F141B] border border-white/15 text-foreground placeholder:text-muted font-mono font-bold text-xs uppercase tracking-wider focus:outline-none focus:border-emerald-400 focus:ring-1 focus:ring-emerald-400"
                />
                <button
                  type="submit"
                  disabled={joinLoading || joinCode.trim().length === 0}
                  className="h-10 px-3.5 rounded-xl bg-surface-2 hover:bg-white/[0.1] border border-white/15 hover:border-primary text-foreground text-xs font-bold transition-all disabled:opacity-40 disabled:cursor-not-allowed cursor-pointer flex items-center gap-1"
                >
                  <span>{joinLoading ? (t["home.joining"] || "Joining...") : (t["home.joinBtn"] || "Join")}</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </form>
              <p className="text-[11px] text-muted pl-1">Codes work on this device.</p>
              {joinError && (
                <p className="text-[11px] text-red-400 font-medium pl-1">{joinError}</p>
              )}
            </div>
          </div>

          {/* Right Column: Larger cover image (about 60% width on desktop, 4/3 aspect, rounded-2xl) */}
          <div className="lg:col-span-7 relative w-full aspect-[4/3] rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-[#0F141B]">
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
          </div>
        </motion.section>

        {/* 3-STEP ROW: Positioned below the hero, 32px vertical gap */}
        <motion.section variants={itemVariants} className="w-full pt-2">
          <div className="w-full max-w-4xl mx-auto p-4 sm:p-5 rounded-2xl bg-[#0F141B]/90 border border-white/10 shadow-xl backdrop-blur-md">
            <div className="relative grid grid-cols-3 gap-4">
              {/* Thin connecting line across step indicators */}
              <div
                className="absolute top-4 left-[16.6%] right-[16.6%] h-[1px] bg-white/15 z-0"
                aria-hidden="true"
              />

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shadow-md">
                  1
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-foreground">
                    {t["home.stepRoles"] || "Assign Roles"}
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#8B98A5] mt-0.5">
                    {t["home.stepRolesDesc"] || "Field starting XI"}
                  </span>
                </div>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shadow-md">
                  2
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-foreground">
                    {t["home.stepManager"] || "Pick Manager"}
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#8B98A5] mt-0.5">
                    {t["home.stepManagerDesc"] || "Match philosophy"}
                  </span>
                </div>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shadow-md">
                  3
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-foreground">
                    {t["home.stepSimulate"] || "Simulate Tactics"}
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#8B98A5] mt-0.5">
                    {t["home.stepSimulateDesc"] || "Test passing sequences"}
                  </span>
                </div>
              </div>
            </div>
          </div>
        </motion.section>
      </motion.div>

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
    </main>
  );
}

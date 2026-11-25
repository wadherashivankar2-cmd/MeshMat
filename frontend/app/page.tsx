"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { CreateTeamModal } from "@/components/modals/create-team-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import { CountrySelector } from "@/components/country-selector";
import { LanguageSelector } from "@/components/language-selector";
import { KeyRound, Sparkles, ShieldCheck, Play } from "lucide-react";
import { motion } from "framer-motion";
import { TacticalLoader } from "@/components/tactical-loader";
import { api } from "@/lib/api";

const containerVariants = {
  hidden: { opacity: 0 },
  show: {
    opacity: 1,
    transition: {
      staggerChildren: 0.04,
    },
  },
};

const itemVariants = {
  hidden: { opacity: 0, y: 8 },
  show: {
    opacity: 1,
    y: 0,
    transition: {
      duration: 0.35,
      ease: [0.16, 1, 0.3, 1],
    },
  },
};

export default function HomePage() {
  const router = useRouter();
  const { session, loginDemo } = useAuth();
  const { region, setRegion, language, setLanguage, setActiveTeamId } = useAppStore();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [jumpLoading, setJumpLoading] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Non-blocking wakeup ping for cold-start backends
  useEffect(() => {
    api.wakeupPing();
  }, []);

  const handleSelectRegion = (newRegion: string) => {
    setRegion(newRegion);
    api.setTeamRegion(newRegion).catch(() => {});
  };

  // 1-Click Fast Flow: "Launch Demo Team"
  const handleLaunchDemoTeam = async () => {
    setFullscreenLoading(true);
    setJumpLoading(true);
    try {
      await api.setTeamRegion(region).catch(() => {});
      await loginDemo("Demo Judge");
      setActiveTeamId("team_demo");
      router.push("/simulate");
    } catch {
      router.push("/simulate");
    }
  };

  // Try demo button / Explore Squad
  const handleTryDemo = async () => {
    setFullscreenLoading(true);
    setDemoLoading(true);
    try {
      await api.setTeamRegion(region).catch(() => {});
      await loginDemo("Demo Explorer");
      setActiveTeamId("team_demo");
      router.push("/squad");
    } catch {
      router.push("/squad");
    }
  };

  return (
    <main className="min-h-screen relative overflow-hidden bg-background text-foreground">
      {/* PART 5: Faint radial emerald glow at the top of the page */}
      <div
        className="pointer-events-none absolute -top-32 left-1/2 -translate-x-1/2 w-[900px] h-[400px] bg-[radial-gradient(ellipse_at_center,rgba(16,185,129,0.12),transparent_70%)] blur-3xl -z-10"
        aria-hidden="true"
      />

      {/* PART 3: Centered container max-w-6xl, mx-auto, px-6, py-10, 40px (space-y-10) between sections */}
      <motion.div
        variants={containerVariants}
        initial="hidden"
        animate="show"
        className="max-w-6xl mx-auto px-6 py-10 space-y-10 relative z-10"
      >
        {/* HERO SECTION: 2-column grid on desktop, stacked on mobile */}
        <motion.section
          variants={itemVariants}
          className="grid grid-cols-1 lg:grid-cols-2 gap-8 lg:gap-12 items-center"
        >
          {/* Left Column */}
          <div className="flex flex-col items-start space-y-5 text-left">
            <h1 className="text-left font-black tracking-tight leading-[1.08] text-[clamp(2rem,3.6vw,3.25rem)] text-foreground">
              Football tactics,
              <br />
              <span className="bg-gradient-to-r from-primary via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                simplified.
              </span>
            </h1>

            <p className="text-base sm:text-lg text-[#8B98A5] font-normal leading-relaxed">
              Build a squad. Test a play.
            </p>

            {/* Button Row */}
            <div className="flex flex-wrap items-center gap-3 pt-2">
              <button
                type="button"
                onClick={handleLaunchDemoTeam}
                disabled={jumpLoading}
                className="h-12 w-auto px-6 rounded-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-bold text-sm shadow-[0_4px_20px_rgba(16,185,129,0.35)] hover:-translate-y-0.5 hover:shadow-[0_6px_24px_rgba(16,185,129,0.5)] transition-all flex items-center justify-center gap-2 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
              >
                <Play className="w-4 h-4 fill-current shrink-0" />
                <span>Launch Demo Team</span>
              </button>

              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="h-12 px-5 rounded-full border border-white/[0.07] bg-transparent hover:bg-white/[0.06] text-foreground font-semibold text-sm transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
              >
                Create Team
              </button>

              <button
                type="button"
                onClick={() => setJoinModalOpen(true)}
                className="h-12 px-5 rounded-full border border-white/[0.07] bg-transparent hover:bg-white/[0.06] text-foreground font-semibold text-sm transition-all focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
              >
                Join with Code
              </button>
            </div>
          </div>

          {/* Right Column: Cover image slot (16/10 aspect ratio, rounded-2xl, 1px border, soft shadow) */}
          <div className="relative w-full aspect-[16/10] rounded-2xl overflow-hidden border border-white/[0.07] shadow-xl bg-[#0F141B]">
            {!imgError ? (
              <Image
                src={encodeURI("/images/Cover pic.jpg")}
                alt="Tactical pitch cover"
                fill
                priority
                className="object-cover"
                onError={() => setImgError(true)}
              />
            ) : (
              <div className="w-full h-full bg-gradient-to-br from-emerald-950 via-slate-900 to-[#0F141B] flex items-center justify-center">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black text-2xl shadow-lg">
                  M
                </div>
              </div>
            )}
          </div>
        </motion.section>

        {/* PART 4: SELECTORS SECTION - One compact card, max-w-3xl, 2 equal columns */}
        <motion.section variants={itemVariants} className="w-full">
          <div className="max-w-3xl mx-auto p-4 rounded-2xl bg-[#0F141B] border border-white/[0.07] shadow-lg">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <CountrySelector
                value={region}
                onChange={handleSelectRegion}
                label="Country"
                hideSublines
              />
              <LanguageSelector
                value={language}
                onChange={setLanguage}
                label="Language"
                hideSublines
              />
            </div>
          </div>
        </motion.section>

        {/* PART 4: STEPS SECTION - 3 equal columns, 32px numbers, short labels, thin connecting line, no arrows, max-w-3xl */}
        <motion.section variants={itemVariants} className="w-full">
          <div className="max-w-3xl mx-auto w-full">
            <div className="relative grid grid-cols-3 gap-4">
              {/* Thin connecting line across step indicators */}
              <div
                className="absolute top-4 left-[16.6%] right-[16.6%] h-[1px] bg-white/[0.07] z-0"
                aria-hidden="true"
              />

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-white/[0.07] flex items-center justify-center text-xs font-bold text-foreground shadow-sm">
                  1
                </div>
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  Assign Roles
                </span>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-white/[0.07] flex items-center justify-center text-xs font-bold text-foreground shadow-sm">
                  2
                </div>
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  Pick Manager
                </span>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-white/[0.07] flex items-center justify-center text-xs font-bold text-foreground shadow-sm">
                  3
                </div>
                <span className="text-xs sm:text-sm font-semibold text-foreground">
                  Simulate Tactics
                </span>
              </div>
            </div>
          </div>
        </motion.section>

        {/* PART 4: ACTION CARDS - 3 equal-height cards, 20px gap, icon, title, one short line. Hover lift 2px + emerald border glow */}
        <motion.section variants={itemVariants} className="w-full">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5 items-stretch">
            {/* Card 1: Create Team */}
            <button
              type="button"
              onClick={() => setCreateModalOpen(true)}
              className="text-left flex flex-col justify-between p-6 rounded-2xl bg-[#0F141B] border border-white/[0.07] shadow-lg hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all cursor-pointer group focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-primary/10 border border-primary/20 flex items-center justify-center text-primary group-hover:scale-105 transition-transform">
                  <Sparkles className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-foreground">Create Team</h3>
                <p className="text-xs sm:text-sm text-[#8B98A5] line-clamp-2">
                  Set up squad roles and tactical foundation.
                </p>
              </div>
            </button>

            {/* Card 2: Join with Code */}
            <button
              type="button"
              onClick={() => setJoinModalOpen(true)}
              className="text-left flex flex-col justify-between p-6 rounded-2xl bg-[#0F141B] border border-white/[0.07] shadow-lg hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all cursor-pointer group focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-cyan-400/10 border border-cyan-400/20 flex items-center justify-center text-cyan-400 group-hover:scale-105 transition-transform">
                  <KeyRound className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-foreground">Join with Code</h3>
                <p className="text-xs sm:text-sm text-[#8B98A5] line-clamp-2">
                  Enter private code to access your squad.
                </p>
              </div>
            </button>

            {/* Card 3: Explore Squad */}
            <button
              type="button"
              onClick={handleTryDemo}
              disabled={demoLoading}
              className="text-left flex flex-col justify-between p-6 rounded-2xl bg-[#0F141B] border border-white/[0.07] shadow-lg hover:-translate-y-0.5 hover:border-primary/60 hover:shadow-[0_0_20px_rgba(16,185,129,0.2)] transition-all cursor-pointer group focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none"
            >
              <div className="space-y-3">
                <div className="w-10 h-10 rounded-xl bg-amber-400/10 border border-amber-400/20 flex items-center justify-center text-amber-400 group-hover:scale-105 transition-transform">
                  <ShieldCheck className="w-5 h-5" />
                </div>
                <h3 className="text-lg font-bold text-foreground">Explore Squad</h3>
                <p className="text-xs sm:text-sm text-[#8B98A5] line-clamp-2">
                  Inspect demo tactics, pitch, and player reports.
                </p>
              </div>
            </button>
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

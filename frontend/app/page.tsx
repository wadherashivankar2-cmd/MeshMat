"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { CreateTeamModal } from "@/components/modals/create-team-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { TacticalLoader } from "@/components/tactical-loader";
import { api } from "@/lib/api";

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
  const { session } = useAuth();
  const { region, setRegion } = useAppStore();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(false);
  const [imgError, setImgError] = useState(false);

  // Non-blocking wakeup ping for cold-start backends
  useEffect(() => {
    api.wakeupPing();
  }, []);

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
        {/* HERO SECTION: 2-column grid across full container (about 45% text / 55% cover image) */}
        <motion.section
          variants={itemVariants}
          className="grid grid-cols-1 lg:grid-cols-12 gap-6 lg:gap-8 items-center"
        >
          {/* Left Column (about 45% on desktop) */}
          <div className="lg:col-span-5 flex flex-col items-start space-y-5 text-left">
            <div className="space-y-2">
              <span className="text-[11px] font-mono font-bold tracking-widest uppercase text-primary px-3 py-1 rounded-full bg-primary/10 border border-primary/20">
                TACTICAL INTELLIGENCE LAB
              </span>
              <h1 className="text-left font-black tracking-tight leading-[1.06] text-[clamp(2.2rem,4vw,3.5rem)] text-foreground">
                Football tactics,
                <br />
                <span className="bg-gradient-to-r from-primary via-emerald-400 to-teal-300 bg-clip-text text-transparent">
                  simplified.
                </span>
              </h1>
            </div>

            <p className="text-base sm:text-lg text-[#8B98A5] font-normal leading-relaxed max-w-md">
              Build your squad, uncover shared team patterns, and test dynamic match passing sequences on an interactive pitch.
            </p>

            {/* ONE Primary Button: "Create Team" navigating to /squad */}
            <div className="pt-2">
              <button
                type="button"
                onClick={() => setCreateModalOpen(true)}
                className="h-13 px-8 rounded-full bg-gradient-to-r from-emerald-500 via-emerald-400 to-teal-400 text-slate-950 font-black text-base shadow-[0_4px_24px_rgba(16,185,129,0.4)] hover:-translate-y-0.5 hover:shadow-[0_8px_30px_rgba(16,185,129,0.55)] transition-all flex items-center justify-center gap-2.5 focus-visible:ring-2 focus-visible:ring-primary focus-visible:outline-none cursor-pointer"
              >
                <span>Create Team</span>
                <ArrowRight className="w-5 h-5 stroke-[2.5]" />
              </button>
            </div>
          </div>

          {/* Right Column: Larger cover image (about 55% width on desktop) */}
          <div className="lg:col-span-7 relative w-full aspect-[16/10] sm:aspect-[16/9] rounded-2xl overflow-hidden border border-white/10 shadow-2xl bg-[#0F141B]">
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
                    Assign Roles
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#8B98A5] mt-0.5">
                    Field starting XI
                  </span>
                </div>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shadow-md">
                  2
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-foreground">
                    Pick Manager
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#8B98A5] mt-0.5">
                    Match philosophy
                  </span>
                </div>
              </div>

              <div className="relative z-10 flex flex-col items-center text-center space-y-2">
                <div className="w-8 h-8 rounded-full bg-[#0F141B] border border-primary/50 text-primary flex items-center justify-center text-xs font-mono font-bold shadow-md">
                  3
                </div>
                <div>
                  <span className="block text-xs sm:text-sm font-bold text-foreground">
                    Simulate Tactics
                  </span>
                  <span className="hidden sm:block text-[11px] text-[#8B98A5] mt-0.5">
                    Test passing sequences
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

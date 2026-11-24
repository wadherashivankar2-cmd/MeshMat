"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateTeamModal } from "@/components/modals/create-team-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
import { CountrySelector } from "@/components/country-selector";
import { LanguageSelector } from "@/components/language-selector";
import {
  KeyRound,
  Play,
  Sparkles,
  ArrowRight,
  ShieldCheck,
  CheckCircle2,
  Globe,
} from "lucide-react";
import { motion } from "framer-motion";
import { InteractivePitch } from "@/components/pitch/interactive-pitch";
import { TacticalLoader, CloudWarmingPill } from "@/components/tactical-loader";
import { api } from "@/lib/api";

export default function HomePage() {
  const router = useRouter();
  const { session, loginDemo } = useAuth();
  const { region, setRegion, language, setLanguage, t, setActiveTeamId } = useAppStore();

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [jumpLoading, setJumpLoading] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(false);

  // Non-blocking wakeup ping for cold-start backends (Render / Railway)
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

  // Try demo button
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
    <main className="min-h-screen flex flex-col justify-between">
      {/* Hero Section */}
      <div className="w-[94%] max-w-[1440px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20 space-y-10">
        {/* Active Session Notice Banner if already logged in */}
        {session?.team && (
          <motion.div
            initial={{ opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex items-center justify-between p-4 sm:p-5 rounded-2xl border border-primary/40 bg-primary-subtle text-foreground text-sm sm:text-base shadow-lg backdrop-blur-xl"
          >
            <div className="flex items-center gap-3">
              <CheckCircle2 className="w-5 h-5 text-primary shrink-0" />
              <span className="text-sm sm:text-base font-medium">
                Active in <strong>{session.team.name}</strong> as <Badge variant="primary" size="md">{session.member?.role ?? "Player"}</Badge>
              </span>
            </div>
            <Button
              variant="primary"
              size="md"
              onClick={() => router.push("/simulate")}
              className="gap-2 text-xs sm:text-sm shrink-0 font-bold"
            >
              <span>{t.navSimulate}</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </motion.div>
        )}

        {/* Hero Title & Value Proposition */}
        <div className="text-center space-y-4 max-w-4xl mx-auto">
          <div className="flex justify-center">
            <CloudWarmingPill />
          </div>

          <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full bg-primary/10 border border-primary/30 text-primary text-xs font-mono font-bold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>{t.heroBadge}</span>
          </div>

          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-foreground leading-[1.06]"
          >
            {t.heroTitle1}{" "}
            <span className="text-transparent bg-clip-text bg-gradient-to-r from-primary via-emerald-400 to-amber-300">
              {t.heroTitleHighlight}
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-base sm:text-lg text-muted max-w-2xl mx-auto leading-relaxed font-normal"
          >
            {t.heroSubtitle}
          </motion.p>
        </div>

        {/* Spacious, Non-Overlapping Searchable Dropdowns (Side-by-Side) */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.13 }}
          className="relative z-40 max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-6 p-6 sm:p-8 rounded-3xl bg-surface/90 border border-white/10 shadow-2xl backdrop-blur-2xl"
        >
          {/* Country / Continent Selector */}
          <div className="space-y-2">
            <CountrySelector
              value={region}
              onChange={handleSelectRegion}
              label={t.countryDropdownLabel}
            />
          </div>

          {/* Preferred Language Selector (58 Languages) */}
          <div className="space-y-2">
            <LanguageSelector
              value={language}
              onChange={setLanguage}
              label={t.languageDropdownLabel}
            />
          </div>
        </motion.div>

        {/* Primary Launch Demo Action (Cleanly Positioned with z-10 Stacking Context) */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="relative z-10 max-w-xl mx-auto px-4"
        >
          <Button
            variant="primary"
            size="lg"
            loading={jumpLoading}
            onClick={handleLaunchDemoTeam}
            className="w-full text-base sm:text-lg font-black gap-3 h-16 rounded-2xl shadow-[0_12px_36px_rgba(16,185,129,0.35)] hover:shadow-[0_16px_48px_rgba(16,185,129,0.5)] transition-all"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>{t.launchDemoBtn}</span>
          </Button>
        </motion.div>

        {/* Sleek 3-Step Tactical Workflow Strip */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="max-w-3xl mx-auto"
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-6 py-4 rounded-2xl bg-surface/80 border border-white/10 shadow-lg backdrop-blur-md text-xs sm:text-sm font-semibold text-muted">
            <div className="flex items-center gap-2 text-foreground font-bold">
              <span className="w-6 h-6 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-xs font-black shrink-0">1</span>
              <span>Drag C/VC Armbands</span>
            </div>
            <ArrowRight className="hidden sm:block w-4 h-4 text-muted/50 shrink-0" />
            <div className="flex items-center gap-2 text-foreground font-bold">
              <span className="w-6 h-6 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center text-xs font-black shrink-0">2</span>
              <span>4 Tactical Managers</span>
            </div>
            <ArrowRight className="hidden sm:block w-4 h-4 text-muted/50 shrink-0" />
            <div className="flex items-center gap-2 text-foreground font-bold">
              <span className="w-6 h-6 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center text-xs font-black shrink-0">3</span>
              <span>Pick Tactical Pathways</span>
            </div>
          </div>
        </motion.div>

        {/* 3 Spacious Entry Cards */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="pt-2"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 max-w-5xl mx-auto">
            {/* Card 1: Start free */}
            <Card
              interactive
              className="text-left flex flex-col justify-between h-full p-2 border-white/10 bg-surface/85 backdrop-blur-xl shadow-xl"
              onClick={() => setCreateModalOpen(true)}
            >
              <CardHeader className="p-6 pb-4">
                <div className="w-12 h-12 rounded-2xl bg-primary-subtle text-primary border border-primary/30 flex items-center justify-center mb-3 shadow-sm">
                  <Sparkles className="w-6 h-6" />
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black">{t.createTeamBtn}</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Create an independent team and receive your owner key.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" className="w-full text-xs font-bold h-12 rounded-xl">
                  {t.createTeamBtn}
                </Button>
              </CardContent>
            </Card>

            {/* Card 2: Join with code */}
            <Card
              interactive
              className="text-left flex flex-col justify-between h-full p-2 border-white/10 bg-surface/85 backdrop-blur-xl shadow-xl"
              onClick={() => setJoinModalOpen(true)}
            >
              <CardHeader className="p-6 pb-4">
                <div className="w-12 h-12 rounded-2xl bg-accent-subtle text-accent border border-accent/30 flex items-center justify-center mb-3 shadow-sm">
                  <KeyRound className="w-6 h-6" />
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black">{t.joinWithCodeBtn}</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Enter the team code provided by your coach or captain.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" className="w-full text-xs font-bold h-12 rounded-xl">
                  {t.joinWithCodeBtn}
                </Button>
              </CardContent>
            </Card>

            {/* Card 3: Try demo */}
            <Card
              interactive
              className="text-left flex flex-col justify-between h-full p-2 border-white/10 bg-surface/85 backdrop-blur-xl shadow-xl"
              onClick={handleTryDemo}
            >
              <CardHeader className="p-6 pb-4">
                <div className="w-12 h-12 rounded-2xl bg-warn/15 text-warn border border-warn/30 flex items-center justify-center mb-3 shadow-sm">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black">MeshMat World XI</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Instant access to the seeded World XI with real legends.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" loading={demoLoading} className="w-full text-xs font-bold h-12 rounded-xl">
                  Explore Squad
                </Button>
              </CardContent>
            </Card>
          </div>
        </motion.div>

        {/* Live Interactive Pitch Showcase */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.25 }}
          className="pt-6 space-y-4"
        >
          <div className="text-center space-y-1">
            <h2 className="text-2xl sm:text-3xl font-black tracking-tight text-foreground">
              Tactical Fixes Brought to Life
            </h2>
            <p className="text-xs sm:text-sm text-muted max-w-lg mx-auto">
              Compare <strong>Now</strong> vs <strong>Fix</strong> formations and animate tactical passing lanes.
            </p>
          </div>

          <div className="p-4 sm:p-6 rounded-3xl border border-white/15 bg-surface/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl">
            <InteractivePitch
              adjustmentId="adj_drop_dm"
              showAdjustmentPicker={true}
            />
          </div>
        </motion.div>
      </div>

      {/* Footer */}
      <footer className="border-t border-border/60 py-6 px-4 text-center text-xs text-muted">
        <div className="max-w-5xl mx-auto flex flex-col sm:flex-row items-center justify-between gap-2">
          <span>MeshMat &copy; 2026 — Built on Relate Embedded Graph</span>
          <div className="flex items-center gap-3 text-[11px] font-mono">
            <span>Cypher 25</span>
            <span>&bull;</span>
            <span>Mobile-First 390px</span>
            <span>&bull;</span>
            <span>Deterministic Graph</span>
          </div>
        </div>
      </footer>

      {/* Modals */}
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

      {/* Full-Screen Glass Stadium TIP Loader */}
      <TacticalLoader
        isLoading={fullscreenLoading}
        mode="fullscreen"
        delayMs={0}
      />
    </main>
  );
}

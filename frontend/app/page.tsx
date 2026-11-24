"use client";

import React, { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { CreateTeamModal } from "@/components/modals/create-team-modal";
import { JoinTeamModal } from "@/components/modals/join-team-modal";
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
import { TacticalLoader } from "@/components/tactical-loader";
import { LanguageSelector } from "@/components/language-selector";
import { getStoredLanguage } from "@/lib/languages";
import { api } from "@/lib/api";
import { cn } from "@/lib/utils";

const COUNTRIES_AND_CONTINENTS = [
  { id: "India", label: "India", flag: "🇮🇳", iconStars: "Chhetri • Bhutia" },
  { id: "England", label: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿", iconStars: "Kane • Rooney" },
  { id: "Spain", label: "Spain", flag: "🇪🇸", iconStars: "Rodri • Iniesta" },
  { id: "Germany", label: "Germany", flag: "🇩🇪", iconStars: "Kimmich • Kroos" },
  { id: "Brazil", label: "Brazil", flag: "🇧🇷", iconStars: "Vinicius • Ronaldinho" },
  { id: "Argentina", label: "Argentina", flag: "🇦🇷", iconStars: "Messi • Maradona" },
  { id: "France", label: "France", flag: "🇫🇷", iconStars: "Mbappé • Zidane" },
  { id: "Japan / Korea", label: "Japan / Korea", flag: "🇯🇵🇰🇷", iconStars: "Son • Park Ji-sung" },
  { id: "USA / Mexico", label: "USA / Mexico", flag: "🇺🇸🇲🇽", iconStars: "Pulisic • Dempsey" },
  { id: "Nigeria / Morocco", label: "Nigeria / Morocco", flag: "🇳🇬🇲🇦", iconStars: "Hakimi • Okocha" },
];

export default function HomePage() {
  const router = useRouter();
  const { session, loginDemo } = useAuth();

  const [selectedRegion, setSelectedRegion] = useState<string>("England");
  const [selectedLanguage, setSelectedLanguage] = useState<string>("English");

  useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRegion = localStorage.getItem("meshmat_selected_region");
      if (storedRegion) setSelectedRegion(storedRegion);
      const storedLang = localStorage.getItem("meshmat_preferred_language");
      if (storedLang) setSelectedLanguage(storedLang);
    }
  }, []);

  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [joinModalOpen, setJoinModalOpen] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  const [jumpLoading, setJumpLoading] = useState(false);
  const [fullscreenLoading, setFullscreenLoading] = useState(false);

  const handleSelectRegion = (region: string) => {
    setSelectedRegion(region);
    if (typeof window !== "undefined") {
      localStorage.setItem("meshmat_selected_region", region);
    }
    api.setTeamRegion(region).catch(() => {});
  };

  // 1-Click Fast Flow: "See the demo team's problem" (Result in 10 seconds)
  const handleSeeDemoProblem = async () => {
    setFullscreenLoading(true);
    setJumpLoading(true);
    try {
      await api.setTeamRegion(selectedRegion).catch(() => {});
      await loginDemo("Demo Judge");
      router.push("/simulate");
    } catch {
      // route anyway if demo session exists
      router.push("/simulate");
    }
  };

  // Try demo button
  const handleTryDemo = async () => {
    setFullscreenLoading(true);
    setDemoLoading(true);
    try {
      await api.setTeamRegion(selectedRegion).catch(() => {});
      await loginDemo("Demo Explorer");
      router.push("/squad");
    } catch {
      router.push("/squad");
    }
  };

  return (
    <main className="min-h-screen flex flex-col justify-between">
      {/* Hero Section */}
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 pt-10 pb-16 sm:pt-14 sm:pb-20 space-y-10">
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
              <span>Go to Simulate</span>
              <ArrowRight className="w-4 h-4" />
            </Button>
          </motion.div>
        )}

        {/* Hero Title & Value Proposition */}
        <div className="text-center space-y-4 max-w-4xl mx-auto">
          <motion.h1
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="text-4xl sm:text-6xl lg:text-7xl font-black tracking-tight text-foreground leading-[1.06]"
          >
            Connected Football Intelligence
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 0.1 }}
            className="text-lg sm:text-xl text-muted max-w-2xl mx-auto leading-relaxed font-normal"
          >
            Connect separate player struggles into team tactical patterns, animated pitch fixes, and training drills.
          </motion.p>
        </div>

        {/* Region / Country and Preferred Language Selector on Cold Start */}
        <motion.div
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.13 }}
          className="max-w-4xl mx-auto grid grid-cols-1 lg:grid-cols-12 gap-3.5 items-stretch"
        >
          {/* Country / Continent Selector */}
          <div className="lg:col-span-8 p-4 sm:p-5 rounded-3xl bg-surface/85 border border-white/10 shadow-xl backdrop-blur-xl space-y-3 flex flex-col justify-between">
            <div className="flex items-center justify-between">
              <span className="text-xs font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                Select Your Country / Continent (Physics & XI Roster)
              </span>
              <span className="text-[11px] font-mono text-primary font-bold">
                {selectedRegion} Selected
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-5 gap-2">
              {COUNTRIES_AND_CONTINENTS.map((country) => {
                const isSelected = selectedRegion === country.id;
                return (
                  <button
                    key={country.id}
                    onClick={() => handleSelectRegion(country.id)}
                    className={cn(
                      "p-2 rounded-xl border text-left transition-all duration-200 flex flex-col justify-between gap-1",
                      isSelected
                        ? "bg-amber-400/15 border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)] ring-1 ring-amber-400/50"
                        : "bg-surface-2 hover:bg-white/[0.06] border-white/10 text-muted hover:text-foreground"
                    )}
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-base">{country.flag}</span>
                      {isSelected && <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-ping" />}
                    </div>
                    <span className={cn("text-xs font-extrabold truncate", isSelected ? "text-amber-300" : "text-foreground")}>
                      {country.label}
                    </span>
                    <span className="text-[9px] font-mono text-muted truncate">
                      {country.iconStars}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Preferred Language Selector (50+ Languages) */}
          <div className="lg:col-span-4 p-4 sm:p-5 rounded-3xl bg-surface/85 border border-white/10 shadow-xl backdrop-blur-xl space-y-3 flex flex-col justify-between">
            <div className="space-y-1">
              <span className="text-xs font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-amber-400" />
                Preferred Language
              </span>
              <p className="text-[11px] text-muted leading-tight">
                Coach Ralf Rangnick AI directives adapt to your chosen language.
              </p>
            </div>

            <div className="pt-0.5">
              <LanguageSelector
                value={selectedLanguage}
                onChange={(lang) => {
                  setSelectedLanguage(lang);
                  if (typeof window !== "undefined") {
                    localStorage.setItem("meshmat_preferred_language", lang);
                  }
                }}
                label=""
              />
            </div>

            <div className="pt-2 border-t border-white/10 flex items-center justify-between text-[11px] font-mono text-muted">
              <span>Active Tactical Voice:</span>
              <span className="text-amber-400 font-bold truncate max-w-[130px]">{selectedLanguage}</span>
            </div>
          </div>
        </motion.div>

        {/* Single High-Impact Primary CTA */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.15 }}
          className="max-w-md mx-auto"
        >
          <Button
            variant="primary"
            size="lg"
            loading={jumpLoading}
            onClick={handleSeeDemoProblem}
            className="w-full text-base sm:text-lg font-black gap-2.5 h-14 sm:h-16 rounded-2xl"
          >
            <Play className="w-5 h-5 fill-current" />
            <span>Launch Demo Team</span>
          </Button>
        </motion.div>

        {/* Sleek 3-Step Interactive Coach Cue Strip */}
        <motion.div
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.18 }}
          className="max-w-3xl mx-auto"
        >
          <div className="flex flex-col sm:flex-row items-center justify-between gap-3 px-5 py-3 rounded-2xl bg-surface/80 border border-white/10 shadow-lg backdrop-blur-md text-xs sm:text-sm font-semibold text-muted">
            <div className="flex items-center gap-2 text-foreground font-bold">
              <span className="w-5 h-5 rounded-full bg-amber-400 text-slate-950 flex items-center justify-center text-[11px] font-black shrink-0">1</span>
              <span>Drag C/VC Armbands</span>
            </div>
            <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-muted/50 shrink-0" />
            <div className="flex items-center gap-2 text-foreground font-bold">
              <span className="w-5 h-5 rounded-full bg-emerald-400 text-slate-950 flex items-center justify-center text-[11px] font-black shrink-0">2</span>
              <span>Drag or Double-Tap Ball</span>
            </div>
            <ArrowRight className="hidden sm:block w-3.5 h-3.5 text-muted/50 shrink-0" />
            <div className="flex items-center gap-2 text-foreground font-bold">
              <span className="w-5 h-5 rounded-full bg-cyan-400 text-slate-950 flex items-center justify-center text-[11px] font-black shrink-0">3</span>
              <span>Pick Tactical Pathway</span>
            </div>
          </div>
        </motion.div>

        {/* The 3 Clean Equal-Height Entry Cards */}
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.2 }}
          className="pt-4"
        >
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-5 max-w-5xl mx-auto">
            {/* Card 1: Start free */}
            <Card
              interactive
              className="text-left flex flex-col justify-between h-full"
              onClick={() => setCreateModalOpen(true)}
            >
              <CardHeader className="p-6 pb-4">
                <div className="w-12 h-12 rounded-xl bg-primary-subtle text-primary border border-primary/30 flex items-center justify-center mb-3 shadow-sm">
                  <Sparkles className="w-6 h-6" />
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black">Start Free</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Create a team and get your owner key.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" className="w-full text-xs font-bold h-11">
                  Create Team
                </Button>
              </CardContent>
            </Card>

            {/* Card 2: Join with code */}
            <Card
              interactive
              className="text-left flex flex-col justify-between h-full"
              onClick={() => setJoinModalOpen(true)}
            >
              <CardHeader className="p-6 pb-4">
                <div className="w-12 h-12 rounded-xl bg-accent-subtle text-accent border border-accent/30 flex items-center justify-center mb-3 shadow-sm">
                  <KeyRound className="w-6 h-6" />
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black">Join With Code</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Enter the code from your coach or captain.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" className="w-full text-xs font-bold h-11">
                  Enter Code
                </Button>
              </CardContent>
            </Card>

            {/* Card 3: Try demo */}
            <Card
              interactive
              className="text-left flex flex-col justify-between h-full"
              onClick={handleTryDemo}
            >
              <CardHeader className="p-6 pb-4">
                <div className="w-12 h-12 rounded-xl bg-warn/15 text-warn border border-warn/30 flex items-center justify-center mb-3 shadow-sm">
                  <ShieldCheck className="w-6 h-6" />
                </div>
                <CardTitle className="text-xl sm:text-2xl font-black">Try Demo</CardTitle>
                <CardDescription className="text-xs sm:text-sm">
                  Instant access to Apex FC with demo data.
                </CardDescription>
              </CardHeader>
              <CardContent className="p-6 pt-0">
                <Button variant="outline" size="md" loading={demoLoading} className="w-full text-xs font-bold h-11">
                  Launch Demo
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

          <div className="p-4 sm:p-6 rounded-2xl border border-white/15 bg-surface/90 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_12px_32px_rgba(0,0,0,0.45)] backdrop-blur-xl">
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

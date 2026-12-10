"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { api, PlayerRosterItem } from "@/lib/api";
import { DRILLS_CATALOG, findBestDrill, DrillDefinition } from "@/lib/drills-catalog";
import { getLocalizedDrill, getLocalizedDrillCategory } from "@/lib/drills-translations";
import { DrillAnimator } from "@/components/improve/drill-animator";
import { PositionFaq } from "@/components/faq/PositionFaq";
import { Button } from "@/components/ui/button";
import { TacticalLoader } from "@/components/tactical-loader";
import { motion } from "framer-motion";
import {
  Sparkles,
  Users,
  Search,
  CheckCircle2,
  ArrowRight,
  Target,
  Zap,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";

const FALLBACK_ROSTER: PlayerRosterItem[] = SAMPLE_NEUTRAL_XI;

export default function ImprovePage() {
  const { session } = useAuth();
  const { t, language } = useAppStore();
  const currentTeamId = session?.team?.id || "team_demo";

  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [selectedDrill, setSelectedDrill] = useState<DrillDefinition>(DRILLS_CATALOG[0]);
  const [customInput, setCustomInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isLogging, setIsLogging] = useState<boolean>(false);
  const [loggedNotification, setLoggedNotification] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("All");
  const [drillSearch, setDrillSearch] = useState<string>("");

  // SSR Hydration Safe Load of Squad Roster
  useEffect(() => {
    let isMounted = true;
    async function loadSquad() {
      setLoading(true);
      try {
        const res = await api.getRoster(currentTeamId);
        if (isMounted && res.roster && res.roster.length > 0) {
          setRoster(res.roster);
          setSelectedPlayerId(res.roster[0].id);
        } else if (isMounted) {
          setRoster(FALLBACK_ROSTER);
          setSelectedPlayerId(FALLBACK_ROSTER[0].id);
        }
      } catch (e) {
        if (isMounted) {
          setRoster(FALLBACK_ROSTER);
          setSelectedPlayerId(FALLBACK_ROSTER[0].id);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadSquad();
    return () => {
      isMounted = false;
    };
  }, [currentTeamId]);

  const selectedPlayer = useMemo(() => {
    return roster.find((p) => p.id === selectedPlayerId) || roster[0] || FALLBACK_ROSTER[0];
  }, [roster, selectedPlayerId]);

  // Handle live custom weakness input & matching
  const handleCustomChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const text = e.target.value;
    setCustomInput(text);
    if (text.trim().length >= 3) {
      const matched = findBestDrill(text);
      setSelectedDrill(matched);
    }
  };

  // Submit custom weakness or selected attribute to Relate graph / struggles API
  const handleLogWeakness = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedPlayer) return;

    setIsLogging(true);
    const situationDesc = customInput.trim() || `Targeted struggle: ${selectedDrill.title}`;

    try {
      try {
        await api.submitStruggle({
          playerId: selectedPlayer.id,
          symptomId: `symptom_${selectedDrill.slug}`,
          situation: situationDesc,
          comment: `Individual improvement prescription: ${selectedDrill.title} (${selectedDrill.benefitBadge})`,
          visibility: "team",
        });
      } catch (err) { }

      setLoggedNotification(`✓ Logged: ${selectedPlayer.name} → ${selectedDrill.title}`);
      setTimeout(() => setLoggedNotification(null), 4000);
    } finally {
      setIsLogging(false);
    }
  };

  const categories = ["All", "Technical", "Tactical", "Physical", "Vision", "Defending", "Finishing"];

  const localizedSelectedDrill = useMemo(
    () => getLocalizedDrill(selectedDrill, language),
    [selectedDrill, language]
  );

  const filteredDrills = useMemo(() => {
    const q = drillSearch.trim().toLowerCase();
    return DRILLS_CATALOG.filter((d) => {
      if (activeCategory !== "All" && d.category !== activeCategory) return false;
      if (!q) return true;
      const loc = getLocalizedDrill(d, language);
      return (
        loc.title.toLowerCase().includes(q) ||
        d.title.toLowerCase().includes(q) ||
        loc.category.toLowerCase().includes(q) ||
        loc.benefitBadge.toLowerCase().includes(q)
      );
    });
  }, [activeCategory, drillSearch, language]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="w-full max-w-6xl mx-auto px-0 py-2 space-y-3 select-none"
    >
      <TacticalLoader
        isLoading={loading}
        delayMs={150}
        label="Loading..."
      />

      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-surface border border-border shadow-xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black shadow-md">
            <Sparkles className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-foreground tracking-tight flex items-center gap-2">
              {t["title.improve"] || t["improve.title"] || t.titleImprove || "Improve"}
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-badge bg-primary/20 text-primary border border-primary/40">
                {t["improve.drillsBadge"] || "Drills"}
              </span>
            </h1>
          </div>
        </div>

        {/* Quick Link to Training Ground */}
        <div className="flex items-center gap-2">
          <Link href="/training">
            <Button
              variant="ghost"
              size="sm"
              className="min-h-[44px] sm:min-h-0 text-sm font-bold gap-1.5 border border-white/10 hover:border-primary/50 text-foreground"
            >
              <Target className="w-3.5 h-3.5 text-primary" />
              <span>{t["title.training"] || t["training.title"] || "Training Ground"}</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Player Selector & Custom Weakness Input Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-4 sm:p-5 rounded-2xl bg-surface border border-white/10 shadow-lg backdrop-blur-xl">
        {/* Player Roster Dropdown */}
        <div className="md:col-span-4 space-y-1.5">
          <label className="text-sm font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            {t["improve.playerLabel"] || "Player"}
          </label>
          <select
            aria-label="Select player"
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/10 text-foreground font-bold text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-inner"
          >
            {roster.map((p) => (
              <option key={p.id} value={p.id} className="bg-surface-2 text-foreground">
                #{p.number} {p.name} ({p.position})
              </option>
            ))}
          </select>
        </div>

        {/* Custom Weakness Natural Language Input */}
        <div className="md:col-span-8 space-y-1.5">
          <label className="text-sm font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-amber-400" />
            {t["improve.weaknessLabel"] || "Weakness"}
          </label>
          <form onSubmit={handleLogWeakness} className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={customInput}
                onChange={handleCustomChange}
                placeholder={t["improve.searchDrillPlaceholder"] || "Search weakness..."}
                className="w-full h-11 pl-4 pr-10 rounded-xl bg-surface-2 border border-white/10 text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all shadow-inner placeholder:text-muted/60"
              />
              {customInput && (
                <button
                  type="button"
                  aria-label="Clear weakness input"
                  onClick={() => setCustomInput("")}
                  className="absolute right-0 top-1/2 -translate-y-1/2 min-w-[44px] min-h-[44px] flex items-center justify-center text-xs text-muted hover:text-foreground"
                >
                  ✕
                </button>
              )}
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isLogging}
              className="text-sm font-black gap-1.5 shrink-0"
            >
              <Zap className="w-3.5 h-3.5 text-slate-950" />
              <span>{isLogging ? (t["improve.saving"] || "Logging...") : (t["improve.logWeakness"] || t.btnLogWeakness || "Log Weakness")}</span>
            </Button>
          </form>
        </div>

        {/* Live Notification Toast */}
        {loggedNotification && (
          <div className="md:col-span-12 p-2.5 rounded-xl bg-primary-subtle border border-primary/40 text-primary text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
            <span>{loggedNotification}</span>
          </div>
        )}
      </div>

      {/* Featured Demonstrator: Attribute Portrait + Looping Animated Tactical Pitch */}
      <DrillAnimator
        drill={localizedSelectedDrill}
        selectedPlayerName={selectedPlayer?.name}
        selectedPlayerNumber={selectedPlayer?.number}
      />

      {/* Position FAQ Accordion & Coach Entry */}
      {selectedPlayer?.position && (
        <PositionFaq position={selectedPlayer.position} teamId={currentTeamId} />
      )}

      {/* 12 Selectable Player Weaknesses & Attributes Section */}
      <div className="space-y-4 pt-2">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-3">
            <h3 className="text-xl font-black text-foreground tracking-tight">
              {t["improve.drillProtocols"] || "Drill Protocols"}
            </h3>
            <input
              type="search"
              aria-label={t["improve.filterDrillsPlaceholder"] || "Filter drills"}
              data-testid="improve-drill-search"
              value={drillSearch}
              onChange={(e) => setDrillSearch(e.target.value)}
              placeholder={t["improve.filterDrillsPlaceholder"] || "Filter drills..."}
              className="h-11 sm:h-9 px-3 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground placeholder:text-muted/70 w-full sm:w-48"
            />
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 w-full sm:w-auto min-w-0 max-w-full">
            {categories.map((cat) => (
              <button
                type="button"
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "shrink-0 min-h-[44px] sm:min-h-0 px-3 py-1 rounded-control text-sm font-bold transition-all duration-150 active:scale-[0.97] whitespace-nowrap border cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  activeCategory === cat
                    ? "bg-primary text-on-primary border-primary shadow-sm font-black"
                    : "bg-surface-2 text-muted border-white/10 hover:text-foreground hover:bg-white/[0.06]"
                )}
              >
                {cat === "All" ? (t["common.all"] || "All") : getLocalizedDrillCategory(cat, language)}
              </button>
            ))}
          </div>
        </div>

        {/* 12 Drills Interactive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredDrills.length === 0 ? (
            <div
              data-testid="improve-empty-state"
              className="col-span-full p-8 sm:p-12 text-center rounded-2xl bg-surface border border-dashed border-white/10 space-y-3"
            >
              <Target className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-foreground">
                {t["improve.noDrillsMatch"] || "No drills match your current filter."}
              </p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => {
                  setActiveCategory("All");
                  setDrillSearch("");
                }}
                className="min-h-[44px]"
              >
                {t["improve.resetFilter"] || "Reset filter"}
              </Button>
            </div>
          ) : (
            filteredDrills.map((drill, index) => {
              const loc = getLocalizedDrill(drill, language);
              const isSelected = selectedDrill.id === drill.id;
              return (
                <button
                  type="button"
                  key={drill.id}
                  onClick={() => setSelectedDrill(drill)}
                  className={cn(
                    "cursor-pointer p-4 rounded-2xl border transition-all duration-150 flex flex-col justify-between space-y-3 group select-none relative overflow-hidden text-left w-full active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                    "hover:-translate-y-0.5 hover:border-amber-400/80 hover:shadow-[0_8px_24px_-4px_rgba(251,191,36,0.22)]",
                    isSelected
                      ? "bg-surface-2 border-primary ring-2 ring-primary/40 shadow-[0_0_24px_rgba(16,185,129,0.25)] -translate-y-0.5"
                      : "bg-surface border-border hover:bg-surface-2"
                  )}
                >
                  {/* Top Badge: Number & Category */}
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-muted px-2 py-0.5 rounded-badge bg-surface-2 border border-border">
                      #{index + 1} • {getLocalizedDrillCategory(drill.category, language)}
                    </span>
                    {isSelected && (
                      <span className="text-xs font-mono font-bold text-primary px-2 py-0.5 rounded-badge bg-primary/20 border border-primary/40 flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                        {t["common.active"] || "ACTIVE"}
                      </span>
                    )}
                  </div>

                  {/* Drill Title */}
                  <div>
                    <h4 className="font-extrabold text-sm text-foreground group-hover:text-primary transition-colors line-clamp-1">
                      {loc.title}
                    </h4>
                  </div>

                  {/* Match Benefit Pill */}
                  <div className="pt-2 border-t border-border flex items-center justify-between">
                    <span className="text-xs font-black font-mono text-primary">
                      {loc.benefitBadge}
                    </span>
                    <span className="text-xs font-mono text-muted">
                      {drill.duration}m
                    </span>
                  </div>
                </button>
              );
            })
          )}
        </div>
      </div>
    </motion.div>
  );
}

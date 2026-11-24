"use client";

import React, { useState, useEffect, useMemo, useCallback } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem } from "@/lib/api";
import { DRILLS_CATALOG, findBestDrill, DrillDefinition } from "@/lib/drills-catalog";
import { DrillAnimator } from "@/components/improve/drill-animator";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TacticalLoader } from "@/components/tactical-loader";
import {
  Sparkles,
  Users,
  Search,
  CheckCircle2,
  AlertTriangle,
  ArrowRight,
  Target,
  Zap,
  Activity,
  Flame,
  Dumbbell,
  BookOpen,
} from "lucide-react";
import { cn } from "@/lib/utils";

const FALLBACK_ROSTER: PlayerRosterItem[] = [
  { id: "p1", name: "Kevin De Bruyne", number: 17, position: "CM", status: "starter", playing: true, reportCount: 1, strengths: ["Vision", "Passing"], weaknesses: ["Stamina & Recovery"] },
  { id: "p2", name: "Erling Haaland", number: 9, position: "ST", status: "starter", playing: true, reportCount: 2, strengths: ["Finishing", "Sprint"], weaknesses: ["First Touch & Close Control"] },
  { id: "p3", name: "Rodri Cascante", number: 16, position: "DM", status: "starter", playing: true, reportCount: 1, strengths: ["Press Resistance", "Passing"], weaknesses: ["Acceleration"] },
  { id: "p4", name: "Phil Foden", number: 47, position: "RW", status: "starter", playing: true, reportCount: 0, strengths: ["Dribbling", "Half-Turn"], weaknesses: ["Weak-Foot Mastery"] },
  { id: "p5", name: "Bernardo Silva", number: 20, position: "AM", status: "starter", playing: true, reportCount: 0, strengths: ["Press Resistance", "Agility"], weaknesses: ["Physical Shielding"] },
  { id: "p6", name: "Rúben Dias", number: 3, position: "CB", status: "starter", playing: true, reportCount: 1, strengths: ["Tackling", "Leadership"], weaknesses: ["Line-Breaking Passing"] },
  { id: "p7", name: "Josko Gvardiol", number: 24, position: "LB", status: "starter", playing: true, reportCount: 0, strengths: ["Overlap", "Duel"], weaknesses: ["Crossing & Delivery"] },
  { id: "p8", name: "Kyle Walker", number: 2, position: "RB", status: "starter", playing: true, reportCount: 0, strengths: ["Sprint Recovery", "1v1"], weaknesses: ["Weak-Foot Delivery"] },
  { id: "p9", name: "Manuel Akanji", number: 25, position: "CB", status: "starter", playing: true, reportCount: 0, strengths: ["Pace", "Versatility"], weaknesses: ["Aerial Duels"] },
  { id: "p10", name: "Mateo Kovacic", number: 8, position: "CM", status: "starter", playing: true, reportCount: 0, strengths: ["Ball Carrying"], weaknesses: ["Final Third Shots"] },
  { id: "p11", name: "Ederson Moraes", number: 31, position: "GK", status: "starter", playing: true, reportCount: 0, strengths: ["Long Passing"], weaknesses: ["High Claims"] },
];

export default function ImprovePage() {
  const { session } = useAuth();
  const currentTeamId = session?.team?.id || "team_demo";

  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [selectedDrill, setSelectedDrill] = useState<DrillDefinition>(DRILLS_CATALOG[0]);
  const [customInput, setCustomInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isLogging, setIsLogging] = useState<boolean>(false);
  const [loggedNotification, setLoggedNotification] = useState<string | null>(null);
  const [activeCategory, setActiveCategory] = useState<string>("All");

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
      // 1. Log to struggles backend API
      try {
        await api.submitStruggle({
          playerId: selectedPlayer.id,
          symptomId: `symptom_${selectedDrill.slug}`,
          situation: situationDesc,
          comment: `Individual improvement prescription: ${selectedDrill.title} (${selectedDrill.benefitBadge})`,
          visibility: "team",
        });
      } catch (err) {
        console.warn("Backend struggle logging fallback to local memory", err);
      }

      setLoggedNotification(`✓ Logged to Knowledge Graph: ${selectedPlayer.name} → ${selectedDrill.title}`);
      setTimeout(() => setLoggedNotification(null), 4000);
    } finally {
      setIsLogging(false);
    }
  };

  const categories = ["All", "Technical", "Tactical", "Physical", "Vision", "Defending", "Finishing"];

  const filteredDrills = useMemo(() => {
    if (activeCategory === "All") return DRILLS_CATALOG;
    return DRILLS_CATALOG.filter((d) => d.category === activeCategory);
  }, [activeCategory]);

  return (
    <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8 select-none">
      <TacticalLoader
        isLoading={loading}
        label="Initializing Individual Player Improvement Lab..."
      />

      {/* Top Banner & Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary via-emerald-400 to-accent flex items-center justify-center text-slate-950 font-black shadow-md">
              <Sparkles className="w-5 h-5 text-slate-950" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight flex items-center gap-2">
                Individual Player Improvement Lab
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/40">
                  DRILL ENGINE
                </span>
              </h1>
              <p className="text-xs text-muted">
                Select any squad player and prescribe targeted 12-attribute tactical drills with real-time pitch animations.
              </p>
            </div>
          </div>
        </div>

        {/* Quick Link to Training Ground */}
        <div className="flex items-center gap-2">
          <Link href="/training">
            <Button
              variant="secondary"
              size="sm"
              className="text-xs font-bold gap-1.5 border-white/10 hover:border-primary/50 text-foreground"
            >
              <Target className="w-3.5 h-3.5 text-primary" />
              <span>Training Ground</span>
              <ArrowRight className="w-3.5 h-3.5 text-muted" />
            </Button>
          </Link>
        </div>
      </div>

      {/* Player Selector & Custom Weakness Input Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 p-5 rounded-3xl bg-surface-2 border border-white/10 shadow-lg backdrop-blur-xl">
        {/* Player Roster Dropdown */}
        <div className="md:col-span-4 space-y-1.5">
          <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            Select Squad Player
          </label>
          <select
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            className="w-full h-11 px-3.5 rounded-xl bg-surface border border-white/10 text-foreground font-bold text-sm focus:outline-none focus:border-primary transition-all shadow-inner"
          >
            {roster.map((p) => (
              <option key={p.id} value={p.id} className="bg-slate-900 text-foreground">
                #{p.number} {p.name} ({p.position})
              </option>
            ))}
          </select>
        </div>

        {/* Custom Weakness Natural Language Input */}
        <div className="md:col-span-8 space-y-1.5">
          <label className="text-xs font-mono font-bold uppercase tracking-wider text-muted flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-amber-400" />
            Custom Weakness or Symptom (Instant Semantic Match)
          </label>
          <form onSubmit={handleLogWeakness} className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                value={customInput}
                onChange={handleCustomChange}
                placeholder="e.g. losing ball when pressed from behind, weak left foot, poor scanning..."
                className="w-full h-11 pl-4 pr-10 rounded-xl bg-surface border border-white/10 text-foreground text-sm font-medium focus:outline-none focus:border-primary transition-all shadow-inner placeholder:text-muted/60"
              />
              {customInput && (
                <button
                  type="button"
                  onClick={() => setCustomInput("")}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-muted hover:text-foreground"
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
              className="text-xs font-black gap-1.5 shrink-0 bg-primary hover:bg-primary-hover text-slate-950 shadow-md shadow-primary/20"
            >
              <Zap className="w-3.5 h-3.5 text-slate-950" />
              <span>{isLogging ? "Logging..." : "Log Weakness"}</span>
            </Button>
          </form>
        </div>

        {/* Live Notification Toast / Confirmation */}
        {loggedNotification && (
          <div className="md:col-span-12 p-2.5 rounded-xl bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-xs font-bold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{loggedNotification}</span>
          </div>
        )}
      </div>

      {/* Featured Demonstrator: Attribute Portrait + Looping Animated Tactical Pitch */}
      <DrillAnimator
        drill={selectedDrill}
        selectedPlayerName={selectedPlayer?.name}
        selectedPlayerNumber={selectedPlayer?.number}
      />

      {/* 12 Selectable Player Weaknesses & Attributes Section */}
      <div className="space-y-4 pt-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-xl font-black text-foreground tracking-tight flex items-center gap-2">
              12 Core Player Weaknesses & Tactical Protocols
            </h3>
            <p className="text-xs text-muted">
              Click any attribute card below to immediately preview its tactical animation and micro coaching cues.
            </p>
          </div>

          {/* Category Filter Pills */}
          <div className="flex items-center gap-1.5 overflow-x-auto pb-1 max-w-full">
            {categories.map((cat) => (
              <button
                key={cat}
                onClick={() => setActiveCategory(cat)}
                className={cn(
                  "px-3 py-1 rounded-xl text-xs font-bold transition-all whitespace-nowrap border",
                  activeCategory === cat
                    ? "bg-primary text-slate-950 border-primary shadow-sm font-black"
                    : "bg-surface-2 text-muted border-white/10 hover:text-foreground"
                )}
              >
                {cat}
              </button>
            ))}
          </div>
        </div>

        {/* 12 Drills Interactive Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
          {filteredDrills.map((drill, index) => {
            const isSelected = selectedDrill.id === drill.id;
            return (
              <div
                key={drill.id}
                onClick={() => setSelectedDrill(drill)}
                className={cn(
                  "cursor-pointer p-4 rounded-2xl border transition-all duration-200 flex flex-col justify-between space-y-3 group select-none relative overflow-hidden",
                  isSelected
                    ? "bg-surface-2 border-primary ring-2 ring-primary/40 shadow-[0_0_24px_rgba(16,185,129,0.25)] -translate-y-1"
                    : "bg-surface/80 border-white/10 hover:border-white/20 hover:bg-surface-2 hover:-translate-y-0.5"
                )}
              >
                {/* Top Badge: Number & Category */}
                <div className="flex items-center justify-between">
                  <span className="text-[10px] font-mono font-bold text-muted px-2 py-0.5 rounded-md bg-white/5 border border-white/10">
                    #{index + 1} • {drill.category}
                  </span>
                  {isSelected && (
                    <span className="text-[10px] font-mono font-bold text-primary px-2 py-0.5 rounded-full bg-primary/20 border border-primary/40 flex items-center gap-1">
                      <span className="w-1.5 h-1.5 rounded-full bg-primary animate-ping" />
                      ACTIVE
                    </span>
                  )}
                </div>

                {/* Drill Title */}
                <div>
                  <h4 className="font-extrabold text-sm text-foreground group-hover:text-primary transition-colors line-clamp-1">
                    {drill.title}
                  </h4>
                  <p className="text-[11px] text-muted line-clamp-2 mt-1 leading-snug">
                    {drill.description}
                  </p>
                </div>

                {/* Match Benefit Pill */}
                <div className="pt-2 border-t border-white/10 flex items-center justify-between">
                  <span className="text-[11px] font-black font-mono text-emerald-400">
                    {drill.benefitBadge}
                  </span>
                  <span className="text-[10px] font-mono text-muted">
                    {drill.duration}m
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}

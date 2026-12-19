"use client";

import React, { useState, useEffect, useMemo } from "react";
import Link from "next/link";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { api, LoggedWeaknessItem, PlayerRosterItem } from "@/lib/api";
import { DRILLS_CATALOG, findBestDrill, getDrillById, DrillDefinition } from "@/lib/drills-catalog";
import dynamic from "next/dynamic";
import { getLocalizedDrill } from "@/lib/drills-translations";

const DrillAnimator = dynamic(
  () => import("@/components/improve/drill-animator").then((m) => m.DrillAnimator),
  { ssr: false }
);
const PositionFaq = dynamic(
  () => import("@/components/faq/PositionFaq").then((m) => m.PositionFaq),
  { ssr: false }
);
import { Button } from "@/components/ui/button";
import { CardListSkeleton } from "@/components/ui/skeleton";
import { DissolveSearchInput } from "@/components/ui/dissolve-search-input";
import {
  SearchAutocomplete,
  type SearchAutocompleteOption,
} from "@/components/ui/SearchAutocomplete";
import { TacticalLoader } from "@/components/tactical-loader";
import { motion } from "framer-motion";
import {
  TrendingUp,
  Users,
  Search,
  CheckCircle2,
  Target,
  Zap,
  Play,
  Trash2,
  Check,
  RotateCcw,
  ClipboardList,
} from "lucide-react";
import { cn } from "@/lib/utils";

import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { getStoredSquad, getUnaddressedWeaknesses } from "@/lib/v2-store";
import { getFormatSeedSquad } from "@/lib/simulate/format-engine";
import { normalizeMatchFormat } from "@/lib/formats";

const FALLBACK_ROSTER: PlayerRosterItem[] = SAMPLE_NEUTRAL_XI;
const WEAKNESS_STORAGE_PREFIX = "meshmat:logged-weaknesses:";

function readStoredWeaknesses(teamId: string): LoggedWeaknessItem[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(`${WEAKNESS_STORAGE_PREFIX}${teamId}`);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeStoredWeaknesses(teamId: string, items: LoggedWeaknessItem[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(`${WEAKNESS_STORAGE_PREFIX}${teamId}`, JSON.stringify(items));
  } catch { }
}

export default function ImprovePage() {
  const { session } = useAuth();
  const { t, language, matchFormat: storeMatchFormat } = useAppStore();
  const currentTeamId = session?.team?.id || "team_demo";
  const activeFormat = normalizeMatchFormat(session?.team?.format || storeMatchFormat);

  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [selectedDrill, setSelectedDrill] = useState<DrillDefinition>(DRILLS_CATALOG[0]);
  const [customInput, setCustomInput] = useState<string>("");
  const [loading, setLoading] = useState<boolean>(true);
  const [isLogging, setIsLogging] = useState<boolean>(false);
  const [loggedNotification, setLoggedNotification] = useState<string | null>(null);
  const [loggedWeaknesses, setLoggedWeaknesses] = useState<LoggedWeaknessItem[]>([]);
  const [playerFilter, setPlayerFilter] = useState<string>("all");
  const [weaknessSearch, setWeaknessSearch] = useState<string>("");
  const [drillRevision, setDrillRevision] = useState<number>(0);

  const unaddressedWeaknesses = useMemo(
    () => getUnaddressedWeaknesses(currentTeamId, loggedWeaknesses),
    [currentTeamId, loggedWeaknesses, drillRevision]
  );

  // Hydrate persisted logged weaknesses & merge with Relate backend
  useEffect(() => {
    let active = true;
    const localItems = readStoredWeaknesses(currentTeamId);
    setLoggedWeaknesses(localItems);

    api
      .getWeaknesses()
      .then((res) => {
        if (!active || !res?.weaknesses || res.weaknesses.length === 0) return;
        const byId = new Map<string, LoggedWeaknessItem>();
        for (const item of localItems) byId.set(item.id, item);
        for (const item of res.weaknesses) {
          if (item?.id && !byId.has(item.id)) byId.set(item.id, item);
        }
        const merged = Array.from(byId.values()).sort((a, b) =>
          (b.timestamp || "").localeCompare(a.timestamp || "")
        );
        setLoggedWeaknesses(merged);
        writeStoredWeaknesses(currentTeamId, merged);
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, [currentTeamId]);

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
          return;
        }
        const storedSquad = getStoredSquad();
        const storedRoster = (storedSquad?.roster || storedSquad?.players || []) as unknown as PlayerRosterItem[];
        if (isMounted && storedRoster.length > 0) {
          setRoster(storedRoster);
          setSelectedPlayerId(storedRoster[0].id);
          return;
        }
        const fmtSeed = getFormatSeedSquad(activeFormat);
        const seedRoster = fmtSeed.starters.length > 0 ? fmtSeed.starters : FALLBACK_ROSTER;
        if (isMounted) {
          setRoster(seedRoster);
          setSelectedPlayerId(seedRoster[0].id);
        }
      } catch (e) {
        if (isMounted) {
          const fmtSeed = getFormatSeedSquad(activeFormat);
          const seedRoster = fmtSeed.starters.length > 0 ? fmtSeed.starters : FALLBACK_ROSTER;
          setRoster(seedRoster);
          setSelectedPlayerId(seedRoster[0].id);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }
    loadSquad();
    return () => {
      isMounted = false;
    };
  }, [currentTeamId, activeFormat]);

  const selectedPlayer = useMemo(() => {
    return roster.find((p) => p.id === selectedPlayerId) || roster[0] || FALLBACK_ROSTER[0];
  }, [roster, selectedPlayerId]);

  const improveSearchOptions = useMemo<SearchAutocompleteOption<DrillDefinition>[]>(() => {
    const drillFormats = (drillId: string): string[] => {
      if (drillId === "first-touch" || drillId === "dribbling-1v1" || drillId === "press-resistance") {
        return ["5v5", "7v7"];
      }
      if (drillId === "scanning-vision" || drillId === "line-breaking-pass" || drillId === "counter-pressing") {
        return ["7v7", "9v9", "11v11"];
      }
      return ["9v9", "11v11"];
    };

    const drillOpts: SearchAutocompleteOption<DrillDefinition>[] = DRILLS_CATALOG.map((drill) => ({
      id: `drill:${drill.id}`,
      label: drill.title,
      subtitle: drill.benefitBadge,
      category: "Drill",
      secondaryChips: drillFormats(drill.id),
      keywords: [drill.category, drill.setup, drill.description, ...drill.tags],
      data: drill,
    }));

    const skillAndSymptomPresets: SearchAutocompleteOption<DrillDefinition>[] = [
      {
        id: "symptom:press-resistance",
        label: "Losing ball when pressed from behind",
        subtitle: "Symptom → Press Resistance & Shielding",
        category: "Symptom",
        secondaryChips: ["5v5", "7v7"],
        keywords: ["press", "behind", "shield", "turnover"],
        data: getDrillById("press-resistance") || DRILLS_CATALOG[0],
      },
      {
        id: "symptom:scanning-vision",
        label: "Slow head scan before receiving",
        subtitle: "Symptom → Scanning & Vision (Half-Turn)",
        category: "Symptom",
        secondaryChips: ["7v7", "9v9", "11v11"],
        keywords: ["scan", "vision", "shoulder", "half-turn"],
        data: getDrillById("scanning-vision") || DRILLS_CATALOG[1],
      },
      {
        id: "skill:first-touch",
        label: "First-touch orientation away from pressure",
        subtitle: "Skill → First Touch & Close Control",
        category: "Skill",
        secondaryChips: ["5v5", "7v7"],
        keywords: ["touch", "control", "cushion", "trap"],
        data: getDrillById("first-touch") || DRILLS_CATALOG[0],
      },
      {
        id: "skill:line-breaking-pass",
        label: "Line-breaking vertical pass timing",
        subtitle: "Skill → Line-Breaking Passing",
        category: "Skill",
        secondaryChips: ["9v9", "11v11"],
        keywords: ["pass", "vertical", "through", "central"],
        data: getDrillById("line-breaking-pass") || DRILLS_CATALOG[2],
      },
      {
        id: "skill:weak-foot",
        label: "Weak-foot receiving and release",
        subtitle: "Skill → Weak-Foot Mastery",
        category: "Skill",
        secondaryChips: ["5v5", "7v7"],
        keywords: ["weak foot", "left", "right", "two-footed"],
        data: getDrillById("weak-foot-mastery") || DRILLS_CATALOG[3],
      },
      {
        id: "symptom:counter-pressing",
        label: "Slow counter-press after possession loss",
        subtitle: "Symptom → Counter-Pressing (6-Second Rule)",
        category: "Symptom",
        secondaryChips: ["7v7", "9v9", "11v11"],
        keywords: ["transition", "counter", "press", "hunt"],
        data: getDrillById("counter-pressing") || DRILLS_CATALOG[10],
      },
    ];

    return [...skillAndSymptomPresets, ...drillOpts];
  }, []);

  // Handle live custom weakness input & matching
  const handleCustomValueChange = (text: string) => {
    setCustomInput(text);
  };

  const handleDebouncedLookup = (text: string) => {
    if (text.trim().length >= 3) {
      const matched = findBestDrill(text);
      setSelectedDrill(matched);
    }
  };

  // Submit custom weakness or selected attribute to localStorage & Relate graph
  const handleLogWeakness = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!selectedPlayer) return;

    setIsLogging(true);
    const situationDesc = customInput.trim() || `Targeted struggle: ${selectedDrill.title}`;
    const matchedDrill = customInput.trim().length >= 2 ? findBestDrill(situationDesc) : selectedDrill;
    setSelectedDrill(matchedDrill);

    const newItem: LoggedWeaknessItem = {
      id: `wk_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      playerId: selectedPlayer.id,
      playerName: selectedPlayer.name,
      position: selectedPlayer.position,
      weaknessText: situationDesc,
      matchedDrillId: matchedDrill.id,
      matchedDrillTitle: matchedDrill.title,
      timestamp: new Date().toISOString(),
      status: "open",
    };

    const nextItems = [newItem, ...loggedWeaknesses];
    setLoggedWeaknesses(nextItems);
    writeStoredWeaknesses(currentTeamId, nextItems);

    try {
      await Promise.allSettled([
        api.logWeakness(newItem),
        api.submitStruggle({
          playerId: selectedPlayer.id,
          symptomId: `symptom_${matchedDrill.slug}`,
          situation: situationDesc,
          comment: `Individual improvement prescription: ${matchedDrill.title} (${matchedDrill.benefitBadge})`,
          visibility: "team",
        }),
      ]);
      setCustomInput("");
      setLoggedNotification(`✓ Logged: ${selectedPlayer.name} → ${matchedDrill.title}`);
      setTimeout(() => setLoggedNotification(null), 4000);
    } finally {
      setIsLogging(false);
    }
  };

  const handleLoadDrillFromWeakness = (item: LoggedWeaknessItem) => {
    const drill = getDrillById(item.matchedDrillId) || findBestDrill(item.weaknessText);
    setSelectedDrill(drill);
    if (roster.some((p) => p.id === item.playerId)) {
      setSelectedPlayerId(item.playerId);
    }
    setLoggedNotification(`Loaded drill: ${drill.title} for ${item.playerName}`);
    setTimeout(() => setLoggedNotification(null), 3000);
  };

  const handleToggleWeaknessStatus = (item: LoggedWeaknessItem) => {
    const nextStatus: "open" | "resolved" = item.status === "open" ? "resolved" : "open";
    const nextItems = loggedWeaknesses.map((w) =>
      w.id === item.id ? { ...w, status: nextStatus } : w
    );
    setLoggedWeaknesses(nextItems);
    writeStoredWeaknesses(currentTeamId, nextItems);
    api.updateWeaknessStatus(item.id, nextStatus).catch(() => { });
  };

  const handleDeleteWeakness = (id: string) => {
    const nextItems = loggedWeaknesses.filter((w) => w.id !== id);
    setLoggedWeaknesses(nextItems);
    writeStoredWeaknesses(currentTeamId, nextItems);
    api.deleteWeakness(id).catch(() => { });
  };

  const localizedSelectedDrill = useMemo(
    () => getLocalizedDrill(selectedDrill, language),
    [selectedDrill, language]
  );

  const filteredWeaknesses = useMemo(() => {
    const q = weaknessSearch.trim().toLowerCase();
    return loggedWeaknesses.filter((w) => {
      if (playerFilter !== "all" && w.playerId !== playerFilter) return false;
      if (!q) return true;
      return (
        w.playerName.toLowerCase().includes(q) ||
        w.weaknessText.toLowerCase().includes(q) ||
        w.matchedDrillTitle.toLowerCase().includes(q) ||
        w.position.toLowerCase().includes(q)
      );
    });
  }, [loggedWeaknesses, playerFilter, weaknessSearch]);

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

      {/* Top Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-border/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-inner bg-primary-subtle border border-primary/30 flex items-center justify-center text-primary font-black">
            <TrendingUp className="w-5 h-5" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-foreground tracking-tight flex items-center gap-2">
              {t["title.improve"] || t["improve.title"] || t.titleImprove || "Improve"}
              <span className="text-xs font-mono font-bold px-2 py-0.5 rounded-badge bg-primary/15 text-primary border border-primary/40">
                {t["improve.drillsBadge"] || "Drills"}
              </span>
            </h1>
          </div>
        </div>

        {/* Quick Link to Training Ground */}
        <div className="flex items-center gap-2">
          <Link href="/training">
            <Button
              variant="outline"
              size="sm"
              className="min-h-[44px] sm:min-h-0 text-sm font-bold gap-1.5 text-foreground touch-manipulation"
            >
              <Target className="w-3.5 h-3.5 text-primary" />
              <span>{t["title.training"] || t["training.title"] || "Training Ground"}</span>
            </Button>
          </Link>
        </div>
      </div>

      {/* Player Selector & Custom Weakness Input Controls */}
      <div className="grid grid-cols-1 md:grid-cols-12 gap-4 py-3 border-b border-border/60">
        {/* Player Roster Dropdown */}
        <div className="md:col-span-4 space-y-1.5">
          <label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Users className="w-3.5 h-3.5 text-primary" />
            {t["improve.playerLabel"] || "Player"}
          </label>
          <select
            aria-label="Select player"
            value={selectedPlayerId}
            onChange={(e) => setSelectedPlayerId(e.target.value)}
            className="w-full h-11 px-3.5 rounded-control bg-surface-2 border border-border text-foreground font-bold text-sm focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all"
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
          <label className="text-sm font-semibold text-foreground flex items-center gap-1.5">
            <Search className="w-3.5 h-3.5 text-warn" />
            {t["improve.weaknessLabel"] || "Weakness"}
          </label>
          <form onSubmit={handleLogWeakness} className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2">
            <div className="flex-1 min-w-0">
              <SearchAutocomplete
                testId="improve-weakness-input"
                ariaLabel={t["improve.weaknessLabel"] || "Search skill, symptom, or weakness"}
                placeholder={t["improve.searchDrillPlaceholder"] || "Search skill, symptom, or weakness..."}
                value={customInput}
                onValueChange={handleCustomValueChange}
                onDebouncedChange={handleDebouncedLookup}
                options={improveSearchOptions}
                onSelect={(opt) => {
                  setCustomInput(opt.label);
                  if (opt.data) {
                    setSelectedDrill(opt.data);
                  } else {
                    setSelectedDrill(findBestDrill(opt.label));
                  }
                }}
                inputClassName="border-border"
              />
            </div>

            <Button
              type="submit"
              variant="primary"
              size="md"
              disabled={isLogging}
              className="min-h-[44px] text-sm font-semibold gap-1.5 shrink-0 touch-manipulation"
            >
              <Zap className="w-3.5 h-3.5" />
              <span>{isLogging ? (t["improve.saving"] || "Logging...") : (t["improve.logWeakness"] || t.btnLogWeakness || "Log Weakness")}</span>
            </Button>
          </form>
        </div>

        {/* Live Inline Confirmation Cue */}
        {loggedNotification && (
          <div className="md:col-span-12 px-3 py-2 rounded-xl bg-surface-2/80 border border-border text-foreground text-sm font-semibold flex items-center gap-2 animate-in fade-in">
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
            <span>{loggedNotification}</span>
          </div>
        )}
      </div>

      {/* Persistent Logged Weaknesses Section */}
      <section
        data-testid="logged-weaknesses-section"
        aria-label="Logged Weaknesses"
        className="py-3 border-b border-border/60 space-y-3"
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2.5">
            <ClipboardList className="w-5 h-5 text-warn shrink-0" aria-hidden="true" />
            <div>
              <h2 className="text-base sm:text-lg font-black text-foreground tracking-tight">
                Logged Weaknesses
              </h2>
              <p className="text-sm text-muted tabular-metric flex items-center gap-2">
                <span>{loggedWeaknesses.filter((w) => w.status === "open").length} open</span>
                <span>{loggedWeaknesses.filter((w) => w.status === "resolved").length} resolved</span>
              </p>
            </div>
            {unaddressedWeaknesses.length > 0 && (
              <Link
                href="/training?tab=schedule"
                data-testid="improve-unaddressed-cue"
                className="min-h-[44px] sm:min-h-0 inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-2/80 border border-border hover:border-primary/60 text-sm font-semibold text-foreground transition-colors touch-manipulation"
              >
                <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
                <span>
                  {unaddressedWeaknesses.length} unaddressed{" "}
                  {unaddressedWeaknesses.length === 1 ? "weakness" : "weaknesses"} — Log a targeted drill
                </span>
              </Link>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="w-full sm:w-56">
              <DissolveSearchInput
                type="search"
                aria-label="Filter logged weaknesses"
                data-testid="logged-weakness-search"
                value={weaknessSearch}
                onValueChange={setWeaknessSearch}
                placeholder="Filter weaknesses..."
                className="px-3 rounded-control bg-surface-2 border border-border text-foreground placeholder:text-muted"
              />
            </div>
            <select
              aria-label="Filter by player"
              data-testid="logged-weakness-player-filter"
              value={playerFilter}
              onChange={(e) => setPlayerFilter(e.target.value)}
              className="h-11 sm:h-9 px-3 rounded-control bg-surface-2 border border-border text-sm font-bold text-foreground"
            >
              <option value="all">All Players</option>
              {roster.map((p) => (
                <option key={p.id} value={p.id}>
                  #{p.number} {p.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {loading && loggedWeaknesses.length === 0 ? (
          <CardListSkeleton
            count={3}
            columns={1}
            showHeader={false}
            label="Loading logged weaknesses..."
          />
        ) : filteredWeaknesses.length === 0 ? (
          <div
            data-testid="logged-weaknesses-empty"
            className="p-5 text-center rounded-xl bg-surface-2/60 border border-dashed border-border text-sm text-muted space-y-2"
          >
            <p>
              {loggedWeaknesses.length === 0
                ? "No weaknesses logged yet. Enter a player weakness above and click Log Weakness."
                : "No logged weaknesses match your filter."}
            </p>
            {loggedWeaknesses.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setWeaknessSearch("");
                  setPlayerFilter("all");
                }}
                className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-lg bg-surface-2 border border-border text-foreground text-sm font-bold hover:border-primary/60 transition-colors cursor-pointer touch-manipulation"
              >
                Reset filter
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-border/60">
            {filteredWeaknesses.map((item) => {
              const isResolved = item.status === "resolved";
              return (
                <div
                  key={item.id}
                  data-testid={`logged-weakness-item-${item.id}`}
                  className={cn(
                    "py-3 flex flex-col sm:flex-row sm:items-center justify-between gap-3 transition-opacity",
                    isResolved && "opacity-75"
                  )}
                >
                  <div className="space-y-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-sm font-black text-foreground">
                        {item.playerName}
                      </span>
                      <span className="px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold bg-surface-2 border border-border text-muted">
                        {item.position}
                      </span>
                      <span className="px-2 py-0.5 rounded-badge text-xs font-mono font-bold bg-primary/15 text-primary border border-primary/35">
                        {item.matchedDrillTitle}
                      </span>
                      <span
                        className={cn(
                          "px-2 py-0.5 rounded-badge text-xs font-mono font-bold uppercase",
                          isResolved
                            ? "bg-primary/15 text-primary border border-primary/35"
                            : "bg-warn/15 text-warn border border-warn/35"
                        )}
                      >
                        {item.status}
                      </span>
                    </div>
                    <p
                      className={cn(
                        "text-sm text-muted break-words",
                        isResolved && "line-through"
                      )}
                    >
                      {item.weaknessText}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    <button
                      type="button"
                      data-testid={`load-weakness-drill-${item.id}`}
                      onClick={() => handleLoadDrillFromWeakness(item)}
                      className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-hover text-foreground text-sm font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                    >
                      <Play className="w-3 h-3 text-primary play-icon-optical" aria-hidden="true" />
                      <span>Load Drill</span>
                    </button>
                    <button
                      type="button"
                      data-testid={`toggle-weakness-status-${item.id}`}
                      onClick={() => handleToggleWeaknessStatus(item)}
                      className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-border bg-surface-2 hover:bg-surface-hover text-sm font-bold text-foreground inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                    >
                      {isResolved ? (
                        <>
                          <RotateCcw className="w-3 h-3" aria-hidden="true" />
                          <span>Reopen</span>
                        </>
                      ) : (
                        <>
                          <Check className="w-3 h-3 text-primary" aria-hidden="true" />
                          <span>Mark Resolved</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      data-testid={`delete-weakness-${item.id}`}
                      aria-label={`Delete weakness for ${item.playerName}`}
                      onClick={() => handleDeleteWeakness(item.id)}
                      className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-transparent bg-transparent hover:text-rose-500 text-sm font-bold text-muted inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                    >
                      <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
                      <span>Delete</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Featured Demonstrator: Attribute Portrait + Looping Animated Tactical Pitch */}
      <DrillAnimator
        drill={localizedSelectedDrill}
        selectedPlayerName={selectedPlayer?.name}
        selectedPlayerNumber={selectedPlayer?.number}
        onAddedToPlan={() => setDrillRevision((r) => r + 1)}
      />

      {/* Position FAQ Accordion & Coach Entry */}
      {selectedPlayer?.position && (
        <PositionFaq position={selectedPlayer.position} teamId={currentTeamId} />
      )}
    </motion.div>
  );
}

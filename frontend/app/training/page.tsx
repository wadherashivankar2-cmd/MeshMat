"use client";

import React, { useState, useEffect, useLayoutEffect, useCallback, useRef, useMemo } from "react";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { api, PlayerRosterItem } from "@/lib/api";
import { DRILLS_CATALOG, DrillDefinition } from "@/lib/drills-catalog";
import {
  TrainingSession,
  StoredWeaknessSummary,
  getStoredArmbands,
  getStoredTrainingSessions,
  getUnaddressedWeaknesses,
  setStoredTrainingSessions,
} from "@/lib/v2-store";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { useAnimatedPresence } from "@/lib/use-animated-presence";
import { CardListSkeleton } from "@/components/ui/skeleton";
import {
  SearchAutocomplete,
  type SearchAutocompleteOption,
} from "@/components/ui/SearchAutocomplete";
import { DrillDiagram } from "@/components/training/drill-diagram";
import { TacticalLoader } from "@/components/tactical-loader";
import { motion, AnimatePresence } from "framer-motion";
import {
  Calendar,
  Clock,
  Target,
  CheckCircle2,
  Plus,
  Users,
  Check,
  X,
  Pencil,
  Trash2,
  Lock,
  ShieldCheck,
  MessageSquare,
} from "lucide-react";
import dynamic from "next/dynamic";
import { cn } from "@/lib/utils";

const TeamHubDrawer = dynamic(
  () => import("@/components/team/team-hub-drawer").then((m) => m.TeamHubDrawer),
  { ssr: false }
);

type LeadershipViewRole = "captain" | "vice_captain" | "player";

function resolveDefaultLeadershipRole(memberRole?: string | null): LeadershipViewRole {
  const r = (memberRole || "").toLowerCase();
  if (r === "player") return "player";
  if (r === "vice_captain") return "vice_captain";
  return "captain";
}

export default function TrainingPage() {
  const { session } = useAuth();
  const { t, captainId, viceCaptainId } = useAppStore();
  const currentTeamId = session?.team?.id || "demo-team";

  // Tab State: Schedule | Upcoming | Today | Completed
  const [activeTab, setActiveTab] = useState<"schedule" | "upcoming" | "today" | "completed">("today");

  // Leadership Role Toggle (Captain C / Vice-Captain VC vs Regular Player Read-Only)
  const [leadershipRole, setLeadershipRole] = useState<LeadershipViewRole>(() =>
    resolveDefaultLeadershipRole(session?.member?.role)
  );
  useEffect(() => {
    setLeadershipRole(resolveDefaultLeadershipRole(session?.member?.role));
  }, [session?.member?.role]);

  const canEditTraining = leadershipRole === "captain" || leadershipRole === "vice_captain";

  // Sessions Store
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [squad, setSquad] = useState<PlayerRosterItem[]>([]);
  const [teamHubOpen, setTeamHubOpen] = useState(false);
  const [teamHubMounted, setTeamHubMounted] = useState(false);
  useEffect(() => {
    if (teamHubOpen) setTeamHubMounted(true);
  }, [teamHubOpen]);
  const [loading, setLoading] = useState<boolean>(true);
  const [drillSearchQuery, setDrillSearchQuery] = useState<string>("");
  const [debouncedDrillQuery, setDebouncedDrillQuery] = useState<string>("");
  const [selectedCatalogDrill, setSelectedCatalogDrill] = useState<DrillDefinition | null>(null);
  const [unaddressedWeaknesses, setUnaddressedWeaknesses] = useState<StoredWeaknessSummary[]>([]);
  const [graphDrills, setGraphDrills] = useState<
    Array<{ id: string; title: string; setup?: string; durationMinutes?: number; formats?: string[]; principleTitle?: string }>
  >([]);
  const [trainingHintHydrated, setTrainingHintHydrated] = useState(false);
  const [trainingHintDismissed, setTrainingHintDismissed] = useState(true);

  useEffect(() => {
    setTrainingHintHydrated(true);
    try {
      setTrainingHintDismissed(localStorage.getItem("meshmat:training-hint-dismissed") === "1");
      const params = new URLSearchParams(window.location.search);
      const tabParam = params.get("tab");
      if (tabParam === "schedule" || tabParam === "today" || tabParam === "upcoming" || tabParam === "completed") {
        setActiveTab(tabParam);
      }
    } catch {
      setTrainingHintDismissed(false);
    }
  }, []);

  useEffect(() => {
    const primary = getUnaddressedWeaknesses(currentTeamId, undefined, sessions);
    if (primary.length > 0 || session?.team?.id) {
      setUnaddressedWeaknesses(primary);
    } else {
      setUnaddressedWeaknesses(getUnaddressedWeaknesses("team_demo", undefined, sessions));
    }
  }, [currentTeamId, session?.team?.id, sessions]);

  const dismissTrainingHint = useCallback(() => {
    setTrainingHintDismissed(true);
    try {
      localStorage.setItem("meshmat:training-hint-dismissed", "1");
    } catch { }
  }, []);

  // Form State for "Schedule"
  const [formDate, setFormDate] = useState<string>("");
  const [formTime, setFormTime] = useState<string>("17:30");
  const [formFocus, setFormFocus] = useState<string>("");
  const [formTitle, setFormTitle] = useState<string>("");
  const [formDuration, setFormDuration] = useState<number>(45);
  const [formTargetGroup, setFormTargetGroup] = useState<string>("Full Squad");
  const [formStepCues, setFormStepCues] = useState<string>("");
  const [formNotes, setFormNotes] = useState<string>("");
  const [formError, setFormError] = useState<string | null>(null);
  const [savingSession, setSavingSession] = useState<boolean>(false);

  // Edit Training Modal State
  const [editingSession, setEditingSession] = useState<TrainingSession | null>(null);
  const [editTitle, setEditTitle] = useState<string>("");
  const [editDate, setEditDate] = useState<string>("");
  const [editTime, setEditTime] = useState<string>("");
  const [editDuration, setEditDuration] = useState<number>(45);
  const [editTargetGroup, setEditTargetGroup] = useState<string>("Full Squad");
  const [editFocus, setEditFocus] = useState<string>("");
  const [editStepCues, setEditStepCues] = useState<string>("");
  const [editNotes, setEditNotes] = useState<string>("");
  const editDialogRef = useRef<HTMLDivElement>(null);
  const { rendered: editRendered, isExiting: editExiting } = useAnimatedPresence(
    Boolean(editingSession && canEditTraining),
    150
  );
  useDialogFocusTrap(Boolean(editingSession), editDialogRef, () => setEditingSession(null));

  // Complete Modal State
  const [completingSession, setCompletingSession] = useState<TrainingSession | null>(null);
  const lastCompletingSessionRef = useRef<TrainingSession | null>(null);
  if (completingSession) lastCompletingSessionRef.current = completingSession;
  const activeCompletingSession = completingSession ?? lastCompletingSessionRef.current;
  const [selectedAttendees, setSelectedAttendees] = useState<string[]>([]);
  const attendanceDialogRef = useRef<HTMLDivElement>(null);
  const { rendered: attendanceRendered, isExiting: attendanceExiting } = useAnimatedPresence(
    Boolean(completingSession),
    150
  );
  useDialogFocusTrap(Boolean(completingSession), attendanceDialogRef, () => setCompletingSession(null));

  // Hydration guard: read localStorage after mount from single store (key: meshmat:v2:store)
  useLayoutEffect(() => {
    try {
      const storedSessions = getStoredTrainingSessions();
      if (Array.isArray(storedSessions)) {
        setSessions(storedSessions);
      }
    } catch { }
  }, []);

  // Load squad for attendee multi-select
  useEffect(() => {
    let active = true;
    async function loadSquad() {
      setLoading(true);
      try {
        if (typeof window !== "undefined") {
          try {
            const rawRoster = localStorage.getItem(`meshmat:squad-roster:${currentTeamId}`);
            if (rawRoster) {
              const parsed = JSON.parse(rawRoster);
              if (Array.isArray(parsed) && parsed.length > 0) {
                if (active) setSquad(parsed);
                return;
              }
            }
          } catch { }
        }
        try {
          const res = await api.getSquad(currentTeamId);
          if (res && Array.isArray(res.roster) && res.roster.length > 0) {
            if (active) setSquad(res.roster);
            return;
          }
        } catch { }
        if (active) setSquad(SAMPLE_NEUTRAL_XI);
      } finally {
        if (active) setLoading(false);
      }
    }
    loadSquad();
    api
      .getTrainingDrills()
      .then((res) => {
        if (active && Array.isArray(res?.drills)) {
          setGraphDrills(res.drills);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentTeamId]);

  // Save sessions to single store (key: meshmat:v2:store)
  const saveSessions = (updated: TrainingSession[]) => {
    setSessions(updated);
    setStoredTrainingSessions(updated);
  };

  // Schedule a new session
  const handleScheduleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (savingSession) return;
    if (!formDate) {
      setFormError("Please choose a date for the training session.");
      return;
    }
    if (!formFocus.trim()) {
      setFormError("Please enter a session focus.");
      return;
    }
    if (!Number.isFinite(formDuration) || formDuration < 5 || formDuration > 180) {
      setFormError("Duration must be between 5 and 180 minutes.");
      return;
    }

    setFormError(null);
    setSavingSession(true);

    const todayStr = new Date().toISOString().split("T")[0];
    const isToday = formDate === todayStr;
    const cues = formStepCues
      .split(/\n|;/)
      .map((c) => c.trim())
      .filter(Boolean);

    const newSession: TrainingSession = {
      id: `session_${Date.now()}`,
      title: formTitle.trim() || `${formFocus.trim()} Tactical Drill`,
      date: formDate,
      time: formTime,
      focus: formFocus.trim(),
      status: isToday ? "today" : formDate > todayStr ? "upcoming" : "today",
      durationMinutes: Number(formDuration) || 45,
      targetGroup: formTargetGroup.trim() || "Full Squad",
      stepCues: cues.length > 0 ? cues : undefined,
      notes: formNotes.trim() || undefined,
    };

    const nextSessions = [newSession, ...sessions];
    saveSessions(nextSessions);

    // Reset form
    setFormTitle("");
    setFormDate("");
    setFormFocus("");
    setFormDuration(45);
    setFormTargetGroup("Full Squad");
    setFormStepCues("");
    setFormNotes("");
    setTimeout(() => {
      setSavingSession(false);
      setActiveTab(newSession.status === "today" ? "today" : "upcoming");
    }, 180);
  };

  // Open Edit modal (Captain / Vice-Captain gated)
  const handleOpenEditModal = (s: TrainingSession) => {
    if (!canEditTraining) return;
    setEditingSession(s);
    setEditTitle(s.title);
    setEditDate(s.date);
    setEditTime(s.time);
    setEditDuration(s.durationMinutes || 45);
    setEditTargetGroup(s.targetGroup || "Full Squad");
    setEditFocus(s.focus);
    setEditStepCues(Array.isArray(s.stepCues) ? s.stepCues.join("\n") : "");
    setEditNotes(s.notes || "");
  };

  const handleSaveEdit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingSession || !canEditTraining) return;
    const cues = editStepCues
      .split(/\n|;/)
      .map((c) => c.trim())
      .filter(Boolean);
    const updated = sessions.map((s) =>
      s.id === editingSession.id
        ? {
            ...s,
            title: editTitle.trim() || s.title,
            date: editDate || s.date,
            time: editTime || s.time,
            durationMinutes: Math.max(5, Math.min(180, Number(editDuration) || 45)),
            targetGroup: editTargetGroup.trim() || "Full Squad",
            focus: editFocus.trim() || s.focus,
            stepCues: cues.length > 0 ? cues : undefined,
            notes: editNotes.trim() || undefined,
          }
        : s
    );
    saveSessions(updated);
    setEditingSession(null);
  };

  const handleDeleteSession = (sessionId: string) => {
    if (!canEditTraining) return;
    const updated = sessions.filter((s) => s.id !== sessionId);
    saveSessions(updated);
  };

  // Open "Mark Complete" modal
  const handleOpenCompleteModal = (s: TrainingSession) => {
    setCompletingSession(s);
    // Start with empty attendees so user picks attendees explicitly
    setSelectedAttendees([]);
  };

  // Toggle attendee
  const toggleAttendee = (playerId: string) => {
    setSelectedAttendees((prev) =>
      prev.includes(playerId) ? prev.filter((id) => id !== playerId) : [...prev, playerId]
    );
  };

  // Save session completion
  const handleConfirmComplete = () => {
    if (!completingSession) return;
    const now = new Date();
    const updated = sessions.map((s) => {
      if (s.id === completingSession.id) {
        return {
          ...s,
          status: "completed" as const,
          attendees: selectedAttendees,
          totalSquad: squad.length || 11,
          completedAt: now.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
        };
      }
      return s;
    });
    saveSessions(updated);
    setCompletingSession(null);
    setActiveTab("completed");
  };

  // Categorize sessions (and apply debounced drill search filter when non-empty)
  const matchesDrillSearch = useCallback(
    (s: TrainingSession) => {
      const q = debouncedDrillQuery.trim().toLowerCase();
      if (!q) return true;
      return (
        s.title.toLowerCase().includes(q) ||
        s.focus.toLowerCase().includes(q) ||
        (s.targetGroup || "").toLowerCase().includes(q) ||
        (s.notes || "").toLowerCase().includes(q)
      );
    },
    [debouncedDrillQuery]
  );

  const upcomingList = sessions.filter((s) => s.status === "upcoming" && matchesDrillSearch(s));
  const todayList = sessions.filter((s) => s.status === "today" && matchesDrillSearch(s));
  const completedList = sessions.filter((s) => s.status === "completed" && matchesDrillSearch(s));

  const drillSearchOptions = useMemo<
    SearchAutocompleteOption<{ kind: "catalog" | "graph"; drill?: DrillDefinition; title: string; setup?: string; duration: number; cues?: string[] }>[]
  >(() => {
    const catalogOpts: SearchAutocompleteOption<{
      kind: "catalog" | "graph";
      drill?: DrillDefinition;
      title: string;
      setup?: string;
      duration: number;
      cues?: string[];
    }>[] = DRILLS_CATALOG.map((d) => ({
      id: `catalog:${d.id}`,
      label: d.title,
      subtitle: `${d.duration}m — ${d.benefitBadge}`,
      category: "Drill",
      secondaryChips:
        d.category === "Technical" || d.category === "Tactical"
          ? ["5v5", "7v7", "11v11"]
          : ["7v7", "9v9", "11v11"],
      keywords: [d.category, d.setup, d.description, ...d.tags, "Skill"],
      data: {
        kind: "catalog",
        drill: d,
        title: d.title,
        setup: d.setup,
        duration: d.duration,
        cues: d.microCues,
      },
    }));

    const existingIds = new Set(DRILLS_CATALOG.map((d) => d.title.toLowerCase()));
    const graphOpts: SearchAutocompleteOption<{
      kind: "catalog" | "graph";
      drill?: DrillDefinition;
      title: string;
      setup?: string;
      duration: number;
      cues?: string[];
    }>[] = graphDrills
      .filter((gd) => gd.title && !existingIds.has(gd.title.toLowerCase()))
      .map((gd) => ({
        id: `graph:${gd.id}`,
        label: gd.title,
        subtitle: gd.principleTitle || gd.setup || "Relate Graph Drill",
        category: "Drill",
        secondaryChips: Array.isArray(gd.formats) && gd.formats.length > 0 ? gd.formats : ["11v11"],
        keywords: [gd.setup || "", gd.principleTitle || ""],
        data: {
          kind: "graph",
          title: gd.title,
          setup: gd.setup,
          duration: gd.durationMinutes || 20,
        },
      }));

    return [...graphOpts, ...catalogOpts];
  }, [graphDrills]);

  const storedArmbands = typeof window !== "undefined" ? getStoredArmbands() : { captainId: null, viceCaptainId: null };
  const resolvedCaptainId = captainId || storedArmbands.captainId;
  const resolvedViceCaptainId = viceCaptainId || storedArmbands.viceCaptainId;
  const assignedCaptain =
    squad.find((p) => p.id === resolvedCaptainId || p.leadershipRole === "captain") || null;
  const assignedViceCaptain =
    squad.find((p) => p.id === resolvedViceCaptainId || p.leadershipRole === "vice_captain") || null;

  const targetGroupOptions = [
    "Full Squad",
    "Goalkeepers",
    "Defenders",
    "Midfielders",
    "Attackers",
    ...squad.map((p) => `#${p.number} ${p.name} (${p.position})`),
  ];

  const renderRoleActions = (s: TrainingSession) => {
    if (!canEditTraining) {
      return (
        <span
          data-testid={`training-readonly-badge-${s.id}`}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-bold bg-warn/15 text-warn border border-warn/35"
        >
          <Lock className="w-3 h-3 shrink-0" aria-hidden="true" />
          <span>Captain / Vice-Captain access only</span>
        </span>
      );
    }
    return (
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          data-testid={`edit-training-${s.id}`}
          aria-label={`Edit ${s.title}`}
          onClick={() => handleOpenEditModal(s)}
          className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-xl border border-border bg-surface-2 hover:border-primary/60 hover:text-primary text-sm font-bold text-foreground inline-flex items-center gap-1 transition-colors cursor-pointer touch-manipulation"
        >
          <Pencil className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Edit</span>
        </button>
        <button
          type="button"
          data-testid={`delete-training-${s.id}`}
          aria-label={`Delete ${s.title}`}
          onClick={() => handleDeleteSession(s.id)}
          className="min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-xl bg-transparent border border-transparent text-muted hover:text-rose-500 text-sm font-bold inline-flex items-center gap-1 transition-colors cursor-pointer touch-manipulation"
        >
          <Trash2 className="w-3.5 h-3.5" aria-hidden="true" />
          <span>Delete</span>
        </button>
      </div>
    );
  };

  return (
    <div className="w-full max-w-none px-0 py-2 space-y-3 select-none font-sans">
      <TacticalLoader isLoading={loading} delayMs={150} label="Loading Training Sessions..." />
      {/* Top Header Bar */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-3 border-b border-border/60">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-inner bg-primary-subtle border border-primary/30 flex items-center justify-center text-primary font-black shrink-0">
            <Target className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h1 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
              {t["title.training"] || t["training.title"] || t.titleTraining || t.drillsTitle || "Training Grounds"}
            </h1>
            <p className="text-sm text-muted truncate">
              {assignedCaptain || assignedViceCaptain
                ? `C: ${assignedCaptain?.name || "Unassigned"} / VC: ${assignedViceCaptain?.name || "Unassigned"}`
                : "Sessions and attendance logs."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Button
            type="button"
            variant="secondary"
            size="sm"
            data-testid="team-hub-open-btn"
            onClick={() => setTeamHubOpen(true)}
            className="min-h-[44px] sm:min-h-0 px-3 py-1.5 rounded-xl text-sm font-bold gap-1.5 touch-manipulation"
          >
            <MessageSquare className="w-3.5 h-3.5 text-primary" aria-hidden="true" />
            <span>Team Chat &amp; Log</span>
          </Button>

          {!canEditTraining && (
            <span
              data-testid="training-readonly-banner"
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-surface-2/80 border border-border text-sm font-semibold text-foreground"
            >
              <Lock className="w-3.5 h-3.5 text-amber-600 dark:text-amber-400 shrink-0" aria-hidden="true" />
              <span>Captain / Vice-Captain access only — switch role to edit or delete.</span>
            </span>
          )}

          {/* Quick Leadership Role Toggle for Permissions Testing */}
          <div
            data-testid="training-role-toggle"
            role="group"
            aria-label="Leadership permission view"
            className="flex items-center p-1 rounded-xl bg-surface-2 border border-border gap-1"
          >
            {(
              [
                { id: "captain", label: "Captain (C)" },
                { id: "vice_captain", label: "Vice-Captain (VC)" },
                { id: "player", label: "Player" },
              ] as const
            ).map((roleOpt) => {
              const active = leadershipRole === roleOpt.id;
              return (
                <button
                  key={roleOpt.id}
                  type="button"
                  data-testid={`training-role-${roleOpt.id}`}
                  aria-pressed={active}
                  onClick={() => setLeadershipRole(roleOpt.id)}
                  className={cn(
                    "min-h-[44px] sm:min-h-0 px-2.5 py-1.5 rounded-lg text-sm font-bold transition-colors cursor-pointer flex items-center gap-1 touch-manipulation",
                    active
                      ? roleOpt.id === "player"
                        ? "bg-amber-700 text-white font-semibold"
                        : "bg-emerald-700 text-white font-semibold"
                      : "text-muted hover:text-foreground"
                  )}
                >
                  {roleOpt.id === "player" ? (
                    <Lock className="w-3 h-3" aria-hidden="true" />
                  ) : (
                    <ShieldCheck className="w-3 h-3" aria-hidden="true" />
                  )}
                  <span>{roleOpt.label}</span>
                </button>
              );
            })}
          </div>

          {/* 4 Tabs */}
          <div className="flex items-center p-1 rounded-2xl bg-surface-2 border border-border overflow-x-auto max-w-full">
          {(
            [
              { id: "schedule", label: t["training.tabSchedule"] || t.tabSchedule || "Schedule", count: null },
              { id: "today", label: t["training.tabToday"] || t.tabToday || "Today", count: todayList.length },
              { id: "upcoming", label: t["training.tabUpcoming"] || t.tabUpcoming || "Upcoming", count: upcomingList.length },
              { id: "completed", label: t["training.tabCompleted"] || t.tabCompleted || "Completed", count: completedList.length },
            ] as const
          ).map((tabItem) => (
            <button
              type="button"
              key={tabItem.id}
              onClick={() => setActiveTab(tabItem.id)}
              className={cn(
                "shrink-0 min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-sm font-bold transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer touch-manipulation",
                activeTab === tabItem.id
                  ? "bg-emerald-700 text-white font-semibold shadow-sm"
                  : "text-muted hover:text-foreground"
              )}
            >
              <span>{tabItem.label}</span>
              {tabItem.count !== null && (
                <span
                  className={cn(
                    "px-1.5 py-0.2 rounded-badge text-xs font-mono tabular-metric",
                    activeTab === tabItem.id ? "bg-emerald-900 text-white" : "bg-surface text-muted border border-border"
                  )}
                >
                  {tabItem.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>
      </div>

      {/* First-visit Training Hint (handled inline below) */}

      {/* Drill Search Autocomplete + Inline Contextual Cues + Quick Preview */}
      <div className="py-2 border-b border-border/60 space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center gap-2.5 flex-wrap">
          <div className="flex-1 min-w-0">
            <SearchAutocomplete
              testId="training-drill-search"
              ariaLabel="Search training drills by skill, format, or focus"
              placeholder="Search drills (e.g. Rondo, 5v5, Scanning, Pressing)..."
              value={drillSearchQuery}
              onValueChange={setDrillSearchQuery}
              onDebouncedChange={setDebouncedDrillQuery}
              options={drillSearchOptions}
              onSelect={(opt) => {
                setDrillSearchQuery(opt.label);
                setDebouncedDrillQuery(opt.label);
                if (opt.data?.drill) {
                  setSelectedCatalogDrill(opt.data.drill);
                } else if (opt.data) {
                  setSelectedCatalogDrill({
                    id: opt.id,
                    slug: opt.id,
                    title: opt.data.title,
                    category: "Tactical",
                    image: "",
                    benefitBadge: opt.subtitle || "Graph Drill",
                    microCues: ["Scan early", "Play forward", "Support angles"],
                    duration: opt.data.duration,
                    intensity: "High",
                    setup: opt.data.setup || "Relate graph tactical setup",
                    description: opt.data.setup || opt.data.title,
                    steps: DRILLS_CATALOG[0].steps,
                    tags: [],
                  });
                }
              }}
              inputClassName="h-10 text-sm"
            />
          </div>
          {(drillSearchQuery || selectedCatalogDrill) && (
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                setDrillSearchQuery("");
                setDebouncedDrillQuery("");
                setSelectedCatalogDrill(null);
              }}
              className="min-h-[44px] sm:min-h-[40px] shrink-0 text-sm font-bold"
            >
              Clear Search
            </Button>
          )}
          {unaddressedWeaknesses.length > 0 && (
            <button
              type="button"
              data-testid="training-unaddressed-cue"
              onClick={() => {
                const first = unaddressedWeaknesses[0];
                setFormTitle(first.matchedDrillTitle || `${first.playerName} Focus Drill`);
                setFormFocus(`Target ${first.playerName}: ${first.weaknessText}`);
                setFormTargetGroup(first.playerName || "Full Squad");
                if (!formDate) {
                  setFormDate(new Date().toISOString().split("T")[0]);
                }
                setActiveTab("schedule");
              }}
              className="min-h-[44px] sm:min-h-[40px] inline-flex items-center gap-2 px-3 py-1.5 rounded-xl bg-surface-2/80 border border-border text-sm font-semibold text-foreground hover:border-emerald-700/60 transition-colors cursor-pointer touch-manipulation"
            >
              <span className="w-2 h-2 rounded-full bg-amber-500 shrink-0" aria-hidden="true" />
              <span>
                {unaddressedWeaknesses.length} unaddressed{" "}
                {unaddressedWeaknesses.length === 1 ? "weakness" : "weaknesses"} — Log a targeted drill
              </span>
            </button>
          )}
          {trainingHintHydrated && !trainingHintDismissed && (
            <div
              data-testid="training-first-visit-hint"
              className="px-3 py-1.5 rounded-xl bg-surface-2/80 border border-border text-sm text-foreground flex flex-wrap sm:flex-nowrap items-center gap-2"
            >
              <span className="leading-snug">
                Schedule a session under Schedule, then log player attendance under Today or Upcoming.
              </span>
              <button
                type="button"
                data-testid="dismiss-training-hint"
                onClick={dismissTrainingHint}
                className="min-h-[44px] sm:min-h-0 px-3 py-1 rounded-lg bg-surface-2 hover:bg-surface-hover border border-border text-foreground font-semibold text-sm shrink-0 transition-colors cursor-pointer touch-manipulation"
              >
                {t["simulate.dismissHint"] || "Got it"}
              </button>
            </div>
          )}
        </div>

        {selectedCatalogDrill && (
          <div
            data-testid="training-selected-drill-preview"
            className="grid grid-cols-1 md:grid-cols-12 gap-3 p-3 rounded-inner bg-surface-2/80 border border-primary/30"
          >
            <div className="md:col-span-4">
              <DrillDiagram
                drillId={selectedCatalogDrill.id}
                title={selectedCatalogDrill.title}
                setup={selectedCatalogDrill.setup}
              />
            </div>
            <div className="md:col-span-8 flex flex-col justify-between gap-2">
              <div className="space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-sm font-black text-foreground">{selectedCatalogDrill.title}</h3>
                  <Badge variant="primary" size="sm">{selectedCatalogDrill.duration}m</Badge>
                  <Badge variant="outline" size="sm">{selectedCatalogDrill.category}</Badge>
                </div>
                <p className="text-sm text-muted">{selectedCatalogDrill.setup}</p>
                <ul className="list-disc ps-4 text-sm text-foreground/85 space-y-0.5">
                  {selectedCatalogDrill.microCues.map((cue, idx) => (
                    <li key={idx}>{cue}</li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-wrap items-center justify-end gap-2">
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    setFormTitle(selectedCatalogDrill.title);
                    setFormFocus(selectedCatalogDrill.description);
                    setFormDuration(selectedCatalogDrill.duration);
                    setFormStepCues(selectedCatalogDrill.microCues.join("\n"));
                    if (!formDate) {
                      setFormDate(new Date().toISOString().split("T")[0]);
                    }
                    setActiveTab("schedule");
                  }}
                  className="min-h-[44px] sm:min-h-0 text-sm font-black gap-1.5"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Schedule This Drill</span>
                </Button>
              </div>
            </div>
          </div>
        )}
      </div>

      {/* Main Tab Content with Framer Motion */}
      <AnimatePresence mode="wait">
        {activeTab === "schedule" && (
          <motion.div
            key="tab-schedule"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="py-4 max-w-2xl mx-auto space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-border/60 pb-3">
              <Calendar className="w-4 h-4 text-primary" />
              <h2 className="text-base font-black text-foreground">
                Schedule Training Session
              </h2>
            </div>

            <form onSubmit={handleScheduleSubmit} noValidate className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="training-form-date" className="text-sm font-bold text-foreground">{t["training.formDate"] || "Date"}</label>
                  <input
                    id="training-form-date"
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => {
                      setFormDate(e.target.value);
                      if (formError) setFormError(null);
                    }}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="training-form-time" className="text-sm font-bold text-foreground">{t["training.formTime"] || "Time"}</label>
                  <input
                    id="training-form-time"
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="training-form-title" className="text-sm font-bold text-foreground">{t["training.formTitle"] || "Session Title"}</label>
                <input
                  id="training-form-title"
                  type="text"
                  placeholder="e.g. Counter-Press Triggers & Half-Space Overloads"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label htmlFor="training-form-focus" className="text-sm font-bold text-foreground">{t["training.formFocus"] || "Focus"}</label>
                <input
                  id="training-form-focus"
                  type="text"
                  required
                  placeholder="e.g. Counter-press in 6 seconds; Rest defense shape"
                  value={formFocus}
                  onChange={(e) => {
                    setFormFocus(e.target.value);
                    if (formError) setFormError(null);
                  }}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="training-form-duration" className="text-sm font-bold text-foreground">Duration (min)</label>
                  <input
                    id="training-form-duration"
                    type="number"
                    min={5}
                    max={180}
                    value={formDuration}
                    onChange={(e) => {
                      setFormDuration(Number(e.target.value));
                      if (formError) setFormError(null);
                    }}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="training-form-target" className="text-sm font-bold text-foreground">Target Player / Group</label>
                  <select
                    id="training-form-target"
                    aria-label="Target Player or Group"
                    value={formTargetGroup}
                    onChange={(e) => setFormTargetGroup(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                  >
                    {targetGroupOptions.map((opt) => (
                      <option key={opt} value={opt}>
                        {opt}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="training-form-cues" className="text-sm font-bold text-foreground">Step Cues (optional, one per line)</label>
                <textarea
                  id="training-form-cues"
                  rows={2}
                  placeholder="e.g. Scan shoulder early; Receive on back foot; Punch pass into half-space"
                  value={formStepCues}
                  onChange={(e) => setFormStepCues(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label htmlFor="training-form-notes" className="text-sm font-bold text-foreground">Coaching Notes (optional)</label>
                <input
                  id="training-form-notes"
                  type="text"
                  placeholder="Key tactical reminders or equipment setup"
                  value={formNotes}
                  onChange={(e) => setFormNotes(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              {formError && (
                <p role="alert" className="text-sm font-medium text-bad">
                  {formError}
                </p>
              )}

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  loading={savingSession}
                  disabled={savingSession}
                  className="px-6 py-2.5 text-sm font-black shadow-lg"
                >
                  <Plus className="w-4 h-4 mr-1.5" />
                  {t["training.saveSession"] || t.btnSaveSession || "Save Session"}
                </Button>
              </div>
            </form>
          </motion.div>
        )}

        {activeTab === "today" && (
          <motion.div
            key="tab-today"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {loading && todayList.length === 0 ? (
              <CardListSkeleton count={4} columns={2} showHeader={false} label="Loading today's sessions..." />
            ) : todayList.length === 0 ? (
              <div
                data-testid="training-empty-today"
                className="p-8 sm:p-12 text-center rounded-3xl bg-surface border border-dashed border-border space-y-3"
              >
                <Calendar className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">{t["training.noSessionsToday"] || "No sessions scheduled for today."}</p>
                <Button
                  onClick={() => setActiveTab("schedule")}
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px] gap-2 font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Schedule One Now</span>
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {todayList.map((s) => (
                  <div
                    key={s.id}
                    data-testid={`training-card-${s.id}`}
                    className="py-4 border-b border-border/60 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold tabular-metric text-primary flex items-center gap-2">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{s.time}</span>
                          <span>{s.durationMinutes || 45}m</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          {s.targetGroup && (
                            <Badge variant="outline" size="sm">
                              {s.targetGroup}
                            </Badge>
                          )}
                          <Badge variant="primary" size="sm">
                            TODAY
                          </Badge>
                        </div>
                      </div>
                      <h3 className="text-base font-black text-foreground">{s.title}</h3>
                      <p className="text-sm text-muted leading-relaxed copy-clamp">{s.focus}</p>
                      {Array.isArray(s.stepCues) && s.stepCues.length > 0 && (
                        <ul className="space-y-0.5 text-sm text-foreground/85 list-disc ps-4">
                          {s.stepCues.map((cue, idx) => (
                            <li key={idx}>{cue}</li>
                          ))}
                        </ul>
                      )}
                      {s.notes && (
                        <p className="text-sm text-muted">
                          {s.notes}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                      {renderRoleActions(s)}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenCompleteModal(s)}
                        className="min-h-[44px] sm:min-h-0 text-sm font-semibold gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>{t["training.markComplete"] || t.btnMarkComplete || "Mark Complete"}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "upcoming" && (
          <motion.div
            key="tab-upcoming"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {loading && upcomingList.length === 0 ? (
              <CardListSkeleton count={4} columns={2} showHeader={false} label="Loading upcoming sessions..." />
            ) : upcomingList.length === 0 ? (
              <div
                data-testid="training-empty-upcoming"
                className="p-8 sm:p-12 text-center rounded-3xl bg-surface border border-dashed border-border space-y-3"
              >
                <Calendar className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">{t["training.noUpcomingSessions"] || "No upcoming sessions scheduled."}</p>
                <Button
                  onClick={() => setActiveTab("schedule")}
                  variant="secondary"
                  size="sm"
                  className="min-h-[44px] gap-2 font-semibold"
                >
                  <Plus className="w-4 h-4" />
                  <span>Schedule First Session</span>
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {upcomingList.map((s) => (
                  <div
                    key={s.id}
                    data-testid={`training-card-${s.id}`}
                    className="py-4 border-b border-border/60 flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-mono font-bold tabular-metric text-muted flex items-center gap-2">
                          <Calendar className="w-3.5 h-3.5" />
                          <span>{s.date}</span>
                          <span>{s.time}</span>
                          <span>{s.durationMinutes || 45}m</span>
                        </span>
                        <div className="flex items-center gap-1.5">
                          {s.targetGroup && (
                            <Badge variant="outline" size="sm">
                              {s.targetGroup}
                            </Badge>
                          )}
                          <Badge variant="outline" size="sm">
                            UPCOMING
                          </Badge>
                        </div>
                      </div>
                      <h3 className="text-base font-black text-foreground">{s.title}</h3>
                      <p className="text-sm text-muted leading-relaxed copy-clamp">{s.focus}</p>
                      {Array.isArray(s.stepCues) && s.stepCues.length > 0 && (
                        <ul className="space-y-0.5 text-sm text-foreground/85 list-disc ps-4">
                          {s.stepCues.map((cue, idx) => (
                            <li key={idx}>{cue}</li>
                          ))}
                        </ul>
                      )}
                      {s.notes && (
                        <p className="text-sm text-muted">
                          {s.notes}
                        </p>
                      )}
                    </div>

                    <div className="pt-2 flex flex-wrap items-center justify-between gap-2">
                      {renderRoleActions(s)}
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => handleOpenCompleteModal(s)}
                        className="min-h-[44px] sm:min-h-0 text-sm font-bold gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                        <span>{t["training.markComplete"] || t.btnMarkComplete || "Mark Complete"}</span>
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </motion.div>
        )}

        {activeTab === "completed" && (
          <motion.div
            key="tab-completed"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
            className="space-y-4"
          >
            {loading && completedList.length === 0 ? (
              <CardListSkeleton count={2} columns={1} showHeader={false} label="Loading completed sessions..." />
            ) : completedList.length === 0 ? (
              <div
                data-testid="training-empty-completed"
                className="p-8 sm:p-12 text-center rounded-3xl bg-surface border border-dashed border-border space-y-3"
              >
                <CheckCircle2 className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">{t["training.noCompletedSessions"] || "No completed sessions logged yet."}</p>
                <p className="text-sm text-muted">
                  Record squad attendance.
                </p>
              </div>
            ) : (
              <div className="border-t border-border/60 overflow-hidden">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-border/60 text-xs font-mono font-bold uppercase text-muted">
                        <th className="py-3 px-4">Date &amp; Time</th>
                        <th className="py-3 px-4">Session Focus</th>
                        <th className="py-3 px-4 text-center">Attended</th>
                        <th className="py-3 px-4 text-right">Status &amp; Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-border/60 text-sm font-mono">
                      {completedList.map((s) => {
                        const attendedCount = s.attendees?.length ?? 0;
                        const totalCount = s.totalSquad || squad.length || 11;
                        return (
                          <tr key={s.id} data-testid={`training-card-${s.id}`} className="hover:bg-surface-2/40 transition-colors">
                            <td className="py-4 px-4 whitespace-nowrap">
                              <div className="font-bold text-foreground">{s.date}</div>
                              <div className="flex items-center gap-2 text-xs text-muted">
                                <span>{s.time}</span>
                                <span>{s.durationMinutes || 45}m</span>
                              </div>
                            </td>
                            <td className="py-4 px-4">
                              <h3 className="font-black font-sans text-sm text-foreground">
                                {s.title}
                              </h3>
                              <div className="flex items-center gap-2 text-xs font-sans text-muted">
                                <span>{s.focus}</span>
                                {s.targetGroup && <span>({s.targetGroup})</span>}
                              </div>
                              {s.notes && (
                                <div className="text-xs font-sans text-muted mt-0.5">
                                  {s.notes}
                                </div>
                              )}
                            </td>
                            <td className="py-4 px-4 text-center whitespace-nowrap">
                              {/* Huge attended count */}
                              <span className="text-2xl sm:text-3xl font-black font-mono text-primary">
                                {attendedCount}/{totalCount}
                              </span>
                            </td>
                            <td className="py-4 px-4 text-right whitespace-nowrap">
                              <div className="inline-flex flex-col items-end gap-2">
                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-xs font-bold bg-primary/15 text-primary border border-primary/40">
                                  <Check className="w-3 h-3" />
                                  Completed
                                </span>
                                {renderRoleActions(s)}
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {/* Attendance Multi-Select Modal */}
      {attendanceRendered && activeCompletingSession && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4",
            attendanceExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
          )}
        >
          <div
            ref={attendanceDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Record Attendance"
            tabIndex={-1}
            className={cn(
              "w-full max-w-lg p-6 rounded-modal bg-surface border border-white/15 shadow-2xl space-y-5 focus:outline-none",
              attendanceExiting ? "animate-modal-out" : "animate-modal-in"
            )}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="text-base font-black text-foreground">
                  Record Attendance
                </h3>
                <p className="text-sm text-muted truncate max-w-sm mt-0.5">
                  {activeCompletingSession.title} ({activeCompletingSession.date} {activeCompletingSession.time})
                </p>
              </div>
              <button
                type="button"
                aria-label="Close attendance dialog"
                onClick={() => setCompletingSession(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-white/10 transition-colors shrink-0"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between text-xs font-bold text-muted">
                <span>Select Players Who Attended:</span>
                <span className="text-primary font-mono tabular-metric">
                  {selectedAttendees.length} / {squad.length || 11}
                </span>
              </div>

              {/* Roster Checklist */}
              <div className="max-h-60 overflow-y-auto space-y-1.5 p-1">
                {(squad.length > 0 ? squad : SAMPLE_NEUTRAL_XI).map((p) => {
                  const isChecked = selectedAttendees.includes(p.id);
                  return (
                    <button
                      type="button"
                      role="checkbox"
                      aria-checked={isChecked}
                      key={p.id}
                      onClick={() => toggleAttendee(p.id)}
                      className={cn(
                        "w-full min-h-[44px] p-2 rounded-xl border flex items-center justify-between cursor-pointer transition-colors text-left",
                        isChecked
                          ? "bg-primary/10 border-primary/40 text-foreground"
                          : "bg-surface-2 border-white/5 text-muted hover:border-white/20"
                      )}
                    >
                      <div className="flex items-center gap-2.5">
                        <div
                          className={cn(
                            "w-5 h-5 rounded-md flex items-center justify-center border text-xs font-bold font-mono",
                            isChecked
                              ? "bg-primary text-slate-950 border-primary"
                              : "border-white/20 text-muted"
                          )}
                        >
                          #{p.number}
                        </div>
                        <span className="text-xs font-bold font-sans">{p.name}</span>
                        <span className="text-xs font-mono text-muted">({p.position})</span>
                      </div>

                      <div
                        className={cn(
                          "w-4 h-4 rounded flex items-center justify-center border",
                          isChecked
                            ? "bg-primary border-primary text-slate-950"
                            : "border-white/20"
                        )}
                      >
                        {isChecked && <Check className="w-3 h-3 stroke-[3]" />}
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2 border-t border-border flex items-center justify-end gap-2.5">
              <Button
                variant="ghost"
                size="sm"
                onClick={() => setCompletingSession(null)}
              >
                Cancel
              </Button>
              <Button
                variant="primary"
                size="sm"
                onClick={handleConfirmComplete}
                className="font-black gap-1.5"
              >
                <Check className="w-4 h-4" />
                <span>Save Attendance & Complete</span>
              </Button>
            </div>
          </div>
        </div>
      )}

      {/* Edit Training Drill Modal (Captain / Vice-Captain Only) */}
      {editRendered && canEditTraining && (
        <div
          className={cn(
            "fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4",
            editExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
          )}
          onClick={() => setEditingSession(null)}
        >
          <div
            ref={editDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Edit Training Session"
            data-testid="edit-training-dialog"
            tabIndex={-1}
            onClick={(e) => e.stopPropagation()}
            className={cn(
              "w-full max-w-lg max-h-[90vh] overflow-y-auto p-6 rounded-modal bg-surface border border-white/15 shadow-2xl space-y-4 focus:outline-none",
              editExiting ? "animate-modal-out" : "animate-modal-in"
            )}
          >
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="text-base font-black text-foreground">Edit Training Drill</h3>
              <button
                type="button"
                aria-label="Close edit training dialog"
                onClick={() => setEditingSession(null)}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-3">
              <div>
                <label htmlFor="training-edit-title" className="text-sm font-bold text-foreground">Title</label>
                <input
                  id="training-edit-title"
                  type="text"
                  required
                  value={editTitle}
                  onChange={(e) => setEditTitle(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label htmlFor="training-edit-date" className="text-sm font-bold text-foreground">Date</label>
                  <input
                    id="training-edit-date"
                    type="date"
                    required
                    value={editDate}
                    onChange={(e) => setEditDate(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="training-edit-time" className="text-sm font-bold text-foreground">Time</label>
                  <input
                    id="training-edit-time"
                    type="time"
                    required
                    value={editTime}
                    onChange={(e) => setEditTime(e.target.value)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground font-mono"
                  />
                </div>
                <div>
                  <label htmlFor="training-edit-duration" className="text-sm font-bold text-foreground">Duration (min)</label>
                  <input
                    id="training-edit-duration"
                    type="number"
                    min={5}
                    max={180}
                    required
                    value={editDuration}
                    onChange={(e) => setEditDuration(Number(e.target.value) || 45)}
                    className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground font-mono"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="training-edit-target" className="text-sm font-bold text-foreground">Target Player / Group</label>
                <select
                  id="training-edit-target"
                  aria-label="Edit target player or group"
                  value={editTargetGroup}
                  onChange={(e) => setEditTargetGroup(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground"
                >
                  {targetGroupOptions.map((opt) => (
                    <option key={opt} value={opt}>
                      {opt}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="training-edit-focus" className="text-sm font-bold text-foreground">Focus</label>
                <input
                  id="training-edit-focus"
                  type="text"
                  required
                  value={editFocus}
                  onChange={(e) => setEditFocus(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor="training-edit-cues" className="text-sm font-bold text-foreground">Step Cues (one per line)</label>
                <textarea
                  id="training-edit-cues"
                  rows={3}
                  value={editStepCues}
                  onChange={(e) => setEditStepCues(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground"
                />
              </div>

              <div>
                <label htmlFor="training-edit-notes" className="text-sm font-bold text-foreground">Notes</label>
                <textarea
                  id="training-edit-notes"
                  rows={2}
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  className="w-full mt-1 px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm text-foreground"
                />
              </div>

              <div className="pt-2 border-t border-border flex items-center justify-end gap-2">
                <Button type="button" variant="ghost" size="sm" onClick={() => setEditingSession(null)}>
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" data-testid="save-training-edit-btn" className="font-black">
                  Save Changes
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
      {(teamHubMounted || teamHubOpen) && (
        <TeamHubDrawer
          isOpen={teamHubOpen}
          onClose={() => setTeamHubOpen(false)}
          teamId={currentTeamId}
          roster={squad}
        />
      )}
    </div>
  );
}

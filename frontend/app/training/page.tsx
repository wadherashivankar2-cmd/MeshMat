"use client";

import React, { useState, useEffect, useLayoutEffect, useCallback, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { api, PlayerRosterItem } from "@/lib/api";
import {
  TrainingSession,
  getStoredTrainingSessions,
  setStoredTrainingSessions,
} from "@/lib/v2-store";
import { SAMPLE_NEUTRAL_XI } from "@/lib/neutral-squad";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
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
  Sparkles,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function TrainingPage() {
  const { session } = useAuth();
  const { t } = useAppStore();
  const currentTeamId = session?.team?.id || "demo-team";

  // Tab State: Schedule | Upcoming | Today | Completed
  const [activeTab, setActiveTab] = useState<"schedule" | "upcoming" | "today" | "completed">("today");

  // Sessions Store
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [squad, setSquad] = useState<PlayerRosterItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [trainingHintHydrated, setTrainingHintHydrated] = useState(false);
  const [trainingHintDismissed, setTrainingHintDismissed] = useState(true);

  useEffect(() => {
    setTrainingHintHydrated(true);
    try {
      setTrainingHintDismissed(localStorage.getItem("meshmat:training-hint-dismissed") === "1");
    } catch {
      setTrainingHintDismissed(false);
    }
  }, []);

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

  // Complete Modal State
  const [completingSession, setCompletingSession] = useState<TrainingSession | null>(null);
  const [selectedAttendees, setSelectedAttendees] = useState<string[]>([]);
  const attendanceDialogRef = useRef<HTMLDivElement>(null);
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
    if (!formDate || !formFocus) return;

    const todayStr = new Date().toISOString().split("T")[0];
    const isToday = formDate === todayStr;

    const newSession: TrainingSession = {
      id: `session_${Date.now()}`,
      title: formTitle.trim() || `${formFocus} Tactical Drill`,
      date: formDate,
      time: formTime,
      focus: formFocus.trim(),
      status: isToday ? "today" : formDate > todayStr ? "upcoming" : "today",
    };

    const nextSessions = [newSession, ...sessions];
    saveSessions(nextSessions);

    // Reset form
    setFormTitle("");
    setFormDate("");
    setFormFocus("");
    setActiveTab(newSession.status === "today" ? "today" : "upcoming");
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

  // Categorize sessions
  const upcomingList = sessions.filter((s) => s.status === "upcoming");
  const todayList = sessions.filter((s) => s.status === "today");
  const completedList = sessions.filter((s) => s.status === "completed");

  return (
    <div className="w-full max-w-none px-0 py-2 space-y-3 select-none font-sans">
      <TacticalLoader isLoading={loading} delayMs={150} label="Loading Training Sessions..." />
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3 sm:p-4 rounded-2xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center text-slate-950 font-black shadow-md">
            <Target className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
              {t["title.training"] || t["training.title"] || t.titleTraining || t.drillsTitle || "Training Grounds"}
            </h1>
            <p className="text-xs text-muted">
              Sessions and attendance logs.
            </p>
          </div>
        </div>

        {/* 4 Tabs */}
        <div className="flex items-center p-1 rounded-2xl bg-surface-2 border border-white/10 shadow-inner overflow-x-auto max-w-full">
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
                "shrink-0 min-h-[44px] sm:min-h-0 flex items-center gap-1.5 px-3 sm:px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-150 active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary cursor-pointer",
                activeTab === tabItem.id
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <span>{tabItem.label}</span>
              {tabItem.count !== null && (
                <span
                  className={cn(
                    "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                    activeTab === tabItem.id ? "bg-slate-950/20 text-slate-950" : "bg-white/10 text-muted"
                  )}
                >
                  {tabItem.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* First-visit Training Hint */}
      {trainingHintHydrated && !trainingHintDismissed && (
        <div
          data-testid="training-first-visit-hint"
          className="w-full px-3 py-2 rounded-xl bg-emerald-950/80 border border-emerald-400/35 text-xs text-emerald-100 flex flex-wrap sm:flex-nowrap items-center justify-between gap-2"
        >
          <span className="leading-snug">
            Schedule a session under Schedule, then log player attendance under Today or Upcoming.
          </span>
          <button
            type="button"
            data-testid="dismiss-training-hint"
            onClick={dismissTrainingHint}
            className="min-h-[44px] sm:min-h-0 px-3 py-1 rounded-lg bg-emerald-400 text-slate-950 font-black text-[11px] shrink-0 hover:bg-emerald-300 active:scale-95 transition-all duration-150 cursor-pointer"
          >
            {t["simulate.dismissHint"] || "Got it"}
          </button>
        </div>
      )}

      {/* Main Tab Content with Framer Motion */}
      <AnimatePresence mode="wait">
        {activeTab === "schedule" && (
          <motion.div
            key="tab-schedule"
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="p-6 rounded-3xl bg-surface border border-white/10 shadow-xl max-w-2xl mx-auto space-y-5"
          >
            <div className="flex items-center gap-2 border-b border-white/10 pb-3">
              <Calendar className="w-4 h-4 text-primary" />
              <h2 className="text-sm font-black uppercase tracking-wider text-foreground">
                Schedule Training Session
              </h2>
            </div>

            <form onSubmit={handleScheduleSubmit} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="text-xs font-bold text-foreground">{t["training.formDate"] || "Date"}</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground">{t["training.formTime"] || "Time"}</label>
                  <input
                    type="time"
                    required
                    value={formTime}
                    onChange={(e) => setFormTime(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">{t["training.formTitle"] || "Session Title"}</label>
                <input
                  type="text"
                  placeholder="e.g. Counter-Press Triggers & Half-Space Overloads"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">{t["training.formFocus"] || "Focus"}</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Counter-press in 6 seconds; Rest defense shape"
                  value={formFocus}
                  onChange={(e) => setFormFocus(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="pt-2 flex justify-end">
                <Button
                  type="submit"
                  variant="primary"
                  className="px-6 py-2.5 text-xs font-black shadow-lg"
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
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {todayList.length === 0 ? (
              <div
                data-testid="training-empty-today"
                className="p-8 sm:p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3"
              >
                <Calendar className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">{t["training.noSessionsToday"] || "No sessions scheduled for today."}</p>
                <Button
                  onClick={() => setActiveTab("schedule")}
                  variant="primary"
                  size="sm"
                  className="min-h-[44px] gap-2 font-black"
                >
                  <Plus className="w-4 h-4" />
                  <span>Schedule One Now</span>
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {todayList.map((s) => (
                  <div
                    key={s.id}
                    className="p-5 rounded-2xl bg-surface border border-primary/30 shadow-xl flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-primary flex items-center gap-1.5">
                          <Clock className="w-3.5 h-3.5" />
                          {s.time}
                        </span>
                        <Badge variant="primary" size="sm">
                          TODAY
                        </Badge>
                      </div>
                      <h3 className="text-base font-black text-foreground">{s.title}</h3>
                      <p className="text-xs text-muted leading-relaxed">{s.focus}</p>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-muted">Ready to run</span>
                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => handleOpenCompleteModal(s)}
                        className="min-h-[44px] sm:min-h-0 text-xs font-black gap-1.5"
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
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {upcomingList.length === 0 ? (
              <div
                data-testid="training-empty-upcoming"
                className="p-8 sm:p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3"
              >
                <Calendar className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">{t["training.noUpcomingSessions"] || "No upcoming sessions scheduled."}</p>
                <Button
                  onClick={() => setActiveTab("schedule")}
                  variant="primary"
                  size="sm"
                  className="min-h-[44px] gap-2 font-black"
                >
                  <Plus className="w-4 h-4" />
                  <span>Schedule First Session</span>
                </Button>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {upcomingList.map((s) => (
                  <div
                    key={s.id}
                    className="p-5 rounded-2xl bg-surface border border-white/10 shadow-lg flex flex-col justify-between gap-4"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-mono font-bold text-muted flex items-center gap-1.5">
                          <Calendar className="w-3.5 h-3.5" />
                          {s.date} • {s.time}
                        </span>
                        <Badge variant="outline" size="sm">
                          UPCOMING
                        </Badge>
                      </div>
                      <h3 className="text-base font-black text-foreground">{s.title}</h3>
                      <p className="text-xs text-muted leading-relaxed">{s.focus}</p>
                    </div>

                    <div className="pt-3 border-t border-white/10 flex items-center justify-between">
                      <span className="text-[11px] font-mono text-muted">{s.date}</span>
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenCompleteModal(s)}
                        className="min-h-[44px] sm:min-h-0 text-xs font-bold gap-1.5"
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
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {completedList.length === 0 ? (
              <div
                data-testid="training-empty-completed"
                className="p-8 sm:p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3"
              >
                <CheckCircle2 className="w-8 h-8 text-muted mx-auto" aria-hidden="true" />
                <p className="text-sm font-bold text-foreground">{t["training.noCompletedSessions"] || "No completed sessions logged yet."}</p>
                <p className="text-xs text-muted">
                  Record squad attendance.
                </p>
              </div>
            ) : (
              <div className="rounded-2xl border border-white/10 bg-surface overflow-hidden shadow-xl">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="border-b border-white/10 bg-surface-2/60 text-[11px] font-mono font-bold uppercase tracking-wider text-muted">
                        <th className="py-3 px-4">Date & Time</th>
                        <th className="py-3 px-4">Session Focus</th>
                        <th className="py-3 px-4 text-center">Attended</th>
                        <th className="py-3 px-4 text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-white/5 text-xs font-mono">
                      {completedList.map((s) => {
                        const attendedCount = s.attendees?.length ?? 0;
                        const totalCount = s.totalSquad || squad.length || 11;
                        return (
                          <tr key={s.id} className="hover:bg-white/[0.02] transition-colors">
                            <td className="py-4 px-4 whitespace-nowrap">
                              <div className="font-bold text-foreground">{s.date}</div>
                              <div className="text-[11px] text-muted">{s.time}</div>
                            </td>
                            <td className="py-4 px-4">
                              <div className="font-black font-sans text-sm text-foreground">
                                {s.title}
                              </div>
                              <div className="text-[11px] font-sans text-muted">{s.focus}</div>
                            </td>
                            <td className="py-4 px-4 text-center whitespace-nowrap">
                              {/* Huge attended count */}
                              <span className="text-2xl sm:text-3xl font-black font-mono text-emerald-400">
                                {attendedCount}/{totalCount}
                              </span>
                            </td>
                            <td className="py-4 px-4 text-right whitespace-nowrap">
                              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full text-[10px] font-bold bg-emerald-500/20 text-emerald-300 border border-emerald-500/40">
                                <Check className="w-3 h-3" />
                                Completed
                              </span>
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
      {completingSession && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div
            ref={attendanceDialogRef}
            role="dialog"
            aria-modal="true"
            aria-label="Record Attendance"
            tabIndex={-1}
            className="w-full max-w-lg p-6 rounded-3xl bg-surface border border-white/15 shadow-2xl space-y-5 focus:outline-none"
          >
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <div>
                <h3 className="text-base font-black text-foreground">
                  Record Attendance
                </h3>
                <p className="text-xs text-muted truncate max-w-sm mt-0.5">
                  {completingSession.title} ({completingSession.date} • {completingSession.time})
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
                <span className="text-primary font-mono">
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
                            "w-5 h-5 rounded-md flex items-center justify-center border text-[10px] font-bold font-mono",
                            isChecked
                              ? "bg-primary text-slate-950 border-primary"
                              : "border-white/20 text-muted"
                          )}
                        >
                          #{p.number}
                        </div>
                        <span className="text-xs font-bold font-sans">{p.name}</span>
                        <span className="text-[10px] font-mono text-muted">({p.position})</span>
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

            <div className="pt-2 border-t border-white/10 flex items-center justify-end gap-2.5">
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
    </div>
  );
}

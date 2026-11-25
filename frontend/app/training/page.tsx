"use client";

import React, { useState, useEffect, useLayoutEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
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

export interface TrainingSession {
  id: string;
  title: string;
  date: string; // YYYY-MM-DD
  time: string; // HH:mm
  focus: string;
  status: "upcoming" | "today" | "completed";
  attendees?: string[]; // player IDs
  totalSquad?: number;
  completedAt?: string;
}

export default function TrainingPage() {
  const { session } = useAuth();
  const currentTeamId = session?.team?.id || "demo-team";

  // Tab State: Schedule | Upcoming | Today | Completed
  const [activeTab, setActiveTab] = useState<"schedule" | "upcoming" | "today" | "completed">("today");

  // Sessions Store
  const [sessions, setSessions] = useState<TrainingSession[]>([]);
  const [squad, setSquad] = useState<PlayerRosterItem[]>([]);
  const [loading, setLoading] = useState<boolean>(false);

  // Form State for "Schedule"
  const [formDate, setFormDate] = useState<string>("");
  const [formTime, setFormTime] = useState<string>("17:30");
  const [formFocus, setFormFocus] = useState<string>("");
  const [formTitle, setFormTitle] = useState<string>("");

  // Complete Modal State
  const [completingSession, setCompletingSession] = useState<TrainingSession | null>(null);
  const [selectedAttendees, setSelectedAttendees] = useState<string[]>([]);

  // Hydration guard: read localStorage after mount
  useLayoutEffect(() => {
    try {
      const stored = localStorage.getItem(`meshmat:training:${currentTeamId}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        if (Array.isArray(parsed)) {
          setSessions(parsed);
        }
      }
    } catch {}
  }, [currentTeamId]);

  // Load squad for attendee multi-select
  useEffect(() => {
    async function loadSquad() {
      try {
        const res = await api.getSquad(currentTeamId);
        if (res && Array.isArray(res.roster)) {
          setSquad(res.roster);
        }
      } catch {}
    }
    loadSquad();
  }, [currentTeamId]);

  // Save sessions to localStorage
  const saveSessions = (updated: TrainingSession[]) => {
    setSessions(updated);
    try {
      localStorage.setItem(`meshmat:training:${currentTeamId}`, JSON.stringify(updated));
    } catch {}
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
    // Default to all squad members selected
    setSelectedAttendees(squad.map((p) => p.id));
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
    <div className="w-full max-w-none px-0 py-3 space-y-6 select-none font-sans">
      {/* Top Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 p-4 rounded-2xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center text-slate-950 font-black shadow-md">
            <Target className="w-5 h-5 text-slate-950" />
          </div>
          <div>
            <h1 className="text-xl sm:text-2xl font-black text-foreground tracking-tight">
              Training Grounds
            </h1>
            <p className="text-xs text-muted">
              Structured sessions, squad readiness & attendance logs.
            </p>
          </div>
        </div>

        {/* 4 Tabs */}
        <div className="flex items-center p-1 rounded-2xl bg-surface-2 border border-white/10 shadow-inner">
          {(
            [
              { id: "schedule", label: "Schedule", count: null },
              { id: "today", label: "Today", count: todayList.length },
              { id: "upcoming", label: "Upcoming", count: upcomingList.length },
              { id: "completed", label: "Completed", count: completedList.length },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              onClick={() => setActiveTab(t.id)}
              className={cn(
                "flex items-center gap-1.5 px-3.5 py-2 rounded-xl text-xs font-bold transition-all duration-200",
                activeTab === t.id
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <span>{t.label}</span>
              {t.count !== null && (
                <span
                  className={cn(
                    "px-1.5 py-0.2 rounded-full text-[10px] font-mono",
                    activeTab === t.id ? "bg-slate-950/20 text-slate-950" : "bg-white/10 text-muted"
                  )}
                >
                  {t.count}
                </span>
              )}
            </button>
          ))}
        </div>
      </div>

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
                  <label className="text-xs font-bold text-foreground">Date</label>
                  <input
                    type="date"
                    required
                    value={formDate}
                    onChange={(e) => setFormDate(e.target.value)}
                    className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary font-mono"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground">Time</label>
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
                <label className="text-xs font-bold text-foreground">Session Title (Optional)</label>
                <input
                  type="text"
                  placeholder="e.g. Counter-Press Triggers & Half-Space Overloads"
                  value={formTitle}
                  onChange={(e) => setFormTitle(e.target.value)}
                  className="w-full mt-1.5 px-3.5 py-2.5 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">Focus</label>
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
                  Save Session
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
              <div className="p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3">
                <Calendar className="w-8 h-8 text-muted mx-auto" />
                <p className="text-sm font-bold text-foreground">No sessions scheduled for today.</p>
                <Button
                  onClick={() => setActiveTab("schedule")}
                  variant="primary"
                  size="sm"
                  className="gap-2 font-black"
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
                        className="text-xs font-black gap-1.5"
                      >
                        <CheckCircle2 className="w-4 h-4" />
                        <span>Mark Complete</span>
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
              <div className="p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3">
                <Calendar className="w-8 h-8 text-muted mx-auto" />
                <p className="text-sm font-bold text-foreground">No upcoming sessions scheduled.</p>
                <Button
                  onClick={() => setActiveTab("schedule")}
                  variant="primary"
                  size="sm"
                  className="gap-2 font-black"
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
                        className="text-xs font-bold gap-1.5"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5 text-primary" />
                        <span>Mark Complete</span>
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
              <div className="p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3">
                <CheckCircle2 className="w-8 h-8 text-muted mx-auto" />
                <p className="text-sm font-bold text-foreground">No completed sessions logged yet.</p>
                <p className="text-xs text-muted">
                  Mark sessions complete from Today or Upcoming to record squad attendance.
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
          <div className="w-full max-w-lg p-6 rounded-3xl bg-surface border border-white/15 shadow-2xl space-y-5">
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
                onClick={() => setCompletingSession(null)}
                className="text-muted hover:text-foreground"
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
                {(squad.length > 0
                  ? squad
                  : [
                      { id: "ply_dax", name: "Dax", number: 1, position: "GK" },
                      { id: "ply_ren", name: "Ren", number: 3, position: "LB" },
                      { id: "ply_bram", name: "Bram", number: 4, position: "LCB" },
                      { id: "ply_taro", name: "Taro", number: 5, position: "RCB" },
                      { id: "ply_zane", name: "Zane", number: 2, position: "RB" },
                      { id: "ply_kiro", name: "Kiro", number: 6, position: "DM" },
                      { id: "ply_arlo", name: "Arlo", number: 8, position: "CM" },
                      { id: "ply_milo", name: "Milo", number: 10, position: "AM" },
                      { id: "ply_nico", name: "Nico", number: 11, position: "LW" },
                      { id: "ply_jett", name: "Jett", number: 7, position: "RW" },
                      { id: "ply_finn", name: "Finn", number: 9, position: "ST" },
                    ]
                ).map((p) => {
                  const isChecked = selectedAttendees.includes(p.id);
                  return (
                    <div
                      key={p.id}
                      onClick={() => toggleAttendee(p.id)}
                      className={cn(
                        "p-2 rounded-xl border flex items-center justify-between cursor-pointer transition-colors",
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
                    </div>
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

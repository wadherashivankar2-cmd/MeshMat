"use client";

import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "@/lib/auth-context";
import {
  api,
  UpcomingPracticeSession,
  CompletedPracticeLog,
  DrillItem,
} from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { TacticalLoader } from "@/components/tactical-loader";
import {
  Calendar,
  Clock,
  Target,
  CheckCircle2,
  Plus,
  BookOpen,
  Award,
  Users,
  Sparkles,
  ArrowRight,
  TrendingUp,
  FileText,
  AlertCircle,
  X,
} from "lucide-react";
import { cn } from "@/lib/utils";

export default function TrainingPage() {
  const { session } = useAuth();

  const [activeTab, setActiveTab] = useState<"upcoming" | "history">("upcoming");
  const [loading, setLoading] = useState<boolean>(true);
  const [actionLoading, setActionLoading] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);

  const [upcomingSessions, setUpcomingSessions] = useState<UpcomingPracticeSession[]>([]);
  const [completedLogs, setCompletedLogs] = useState<CompletedPracticeLog[]>([]);

  // Modal / Form state for logging new session
  const [isLogModalOpen, setIsLogModalOpen] = useState(false);
  const [newLogTitle, setNewLogTitle] = useState("");
  const [newLogTheme, setNewLogTheme] = useState("");
  const [newLogEmphasis, setNewLogEmphasis] = useState("");
  const [newLogDrills, setNewLogDrills] = useState("");
  const [newLogAdherence, setNewLogAdherence] = useState(90);
  const [newLogIntensity, setNewLogIntensity] = useState("High • Match Intensity (8.8/10)");
  const [newLogNotes, setNewLogNotes] = useState("");

  // Modal / Form state for scheduling new upcoming session
  const [isPlanModalOpen, setIsPlanModalOpen] = useState(false);
  const [planTitle, setPlanTitle] = useState("");
  const [planDate, setPlanDate] = useState("Next Friday, 17:30");
  const [planTheme, setPlanTheme] = useState("");
  const [planStruggle, setPlanStruggle] = useState("Zone 14 Space Infiltration & Turnovers");
  const [planOpponent, setPlanOpponent] = useState("5-4-1 Low Block");
  const [planEmphasis, setPlanEmphasis] = useState("Body orientation on half-turn\n6-second counter-press triggers\nWeak-side switch tempo <4s");
  const [planDuration, setPlanDuration] = useState(60);

  const fetchSessions = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getPracticeSessions();
      let upcoming = res.upcoming || [];
      if (typeof window !== "undefined") {
        try {
          const stored = localStorage.getItem("meshmat_planned_drills");
          if (stored) {
            const localPlans = JSON.parse(stored);
            if (Array.isArray(localPlans)) {
              const existingTitles = new Set(upcoming.map((u) => u.title));
              const freshPlans = localPlans.filter((lp: any) => !existingTitles.has(lp.title));
              upcoming = [...freshPlans, ...upcoming];
            }
          }
        } catch {}
      }
      setUpcomingSessions(upcoming);
      setCompletedLogs(res.completed || []);
    } catch (err: any) {
      setError(err?.message || "Failed to load practice sessions and training logs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchSessions();
  }, [fetchSessions]);

  // 1-Click "Mark Completed & Log"
  const handleCompleteSession = async (sessionId: string) => {
    setActionLoading(true);
    try {
      await api.completePracticeSession(sessionId);
      await fetchSessions();
      setActiveTab("history");
    } catch (err: any) {
      setError(err?.message || "Failed to mark session completed.");
    } finally {
      setActionLoading(false);
    }
  };

  // Submit manual practice log
  const handleSaveLog = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newLogTitle || !newLogTheme) return;
    setActionLoading(true);
    try {
      const emphasisList = newLogEmphasis
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);
      const drillsList = newLogDrills
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      await api.logPracticeSession({
        title: newLogTitle,
        theme: newLogTheme,
        whatWasEmphasized: emphasisList.length > 0 ? emphasisList : ["Body orientation on half-turn", "6-second counter-press triggers"],
        drillsCompleted: drillsList.length > 0 ? drillsList : ["Tactical Pattern Rondo", "Match Application Game"],
        adherenceRating: Number(newLogAdherence),
        intensityRating: newLogIntensity,
        coachReflectionNotes: newLogNotes || "Session completed with strong squad tactical adherence.",
      });

      setIsLogModalOpen(false);
      setNewLogTitle("");
      setNewLogTheme("");
      setNewLogEmphasis("");
      setNewLogDrills("");
      setNewLogNotes("");
      await fetchSessions();
      setActiveTab("history");
    } catch (err: any) {
      setError(err?.message || "Failed to record practice log.");
    } finally {
      setActionLoading(false);
    }
  };

  // Submit new scheduled plan
  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!planTitle || !planTheme) return;
    setActionLoading(true);
    try {
      const emphasisList = planEmphasis
        .split("\n")
        .map((s) => s.trim())
        .filter(Boolean);

      await api.planPracticeSession({
        title: planTitle,
        targetDate: planDate,
        theme: planTheme,
        struggleLink: planStruggle,
        opponentBlock: planOpponent,
        keyEmphasisPoints: emphasisList.length > 0 ? emphasisList : ["Body orientation on half-turn", "6-second counter-press triggers", "Weak-side switch tempo"],
        durationMinutes: Number(planDuration),
      });

      setIsPlanModalOpen(false);
      setPlanTitle("");
      setPlanTheme("");
      await fetchSessions();
      setActiveTab("upcoming");
    } catch (err: any) {
      setError(err?.message || "Failed to schedule practice session.");
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) {
    return (
      <div className="min-h-[70vh] flex items-center justify-center">
        <TacticalLoader
          isLoading={true}
          label="Loading Structured Practice Sessions & Training Log..."
        />
      </div>
    );
  }

  return (
    <div className="w-full max-w-[1600px] mx-auto px-4 sm:px-8 py-8 space-y-8 select-none">
      <TacticalLoader
        isLoading={actionLoading}
        label="Syncing Practice Sessions with Relate Knowledge Graph..."
      />

      {/* Header Banner */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 p-6 rounded-3xl bg-surface border border-white/10 shadow-xl backdrop-blur-xl">
        <div className="space-y-1">
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-primary to-emerald-400 flex items-center justify-center text-slate-950 font-black shadow-md">
              <Target className="w-5 h-5" />
            </div>
            <div>
              <h1 className="text-2xl sm:text-3xl font-black text-foreground tracking-tight flex items-center gap-2">
                Practice Sessions & Training Log
                <span className="text-[11px] font-mono font-bold px-2 py-0.5 rounded-full bg-primary/20 text-primary border border-primary/40">
                  GRAPH LINKED
                </span>
              </h1>
              <p className="text-xs text-muted">
                Tactical drill planning and squad adherence.
              </p>
            </div>
          </div>
        </div>

        {/* Action Controls: Tab Switcher & Quick Add Buttons */}
        <div className="flex flex-wrap items-center gap-2.5">
          <div className="flex items-center p-1 rounded-2xl bg-surface-2 border border-white/10 shadow-inner">
            <button
              onClick={() => setActiveTab("upcoming")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200",
                activeTab === "upcoming"
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <Calendar className="w-3.5 h-3.5" />
              <span>Upcoming Plan ({upcomingSessions.length})</span>
            </button>
            <button
              onClick={() => setActiveTab("history")}
              className={cn(
                "flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all duration-200",
                activeTab === "history"
                  ? "bg-primary text-slate-950 shadow-md font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <BookOpen className="w-3.5 h-3.5" />
              <span>Practice Logs ({completedLogs.length})</span>
            </button>
          </div>

          {activeTab === "upcoming" ? (
            <Button
              onClick={() => setIsPlanModalOpen(true)}
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs font-bold border-primary/40 text-primary hover:bg-primary/10 rounded-xl"
            >
              <Plus className="w-4 h-4" />
              <span>Schedule Session</span>
            </Button>
          ) : (
            <Button
              onClick={() => setIsLogModalOpen(true)}
              variant="outline"
              size="sm"
              className="gap-1.5 text-xs font-bold border-amber-400/40 text-amber-400 hover:bg-amber-400/10 rounded-xl"
            >
              <Plus className="w-4 h-4" />
              <span>+ Log Practice Session</span>
            </Button>
          )}
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl bg-rose-500/10 border border-rose-500/30 flex items-center gap-3 text-rose-300 text-sm">
          <AlertCircle className="w-5 h-5 shrink-0" />
          <span>{error}</span>
        </div>
      )}

      {/* TAB 1: Upcoming Practice Sessions (Future Plan) */}
      {activeTab === "upcoming" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-foreground flex items-center gap-2">
              <Calendar className="w-4 h-4 text-primary" />
              <span>Scheduled Practice Sessions (Future Plan)</span>
            </h2>
            <span className="text-xs text-muted font-mono">
              Directly addresses squad struggles & opposition shapes
            </span>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {upcomingSessions.map((sessionItem) => (
              <div
                key={sessionItem.id}
                className="p-6 rounded-3xl bg-surface border border-white/10 hover:border-primary/40 transition-all duration-300 shadow-xl space-y-5 flex flex-col justify-between"
              >
                <div className="space-y-4">
                  {/* Top Badges & Target Date */}
                  <div className="flex items-center justify-between gap-2 flex-wrap">
                    <div className="flex items-center gap-2">
                      <Badge variant="primary" size="sm">
                        {sessionItem.targetDate}
                      </Badge>
                      <Badge variant="outline" size="sm" className="font-mono">
                        <Clock className="w-3 h-3 mr-1 inline" />
                        {sessionItem.durationMinutes} min
                      </Badge>
                    </div>
                    {sessionItem.opponentBlock && (
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-bad-subtle text-bad border border-bad/30">
                        vs {sessionItem.opponentBlock}
                      </span>
                    )}
                  </div>

                  {/* Title & Tactical Theme */}
                  <div className="space-y-1">
                    <h3 className="text-lg sm:text-xl font-black text-foreground tracking-tight">
                      {sessionItem.title}
                    </h3>
                    <p className="text-xs font-semibold text-primary">
                      Theme: {sessionItem.theme}
                    </p>
                    {sessionItem.struggleLink && (
                      <p className="text-[11px] text-muted italic flex items-center gap-1.5 pt-0.5">
                        <Sparkles className="w-3 h-3 text-amber-400 shrink-0" />
                        <span>{sessionItem.struggleLink}</span>
                      </p>
                    )}
                  </div>

                  {/* Key Emphasis Points Box */}
                  <div className="p-4 rounded-2xl bg-surface-2/80 border border-white/5 space-y-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-primary" />
                      Key Emphasis Points
                    </span>
                    <ul className="space-y-1.5">
                      {sessionItem.keyEmphasisPoints.map((point, idx) => (
                        <li
                          key={idx}
                          className="text-xs text-slate-200 flex items-start gap-2 leading-relaxed"
                        >
                          <span className="w-1.5 h-1.5 rounded-full bg-primary mt-1.5 shrink-0" />
                          <span>{point}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Bottom 1-Click Action Button */}
                <div className="pt-2 flex items-center justify-between border-t border-white/10 gap-3">
                  <span className="text-[11px] text-muted font-mono">
                    {sessionItem.recommendedBallCarrier
                      ? `Pivot Anchor: ${sessionItem.recommendedBallCarrier}`
                      : "Full Squad Roster"}
                  </span>

                  <Button
                    onClick={() => handleCompleteSession(sessionItem.id)}
                    variant="primary"
                    size="sm"
                    className="gap-2 font-black text-xs px-4 py-2 rounded-xl shadow-md"
                  >
                    <CheckCircle2 className="w-4 h-4 text-slate-950" />
                    <span>Mark Completed & Log</span>
                  </Button>
                </div>
              </div>
            ))}

            {upcomingSessions.length === 0 && (
              <div className="col-span-full p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3">
                <Calendar className="w-8 h-8 text-muted mx-auto" />
                <p className="text-sm font-bold text-foreground">No upcoming practice sessions scheduled.</p>
                <Button
                  onClick={() => setIsPlanModalOpen(true)}
                  variant="primary"
                  size="sm"
                  className="gap-2"
                >
                  <Plus className="w-4 h-4" />
                  <span>Schedule First Session</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: Previous Practice Logs (Completed History) */}
      {activeTab === "history" && (
        <div className="space-y-6 animate-in fade-in duration-200">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-extrabold text-foreground flex items-center gap-2">
              <BookOpen className="w-4 h-4 text-amber-400" />
              <span>Previous Practice Logs (Completed History)</span>
            </h2>
            <span className="text-xs text-muted font-mono">
              Chronological log of completed drills & coach reflection notes
            </span>
          </div>

          <div className="space-y-4">
            {completedLogs.map((log) => (
              <div
                key={log.id}
                className="p-6 rounded-3xl bg-surface border border-white/10 hover:border-amber-400/40 transition-all duration-300 shadow-xl space-y-4"
              >
                {/* Header Row */}
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-white/5 pb-3">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <Badge variant="outline" size="sm" className="font-mono text-amber-300 bg-amber-400/10 border-amber-400/30">
                        {log.date}
                      </Badge>
                      <span className="text-xs text-muted">
                        Attendance: <strong>{log.attendance ?? 16} Players</strong>
                      </span>
                    </div>
                    <h3 className="text-lg font-black text-foreground tracking-tight pt-1">
                      {log.title}
                    </h3>
                    <p className="text-xs font-semibold text-primary">
                      Tactical Theme: {log.theme}
                    </p>
                  </div>

                  {/* Adherence & Intensity Rating */}
                  <div className="flex items-center gap-3 self-start sm:self-auto">
                    <div className="text-right">
                      <div className="text-[10px] font-mono uppercase text-muted">Adherence</div>
                      <div className="text-sm font-black font-mono text-emerald-400">
                        {log.adherenceRating}%
                      </div>
                    </div>
                    <div className="h-8 w-px bg-white/10" />
                    <div className="text-right">
                      <div className="text-[10px] font-mono uppercase text-muted">Intensity</div>
                      <div className="text-xs font-bold text-foreground">
                        {log.intensityRating}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Two Column Details: What Was Emphasized & Drills Completed */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  {/* What Was Emphasized */}
                  <div className="p-4 rounded-2xl bg-surface-2/60 border border-white/5 space-y-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <Target className="w-3.5 h-3.5 text-primary" />
                      What Was Emphasized
                    </span>
                    <ul className="space-y-1.5">
                      {log.whatWasEmphasized.map((item, idx) => (
                        <li key={idx} className="text-xs text-slate-200 flex items-start gap-2">
                          <CheckCircle2 className="w-3.5 h-3.5 text-primary mt-0.5 shrink-0" />
                          <span>{item}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  {/* Drills Completed */}
                  <div className="p-4 rounded-2xl bg-surface-2/60 border border-white/5 space-y-2">
                    <span className="text-[11px] font-black uppercase tracking-wider text-muted flex items-center gap-1.5">
                      <TrendingUp className="w-3.5 h-3.5 text-cyan-400" />
                      Drills Completed
                    </span>
                    <ul className="space-y-1.5">
                      {log.drillsCompleted.map((drill, idx) => (
                        <li key={idx} className="text-xs text-slate-300 flex items-start gap-2 font-mono">
                          <span className="text-primary font-bold">{idx + 1}.</span>
                          <span>{drill}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                </div>

                {/* Coach Reflection Notes */}
                {log.coachReflectionNotes && (
                  <div className="p-4 rounded-2xl bg-surface-2/90 border border-white/10 flex items-start gap-3">
                    <FileText className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                    <div className="space-y-0.5">
                      <span className="text-[10px] font-mono uppercase tracking-wider text-amber-300 font-bold">
                        Coach Reflection & Squad Feedback
                      </span>
                      <p className="text-xs text-slate-200 italic leading-relaxed">
                        "{log.coachReflectionNotes}"
                      </p>
                    </div>
                  </div>
                )}
              </div>
            ))}

            {completedLogs.length === 0 && (
              <div className="p-12 text-center rounded-3xl bg-surface border border-dashed border-white/10 space-y-3">
                <BookOpen className="w-8 h-8 text-muted mx-auto" />
                <p className="text-sm font-bold text-foreground">No practice sessions logged yet.</p>
                <Button
                  onClick={() => setIsLogModalOpen(true)}
                  variant="outline"
                  size="sm"
                  className="gap-2 border-amber-400/40 text-amber-400"
                >
                  <Plus className="w-4 h-4" />
                  <span>+ Log First Practice Session</span>
                </Button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* MODAL 1: Schedule Upcoming Practice Session */}
      {isPlanModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg p-6 rounded-3xl bg-surface border border-white/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                <Calendar className="w-4 h-4 text-primary" />
                Schedule Practice Session
              </h3>
              <button
                onClick={() => setIsPlanModalOpen(false)}
                className="text-muted hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-foreground">Session Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Breaking 5-4-1 Low Block with Rapid Switch"
                  value={planTitle}
                  onChange={(e) => setPlanTitle(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-foreground">Target Date / Time</label>
                  <input
                    type="text"
                    required
                    placeholder="e.g. Tomorrow, 17:30"
                    value={planDate}
                    onChange={(e) => setPlanDate(e.target.value)}
                    className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground">Duration (Minutes)</label>
                  <input
                    type="number"
                    min={15}
                    max={180}
                    value={planDuration}
                    onChange={(e) => setPlanDuration(Number(e.target.value))}
                    className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">Tactical Theme</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Overloading half-spaces and switching under 4s"
                  value={planTheme}
                  onChange={(e) => setPlanTheme(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">
                  Key Emphasis Points (One per line)
                </label>
                <textarea
                  rows={3}
                  value={planEmphasis}
                  onChange={(e) => setPlanEmphasis(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsPlanModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" className="font-bold">
                  Schedule Session
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* MODAL 2: Record Completed Practice Log */}
      {isLogModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
          <div className="w-full max-w-lg p-6 rounded-3xl bg-surface border border-white/15 shadow-2xl space-y-5">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="text-lg font-black text-foreground flex items-center gap-2">
                <BookOpen className="w-4 h-4 text-amber-400" />
                Log Completed Practice Session
              </h3>
              <button
                onClick={() => setIsLogModalOpen(false)}
                className="text-muted hover:text-foreground"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveLog} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-foreground">Session Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Gegenpress 6s Counter & Direct Finish"
                  value={newLogTitle}
                  onChange={(e) => setNewLogTitle(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">Tactical Theme</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Transition recovery speed & rest defense"
                  value={newLogTheme}
                  onChange={(e) => setNewLogTheme(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">
                  What Was Emphasized (One per line)
                </label>
                <textarea
                  rows={3}
                  placeholder="e.g. Body orientation on half-turn&#10;6-second counter-press triggers&#10;Weak-side switch tempo"
                  value={newLogEmphasis}
                  onChange={(e) => setNewLogEmphasis(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">
                  Drills Completed (One per line)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. 5v2 High-Intensity Rondo&#10;Match Application Wave Phase"
                  value={newLogDrills}
                  onChange={(e) => setNewLogDrills(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-foreground">Squad Adherence (%)</label>
                  <input
                    type="number"
                    min={1}
                    max={100}
                    value={newLogAdherence}
                    onChange={(e) => setNewLogAdherence(Number(e.target.value))}
                    className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-foreground">Intensity Rating</label>
                  <input
                    type="text"
                    value={newLogIntensity}
                    onChange={(e) => setNewLogIntensity(e.target.value)}
                    className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-foreground">Coach Reflection Notes</label>
                <textarea
                  rows={2}
                  placeholder="e.g. Squad executed counter-press triggers with sharp urgency. #8 anchored spacing well."
                  value={newLogNotes}
                  onChange={(e) => setNewLogNotes(e.target.value)}
                  className="w-full mt-1 px-3.5 py-2 rounded-xl bg-surface-2 border border-white/10 text-xs text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  onClick={() => setIsLogModalOpen(false)}
                >
                  Cancel
                </Button>
                <Button type="submit" variant="primary" size="sm" className="font-bold">
                  Save Practice Log
                </Button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

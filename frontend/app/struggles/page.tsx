"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ExtractionResult, PlayerRosterItem, ReportVisibility, StruggleReportItem, SymptomItem } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { TacticalLoader } from "@/components/tactical-loader";
import {
  AlertTriangle,
  Send,
  Eye,
  EyeOff,
  ShieldAlert,
  Sparkles,
  CheckCircle2,
  GitCommit,
  RefreshCw,
  Compass,
  ArrowRight,
} from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/utils";

const SITUATIONS = [
  { id: "build_up", label: "Build-up from Back", icon: "⚽" },
  { id: "high_press", label: "Under High Press", icon: "⚡" },
  { id: "transition_def", label: "Defensive Transition", icon: "🛡️" },
  { id: "isolated_wide", label: "Isolated Out Wide", icon: "🏃" },
  { id: "box_defending", label: "Defending Penalty Box", icon: "🧱" },
  { id: "finishing_chances", label: "Finishing Chances", icon: "🎯" },
];

export default function StrugglesPage() {
  const { session } = useAuth();

  // Data state
  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [taxonomyCategories, setTaxonomyCategories] = useState<Record<string, SymptomItem[]>>({});
  const [reports, setReports] = useState<StruggleReportItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Form state
  const [selectedPlayerId, setSelectedPlayerId] = useState<string>("");
  const [selectedSituation, setSelectedSituation] = useState<string>(SITUATIONS[0].label);
  const [selectedCategory, setSelectedCategory] = useState<string>("Tactical");
  const [selectedSymptomId, setSelectedSymptomId] = useState<string>("");
  const [comment, setComment] = useState<string>("");
  const [visibility, setVisibility] = useState<ReportVisibility>("team");

  // Natural Language LLM Extraction state
  const [naturalText, setNaturalText] = useState<string>("");
  const [extracting, setExtracting] = useState<boolean>(false);
  const [extractedResult, setExtractedResult] = useState<ExtractionResult | null>(null);

  // Animation state when report joins graph
  const [justSubmittedReport, setJustSubmittedReport] = useState<string | null>(null);

  const fetchData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [rosterRes, taxonomyRes, reportsRes] = await Promise.all([
        api.getRoster(),
        api.getSymptomsTaxonomy(),
        api.getStruggles(),
      ]);

      setRoster(rosterRes.roster);
      if (rosterRes.roster.length > 0) {
        setSelectedPlayerId(rosterRes.roster[0].id);
      }

      setTaxonomyCategories(taxonomyRes.categories);
      const catKeys = Object.keys(taxonomyRes.categories);
      if (catKeys.length > 0) {
        setSelectedCategory(catKeys[0]);
        if (taxonomyRes.categories[catKeys[0]].length > 0) {
          setSelectedSymptomId(taxonomyRes.categories[catKeys[0]][0].id);
        }
      }

      setReports(reportsRes.reports);
    } catch (err: any) {
      setError(err.message || "Failed to load struggles data.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleCategoryChange = (cat: string) => {
    setSelectedCategory(cat);
    const symptoms = taxonomyCategories[cat] || [];
    if (symptoms.length > 0) {
      setSelectedSymptomId(symptoms[0].id);
    }
  };

  const handleExtract = async () => {
    if (!naturalText.trim()) return;
    setExtracting(true);
    setError(null);
    try {
      const res = await api.extractSymptoms(naturalText.trim());
      setExtractedResult(res);
      if (res.extracted_ids.length > 0) {
        setSelectedSymptomId(res.extracted_ids[0]);
      }
      if (!comment.trim()) {
        setComment(naturalText.slice(0, 150));
      }
    } catch (err: any) {
      setError(err.message || "Failed to extract symptoms.");
    } finally {
      setExtracting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlayerId || !selectedSymptomId) {
      setError("Please select both a player and a tactical symptom.");
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      const res = await api.submitStruggle({
        playerId: selectedPlayerId,
        symptomId: selectedSymptomId,
        situation: selectedSituation,
        comment: comment.trim(),
        visibility,
      });

      setJustSubmittedReport(res.reportId);
      setComment("");

      // Refresh reports list
      const updatedReports = await api.getStruggles();
      setReports(updatedReports.reports);

      // Auto dismiss success animation banner after 4 seconds
      setTimeout(() => {
        setJustSubmittedReport(null);
      }, 4000);
    } catch (err: any) {
      setError(err.message || "Failed to submit struggle report to Relate graph.");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <Skeleton className="h-12 w-80 rounded-2xl" />
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Skeleton className="lg:col-span-6 h-[560px] rounded-3xl" />
          <Skeleton className="lg:col-span-6 h-[560px] rounded-3xl" />
        </div>
      </div>
    );
  }

  const activeCategorySymptoms = taxonomyCategories[selectedCategory] || [];

  return (
    <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
      <TacticalLoader
        isLoading={extracting || submitting}
        label={extracting ? "Auto-Detecting Tactical Symptoms from Description..." : "Submitting Struggle Report to Graph..."}
      />
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Tactical Struggles & Intake
            </h1>
          </div>
          <p className="text-base sm:text-lg text-muted mt-1.5 max-w-3xl">
            Report tactical challenges experienced on the pitch to help diagnose shared squad patterns.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link href="/simulate?tab=rangnick">
            <Button variant="secondary" size="sm" className="gap-2 text-xs sm:text-sm font-bold shadow-md">
              <Compass className="w-4 h-4 text-primary" />
              <span>Coach Rangnick</span>
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={fetchData} className="gap-1.5 text-xs sm:text-sm font-bold shadow-sm">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Success Notification Animation */}
      {justSubmittedReport && (
        <div className="p-4 rounded-2xl border border-primary/40 bg-primary-subtle text-foreground text-sm flex items-center justify-between animate-in fade-in-0 slide-in-from-top-2 shadow-lg">
          <div className="flex items-center gap-3">
            <div className="w-9 h-9 rounded-xl bg-primary text-slate-950 flex items-center justify-center font-bold shrink-0">
              <CheckCircle2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-foreground block">Struggle Submitted!</span>
              <span className="text-muted text-xs">
                Your report has been recorded and connected to team intelligence.
              </span>
            </div>
          </div>
          <Link href="/simulate?tab=rangnick">
            <Button variant="primary" size="sm" className="gap-1.5 text-xs shrink-0 font-bold">
              <span>View Coach Advice</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Button>
          </Link>
        </div>
      )}

      {error && (
        <div className="p-4 rounded-2xl border border-bad/30 bg-bad/10 text-bad text-xs sm:text-sm">
          {error}
        </div>
      )}

      {/* Grid: Left = 3-Step Effortless Report Form, Right = Live Reports Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: 3-Step Report Form */}
        <div className="lg:col-span-6">
          <Card className="p-6 space-y-6">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-amber-400/15 text-amber-400 border border-amber-400/30 flex items-center justify-center">
                  <AlertTriangle className="w-5 h-5" />
                </div>
                <div>
                  <h2 className="text-xl font-black text-foreground">Report a Struggle</h2>
                  <p className="text-xs text-muted">Effortless 3-step squad submission</p>
                </div>
              </div>
            </div>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* STEP 1: PICK PLAYER */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-foreground">
                  1. Player
                </label>
                <select
                  value={selectedPlayerId}
                  onChange={(e) => setSelectedPlayerId(e.target.value)}
                  className="w-full h-12 px-4 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
                >
                  {roster.map((p) => (
                    <option key={p.id} value={p.id}>
                      #{p.number} {p.name} ({p.position}{p.leadershipRole === "captain" ? " - C" : p.leadershipRole === "vice_captain" ? " - VC" : ""})
                    </option>
                  ))}
                </select>
              </div>

              {/* STEP 2: WHAT HAPPENED */}
              <div className="space-y-3">
                <label className="block text-sm font-bold text-foreground">
                  2. What Happened
                </label>

                {/* 6 Clean Situation Buttons */}
                <div className="grid grid-cols-2 sm:grid-cols-3 gap-2.5">
                  {SITUATIONS.map((sit) => {
                    const active = selectedSituation === sit.label;
                    return (
                      <button
                        key={sit.id}
                        type="button"
                        onClick={() => setSelectedSituation(sit.label)}
                        className={cn(
                          "p-3 rounded-xl border text-left text-xs transition-all duration-200 flex flex-col justify-between gap-2 min-h-[68px]",
                          "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                          active
                            ? "bg-primary-subtle text-primary border-primary/60 font-bold shadow-sm"
                            : "bg-surface-2 text-foreground border-white/15 hover:bg-white/[0.06]"
                        )}
                      >
                        <span className="text-xl">{sit.icon}</span>
                        <span className="text-xs font-semibold leading-tight">{sit.label}</span>
                      </button>
                    );
                  })}
                </div>

                {/* Single Natural-Language Box with Sleek Auto-Detect Button */}
                <div className="p-4 rounded-2xl border border-white/15 bg-surface-2/60 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                      <span>Describe in Plain Words (Optional)</span>
                    </span>
                    <span className="text-[11px] font-mono text-muted">
                      {naturalText.length}/400
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={naturalText}
                      onChange={(e) => setNaturalText(e.target.value.slice(0, 400))}
                      placeholder="e.g. Center-backs had no passing options when opponents pressed high."
                      className="flex-1 h-11 px-3.5 text-sm sm:text-base rounded-xl border border-white/15 bg-surface text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20 placeholder:text-muted/60"
                      maxLength={400}
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleExtract}
                      loading={extracting}
                      disabled={!naturalText.trim()}
                      className="h-11 px-4 text-xs font-bold shrink-0 gap-1.5"
                    >
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Auto-Detect</span>
                    </Button>
                  </div>

                  {/* Confirmed Category / Symptom Chip */}
                  {selectedSymptomId && (
                    <div className="flex items-center gap-2 pt-1">
                      <span className="text-xs text-muted">Tactical category:</span>
                      <Badge variant="primary" size="sm">
                        {activeCategorySymptoms.find((s) => s.id === selectedSymptomId)?.name ||
                          extractedResult?.symptoms.find((s) => s.id === selectedSymptomId)?.name ||
                          "Categorized"}
                      </Badge>
                    </div>
                  )}
                </div>
              </div>

              {/* STEP 3: VISIBILITY */}
              <div className="space-y-2">
                <label className="block text-sm font-bold text-foreground">
                  3. Visibility
                </label>
                <div className="grid grid-cols-3 gap-2.5">
                  {/* Team */}
                  <button
                    type="button"
                    onClick={() => setVisibility("team")}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all duration-200 flex flex-col items-center gap-1",
                      "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                      visibility === "team"
                        ? "bg-primary-subtle border-primary text-primary font-bold shadow-sm"
                        : "bg-surface-2 border-white/15 text-muted hover:bg-white/[0.06] hover:text-foreground"
                    )}
                  >
                    <Eye className="w-4 h-4 text-good" />
                    <span className="text-xs font-bold">Team</span>
                    <span className="text-[10px] text-muted">Visible to squad</span>
                  </button>

                  {/* Captains/Coach (Leaders) */}
                  <button
                    type="button"
                    onClick={() => setVisibility("leaders")}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all duration-200 flex flex-col items-center gap-1",
                      "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                      visibility === "leaders"
                        ? "bg-primary-subtle border-primary text-primary font-bold shadow-sm"
                        : "bg-surface-2 border-white/15 text-muted hover:bg-white/[0.06] hover:text-foreground"
                    )}
                  >
                    <ShieldAlert className="w-4 h-4 text-warn" />
                    <span className="text-xs font-bold">Captains/Coach</span>
                    <span className="text-[10px] text-muted">Staff only</span>
                  </button>

                  {/* Private */}
                  <button
                    type="button"
                    onClick={() => setVisibility("private")}
                    className={cn(
                      "p-3 rounded-xl border text-center transition-all duration-200 flex flex-col items-center gap-1",
                      "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                      visibility === "private"
                        ? "bg-primary-subtle border-primary text-primary font-bold shadow-sm"
                        : "bg-surface-2 border-white/15 text-muted hover:bg-white/[0.06] hover:text-foreground"
                    )}
                  >
                    <EyeOff className="w-4 h-4" />
                    <span className="text-xs font-bold">Private</span>
                    <span className="text-[10px] text-muted">Author only</span>
                  </button>
                </div>
              </div>

              {/* Bold Submit Button */}
              <div className="pt-2">
                <Button type="submit" variant="primary" loading={submitting} className="w-full h-12 text-base font-black gap-2 rounded-xl">
                  <Send className="w-4 h-4" />
                  <span>Submit Report</span>
                </Button>
              </div>
            </form>
          </Card>
        </div>

        {/* RIGHT: Live Clean Team Reports Feed */}
        <div className="lg:col-span-6 space-y-4">
          <Card className="p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h2 className="text-xl font-black text-foreground">Team Reports ({reports.length})</h2>
                <p className="text-xs text-muted">Recent struggles shared by squad members</p>
              </div>
              <Badge variant="outline" size="sm">
                Active Feed
              </Badge>
            </div>

            {reports.length === 0 ? (
              <div className="p-8 text-center text-sm text-muted border border-dashed border-white/15 rounded-xl">
                No struggle reports submitted yet. Use the form on the left to submit the first struggle!
              </div>
            ) : (
              <div className="space-y-3 max-h-[560px] overflow-y-auto pr-1">
                {reports.map((rep) => (
                  <div
                    key={rep.id}
                    className="p-4 rounded-xl border border-white/15 bg-surface-2/70 text-foreground space-y-2.5 transition-all duration-200 hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]"
                  >
                    <div className="flex items-center justify-between gap-2">
                      {/* Player Pill */}
                      <div className="flex items-center gap-2 min-w-0">
                        <span className="w-7 h-7 rounded-full bg-surface border border-white/15 flex items-center justify-center font-mono font-bold text-xs text-primary shrink-0">
                          {rep.playerNumber > 0 ? `#${rep.playerNumber}` : "?"}
                        </span>
                        <span className="font-bold text-sm text-foreground truncate">
                          {rep.playerName}
                        </span>
                        {rep.playerPosition && (
                          <Badge variant="outline" size="sm">
                            {rep.playerPosition}
                          </Badge>
                        )}
                      </div>

                      {/* Visibility Badge */}
                      <div className="shrink-0">
                        {rep.visibility === "private" && (
                          <Badge variant="default" size="sm">
                            Private
                          </Badge>
                        )}
                        {rep.visibility === "leaders" && (
                          <Badge variant="warn" size="sm">
                            Captains/Coach
                          </Badge>
                        )}
                        {rep.visibility === "team" && (
                          <Badge variant="good" size="sm">
                            Team
                          </Badge>
                        )}
                      </div>
                    </div>

                    {/* Situation & Category Badges */}
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className="px-2.5 py-1 rounded-lg bg-surface border border-white/15 font-semibold text-foreground">
                        {rep.situation}
                      </span>
                      <span className="px-2.5 py-1 rounded-lg bg-primary-subtle text-primary border border-primary/30 font-bold font-mono">
                        {rep.symptomName}
                      </span>
                    </div>

                    {/* Concise Note */}
                    {rep.comment && (
                      <p className="text-xs text-muted leading-relaxed pl-2 border-l-2 border-primary/40">
                        &ldquo;{rep.comment}&rdquo;
                      </p>
                    )}

                    {/* Date */}
                    <div className="text-[11px] font-mono text-muted/60 pt-1 border-t border-white/10">
                      <span>{new Date(rep.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </Card>
        </div>
      </div>
    </div>
  );
}

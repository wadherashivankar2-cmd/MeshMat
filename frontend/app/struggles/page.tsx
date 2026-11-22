"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ExtractionResult, PlayerRosterItem, ReportVisibility, StruggleReportItem, SymptomItem } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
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
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Tactical Struggles & Intake
            </h1>
            <Badge variant="warn" size="md">
              Evidence Ingest
            </Badge>
          </div>
          <p className="text-base sm:text-lg text-muted mt-1.5 max-w-3xl">
            Rapid 30-second reporting flow. Submissions map into the Relate graph to diagnose shared team problems.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Link href="/intelligence">
            <Button variant="secondary" size="sm" className="gap-2 text-xs sm:text-sm font-bold shadow-md">
              <Compass className="w-4 h-4 text-primary" />
              <span>View Diagnosis</span>
            </Button>
          </Link>
          <Button variant="outline" size="sm" onClick={fetchData} className="gap-1.5 text-xs sm:text-sm font-bold shadow-sm">
            <RefreshCw className="w-4 h-4" />
          </Button>
        </div>
      </div>

      {/* Success Notification Animation */}
      {justSubmittedReport && (
        <div className="p-4 rounded-xl border border-primary/40 bg-primary-subtle text-foreground text-xs flex items-center justify-between animate-in fade-in-0 slide-in-from-top-2 shadow-lg">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-primary text-slate-950 flex items-center justify-center font-bold">
              <GitCommit className="w-4 h-4" />
            </div>
            <div>
              <span className="font-bold text-primary block">Struggle Connected to Relate Graph!</span>
              <span className="text-muted text-[11px]">
                Created (Player)-[:SUBMITTED]-&gt;(Report)-[:MAPS_TO]-&gt;(Symptom) edges in data/graph.rl.
              </span>
            </div>
          </div>
          <Link href="/intelligence">
            <Button variant="primary" size="sm" className="gap-1 text-xs shrink-0">
              <span>Inspect Cypher</span>
              <ArrowRight className="w-3 h-3" />
            </Button>
          </Link>
        </div>
      )}

      {error && (
        <div className="p-3.5 rounded-xl border border-bad/30 bg-bad/10 text-bad text-xs">
          {error}
        </div>
      )}

      {/* Grid: Left = 30-Second Fast Report Form, Right = Live Reports Feed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT: 30-Second Rapid Struggle Reporting Flow */}
        <div className="lg:col-span-6">
          <Card withTopBand bandColor="var(--chart-3)" withSheen>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-warn" />
                  <span>Report a Struggle</span>
                </CardTitle>
                <Badge variant="outline" size="sm">
                  &lt; 30 Seconds
                </Badge>
              </div>
              <CardDescription>
                Select who struggled, what happened, and which tactical symptom applies.
              </CardDescription>
            </CardHeader>

            <CardContent>
              <form onSubmit={handleSubmit} className="space-y-4">
                {/* 1. Pick Player */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    1. Who Experienced the Struggle?
                  </label>
                  <select
                    value={selectedPlayerId}
                    onChange={(e) => setSelectedPlayerId(e.target.value)}
                    className="w-full h-10 px-3 text-xs rounded-lg border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary"
                  >
                    {roster.map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.number} {p.name} ({p.position})
                      </option>
                    ))}
                  </select>
                </div>

                {/* 2. Tap Situation */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    2. Match Situation
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-1.5">
                    {SITUATIONS.map((sit) => {
                      const active = selectedSituation === sit.label;
                      return (
                        <button
                          key={sit.id}
                          type="button"
                          onClick={() => setSelectedSituation(sit.label)}
                          className={cn(
                            "p-2 rounded-lg border text-left text-xs transition-colors flex items-center gap-1.5",
                            active
                              ? "bg-primary-subtle text-primary border-primary/50 font-bold shadow-xs"
                              : "bg-surface-2 text-muted border-border hover:bg-surface-hover hover:text-foreground"
                          )}
                        >
                          <span className="text-sm shrink-0">{sit.icon}</span>
                          <span className="truncate text-[11px]">{sit.label}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Natural-Language Struggle Input Box (LLM & Rule Extraction) */}
                <div className="p-3 rounded-xl border border-primary/30 bg-primary-subtle/30 space-y-2">
                  <div className="flex items-center justify-between">
                    <label className="text-xs font-bold text-foreground flex items-center gap-1.5">
                      <Sparkles className="w-3.5 h-3.5 text-primary" />
                      <span>Natural-Language Description</span>
                    </label>
                    <span className="text-[10px] font-mono text-muted">
                      {naturalText.length}/400
                    </span>
                  </div>

                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={naturalText}
                      onChange={(e) => setNaturalText(e.target.value.slice(0, 400))}
                      placeholder="e.g. When center-backs have the ball, opponents press high and I have no passing options."
                      className="flex-1 h-9 px-3 text-xs rounded-lg border border-border bg-surface text-foreground focus:outline-none focus:border-primary placeholder:text-muted/60"
                      maxLength={400}
                    />
                    <Button
                      type="button"
                      variant="primary"
                      size="sm"
                      onClick={handleExtract}
                      loading={extracting}
                      disabled={!naturalText.trim()}
                      className="text-xs h-9 px-3 font-semibold shrink-0 gap-1"
                    >
                      <Sparkles className="w-3 h-3" />
                      <span>Extract</span>
                    </Button>
                  </div>

                  {/* Extraction Mode & Result Chips */}
                  {extractedResult && (
                    <div className="pt-1 space-y-1.5 animate-in fade-in-0">
                      <div className="flex items-center justify-between text-[10px] font-mono">
                        <div className="flex items-center gap-1.5">
                          <span className="text-muted">Mode:</span>
                          <Badge
                            variant={
                              extractedResult.mode === "llm_groq"
                                ? "primary"
                                : extractedResult.mode === "llm_gemini"
                                ? "accent"
                                : extractedResult.mode === "cache"
                                ? "good"
                                : "outline"
                            }
                            size="sm"
                            className="font-mono text-[9px] uppercase"
                          >
                            {extractedResult.mode}
                          </Badge>
                        </div>
                        <span className="text-muted truncate max-w-[200px]" title={extractedResult.note}>
                          {extractedResult.note}
                        </span>
                      </div>

                      {/* Extracted Symptom Chips for Confirmation */}
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="text-[10px] text-muted font-mono">Confirmed:</span>
                        {extractedResult.symptoms.map((sym) => {
                          const isSelected = selectedSymptomId === sym.id;
                          return (
                            <button
                              key={sym.id}
                              type="button"
                              onClick={() => setSelectedSymptomId(sym.id)}
                              className={cn(
                                "px-2 py-0.5 rounded-full text-xs font-semibold transition-all flex items-center gap-1",
                                isSelected
                                  ? "bg-primary text-slate-950 shadow-xs font-bold"
                                  : "bg-surface border border-border text-foreground hover:bg-surface-2"
                              )}
                            >
                              {isSelected && <CheckCircle2 className="w-3 h-3" />}
                              <span>{sym.name}</span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* 3. Tap Symptom from Taxonomy */}
                <div>
                  <div className="flex items-center justify-between mb-1.5">
                    <label className="text-xs font-semibold text-foreground">
                      3. Tactical Symptom (Relate Taxonomy)
                    </label>
                    {/* Category tabs */}
                    <div className="flex items-center gap-1">
                      {Object.keys(taxonomyCategories).map((cat) => (
                        <button
                          key={cat}
                          type="button"
                          onClick={() => handleCategoryChange(cat)}
                          className={cn(
                            "px-2 py-0.5 rounded text-[10px] font-mono transition-colors",
                            selectedCategory === cat
                              ? "bg-primary text-slate-950 font-bold"
                              : "bg-surface-2 text-muted hover:text-foreground"
                          )}
                        >
                          {cat}
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Symptom chips */}
                  <div className="flex flex-wrap gap-1.5 max-h-36 overflow-y-auto p-1 rounded-lg border border-border bg-surface-2/40">
                    {activeCategorySymptoms.map((sym) => {
                      const active = selectedSymptomId === sym.id;
                      return (
                        <button
                          key={sym.id}
                          type="button"
                          onClick={() => setSelectedSymptomId(sym.id)}
                          className={cn(
                            "px-2.5 py-1 rounded-md text-xs transition-all text-left",
                            active
                              ? "bg-primary text-slate-950 font-bold shadow-xs scale-102"
                              : "bg-surface border border-border text-foreground hover:bg-surface-hover"
                          )}
                        >
                          {sym.name}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* 4. Optional Comment (Concise) */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1">
                    4. Short Context Note <span className="text-muted font-normal">(Optional, max 12 words)</span>
                  </label>
                  <input
                    type="text"
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder="e.g. Opponent winger pinched in, cut off passing angle."
                    maxLength={150}
                    className="w-full h-10 px-3 text-xs rounded-lg border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary placeholder:text-muted/60"
                  />
                </div>

                {/* 5. Visibility Controls */}
                <div>
                  <label className="block text-xs font-semibold text-foreground mb-1.5">
                    5. Privacy & Visibility
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {/* Private */}
                    <button
                      type="button"
                      onClick={() => setVisibility("private")}
                      className={cn(
                        "p-2 rounded-lg border text-left transition-colors flex flex-col justify-between",
                        visibility === "private"
                          ? "bg-surface-2 border-primary text-primary font-bold shadow-xs"
                          : "bg-surface-2/60 border-border text-muted hover:bg-surface-hover"
                      )}
                    >
                      <div className="flex items-center gap-1 text-[11px]">
                        <EyeOff className="w-3.5 h-3.5 shrink-0" />
                        <span>Private</span>
                      </div>
                      <span className="text-[9px] text-muted font-normal mt-1 leading-tight">
                        Author only. Not in patterns.
                      </span>
                    </button>

                    {/* Leaders */}
                    <button
                      type="button"
                      onClick={() => setVisibility("leaders")}
                      className={cn(
                        "p-2 rounded-lg border text-left transition-colors flex flex-col justify-between",
                        visibility === "leaders"
                          ? "bg-surface-2 border-primary text-primary font-bold shadow-xs"
                          : "bg-surface-2/60 border-border text-muted hover:bg-surface-hover"
                      )}
                    >
                      <div className="flex items-center gap-1 text-[11px]">
                        <ShieldAlert className="w-3.5 h-3.5 shrink-0 text-warn" />
                        <span>Leaders</span>
                      </div>
                      <span className="text-[9px] text-muted font-normal mt-1 leading-tight">
                        Counted. Masked for teammates.
                      </span>
                    </button>

                    {/* Team */}
                    <button
                      type="button"
                      onClick={() => setVisibility("team")}
                      className={cn(
                        "p-2 rounded-lg border text-left transition-colors flex flex-col justify-between",
                        visibility === "team"
                          ? "bg-surface-2 border-primary text-primary font-bold shadow-xs"
                          : "bg-surface-2/60 border-border text-muted hover:bg-surface-hover"
                      )}
                    >
                      <div className="flex items-center gap-1 text-[11px]">
                        <Eye className="w-3.5 h-3.5 shrink-0 text-good" />
                        <span>Team</span>
                      </div>
                      <span className="text-[9px] text-muted font-normal mt-1 leading-tight">
                        Counted. Visible to squad.
                      </span>
                    </button>
                  </div>
                </div>

                {/* Submit Action */}
                <div className="pt-2">
                  <Button type="submit" variant="primary" loading={submitting} className="w-full gap-2">
                    <Send className="w-4 h-4" />
                    <span>Submit Struggle to Graph</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        </div>

        {/* RIGHT: Live Connected Struggle Reports Feed */}
        <div className="lg:col-span-6 space-y-4">
          <Card withTopBand bandColor="var(--chart-1)" withSheen>
            <CardHeader>
              <div className="flex items-center justify-between">
                <CardTitle className="text-base flex items-center gap-2">
                  <Sparkles className="w-4 h-4 text-primary" />
                  <span>Live Team Reports ({reports.length})</span>
                </CardTitle>
                <Badge variant="outline" size="sm">
                  Relate Traversal Evidence
                </Badge>
              </div>
              <CardDescription>
                Reports currently feeding Cypher pattern detection for {session?.team?.name || "Apex FC"}.
              </CardDescription>
            </CardHeader>

            <CardContent>
              {reports.length === 0 ? (
                <div className="p-8 text-center text-xs text-muted border border-dashed border-border rounded-xl">
                  No struggle reports submitted yet. Use the form on the left to submit the first struggle!
                </div>
              ) : (
                <div className="space-y-2.5 max-h-[560px] overflow-y-auto pr-1">
                  {reports.map((rep) => (
                    <div
                      key={rep.id}
                      className="p-3 rounded-xl border border-border bg-surface-2/70 text-foreground space-y-2 hover:border-primary/40 transition-colors shadow-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        {/* Player Pill */}
                        <div className="flex items-center gap-2 min-w-0">
                          <span className="w-6 h-6 rounded-full bg-surface border border-border flex items-center justify-center font-mono font-bold text-[10px] text-primary shrink-0">
                            {rep.playerNumber > 0 ? `#${rep.playerNumber}` : "?"}
                          </span>
                          <span className="font-semibold text-xs text-foreground truncate">
                            {rep.playerName}
                          </span>
                          {rep.playerPosition && (
                            <Badge variant="outline" size="sm">
                              {rep.playerPosition}
                            </Badge>
                          )}
                        </div>

                        {/* Visibility Pill */}
                        <div className="shrink-0">
                          {rep.visibility === "private" && (
                            <Badge variant="default" size="sm">
                              Private
                            </Badge>
                          )}
                          {rep.visibility === "leaders" && (
                            <Badge variant="warn" size="sm">
                              Leaders Only
                            </Badge>
                          )}
                          {rep.visibility === "team" && (
                            <Badge variant="good" size="sm">
                              Team Visible
                            </Badge>
                          )}
                        </div>
                      </div>

                      {/* Symptom & Situation */}
                      <div className="flex flex-wrap items-center gap-1.5 text-xs">
                        <span className="px-2 py-0.5 rounded bg-primary-subtle text-primary border border-primary/20 font-bold font-mono text-[11px]">
                          {rep.symptomName}
                        </span>
                        <span className="text-[11px] text-muted">in</span>
                        <span className="text-[11px] font-medium text-foreground bg-surface px-1.5 py-0.5 rounded border border-border">
                          {rep.situation}
                        </span>
                      </div>

                      {/* Comment text if any */}
                      {rep.comment && (
                        <p className="text-[11px] text-muted/90 italic pl-1 border-l-2 border-primary/40">
                          "{rep.comment}"
                        </p>
                      )}

                      {/* Timestamp */}
                      <div className="flex items-center justify-between text-[10px] font-mono text-muted/60 pt-1 border-t border-border/40">
                        <span>Report ID: {rep.id}</span>
                        <span>{new Date(rep.createdAt).toLocaleDateString()}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}

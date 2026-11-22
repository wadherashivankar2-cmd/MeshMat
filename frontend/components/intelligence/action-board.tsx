"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, ActionFragmentItem, FragmentStatusType } from "@/lib/api";
import { Card, CardHeader, CardTitle, CardDescription, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  CheckCircle2,
  Clock,
  ListTodo,
  ThumbsUp,
  ThumbsDown,
  Sparkles,
  User,
  Filter,
  Check,
  RotateCcw,
  MessageSquare,
  AlertCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";

interface ActionBoardProps {
  adjustmentId?: string | null;
  className?: string;
}

const STATUS_COLUMNS: {
  key: FragmentStatusType;
  label: string;
  icon: React.ElementType;
  badgeVariant: "default" | "outline" | "primary";
}[] = [
  { key: "todo", label: "To Do", icon: ListTodo, badgeVariant: "outline" },
  { key: "in_progress", label: "Doing", icon: Clock, badgeVariant: "default" },
  { key: "done", label: "Done", icon: CheckCircle2, badgeVariant: "primary" },
];

export function ActionBoard({ adjustmentId, className }: ActionBoardProps) {
  const { session } = useAuth();
  const [fragments, setFragments] = useState<ActionFragmentItem[]>([]);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [filterMode, setFilterMode] = useState<"all" | "my">("all");
  const [updatingId, setUpdatingId] = useState<string | null>(null);
  const [justSavedId, setJustSavedId] = useState<string | null>(null);

  // Fetch fragments
  const fetchFragments = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getTeamFragments();
      setFragments(res.fragments);
    } catch (err: any) {
      setError(err.message || "Failed to load action board fragments.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchFragments();
  }, [adjustmentId]);

  // Handle advancing fragment status
  const handleAdvanceStatus = async (fragment: ActionFragmentItem) => {
    let nextStatus: FragmentStatusType = "in_progress";
    if (fragment.status === "todo") nextStatus = "in_progress";
    else if (fragment.status === "in_progress") nextStatus = "done";
    else if (fragment.status === "done") nextStatus = "todo";

    setUpdatingId(fragment.id);
    try {
      // Optimistic update
      setFragments((prev) =>
        prev.map((f) => (f.id === fragment.id ? { ...f, status: nextStatus } : f))
      );

      await api.updateFragment(fragment.id, { status: nextStatus });
      setJustSavedId(fragment.id);
      setTimeout(() => setJustSavedId(null), 1800);
    } catch (err: any) {
      // Revert on error
      fetchFragments();
      setError("Failed to update status in graph.");
    } finally {
      setUpdatingId(null);
    }
  };

  // Handle setting quick feedback (Clear / Unclear, Helped / Not yet)
  const handleQuickFeedback = async (fragmentId: string, feedbackText: string) => {
    setUpdatingId(fragmentId);
    try {
      // Optimistic update
      setFragments((prev) =>
        prev.map((f) => (f.id === fragmentId ? { ...f, feedback: feedbackText } : f))
      );

      await api.updateFragment(fragmentId, { feedback: feedbackText });
      setJustSavedId(fragmentId);
      setTimeout(() => setJustSavedId(null), 1800);
    } catch {
      fetchFragments();
      setError("Failed to save feedback to graph.");
    } finally {
      setUpdatingId(null);
    }
  };

  // Filter fragments
  const currentPlayerId = session?.member?.player_id;
  const filteredFragments = fragments.filter((frag) => {
    if (filterMode === "my") {
      if (!currentPlayerId) return true; // show all if not mapped
      return frag.player_id === currentPlayerId;
    }
    return true;
  });

  return (
    <div className={cn("space-y-4", className)}>
      {/* Action Board Header & Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl border border-border bg-surface-2/70 backdrop-blur-sm">
        <div className="flex items-center gap-2">
          <div className="w-8 h-8 rounded-xl bg-primary-subtle text-primary border border-primary/20 flex items-center justify-center">
            <Sparkles className="w-4 h-4" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-foreground">Action Board</h3>
              <Badge variant="primary" size="sm">
                Owned Tasks
              </Badge>
            </div>
            <p className="text-[11px] text-muted">
              Graph fragments split from tactical adjustments into small checkable player tasks.
            </p>
          </div>
        </div>

        {/* Filter Toggle: All vs My Tasks */}
        <div className="flex items-center gap-1.5 p-1 rounded-xl bg-surface border border-border">
          <button
            type="button"
            onClick={() => setFilterMode("all")}
            className={cn(
              "px-3 py-1 rounded-lg text-xs font-semibold transition-all",
              filterMode === "all"
                ? "bg-foreground text-background font-bold shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            All Tasks ({fragments.length})
          </button>
          <button
            type="button"
            onClick={() => setFilterMode("my")}
            className={cn(
              "px-3 py-1 rounded-lg text-xs font-semibold transition-all flex items-center gap-1",
              filterMode === "my"
                ? "bg-primary text-slate-950 font-bold shadow-xs"
                : "text-muted hover:text-foreground"
            )}
          >
            <User className="w-3 h-3" />
            <span>My Tasks</span>
          </button>
        </div>
      </div>

      {error && (
        <div className="p-3 rounded-xl border border-bad/30 bg-bad/10 text-bad text-xs flex items-center justify-between">
          <span>{error}</span>
          <Button variant="ghost" size="sm" onClick={fetchFragments} className="h-6 text-[10px]">
            Retry
          </Button>
        </div>
      )}

      {/* 3 Status Columns (To do / Doing / Done) */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {STATUS_COLUMNS.map((col) => {
          const colFrags = filteredFragments.filter((f) => f.status === col.key);
          const ColIcon = col.icon;

          return (
            <div
              key={col.key}
              className="rounded-2xl border border-border bg-surface-2/40 backdrop-blur-xs p-3.5 flex flex-col space-y-3"
            >
              {/* Column Header */}
              <div className="flex items-center justify-between pb-2 border-b border-border">
                <div className="flex items-center gap-1.5">
                  <ColIcon className="w-4 h-4 text-primary" />
                  <span className="text-xs font-bold font-mono uppercase text-foreground">
                    {col.label}
                  </span>
                </div>
                <Badge variant={col.badgeVariant} size="sm">
                  {colFrags.length}
                </Badge>
              </div>

              {/* Fragment Cards List */}
              <div className="space-y-3 min-h-[160px]">
                {colFrags.length === 0 ? (
                  <div className="h-28 rounded-xl border border-dashed border-white/15 flex flex-col items-center justify-center text-center p-3 text-muted text-[11px]">
                    <span>No tasks in {col.label}</span>
                  </div>
                ) : (
                  colFrags.map((frag) => {
                    const isSaving = updatingId === frag.id;
                    const isSaved = justSavedId === frag.id;

                    return (
                      <div
                        key={frag.id}
                        className={cn(
                          "p-3.5 rounded-xl border border-white/15 bg-surface text-foreground shadow-sm transition-all duration-200 space-y-2.5 relative overflow-hidden",
                          "hover:-translate-y-0.5 hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)]",
                          isSaved && "border-primary ring-1 ring-primary/40"
                        )}
                      >
                        {/* Top Meta: Kind Badge & Owner Chip */}
                        <div className="flex items-center justify-between gap-1 text-[10px]">
                          <Badge variant="outline" size="sm" className="capitalize font-mono">
                            {frag.kind}
                          </Badge>

                          {/* Owner Chip */}
                          <div className="flex items-center gap-1 px-1.5 py-0.5 rounded-full bg-surface-2 border border-border font-medium text-foreground">
                            <User className="w-2.5 h-2.5 text-primary" />
                            <span className="truncate max-w-[120px]">
                              {frag.player_name || "Squad Task"}
                            </span>
                            {frag.player_position && (
                              <span className="text-[9px] font-mono opacity-70">
                                ({frag.player_position})
                              </span>
                            )}
                          </div>
                        </div>

                        {/* Task Description (max 12 words per card) */}
                        <p className="text-xs font-semibold text-foreground leading-snug">
                          {frag.task}
                        </p>

                        {/* Saved Feedback Badge if Present */}
                        {frag.feedback && (
                          <div className="p-1.5 rounded-lg bg-primary-subtle/50 border border-primary/20 text-[10px] text-foreground flex items-start gap-1.5">
                            <MessageSquare className="w-3 h-3 text-primary shrink-0 mt-0.5" />
                            <span className="italic leading-tight">
                              &ldquo;{frag.feedback}&rdquo;
                            </span>
                          </div>
                        )}

                        {/* Tap Feedback Options & Status Advance */}
                        <div className="pt-1 border-t border-border/60 flex items-center justify-between gap-1.5">
                          {/* Quick Feedback Buttons (Clear / Helped) */}
                          <div className="flex items-center gap-1">
                            <button
                              type="button"
                              onClick={() => handleQuickFeedback(frag.id, "Helped")}
                              title="Tap feedback: Helped"
                              className={cn(
                                "px-1.5 py-0.5 rounded border text-[10px] font-mono transition-colors flex items-center gap-0.5",
                                frag.feedback?.includes("Helped")
                                  ? "bg-primary text-slate-950 border-primary font-bold"
                                  : "bg-surface-2 border-border text-muted hover:text-foreground"
                              )}
                            >
                              <ThumbsUp className="w-2.5 h-2.5" />
                              <span>Helped</span>
                            </button>

                            <button
                              type="button"
                              onClick={() => handleQuickFeedback(frag.id, "Not yet")}
                              title="Tap feedback: Not yet"
                              className={cn(
                                "px-1.5 py-0.5 rounded border text-[10px] font-mono transition-colors flex items-center gap-0.5",
                                frag.feedback === "Not yet"
                                  ? "bg-warn/20 text-warn border-warn/40 font-bold"
                                  : "bg-surface-2 border-border text-muted hover:text-foreground"
                              )}
                            >
                              <ThumbsDown className="w-2.5 h-2.5" />
                              <span>Not yet</span>
                            </button>
                          </div>

                          {/* Advance Status Button */}
                          <button
                            type="button"
                            onClick={() => handleAdvanceStatus(frag)}
                            disabled={isSaving}
                            className="px-2 py-1 rounded-lg bg-surface-2 hover:bg-surface-hover border border-border text-[10px] font-mono font-bold text-foreground transition-all flex items-center gap-1 shrink-0"
                            title="Tap to advance status"
                          >
                            {isSaved ? (
                              <>
                                <Check className="w-3 h-3 text-primary" />
                                <span className="text-primary">Saved</span>
                              </>
                            ) : (
                              <>
                                <span>Advance</span>
                                <span className="opacity-70">&rarr;</span>
                              </>
                            )}
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}

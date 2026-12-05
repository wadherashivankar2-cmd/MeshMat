"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, HelpCircle, MessageSquare, Send } from "lucide-react";
import { api, hasApiBaseUrl, resolveApiUrl, type RangnickAdvisorResponse } from "@/lib/api";
import { useAppStore } from "@/lib/app-store";
import { loadFaqGroup } from "@/lib/faq/loader";
import { mapPositionToFaqGroup } from "@/lib/faq/positions";
import type { FaqEntry, FaqGroup, FaqKind } from "@/lib/faq/types";
import { cn } from "@/lib/utils";

const MAX_COACH_CHARS = 300;
const COOLDOWN_MS = 5000;

export interface PositionFaqProps {
  position: string;
  teamId?: string;
}

const SECTION_KINDS: readonly FaqKind[] = ["position", "improve", "roles"] as const;

export function PositionFaq({ position, teamId = "team_demo" }: PositionFaqProps) {
  const { t, language } = useAppStore();
  const baseId = useId();
  const group: FaqGroup = mapPositionToFaqGroup(position);

  const [entries, setEntries] = useState<FaqEntry[]>([]);
  const [openId, setOpenId] = useState<string | null>(null);

  // Inline coach panel state
  const [coachQuery, setCoachQuery] = useState("");
  const [coachSending, setCoachSending] = useState(false);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [coachReply, setCoachReply] = useState<string | null>(null);
  const [coachRemaining, setCoachRemaining] = useState<number | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Reset open panel whenever position changes
  useEffect(() => {
    setOpenId(null);
  }, [position]);

  // Load FAQ entries dynamically for the active group and language
  useEffect(() => {
    let active = true;
    loadFaqGroup(group, language).then((loaded) => {
      if (active) {
        setEntries(loaded);
      }
    });
    return () => {
      active = false;
    };
  }, [group, language]);

  // Clean up cooldown timer on unmount
  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const sectionLabel = (kind: FaqKind): string => {
    if (kind === "position") return t["faq.group.position"] || "Your position";
    if (kind === "improve") return t["faq.group.improve"] || "Improve";
    if (kind === "roles") return t["faq.group.roles"] || "Other roles";
    return t["faq.othersButton"] || "Others: ask the coach";
  };

  const handleSendCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = coachQuery.trim();
    if (!trimmed || coachSending || cooldownActive) return;

    setCoachSending(true);
    setCoachError(null);

    try {
      let res: RangnickAdvisorResponse;
      if (hasApiBaseUrl) {
        res = await api.askCoachRangnick(teamId, {
          query: trimmed,
          language,
        });
      } else {
        const endpoint = teamId ? `/api/teams/${teamId}/simulate/coach` : "/api/simulate/coach";
        const resp = await fetch(resolveApiUrl(endpoint), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed, language }),
        });
        if (!resp.ok) {
          throw { status: resp.status };
        }
        res = (await resp.json()) as RangnickAdvisorResponse;
      }

      const parts: string[] = [];
      if (res.headline) parts.push(res.headline);
      if (res.fullResponse) {
        parts.push(res.fullResponse);
      } else if (Array.isArray(res.directives) && res.directives.length > 0) {
        parts.push(res.directives.join("\n"));
      }
      if (parts.length === 0) {
        setCoachReply(null);
        setCoachRemaining(null);
        setCoachError(t["faq.coachBusy"] || "The coach is busy. Please try again later.");
      } else {
        setCoachReply(parts.join("\n\n"));
        if (res.quota && typeof res.quota.remaining === "number") {
          setCoachRemaining(res.quota.remaining);
        } else {
          setCoachRemaining(null);
        }
      }
    } catch (err: unknown) {
      setCoachReply(null);
      setCoachRemaining(null);
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? (err as { status?: unknown }).status
          : undefined;
      if (status === 429) {
        setCoachError(t["faq.coachLimit"] || "Daily limit reached. Come back tomorrow.");
      } else {
        setCoachError(t["faq.coachBusy"] || "The coach is busy. Please try again later.");
      }
    } finally {
      setCoachSending(false);
      setCooldownActive(true);
      if (cooldownTimerRef.current) clearTimeout(cooldownTimerRef.current);
      cooldownTimerRef.current = setTimeout(() => {
        setCooldownActive(false);
      }, COOLDOWN_MS);
    }
  };

  const othersEntry = entries.find((e) => e.kind === "others");
  const othersId = othersEntry?.id || "others-ask-coach";
  const isOthersOpen = openId === othersId;
  const othersBtnId = `${baseId}-btn-${othersId}`;
  const othersPanelId = `${baseId}-panel-${othersId}`;

  const counterText = (t["faq.coachCounter"] || "{count}/{max} characters")
    .replace("{count}", String(coachQuery.length))
    .replace("{max}", String(MAX_COACH_CHARS));

  const remainingText =
    coachRemaining !== null
      ? (t["faq.coachRemaining"] || "{remaining} questions left today").replace(
          "{remaining}",
          String(coachRemaining)
        )
      : null;

  return (
    <section
      data-testid="position-faq"
      data-faq-group={group}
      aria-labelledby={`${baseId}-heading`}
      className="w-full max-w-full min-w-0 p-4 sm:p-5 rounded-2xl bg-surface border border-white/10 shadow-lg space-y-4"
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <HelpCircle className="w-5 h-5 text-primary shrink-0" aria-hidden="true" />
          <h2
            id={`${baseId}-heading`}
            data-testid="faq-heading"
            className="text-base sm:text-lg font-black text-foreground tracking-tight"
          >
            {t["faq.heading"] || "Frequently asked questions"}
          </h2>
        </div>
        <span
          data-testid="faq-group-badge"
          className="text-[11px] font-mono font-bold px-2.5 py-1 rounded-full bg-primary/15 text-primary border border-primary/30 shrink-0"
        >
          {group}
        </span>
      </div>

      <div className="space-y-4">
        {SECTION_KINDS.map((kind) => {
          const groupEntries = entries.filter((e) => e.kind === kind);
          if (groupEntries.length === 0) return null;

          return (
            <div key={kind} className="space-y-2">
              <h3
                data-testid={`faq-section-label-${kind}`}
                className="text-xs font-mono font-bold uppercase tracking-wider text-muted px-1"
              >
                {sectionLabel(kind)}
              </h3>
              <div className="space-y-1.5">
                {groupEntries.map((entry) => {
                  const isOpen = openId === entry.id;
                  const btnId = `${baseId}-btn-${entry.id}`;
                  const panelId = `${baseId}-panel-${entry.id}`;
                  const answerText =
                    entry.answer === "Coming soon."
                      ? t["faq.comingSoon"] || "Coming soon."
                      : entry.answer;

                  return (
                    <div
                      key={entry.id}
                      className="rounded-xl bg-surface-2 border border-white/10 overflow-hidden"
                    >
                      <button
                        type="button"
                        id={btnId}
                        data-testid={`faq-item-${entry.id}`}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(entry.id)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-start text-sm font-bold text-foreground hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                      >
                        <span className="min-w-0 break-words">{entry.question}</span>
                        <ChevronDown
                          className={cn(
                            "w-4 h-4 text-muted shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                            isOpen && "rotate-180 text-primary"
                          )}
                          aria-hidden="true"
                        />
                      </button>

                      {isOpen && (
                        <div
                          id={panelId}
                          role="region"
                          aria-labelledby={btnId}
                          data-testid={`faq-panel-${entry.id}`}
                          className="px-3.5 pb-3.5 pt-1 text-sm text-muted leading-relaxed border-t border-white/5 transition-[opacity,transform] duration-150 opacity-100 translate-y-0 motion-reduce:transition-none"
                        >
                          {Array.isArray(answerText) ? (
                            <ol className="list-decimal ps-5 space-y-1">
                              {answerText.map((step, i) => (
                                <li key={i}>{step}</li>
                              ))}
                            </ol>
                          ) : (
                            <p>{answerText}</p>
                          )}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          );
        })}

        {/* Last item: Others: ask the coach */}
        {othersEntry && (
          <div className="pt-1 border-t border-white/10">
            <div className="rounded-xl bg-surface-2 border border-primary/25 overflow-hidden">
              <button
                type="button"
                id={othersBtnId}
                data-testid="faq-others-button"
                aria-expanded={isOthersOpen}
                aria-controls={othersPanelId}
                onClick={() => toggleItem(othersId)}
                className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-start text-sm font-bold text-primary hover:bg-primary/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
              >
                <span className="flex items-center gap-2 min-w-0">
                  <MessageSquare className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="break-words">
                    {t["faq.othersButton"] || "Others: ask the coach"}
                  </span>
                </span>
                <ChevronDown
                  className={cn(
                    "w-4 h-4 shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                    isOthersOpen && "rotate-180"
                  )}
                  aria-hidden="true"
                />
              </button>

              {isOthersOpen && (
                <div
                  id={othersPanelId}
                  role="region"
                  aria-labelledby={othersBtnId}
                  data-testid="faq-coach-panel"
                  className="p-3.5 space-y-3 border-t border-white/10 transition-[opacity,transform] duration-150 opacity-100 translate-y-0 motion-reduce:transition-none"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <label
                      htmlFor={`${baseId}-coach-input`}
                      className="text-sm font-bold text-foreground"
                    >
                      {t["faq.coachTitle"] || "Ask the AI coach"}
                    </label>
                    <span className="text-[11px] font-mono text-muted">
                      {t["faq.coachNote"] || "AI-generated, may be wrong"}
                    </span>
                  </div>

                  <form onSubmit={handleSendCoach} className="space-y-2">
                    <textarea
                      id={`${baseId}-coach-input`}
                      data-testid="faq-coach-textarea"
                      value={coachQuery}
                      onChange={(e) => setCoachQuery(e.target.value.slice(0, MAX_COACH_CHARS))}
                      maxLength={MAX_COACH_CHARS}
                      rows={3}
                      placeholder={
                        t["faq.coachPlaceholder"] ||
                        "Ask a football question about your position..."
                      }
                      className="w-full p-3 rounded-xl bg-surface border border-white/10 text-sm text-foreground placeholder:text-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-y"
                    />

                    <div className="flex items-center justify-between gap-3">
                      <span
                        data-testid="faq-coach-counter"
                        className="text-xs font-mono text-muted"
                      >
                        {counterText}
                      </span>

                      <button
                        type="submit"
                        data-testid="faq-coach-send"
                        disabled={coachSending || cooldownActive || coachQuery.trim().length === 0}
                        className={cn(
                          "min-h-[44px] px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition-opacity duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                          "bg-primary text-slate-950 disabled:opacity-50 disabled:cursor-not-allowed"
                        )}
                      >
                        <Send className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>{t["faq.coachSend"] || "Send"}</span>
                      </button>
                    </div>
                  </form>

                  <div aria-live="polite" className="space-y-2">
                    {coachError && (
                      <p
                        data-testid="faq-coach-error"
                        className="p-3 rounded-xl bg-red-500/15 border border-red-400/30 text-xs font-bold text-red-200"
                      >
                        {coachError}
                      </p>
                    )}

                    {coachReply && (
                      <div
                        data-testid="faq-coach-response"
                        className="p-3 rounded-xl bg-surface border border-white/10 text-sm text-foreground whitespace-pre-wrap break-words space-y-2"
                      >
                        <p>{coachReply}</p>
                        {remainingText && (
                          <p
                            data-testid="faq-coach-remaining"
                            className="text-xs font-mono text-muted pt-1 border-t border-white/10"
                          >
                            {remainingText}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

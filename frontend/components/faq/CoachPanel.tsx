"use client";

import React, { useEffect, useId, useRef, useState } from "react";
import { ChevronDown, Send } from "lucide-react";
import { api, hasApiBaseUrl, resolveApiUrl, type RangnickAdvisorResponse } from "@/lib/api";
import { useAppStore } from "@/lib/app-store";
import { canAskCoachToday, recordLocalCoachRequest } from "@/lib/faq/topics/guard";
import { loadFilledTopicEntries } from "@/lib/faq/topics/loader";
import {
  buildTopicSearchIndex,
  MAX_COACH_SUGGESTIONS,
  searchTopicIndex,
  SUGGESTION_SCORE_THRESHOLD,
  type TopicSearchResult,
} from "@/lib/faq/topics/search";
import { TOPIC_IDS, type TopicId } from "@/lib/faq/topics/schema";
import { buildStructuredCoachResponse } from "@/lib/faq/coach-engine";
import type { FaqGroup } from "@/lib/faq/types";
import { cn } from "@/lib/utils";

export const MAX_COACH_CHARS = 300;
export const MIN_GATED_COACH_CHARS = 15;
export const COOLDOWN_MS = 5000;

export interface CoachPanelProps {
  teamId?: string;
  position?: string;
  faqGroup?: FaqGroup;
  initialQuery?: string;
  /** "gated" requires Continue + local suggestions before "No, ask the coach". "direct" is for kill-switch fallback. */
  mode?: "gated" | "direct";
}

export function CoachPanel({
  teamId = "team_demo",
  position,
  faqGroup,
  initialQuery = "",
  mode = "gated",
}: CoachPanelProps) {
  const { t, language } = useAppStore();
  const baseId = useId();

  const [coachQuery, setCoachQuery] = useState(initialQuery.slice(0, MAX_COACH_CHARS));
  const [coachSending, setCoachSending] = useState(false);
  const [cooldownActive, setCooldownActive] = useState(false);
  const [coachReply, setCoachReply] = useState<string | null>(null);
  const [coachRemaining, setCoachRemaining] = useState<number | null>(null);
  const [coachError, setCoachError] = useState<string | null>(null);
  const cooldownTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Gated step state ("Continue" -> local suggestions -> "No, ask the coach")
  const [continueChecked, setContinueChecked] = useState(false);
  const [suggestions, setSuggestions] = useState<TopicSearchResult[]>([]);
  const [openSuggestionId, setOpenSuggestionId] = useState<string | null>(null);
  const [checkingSuggestions, setCheckingSuggestions] = useState(false);

  useEffect(() => {
    setCoachQuery(initialQuery.slice(0, MAX_COACH_CHARS));
    setContinueChecked(false);
    setSuggestions([]);
    setOpenSuggestionId(null);
  }, [initialQuery]);

  useEffect(() => {
    return () => {
      if (cooldownTimerRef.current) {
        clearTimeout(cooldownTimerRef.current);
      }
    };
  }, []);

  const handleContinue = async () => {
    const trimmed = coachQuery.trim();
    if (trimmed.length < MIN_GATED_COACH_CHARS || checkingSuggestions) return;

    setCheckingSuggestions(true);
    setCoachError(null);
    try {
      const entries = await loadFilledTopicEntries(language);
      const topicNames: Partial<Record<TopicId, string>> = {};
      for (const id of TOPIC_IDS) {
        topicNames[id] = t[`faq.topics.name.${id}` as keyof typeof t] || id;
      }
      const index = buildTopicSearchIndex(entries, topicNames);
      const found = searchTopicIndex(index, trimmed, {
        limit: MAX_COACH_SUGGESTIONS,
        minScore: SUGGESTION_SCORE_THRESHOLD,
      });
      setSuggestions(found);
      setOpenSuggestionId(null);
      setContinueChecked(true);
    } finally {
      setCheckingSuggestions(false);
    }
  };

  const handleSendCoach = async (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = coachQuery.trim();
    if (!trimmed || coachSending || cooldownActive) return;

    if (mode === "gated") {
      if (trimmed.length < MIN_GATED_COACH_CHARS || !continueChecked) return;
      if (!canAskCoachToday()) {
        setCoachReply(null);
        setCoachError(
          t["faq.topics.localLimitReached"] ||
            "You have reached today's local coach limit. Browse the topics above or come back tomorrow."
        );
        return;
      }
      recordLocalCoachRequest();
    }

    setCoachSending(true);
    setCoachError(null);

    try {
      let res: RangnickAdvisorResponse | null = null;
      if (hasApiBaseUrl) {
        res = await api.askCoachRangnick(teamId, {
          query: trimmed,
          language,
          position,
          faqGroup,
        } as any);
      } else {
        const endpoint = teamId ? `/api/teams/${teamId}/simulate/coach` : "/api/simulate/coach";
        const resp = await fetch(resolveApiUrl(endpoint), {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query: trimmed, language, position, faqGroup }),
        });
        if (resp.status === 429) {
          throw { status: 429 };
        }
        if (resp.status === 503) {
          throw { status: 503 };
        }
        if (resp.ok) {
          res = (await resp.json()) as RangnickAdvisorResponse;
        }
      }

      if (res && (res.headline || res.fullResponse || (Array.isArray(res.directives) && res.directives.length > 0))) {
        const parts: string[] = [];
        if (res.headline) parts.push(res.headline);
        if (res.fullResponse) {
          parts.push(res.fullResponse);
        } else if (Array.isArray(res.directives) && res.directives.length > 0) {
          parts.push(res.directives.join("\n"));
        }
        setCoachReply(parts.join("\n\n"));
        if (res.quota && typeof res.quota.remaining === "number") {
          setCoachRemaining(res.quota.remaining);
        } else {
          setCoachRemaining(null);
        }
      } else {
        // Relate tactical knowledge-base structured fallback
        const structured = await buildStructuredCoachResponse({
          query: trimmed,
          position,
          faqGroup,
          language,
        });
        setCoachReply(`${structured.headline}\n\n${structured.fullResponse}`);
        setCoachRemaining(null);
      }
    } catch (err: unknown) {
      const status =
        typeof err === "object" && err !== null && "status" in err
          ? (err as { status?: unknown }).status
          : undefined;
      if (status === 429) {
        setCoachReply(null);
        setCoachRemaining(null);
        setCoachError(t["faq.coachLimit"] || "Daily limit reached. Come back tomorrow.");
      } else if (status === 503) {
        setCoachReply(null);
        setCoachRemaining(null);
        setCoachError(t["faq.coachBusy"] || "The coach is busy. Please try again later.");
      } else {
        // Offline / 503 fallback using Relate tactical knowledge base + position context
        try {
          const structured = await buildStructuredCoachResponse({
            query: trimmed,
            position,
            faqGroup,
            language,
          });
          setCoachReply(`${structured.headline}\n\n${structured.fullResponse}`);
          setCoachRemaining(null);
          setCoachError(null);
        } catch {
          setCoachReply(null);
          setCoachRemaining(null);
          setCoachError(t["faq.coachBusy"] || "The coach is busy. Please try again later.");
        }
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

  const trimmedLen = coachQuery.trim().length;
  const minCharsHint = (
    t["faq.topics.minCharsHint"] || "Enter at least {min} characters to continue."
  ).replace("{min}", String(MIN_GATED_COACH_CHARS));

  return (
    <div data-testid="faq-coach-panel" className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <label htmlFor={`${baseId}-coach-input`} className="text-sm font-bold text-foreground">
          {t["faq.coachTitle"] || "Ask the AI coach"}
        </label>
        <span className="text-xs font-mono text-muted">
          {t["faq.coachNote"] || "AI-generated, may be wrong"}
        </span>
      </div>

      {mode === "gated" && (
        <p className="text-xs text-muted">
          {t["faq.topics.privacyNote"] || "Please do not share personal details."}
        </p>
      )}

      <form onSubmit={handleSendCoach} className="space-y-2.5">
        <textarea
          id={`${baseId}-coach-input`}
          data-testid="faq-coach-textarea"
          value={coachQuery}
          onChange={(e) => {
            setCoachQuery(e.target.value.slice(0, MAX_COACH_CHARS));
            if (continueChecked) {
              setContinueChecked(false);
              setSuggestions([]);
            }
          }}
          maxLength={MAX_COACH_CHARS}
          rows={3}
          placeholder={
            t["faq.coachPlaceholder"] || "Ask a football question about your position..."
          }
          className="w-full p-3 rounded-xl bg-surface border border-white/10 text-sm text-foreground placeholder:text-muted/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary resize-y"
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <span data-testid="faq-coach-counter" className="text-xs font-mono text-muted">
            {counterText}
          </span>

          {mode === "direct" ? (
            <button
              type="submit"
              data-testid="faq-coach-send"
              disabled={coachSending || cooldownActive || trimmedLen === 0}
              className={cn(
                "min-h-[44px] px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition-opacity duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                "bg-primary text-slate-950 disabled:opacity-50 disabled:cursor-not-allowed"
              )}
            >
              <Send className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t["faq.coachSend"] || "Send"}</span>
            </button>
          ) : (
            !continueChecked && (
              <button
                type="button"
                data-testid="faq-topics-continue"
                onClick={handleContinue}
                disabled={trimmedLen < MIN_GATED_COACH_CHARS || checkingSuggestions}
                className={cn(
                  "min-h-[44px] px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition-opacity duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  "bg-primary text-slate-950 disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                <span>{t["faq.topics.continue"] || "Continue"}</span>
              </button>
            )
          )}
        </div>

        {mode === "gated" && !continueChecked && trimmedLen > 0 && trimmedLen < MIN_GATED_COACH_CHARS && (
          <p className="text-xs text-muted">{minCharsHint}</p>
        )}

        {mode === "gated" && continueChecked && (
          <div className="space-y-3 pt-1">
            {suggestions.length > 0 && (
              <div data-testid="faq-topics-suggestions" className="space-y-2">
                <p className="text-xs font-bold text-foreground">
                  {t["faq.topics.suggestionsTitle"] || "Is it one of these?"}
                </p>
                <div className="space-y-1.5">
                  {suggestions.map((item) => {
                    const isOpen = openSuggestionId === item.entry.id;
                    return (
                      <div
                        key={item.entry.id}
                        className="rounded-xl bg-surface border border-white/10 overflow-hidden"
                      >
                        <button
                          type="button"
                          aria-expanded={isOpen}
                          onClick={() =>
                            setOpenSuggestionId((prev) =>
                              prev === item.entry.id ? null : item.entry.id
                            )
                          }
                          className="w-full min-h-[44px] px-3 py-2 flex items-center justify-between gap-2 text-start text-xs font-bold text-foreground hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                        >
                          <span className="min-w-0 break-words">{item.entry.question}</span>
                          <ChevronDown
                            className={cn(
                              "w-4 h-4 text-muted shrink-0 transition-transform duration-150 motion-reduce:transition-none",
                              isOpen && "rotate-180 text-primary"
                            )}
                            aria-hidden="true"
                          />
                        </button>
                        {isOpen && (
                          <div className="px-3 pb-3 pt-1.5 text-xs text-muted leading-relaxed border-t border-white/5">
                            {item.entry.answer}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end">
              <button
                type="submit"
                data-testid="faq-coach-send"
                disabled={coachSending || cooldownActive || trimmedLen < MIN_GATED_COACH_CHARS}
                className={cn(
                  "min-h-[44px] px-4 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 transition-opacity duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary",
                  "bg-primary text-slate-950 disabled:opacity-50 disabled:cursor-not-allowed"
                )}
              >
                <Send className="w-3.5 h-3.5" aria-hidden="true" />
                <span>{t["faq.topics.noAskCoach"] || "No, ask the coach"}</span>
              </button>
            </div>
          </div>
        )}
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
  );
}

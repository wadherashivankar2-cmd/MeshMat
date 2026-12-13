"use client";

import React, { useEffect, useId, useState } from "react";
import dynamic from "next/dynamic";
import { ChevronDown, HelpCircle, MessageSquare } from "lucide-react";
import { useAppStore } from "@/lib/app-store";
import { loadFaqGroup } from "@/lib/faq/loader";
import { mapPositionToFaqGroup } from "@/lib/faq/positions";
import { chooseOthersMode } from "@/lib/faq/topics/flags";
import type { FaqEntry, FaqGroup, FaqKind } from "@/lib/faq/types";
import { cn } from "@/lib/utils";
import { CoachPanel } from "./CoachPanel";
import { TopicBrowserErrorBoundary } from "./TopicBrowserErrorBoundary";

const TopicBrowser = dynamic(
  () => import("./TopicBrowser").then((m) => m.TopicBrowser),
  { ssr: false }
);

export interface PositionFaqProps {
  position: string;
  teamId?: string;
}

const SECTION_KINDS: readonly FaqKind[] = ["position", "improve", "roles"] as const;

export function PositionFaq({ position, teamId = "team_demo" }: PositionFaqProps) {
  const { t, language } = useAppStore();
  const baseId = useId();
  const group: FaqGroup = mapPositionToFaqGroup(position);

  const [faqState, setFaqState] = useState<{
    group: FaqGroup;
    entries: FaqEntry[];
  }>({ group, entries: [] });
  const [openId, setOpenId] = useState<string | null>(null);

  // Reset open panel whenever position changes
  useEffect(() => {
    setOpenId(null);
  }, [position]);

  // Load FAQ entries dynamically for the active group and language
  useEffect(() => {
    let active = true;
    loadFaqGroup(group, language).then((loaded) => {
      if (active) {
        setFaqState({ group, entries: loaded });
      }
    });
    return () => {
      active = false;
    };
  }, [group, language]);

  const entries = faqState.entries;
  const displayedGroup = faqState.entries.length > 0 ? faqState.group : group;

  const toggleItem = (id: string) => {
    setOpenId((prev) => (prev === id ? null : id));
  };

  const sectionLabel = (kind: FaqKind): string => {
    if (kind === "position") return t["faq.group.position"] || "Your position";
    if (kind === "improve") return t["faq.group.improve"] || "Improve";
    if (kind === "roles") return t["faq.group.roles"] || "Other roles";
    return t["faq.othersButton"] || "Others: browse more topics";
  };

  const othersEntry = entries.find((e) => e.kind === "others");
  const othersId = othersEntry?.id || "others-ask-coach";
  const isOthersOpen = openId === othersId;
  const othersBtnId = `${baseId}-btn-${othersId}`;
  const othersPanelId = `${baseId}-panel-${othersId}`;
  const othersMode = chooseOthersMode();

  return (
    <section
      data-testid="position-faq"
      data-faq-group={displayedGroup}
      aria-labelledby={`${baseId}-heading`}
      className="w-full max-w-full min-w-0 p-4 sm:p-5 rounded-2xl bg-surface/95 backdrop-blur-md border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_12px_32px_rgba(0,0,0,0.35)] space-y-4"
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
          className="text-xs font-mono font-bold px-2.5 py-1 rounded-badge bg-primary/15 text-primary border border-primary/30 shrink-0"
        >
          {displayedGroup}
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
                      className="rounded-xl bg-surface-2/90 backdrop-blur-md border border-white/10 shadow-[inset_0_1px_0_rgba(255,255,255,0.06)] hover:border-primary/40 transition-all duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] overflow-hidden"
                    >
                      <button
                        type="button"
                        id={btnId}
                        data-testid={`faq-item-${entry.id}`}
                        aria-expanded={isOpen}
                        aria-controls={panelId}
                        onClick={() => toggleItem(entry.id)}
                        className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-start text-sm sm:text-base font-bold text-foreground hover:bg-white/[0.04] active:scale-[0.99] transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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

        {/* Last item: Others: browse more topics */}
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
                    {t["faq.othersButton"] || "Others: browse more topics"}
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
                  data-testid="faq-others-panel"
                  className="p-3.5 border-t border-white/10 transition-[opacity,transform] duration-150 opacity-100 translate-y-0 motion-reduce:transition-none"
                >
                  {othersMode === "browser" ? (
                    <TopicBrowserErrorBoundary
                      errorText={
                        t["faq.topics.browserError"] ||
                        "Something went wrong loading topics."
                      }
                      backLabel={t["faq.topics.backToQuestions"] || "Back to questions"}
                      onBack={() => setOpenId(null)}
                    >
                      <TopicBrowser group={group} position={position} teamId={teamId} />
                    </TopicBrowserErrorBoundary>
                  ) : (
                    <CoachPanel teamId={teamId} position={position} faqGroup={group} mode="direct" />
                  )}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}

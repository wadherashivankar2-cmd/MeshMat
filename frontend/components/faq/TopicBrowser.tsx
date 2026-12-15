"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import {
  ArrowLeft,
  ChevronDown,
  Compass,
  Crosshair,
  Footprints,
  Hand,
  MessageCircle,
  MessageSquarePlus,
  RefreshCw,
  Search,
  Shield,
  Target,
  Users,
  Wind,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { useAppStore } from "@/lib/app-store";
import { DissolveSearchInput } from "@/components/ui/dissolve-search-input";
import type { FaqGroup } from "@/lib/faq/types";
import { loadFilledTopicEntries, loadTopicEntries } from "@/lib/faq/topics/loader";
import {
  buildTopicSearchIndex,
  MAX_SEARCH_QUERY_CHARS,
  searchTopicIndex,
} from "@/lib/faq/topics/search";
import {
  POSITION_STARTING_TOPICS,
  SOMETHING_ELSE_ID,
  TOPIC_IDS,
  type AllTopicCardId,
  type TopicEntry,
  type TopicId,
} from "@/lib/faq/topics/schema";
import {
  getVisibleStartingTopics,
  getVisibleTopicIds,
} from "@/lib/faq/topics/filter";
import { cn } from "@/lib/utils";
import { CoachPanel, MAX_COACH_CHARS } from "./CoachPanel";

const TOPIC_ICONS: Record<TopicId, LucideIcon> = {
  aerial: Wind,
  passing: Compass,
  defending: Shield,
  attacking: Zap,
  "ball-winning": Hand,
  positioning: Target,
  "first-touch": Footprints,
  dribbling: Zap,
  shooting: Crosshair,
  pressing: Users,
  transitions: Zap,
  "set-pieces": Shield,
  communication: MessageCircle,
  "decision-making": Compass,
};

type BrowserView =
  | { kind: "home" }
  | { kind: "topic"; topicId: TopicId }
  | { kind: "something-else"; prefill: string };

export interface TopicBrowserProps {
  group: FaqGroup;
  position?: string;
  teamId?: string;
}

export function TopicBrowser({ group, position, teamId = "team_demo" }: TopicBrowserProps) {
  const { t, language } = useAppStore();
  const baseId = useId();
  const searchId = `${baseId}-topic-search`;

  const [view, setView] = useState<BrowserView>({ kind: "home" });
  const [searchInput, setSearchInput] = useState("");
  const [debouncedQuery, setDebouncedQuery] = useState("");

  // Lazy-loaded & memoized search index
  const [filledEntries, setFilledEntries] = useState<TopicEntry[] | null>(null);
  const [openSearchResultId, setOpenSearchResultId] = useState<string | null>(null);

  // Selected topic view state
  const [topicEntries, setTopicEntries] = useState<TopicEntry[]>([]);
  const [topicLoading, setTopicLoading] = useState(false);
  const [topicLoadError, setTopicLoadError] = useState(false);
  const [topicReloadNonce, setTopicReloadNonce] = useState(0);
  const [openQuestionId, setOpenQuestionId] = useState<string | null>(null);

  // Focus management refs
  const topicHeadingRef = useRef<HTMLHeadingElement | null>(null);
  const cardRefs = useRef<Partial<Record<AllTopicCardId, HTMLButtonElement | null>>>({});
  const lastOpenedCardRef = useRef<AllTopicCardId | null>(null);

  const getTopicName = (id: TopicId): string =>
    t[`faq.topics.name.${id}` as keyof typeof t] || id;

  const topicNamesMap = useMemo(() => {
    const map: Partial<Record<TopicId, string>> = {};
    for (const id of TOPIC_IDS) {
      map[id] = t[`faq.topics.name.${id}` as keyof typeof t] || id;
    }
    return map;
  }, [t]);

  // 150ms debounce for search input
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(searchInput.slice(0, MAX_SEARCH_QUERY_CHARS));
    }, 150);
    return () => clearTimeout(timer);
  }, [searchInput]);

  // Lazily load filled entries once when the user first types a non-empty query
  useEffect(() => {
    if (!debouncedQuery.trim()) return;
    let active = true;
    loadFilledTopicEntries(language)
      .then((entries) => {
        if (active) setFilledEntries(entries);
      })
      .catch(() => {
        // Ignore search index load failure; empty results will show
      });
    return () => {
      active = false;
    };
  }, [debouncedQuery, language]);

  const searchIndex = useMemo(() => {
    if (!filledEntries) return [];
    return buildTopicSearchIndex(filledEntries, topicNamesMap);
  }, [filledEntries, topicNamesMap]);

  const searchResults = useMemo(() => {
    if (!debouncedQuery.trim() || searchIndex.length === 0) return [];
    return searchTopicIndex(searchIndex, debouncedQuery);
  }, [searchIndex, debouncedQuery]);

  // Load individual topic entries when entering a topic view
  useEffect(() => {
    if (view.kind !== "topic") return;
    let active = true;
    setTopicLoading(true);
    setTopicLoadError(false);
    setOpenQuestionId(null);

    loadTopicEntries(view.topicId, language)
      .then((loaded) => {
        if (active) {
          setTopicEntries(loaded);
          setTopicLoading(false);
        }
      })
      .catch(() => {
        if (active) {
          setTopicEntries([]);
          setTopicLoadError(true);
          setTopicLoading(false);
        }
      });

    return () => {
      active = false;
    };
  }, [view, language, topicReloadNonce]);

  // Move focus to heading when topic or something-else opens
  useEffect(() => {
    if (view.kind === "topic" || view.kind === "something-else") {
      topicHeadingRef.current?.focus();
    }
  }, [view]);

  const openTopic = (topicId: TopicId) => {
    lastOpenedCardRef.current = topicId;
    setView({ kind: "topic", topicId });
  };

  const openSomethingElse = (prefill = "") => {
    lastOpenedCardRef.current = SOMETHING_ELSE_ID;
    setView({ kind: "something-else", prefill: prefill.slice(0, MAX_COACH_CHARS) });
  };

  const handleBack = () => {
    const targetId = lastOpenedCardRef.current;
    setView({ kind: "home" });
    if (targetId) {
      requestAnimationFrame(() => {
        cardRefs.current[targetId]?.focus();
      });
    }
  };

  if (view.kind === "topic") {
    return (
      <div data-testid="faq-topic-detail" className="space-y-3 min-w-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="faq-topics-back"
            onClick={handleBack}
            className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground inline-flex items-center gap-1.5 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" aria-hidden="true" />
            <span>{t["faq.topics.back"] || "Back"}</span>
          </button>
          <h4
            ref={topicHeadingRef}
            tabIndex={-1}
            data-testid="faq-topic-heading"
            className="text-sm font-black text-foreground outline-none min-w-0 break-words"
          >
            {getTopicName(view.topicId)}
          </h4>
        </div>

        {topicLoading && (
          <div className="space-y-2" aria-busy="true">
            <div className="h-11 rounded-xl bg-surface animate-pulse motion-reduce:animate-none" />
            <div className="h-11 rounded-xl bg-surface animate-pulse motion-reduce:animate-none" />
          </div>
        )}

        {!topicLoading && topicLoadError && (
          <div
            role="alert"
            data-testid="faq-topics-load-error"
            className="p-4 rounded-xl bg-surface border border-rose-500/30 space-y-3 text-center"
          >
            <p className="text-sm font-bold text-foreground">
              {t["faq.topics.loadError"] || "Could not load this topic. Try again."}
            </p>
            <button
              type="button"
              data-testid="faq-topics-retry"
              onClick={() => setTopicReloadNonce((n) => n + 1)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 text-sm font-black inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t["faq.topics.retry"] || "Retry"}</span>
            </button>
          </div>
        )}

        {!topicLoading && !topicLoadError && (
          <div className="space-y-1.5">
            {topicEntries.map((entry) => {
              const isOpen = openQuestionId === entry.id;
              const btnId = `${baseId}-topic-btn-${entry.id}`;
              const panelId = `${baseId}-topic-panel-${entry.id}`;
              const answerText =
                entry.answer === "Coming soon."
                  ? t["faq.comingSoon"] || "Coming soon."
                  : entry.answer;

              return (
                <div
                  key={entry.id}
                  className="rounded-xl bg-surface-2/60 border border-border overflow-hidden"
                >
                  <button
                    type="button"
                    id={btnId}
                    data-testid={`faq-topic-q-${entry.id}`}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() =>
                      setOpenQuestionId((prev) => (prev === entry.id ? null : entry.id))
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-3 text-start text-sm font-bold text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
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
                      data-testid={`faq-topic-a-${entry.id}`}
                      className="px-3.5 pb-3.5 pt-1.5 text-sm text-muted leading-relaxed border-t border-white/5"
                    >
                      <p>{answerText}</p>
                    </div>
                  )}
                </div>
              );
            })}

            <div className="pt-2 flex justify-start">
              <button
                type="button"
                data-testid="faq-topics-not-here"
                onClick={() => openSomethingElse("")}
                className="min-h-[44px] px-2 py-1.5 text-sm font-bold text-primary hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded-lg"
              >
                {t["faq.topics.notHereLink"] || "Not here? Try something else"}
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (view.kind === "something-else") {
    return (
      <div data-testid="faq-something-else-view" className="space-y-3 min-w-0">
        <div className="flex items-center gap-2">
          <button
            type="button"
            data-testid="faq-topics-back"
            onClick={handleBack}
            className="min-h-[44px] min-w-[44px] px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm font-bold text-foreground inline-flex items-center gap-1.5 hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <ArrowLeft className="w-4 h-4 rtl:rotate-180 shrink-0" aria-hidden="true" />
            <span>{t["faq.topics.back"] || "Back"}</span>
          </button>
          <h4
            ref={topicHeadingRef}
            tabIndex={-1}
            data-testid="faq-topic-heading"
            className="text-sm font-black text-foreground outline-none min-w-0 break-words"
          >
            {t["faq.topics.somethingElse"] || "Something else"}
          </h4>
        </div>

        <CoachPanel
          teamId={teamId}
          position={position}
          faqGroup={group}
          initialQuery={view.prefill}
          mode="gated"
        />
      </div>
    );
  }

  const hasActiveSearch = debouncedQuery.trim().length > 0;
  const startingTopics = getVisibleStartingTopics(group, POSITION_STARTING_TOPICS);
  const visibleTopics = getVisibleTopicIds(TOPIC_IDS);
  const resultsCountLabel = (t["faq.topics.resultsCount"] || "Results: {count}").replace(
    "{count}",
    String(searchResults.length)
  );
  const getQuestionCountLabel = (topicId: TopicId) => {
    const count =
      topicId === "aerial" || topicId === "passing" || topicId === "ball-winning" || topicId === "positioning"
        ? 6
        : 7;
    return (t["faq.topics.questionCount"] || "Questions: {count}").replace("{count}", String(count));
  };

  return (
    <div data-testid="faq-topic-browser" className="space-y-3.5 min-w-0">
      <p className="text-sm font-bold text-foreground">
        {t["faq.topics.intro"] || "What do you want to get better at?"}
      </p>

      <div className="space-y-1.5">
        <label htmlFor={searchId} className="sr-only">
          {t["faq.topics.searchLabel"] || "Search football topics"}
        </label>
        <div className="relative">
          <Search
            className="w-4 h-4 text-muted absolute start-3 top-1/2 -translate-y-1/2 pointer-events-none z-10"
            aria-hidden="true"
          />
          <DissolveSearchInput
            id={searchId}
            type="search"
            data-testid="faq-topics-search"
            value={searchInput}
            maxLength={MAX_SEARCH_QUERY_CHARS}
            searchCompleted={Boolean(openSearchResultId)}
            onValueChange={(next) => {
              setSearchInput(next.slice(0, MAX_SEARCH_QUERY_CHARS));
              setOpenSearchResultId(null);
            }}
            placeholder={
              t["faq.topics.searchPlaceholder"] ||
              "Search topics or keywords (e.g. header, pass)..."
            }
            ghostOffsetClassName="start-9"
            className="ps-9 py-2 rounded-xl bg-surface-2 border border-border text-foreground placeholder:text-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
          />
        </div>
      </div>

      {/* Polite live region announcing search result count */}
      <div
        aria-live="polite"
        data-testid="faq-topics-results-live"
        className={hasActiveSearch ? "text-xs font-mono text-muted" : "sr-only"}
      >
        {hasActiveSearch ? resultsCountLabel : ""}
      </div>

      {hasActiveSearch ? (
        searchResults.length > 0 ? (
          <div data-testid="faq-topics-search-results" className="space-y-1.5">
            {searchResults.map((res) => {
              const isOpen = openSearchResultId === res.entry.id;
              const btnId = `${baseId}-sr-btn-${res.entry.id}`;
              const panelId = `${baseId}-sr-panel-${res.entry.id}`;

              return (
                <div
                  key={res.entry.id}
                  className="rounded-xl bg-surface-2/60 border border-border overflow-hidden"
                >
                  <button
                    type="button"
                    id={btnId}
                    data-testid={`faq-search-result-${res.entry.id}`}
                    aria-expanded={isOpen}
                    aria-controls={panelId}
                    onClick={() =>
                      setOpenSearchResultId((prev) =>
                        prev === res.entry.id ? null : res.entry.id
                      )
                    }
                    className="w-full min-h-[44px] px-3.5 py-2.5 flex items-center justify-between gap-2 text-start text-sm font-bold text-foreground hover:bg-surface-hover focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
                  >
                    <span className="min-w-0 break-words flex-1">{res.entry.question}</span>
                    <span className="text-xs font-mono px-2 py-0.5 rounded-full bg-primary/15 text-primary border border-primary/30 shrink-0">
                      {res.topicName}
                    </span>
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
                      className="px-3.5 pb-3.5 pt-1.5 text-sm text-muted leading-relaxed border-t border-white/5"
                    >
                      <p>{res.entry.answer}</p>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        ) : (
          <div
            data-testid="faq-topics-empty"
            className="p-4 rounded-xl bg-surface border border-border text-center space-y-3"
          >
            <p className="text-sm font-bold text-foreground">
              {t["faq.topics.emptyTitle"] || "No matching topics found."}
            </p>
            <button
              type="button"
              data-testid="faq-topics-empty-ask-coach"
              onClick={() => openSomethingElse(searchInput)}
              className="min-h-[44px] px-4 py-2 rounded-xl bg-primary text-slate-950 text-sm font-black inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
            >
              <MessageSquarePlus className="w-3.5 h-3.5" aria-hidden="true" />
              <span>{t["faq.topics.emptyAction"] || "Ask the coach instead"}</span>
            </button>
          </div>
        )
      ) : (
        <>
          {startingTopics.length > 0 && (
            <div data-testid="faq-topics-starting-points" className="space-y-1.5">
              <p className="text-sm font-mono font-bold text-muted">
                {t["faq.topics.startingPoints"] || "Good starting points"}
              </p>
              <div className="flex flex-wrap gap-1.5">
                {startingTopics.map((topicId) => (
                  <button
                    key={topicId}
                    type="button"
                    onClick={() => openTopic(topicId)}
                    className="min-h-[44px] px-3 py-1.5 rounded-xl text-sm font-bold border inline-flex items-center gap-1.5 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary bg-primary/15 text-primary border-primary/30 hover:bg-primary/25"
                  >
                    <span>{getTopicName(topicId)}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <div
            data-testid="faq-topics-grid"
            className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-2.5"
          >
            {visibleTopics.map((topicId) => {
              const Icon = TOPIC_ICONS[topicId];
              return (
                <button
                  key={topicId}
                  ref={(el) => {
                    cardRefs.current[topicId] = el;
                  }}
                  type="button"
                  data-testid={`faq-topic-card-${topicId}`}
                  onClick={() => openTopic(topicId)}
                  className="min-h-[44px] p-3 rounded-xl border text-start flex flex-col justify-between gap-2 transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-w-0 bg-surface-2/60 border-border hover:border-primary/40 hover:bg-surface-hover text-foreground cursor-pointer"
                >
                  <div className="flex items-center justify-between gap-2 w-full">
                    <Icon className="w-4 h-4 text-primary shrink-0" aria-hidden={true} />
                  </div>
                  <div className="space-y-0.5 min-w-0 w-full">
                    <div className="text-xs sm:text-sm font-bold break-words">
                      {getTopicName(topicId)}
                    </div>
                    <div className="text-xs font-mono text-muted">
                      {getQuestionCountLabel(topicId)}
                    </div>
                  </div>
                </button>
              );
            })}

            <button
              ref={(el) => {
                cardRefs.current[SOMETHING_ELSE_ID] = el;
              }}
              type="button"
              data-testid="faq-topic-card-something-else"
              onClick={() => openSomethingElse("")}
              className="min-h-[44px] p-3 rounded-xl border border-primary/30 bg-primary/10 hover:bg-primary/20 text-start flex flex-col justify-between gap-2 text-foreground transition-colors duration-150 motion-reduce:transition-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary min-w-0 cursor-pointer"
            >
              <MessageSquarePlus className="w-4 h-4 text-primary shrink-0" aria-hidden="true" />
              <div className="space-y-0.5 min-w-0 w-full">
                <div className="text-xs sm:text-sm font-bold text-primary break-words">
                  {t["faq.topics.somethingElse"] || "Something else"}
                </div>
                <div className="text-xs text-muted break-words">
                  {t["faq.topics.somethingElseSub"] || "Ask a custom football question"}
                </div>
              </div>
            </button>
          </div>
        </>
      )}
    </div>
  );
}

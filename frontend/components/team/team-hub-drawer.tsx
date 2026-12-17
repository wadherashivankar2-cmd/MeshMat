"use client";

import React, { useEffect, useRef, useState } from "react";
import { api, PlayerRosterItem, TeamChatMessage, WeeklyLogEntry } from "@/lib/api";
import { useAuth } from "@/lib/auth-context";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { useAnimatedPresence } from "@/lib/use-animated-presence";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { MessageSquare, CalendarCheck2, Send, X, Plus, Clock, MessageCircle } from "lucide-react";
import {
  buildWhatsAppLineupShareUrl,
  extractStartersFromStoredSquad,
  resolveShareJoinCode,
  type WhatsAppLineupStarter,
} from "@/lib/whatsapp-share";
import type { MatchFormat } from "@/lib/formats";

const CHAT_KEY_PREFIX = "meshmat:team-chat:";
const WEEKLY_KEY_PREFIX = "meshmat:weekly-log:";

function buildSeedChat(teamId: string): TeamChatMessage[] {
  const now = Date.now();
  return [
    {
      id: "seed_msg_1",
      teamId,
      senderName: "Jaap Stam",
      senderRole: "captain",
      text: "Back line needs tighter spacing on weak-side switches. Let's run 10 mins of shadow shifting before Thursday.",
      timestamp: new Date(now - 3 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "seed_msg_2",
      teamId,
      senderName: "Thiago Silva",
      senderRole: "vice_captain",
      text: "Agreed — #6 dropping between us opens the central exit against the 4-3-3 press.",
      timestamp: new Date(now - 90 * 60 * 1000).toISOString(),
    },
    {
      id: "seed_msg_3",
      teamId,
      senderName: "Ji-Sung Park",
      senderRole: "player",
      text: "Half-turn rondo felt sharp today. Ready for full tempo tomorrow.",
      timestamp: new Date(now - 25 * 60 * 1000).toISOString(),
    },
  ];
}

function buildSeedWeeklyLogs(teamId: string): WeeklyLogEntry[] {
  const now = Date.now();
  return [
    {
      id: "seed_wlog_1",
      teamId,
      authorName: "Jaap Stam",
      authorRole: "captain",
      weekLabel: "This Week",
      sessionsCompleted: 3,
      focusArea: "Rest-defense compactness & aerial box clearances",
      availability: "Available",
      notes: "Cleared for full 90 minutes.",
      timestamp: new Date(now - 2 * 60 * 60 * 1000).toISOString(),
    },
    {
      id: "seed_wlog_2",
      teamId,
      authorName: "Thiago Silva",
      authorRole: "vice_captain",
      weekLabel: "This Week",
      sessionsCompleted: 2,
      focusArea: "First-phase build-up under high press",
      availability: "Available",
      notes: "Working on weak-foot diagonal switches.",
      timestamp: new Date(now - 60 * 60 * 1000).toISOString(),
    },
  ];
}

function readStoredList<T>(key: string, fallback: () => T[]): T[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      const seeded = fallback();
      localStorage.setItem(key, JSON.stringify(seeded));
      return seeded;
    }
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : fallback();
  } catch {
    return fallback();
  }
}

function writeStoredList<T>(key: string, items: T[]): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(key, JSON.stringify(items));
  } catch { }
}

function formatRoleBadge(role: string): { label: string; cls: string } {
  const r = (role || "player").toLowerCase();
  if (r === "captain") return { label: "C — Captain", cls: "bg-amber-400/20 text-amber-300 border-amber-400/40" };
  if (r === "vice_captain") return { label: "VC — Vice-Capt", cls: "bg-slate-200/20 text-slate-200 border-slate-200/40" };
  if (r === "coach" || r === "owner") return { label: r === "owner" ? "Owner" : "Coach", cls: "bg-emerald-500/20 text-emerald-300 border-emerald-400/40" };
  return { label: "Player", cls: "bg-white/10 text-muted border-white/15" };
}

function formatShortTime(iso: string): string {
  try {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "";
    return d.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  } catch {
    return "";
  }
}

export interface TeamHubDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  teamId: string;
  roster?: PlayerRosterItem[];
  formationName?: string;
  matchFormat?: MatchFormat;
  starters?: WhatsAppLineupStarter[];
}

export function TeamHubDrawer({
  isOpen,
  onClose,
  teamId,
  roster = [],
  formationName,
  matchFormat,
  starters,
}: TeamHubDrawerProps) {
  const { session, teams } = useAuth();
  const dialogRef = useRef<HTMLDivElement>(null);
  const { rendered, isExiting } = useAnimatedPresence(isOpen, 190);
  useDialogFocusTrap(isOpen, dialogRef, onClose);

  const [activeTab, setActiveTab] = useState<"chat" | "weekly">("chat");
  const [messages, setMessages] = useState<TeamChatMessage[]>([]);
  const [weeklyLogs, setWeeklyLogs] = useState<WeeklyLogEntry[]>([]);

  const defaultSenderName = session?.member?.display_name || roster[0]?.name || "Teammate";
  const defaultSenderRole = session?.member?.role || "player";

  // Chat compose state
  const [chatText, setChatText] = useState("");
  const [chatSender, setChatSender] = useState(defaultSenderName);

  // Weekly log compose state
  const [logAuthor, setLogAuthor] = useState(defaultSenderName);
  const [logSessions, setLogSessions] = useState(2);
  const [logFocus, setLogFocus] = useState("");
  const [logAvailability, setLogAvailability] = useState<"Available" | "Limited" | "Unavailable">("Available");
  const [logNotes, setLogNotes] = useState("");

  useEffect(() => {
    setChatSender(defaultSenderName);
    setLogAuthor(defaultSenderName);
  }, [defaultSenderName]);

  // Load persisted messages & weekly logs, then sync with backend Relate store if running
  useEffect(() => {
    if (!teamId) return;
    let active = true;
    const localMsgs = readStoredList(`${CHAT_KEY_PREFIX}${teamId}`, () => buildSeedChat(teamId));
    const localLogs = readStoredList(`${WEEKLY_KEY_PREFIX}${teamId}`, () => buildSeedWeeklyLogs(teamId));
    setMessages(localMsgs);
    setWeeklyLogs(localLogs);

    api
      .getTeamChat(teamId)
      .then((res) => {
        if (!active || !res?.messages || res.messages.length === 0) return;
        const byId = new Map<string, TeamChatMessage>();
        for (const m of localMsgs) byId.set(m.id, m);
        for (const m of res.messages) {
          if (m?.id && !byId.has(m.id)) byId.set(m.id, m);
        }
        const merged = Array.from(byId.values()).sort((a, b) =>
          (a.timestamp || "").localeCompare(b.timestamp || "")
        );
        setMessages(merged);
        writeStoredList(`${CHAT_KEY_PREFIX}${teamId}`, merged);
      })
      .catch(() => { });

    api
      .getTeamWeeklyLogs(teamId)
      .then((res) => {
        if (!active || !res?.logs || res.logs.length === 0) return;
        const byId = new Map<string, WeeklyLogEntry>();
        for (const l of localLogs) byId.set(l.id, l);
        for (const l of res.logs) {
          if (l?.id && !byId.has(l.id)) byId.set(l.id, l);
        }
        const merged = Array.from(byId.values()).sort((a, b) =>
          (b.timestamp || "").localeCompare(a.timestamp || "")
        );
        setWeeklyLogs(merged);
        writeStoredList(`${WEEKLY_KEY_PREFIX}${teamId}`, merged);
      })
      .catch(() => { });

    return () => {
      active = false;
    };
  }, [teamId]);

  if (!rendered) return null;

  const storedLineup = extractStartersFromStoredSquad();
  const shareHref = session?.team
    ? buildWhatsAppLineupShareUrl({
        teamName: session.team.name,
        matchFormat: matchFormat || session.team.format || storedLineup.format || "11v11",
        formationName: formationName || storedLineup.formationName || "4-3-3",
        starters: starters && starters.length > 0 ? starters : storedLineup.starters,
        teamCode: resolveShareJoinCode({ team: session.team, teamsList: teams }),
      })
    : "";

  const resolveSenderRole = (name: string): string => {
    const matched = roster.find((p) => p.name.toLowerCase() === name.trim().toLowerCase());
    if (matched?.leadershipRole === "captain") return "captain";
    if (matched?.leadershipRole === "vice_captain") return "vice_captain";
    return defaultSenderRole;
  };

  const handleSendChat = (e: React.FormEvent) => {
    e.preventDefault();
    const text = chatText.trim();
    if (!text) return;
    const sender = chatSender.trim() || defaultSenderName;
    const newMsg: TeamChatMessage = {
      id: `msg_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      teamId,
      senderName: sender,
      senderRole: resolveSenderRole(sender),
      text,
      timestamp: new Date().toISOString(),
    };
    const next = [...messages, newMsg];
    setMessages(next);
    writeStoredList(`${CHAT_KEY_PREFIX}${teamId}`, next);
    setChatText("");
    api.postTeamChat(teamId, newMsg).catch(() => { });
  };

  const handleAddWeeklyLog = (e: React.FormEvent) => {
    e.preventDefault();
    const focus = logFocus.trim();
    if (!focus) return;
    const author = logAuthor.trim() || defaultSenderName;
    const newEntry: WeeklyLogEntry = {
      id: `wlog_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      teamId,
      authorName: author,
      authorRole: resolveSenderRole(author),
      weekLabel: "This Week",
      sessionsCompleted: Math.max(0, Math.min(20, Number(logSessions) || 1)),
      focusArea: focus,
      availability: logAvailability,
      notes: logNotes.trim(),
      timestamp: new Date().toISOString(),
    };
    const next = [newEntry, ...weeklyLogs];
    setWeeklyLogs(next);
    writeStoredList(`${WEEKLY_KEY_PREFIX}${teamId}`, next);
    setLogFocus("");
    setLogNotes("");
    api.postTeamWeeklyLog(teamId, newEntry).catch(() => { });
  };

  return (
    <div
      className={cn(
        "fixed inset-0 z-[75] flex justify-end bg-black/70 backdrop-blur-sm",
        isExiting ? "animate-backdrop-out pointer-events-none" : "animate-backdrop-in"
      )}
      onClick={onClose}
    >
      <div
        ref={dialogRef}
        role="dialog"
        aria-modal="true"
        aria-label="Team Chat & Weekly Log"
        data-testid="team-hub-drawer"
        tabIndex={-1}
        onClick={(e) => e.stopPropagation()}
        className={cn(
          "w-full max-w-md h-full bg-surface border-l border-white/15 shadow-2xl flex flex-col justify-between focus:outline-none",
          isExiting ? "animate-drawer-right-out" : "animate-drawer-right-in"
        )}
      >
        {/* Header & Tabs */}
        <div className="p-4 border-b border-white/10 space-y-3 shrink-0">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <h2 className="text-base font-black text-foreground truncate">
                {session?.team?.name || "Squad"} Hub
              </h2>
              <p className="text-sm text-muted">Teammate chat & weekly check-ins</p>
            </div>
            <button
              type="button"
              aria-label="Close team hub"
              onClick={onClose}
              className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-foreground hover:bg-white/10 shrink-0"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {session?.team && shareHref && (
            <a
              href={shareHref}
              target="_blank"
              rel="noopener noreferrer"
              data-testid="team-hub-whatsapp-share-btn"
              className="w-full min-h-[44px] px-3 py-2 rounded-xl border border-emerald-600/80 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center justify-center gap-2 transition-colors touch-manipulation"
            >
              <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
              <span>Share on WhatsApp</span>
            </a>
          )}

          <div className="grid grid-cols-2 gap-1.5 p-1 rounded-xl bg-surface-2 border border-white/10">
            <button
              type="button"
              data-testid="team-hub-tab-chat"
              onClick={() => setActiveTab("chat")}
              className={cn(
                "min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors",
                activeTab === "chat"
                  ? "bg-primary text-slate-950 font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <MessageSquare className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Team Chat ({messages.length})</span>
            </button>
            <button
              type="button"
              data-testid="team-hub-tab-weekly"
              onClick={() => setActiveTab("weekly")}
              className={cn(
                "min-h-[40px] px-3 py-1.5 rounded-lg text-sm font-bold flex items-center justify-center gap-1.5 cursor-pointer transition-colors",
                activeTab === "weekly"
                  ? "bg-primary text-slate-950 font-black"
                  : "text-muted hover:text-foreground"
              )}
            >
              <CalendarCheck2 className="w-3.5 h-3.5" aria-hidden="true" />
              <span>Weekly Log ({weeklyLogs.length})</span>
            </button>
          </div>
        </div>

        {/* Body */}
        {activeTab === "chat" ? (
          <>
            <div
              data-testid="team-chat-list"
              className="flex-1 overflow-y-auto p-4 space-y-2.5"
            >
              {messages.map((msg) => {
                const badge = formatRoleBadge(msg.senderRole);
                return (
                  <div
                    key={msg.id}
                    data-testid={`team-chat-msg-${msg.id}`}
                    className="p-3 rounded-2xl bg-surface-2 border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-black text-foreground truncate">
                          {msg.senderName}
                        </span>
                        <span
                          className={cn(
                            "px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold border shrink-0",
                            badge.cls
                          )}
                        >
                          {badge.label}
                        </span>
                      </div>
                      <span className="text-xs font-mono text-muted shrink-0 flex items-center gap-1">
                        <Clock className="w-3 h-3" aria-hidden="true" />
                        {formatShortTime(msg.timestamp)}
                      </span>
                    </div>
                    <p className="text-sm text-foreground/90 leading-relaxed break-words">
                      {msg.text}
                    </p>
                  </div>
                );
              })}
            </div>

            <form
              onSubmit={handleSendChat}
              className="p-4 border-t border-white/10 bg-surface-2/60 space-y-2 shrink-0"
            >
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Your display name"
                  value={chatSender}
                  onChange={(e) => setChatSender(e.target.value)}
                  placeholder="Your name"
                  className="w-36 px-2.5 py-1.5 rounded-lg bg-surface border border-white/10 text-sm font-bold text-foreground"
                />
                <span className="text-xs text-muted truncate">Posting to squad chat</span>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  data-testid="team-chat-input"
                  aria-label="Team chat message"
                  value={chatText}
                  onChange={(e) => setChatText(e.target.value)}
                  placeholder="Share tactical note or training update..."
                  className="flex-1 h-11 px-3 rounded-xl bg-surface border border-white/15 text-sm text-foreground placeholder:text-muted/60 focus:outline-none focus:border-primary"
                />
                <Button
                  type="submit"
                  data-testid="team-chat-send"
                  variant="primary"
                  size="sm"
                  disabled={!chatText.trim()}
                  className="min-h-[44px] px-3.5 font-black gap-1 shrink-0"
                >
                  <Send className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Send</span>
                </Button>
              </div>
            </form>
          </>
        ) : (
          <div className="flex-1 overflow-y-auto p-4 space-y-4">
            <form
              data-testid="weekly-log-form"
              onSubmit={handleAddWeeklyLog}
              className="p-3.5 rounded-2xl bg-surface-2 border border-white/10 space-y-2.5"
            >
              <div className="text-xs font-black uppercase tracking-wider text-primary">
                Log Weekly Check-In
              </div>
              <div className="grid grid-cols-2 gap-2">
                <input
                  type="text"
                  aria-label="Player name"
                  value={logAuthor}
                  onChange={(e) => setLogAuthor(e.target.value)}
                  placeholder="Player name"
                  className="px-2.5 py-2 rounded-lg bg-surface border border-white/10 text-sm font-bold text-foreground"
                />
                <select
                  aria-label="Availability"
                  value={logAvailability}
                  onChange={(e) =>
                    setLogAvailability(e.target.value as "Available" | "Limited" | "Unavailable")
                  }
                  className="px-2.5 py-2 rounded-lg bg-surface border border-white/10 text-sm font-bold text-foreground"
                >
                  <option value="Available">Available</option>
                  <option value="Limited">Limited</option>
                  <option value="Unavailable">Unavailable</option>
                </select>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <input
                  type="number"
                  min={0}
                  max={20}
                  aria-label="Sessions completed"
                  value={logSessions}
                  onChange={(e) => setLogSessions(Number(e.target.value) || 0)}
                  className="px-2.5 py-2 rounded-lg bg-surface border border-white/10 text-sm font-mono font-bold text-foreground"
                />
                <input
                  type="text"
                  required
                  data-testid="weekly-log-focus-input"
                  aria-label="Focus area"
                  value={logFocus}
                  onChange={(e) => setLogFocus(e.target.value)}
                  placeholder="Weekly focus area..."
                  className="col-span-2 px-2.5 py-2 rounded-lg bg-surface border border-white/10 text-sm text-foreground"
                />
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  aria-label="Weekly check-in notes"
                  value={logNotes}
                  onChange={(e) => setLogNotes(e.target.value)}
                  placeholder="Match/training readiness notes (optional)"
                  className="flex-1 px-2.5 py-2 rounded-lg bg-surface border border-white/10 text-sm text-foreground"
                />
                <Button
                  type="submit"
                  data-testid="weekly-log-submit"
                  variant="primary"
                  size="sm"
                  className="min-h-[40px] px-3 font-black gap-1 shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Log</span>
                </Button>
              </div>
            </form>

            <div data-testid="weekly-log-list" className="space-y-2.5">
              {weeklyLogs.map((entry) => {
                const badge = formatRoleBadge(entry.authorRole);
                return (
                  <div
                    key={entry.id}
                    data-testid={`weekly-log-item-${entry.id}`}
                    className="p-3.5 rounded-2xl bg-surface-2 border border-white/10 space-y-1.5"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <div className="flex items-center gap-1.5 min-w-0">
                        <span className="text-xs font-black text-foreground truncate">
                          {entry.authorName}
                        </span>
                        <span
                          className={cn(
                          "px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold border",
                          badge.cls
                        )}
                      >
                        {badge.label}
                      </span>
                    </div>
                    <span
                      className={cn(
                        "px-2 py-0.5 rounded-badge text-xs font-mono font-bold border",
                          entry.availability === "Available"
                            ? "bg-emerald-500/20 text-emerald-300 border-emerald-400/40"
                            : entry.availability === "Limited"
                              ? "bg-amber-500/20 text-amber-300 border-amber-400/40"
                              : "bg-rose-500/20 text-rose-300 border-rose-400/40"
                        )}
                      >
                        {entry.availability}
                      </span>
                    </div>
                    <div className="text-xs font-bold text-foreground">
                      {entry.sessionsCompleted} sessions — {entry.focusArea}
                    </div>
                    {entry.notes && (
                      <p className="text-sm text-muted">{entry.notes}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

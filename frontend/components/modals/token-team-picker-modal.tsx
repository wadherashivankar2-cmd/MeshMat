"use client";

import React, { useMemo, useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth, type TokenDuration } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { clearStoredSquad, getStoredSession, getStoredSquad, type LocalTeamRecord } from "@/lib/v2-store";
import { getFormatConfig, MATCH_FORMATS, normalizeMatchFormat, type MatchFormat } from "@/lib/formats";
import { triggerBlueprintReveal } from "@/components/fx/blueprint-reveal";
import { triggerKickTransition } from "@/components/ui/football-kick-transition";
import { triggerTeamEntryFootballTransition } from "@/components/TeamEntryFootballTransition";
import { Users, Plus, KeyRound, Clock, Shield, Check, Copy, MessageCircle } from "lucide-react";
import { TeamQrPass } from "@/components/modals/team-qr-pass";
import {
  buildWhatsAppLineupShareUrl,
  extractStartersFromStoredSquad,
  resolveShareJoinCode,
} from "@/lib/whatsapp-share";

interface TokenTeamPickerModalProps {
  duration: TokenDuration | null;
  onClose: () => void;
  onStartLoading?: () => void;
}

interface TeamChoice {
  id: string;
  name: string;
  code: string;
  playerCount: number;
  formation: string;
  format: MatchFormat;
  isDemo: boolean;
}

export function TokenTeamPickerModal({
  duration,
  onClose,
  onStartLoading,
}: TokenTeamPickerModalProps) {
  const router = useRouter();
  const { session, teams, activateTokenSession, createTeam } = useAuth();
  const { setActiveTeamId, setMatchFormat } = useAppStore();

  const [showCreateForm, setShowCreateForm] = useState(false);
  const [teamName, setTeamName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [selectedFormat, setSelectedFormat] = useState<MatchFormat>("11v11");
  const [busyTeamId, setBusyTeamId] = useState<string | null>(null);
  const [creating, setCreating] = useState(false);
  const [createdTeam, setCreatedTeam] = useState<{ name: string; code: string; format: MatchFormat } | null>(null);
  const [copiedCode, setCopiedCode] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [enteringCreated, setEnteringCreated] = useState(false);

  const teamChoices = useMemo<TeamChoice[]>(() => {
    if (!duration) return [];
    const activeSquad = getStoredSquad();
    const storedSess = getStoredSession();
    const activeId = session?.team?.id || storedSess?.team?.id || null;

    const map = new Map<string, TeamChoice>();

    const addRecord = (rec: LocalTeamRecord) => {
      const id = rec.team.id;
      const isActive = id === activeId;
      const storedPlayers = Math.max(rec.roster?.length || 0, rec.players?.length || 0);
      const activePlayers =
        isActive && activeSquad
          ? Math.max(activeSquad.roster?.length || 0, activeSquad.players?.length || 0)
          : 0;
      const playerCount = Math.max(storedPlayers, activePlayers);
      const fmt = normalizeMatchFormat(rec.format || rec.team.format);
      const formation = rec.formation || (isActive && activeSquad?.formationId) || getFormatConfig(fmt).defaultFormationId;
      const rawCode = (rec.team_code || rec.team.code_hash || (rec.team.is_demo ? "DEMO" : "TEAM"))
        .trim()
        .toUpperCase();

      map.set(id, {
        id,
        name: rec.team.name,
        code: rawCode.slice(0, 6) || "TEAM",
        playerCount,
        formation,
        format: fmt,
        isDemo: Boolean(rec.team.is_demo),
      });
    };

    for (const rec of teams) {
      addRecord(rec);
    }

    const activeTeam = session?.team || storedSess?.team;
    if (activeTeam && !map.has(activeTeam.id)) {
      const activePlayers = activeSquad
        ? Math.max(activeSquad.roster?.length || 0, activeSquad.players?.length || 0)
        : 0;
      const rawCode = (activeTeam.code_hash || (activeTeam.is_demo ? "DEMO" : "TEAM"))
        .trim()
        .toUpperCase();
      const fmt = normalizeMatchFormat(activeTeam.format || activeSquad?.format);
      map.set(activeTeam.id, {
        id: activeTeam.id,
        name: activeTeam.name,
        code: rawCode.slice(0, 6) || "TEAM",
        playerCount: activePlayers,
        formation: activeSquad?.formationId || getFormatConfig(fmt).defaultFormationId,
        format: fmt,
        isDemo: Boolean(activeTeam.is_demo),
      });
    }

    return Array.from(map.values());
  }, [duration, teams, session]);

  useEffect(() => {
    if (!duration) return;
    setError(null);
    setBusyTeamId(null);
    setCreating(false);
    setEnteringCreated(false);
    setCreatedTeam(null);
    setShowCreateForm(teamChoices.length === 0);
  }, [duration, teamChoices.length]);

  const handleSelectTeam = async (choice: TeamChoice) => {
    if (!duration || busyTeamId || creating) return;
    setError(null);
    setBusyTeamId(choice.id);
    try {
      await activateTokenSession(duration, choice.id);
      setActiveTeamId(choice.id);
      setMatchFormat(choice.format);
      onClose();
      triggerBlueprintReveal();
      triggerKickTransition("/squad", router.push);
    } catch (err: any) {
      setError(err?.message || "Failed to activate session for team.");
      setBusyTeamId(null);
    }
  };

  const handleCreateAndActivate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duration || creating || busyTeamId) return;
    const trimmedTeam = teamName.trim();
    const trimmedOwner = ownerName.trim() || "Coach";
    if (trimmedTeam.length < 2) {
      setError("Team name must be at least 2 characters.");
      return;
    }
    setError(null);
    setCreating(true);
    try {
      clearStoredSquad();
      setMatchFormat(selectedFormat);
      const res = await createTeam(trimmedTeam, trimmedOwner, duration, selectedFormat);
      setTeamName("");
      setOwnerName("");
      setCreating(false);
      setCreatedTeam({ name: trimmedTeam, code: res.team_code, format: selectedFormat });
    } catch (err: any) {
      setError(err?.message || "Could not create team.");
      setCreating(false);
    }
  };

  const handleEnterCreatedSquad = () => {
    if (enteringCreated) return;
    setEnteringCreated(true);
    triggerBlueprintReveal();
    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate: router.push,
      onBeforeNavigate: () => {
        setCreatedTeam(null);
        setEnteringCreated(false);
        onClose();
      },
    });
  };

  const activeShareChoice = useMemo(() => {
    const activeId = session?.team?.id;
    if (activeId) {
      const matched = teamChoices.find((c) => c.id === activeId);
      if (matched) return matched;
    }
    return null;
  }, [session?.team?.id, teamChoices]);

  const handleCopyCode = async (code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedCode(code);
      setTimeout(() => setCopiedCode((prev) => (prev === code ? null : prev)), 2000);
    } catch {}
  };

  const is2h = duration === "2h";

  return (
    <BottomSheet
      isOpen={Boolean(duration)}
      onClose={onClose}
      title="Select Team for Your Session"
      description={
        is2h
          ? "Choose an existing team or create a fresh squad for your 2-Hour Token."
          : "Choose an existing team or create a fresh squad for your 30-Day Token."
      }
    >
      <div data-testid="token-team-picker-modal" className="space-y-4">
        {/* Token window indicator */}
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-surface-2 border border-border text-sm font-mono tabular-nums">
          <span className="inline-flex items-center gap-1.5 text-muted">
            {is2h ? (
              <Clock className="w-3.5 h-3.5 text-warn" />
            ) : (
              <KeyRound className="w-3.5 h-3.5 text-primary" />
            )}
            <span>Session Window</span>
          </span>
          <span className={is2h ? "font-bold text-warn" : "font-bold text-primary"}>
            {is2h ? "2-Hour Token (2h)" : "30-Day Token (30d)"}
          </span>
        </div>

        {error && (
          <div className="p-3 rounded-xl border border-rose-500/40 bg-rose-500/10 text-xs text-rose-300">
            {error}
          </div>
        )}

        {createdTeam ? (
          <div data-testid="token-modal-created-view" className="space-y-3.5">
            <div className="rounded-xl border border-primary/35 bg-primary/10 p-4 space-y-1.5">
              <div className="flex items-center gap-2 text-sm font-bold text-primary">
                <Check className="w-4 h-4" />
                <span>Team Created — {createdTeam.name}</span>
              </div>
              <div className="flex items-center justify-between gap-2 pt-1">
                <span className="text-sm font-mono text-muted">Team Access Code</span>
                <div className="flex items-center gap-2">
                  <span
                    data-testid="token-modal-created-code"
                    className="text-2xl font-mono font-black tracking-wider text-primary"
                  >
                    {createdTeam.code}
                  </span>
                  <button
                    type="button"
                    data-testid="token-modal-copy-code-btn"
                    onClick={() => void handleCopyCode(createdTeam.code)}
                    className="min-h-[44px] min-w-[44px] px-2.5 rounded-lg border border-border bg-surface hover:bg-surface-hover text-foreground text-sm font-bold inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                  >
                    {copiedCode === createdTeam.code ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode === createdTeam.code ? "Copied" : "Copy"}</span>
                  </button>
                </div>
              </div>
            </div>

            {(() => {
              const storedLineup = extractStartersFromStoredSquad();
              const shareUrl = buildWhatsAppLineupShareUrl({
                teamName: createdTeam.name,
                matchFormat: createdTeam.format,
                formationName: storedLineup.formationName || getFormatConfig(createdTeam.format).defaultFormationId,
                starters: storedLineup.starters,
                teamCode: createdTeam.code,
              });
              return (
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="token-modal-whatsapp-share-btn"
                  className="w-full min-h-[44px] px-4 rounded-xl border border-emerald-600/80 bg-emerald-700 hover:bg-emerald-800 text-white font-bold text-sm inline-flex items-center justify-center gap-2 transition-colors touch-manipulation"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" />
                  <span>Share on WhatsApp</span>
                </a>
              );
            })()}

            <TeamQrPass teamName={createdTeam.name} teamCode={createdTeam.code} />

            <Button
              type="button"
              variant="primary"
              disabled={enteringCreated}
              data-testid="token-modal-enter-squad-btn"
              onClick={handleEnterCreatedSquad}
              className="w-full h-11 font-semibold rounded-xl gap-2"
            >
              <span>Enter Squad Workspace</span>
            </Button>
          </div>
        ) : (
          <>
        {activeShareChoice && session?.team && (() => {
          const shareCode = resolveShareJoinCode({
            team: session.team,
            teamsList: teams,
          });
          const storedLineup = extractStartersFromStoredSquad();
          const shareUrl = buildWhatsAppLineupShareUrl({
            teamName: activeShareChoice.name,
            matchFormat: activeShareChoice.format,
            formationName: storedLineup.formationName || activeShareChoice.formation,
            starters: storedLineup.starters,
            teamCode: shareCode,
          });
          return (
            <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl bg-surface-2 border border-border">
              <div className="min-w-0 flex-1">
                <div className="text-sm font-bold text-primary truncate">
                  Active: {activeShareChoice.name}
                </div>
                <div className="flex items-center gap-2 text-sm font-mono text-muted">
                  <span>{activeShareChoice.format}</span>
                  <span>{activeShareChoice.formation}</span>
                </div>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {shareCode && (
                  <button
                    type="button"
                    data-testid="token-modal-active-copy-btn"
                    onClick={() => void handleCopyCode(shareCode)}
                    className="min-h-[44px] px-2.5 rounded-lg border border-border bg-surface hover:bg-surface-hover text-sm font-mono font-bold text-foreground inline-flex items-center gap-1 cursor-pointer touch-manipulation"
                  >
                    {copiedCode === shareCode ? <Check className="w-3.5 h-3.5 text-primary" /> : <Copy className="w-3.5 h-3.5" />}
                    <span>{copiedCode === shareCode ? "Copied" : shareCode}</span>
                  </button>
                )}
                <a
                  href={shareUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  data-testid="token-modal-active-whatsapp-btn"
                  className="min-h-[44px] px-3 rounded-lg border border-emerald-600/80 bg-emerald-700 hover:bg-emerald-800 text-white text-sm font-bold inline-flex items-center gap-1.5 transition-colors touch-manipulation"
                >
                  <MessageCircle className="w-3.5 h-3.5 shrink-0" />
                  <span>Share on WhatsApp</span>
                </a>
              </div>
            </div>
          );
        })()}

        {/* Saved teams list */}
        {teamChoices.length > 0 ? (
          <div className="space-y-2 max-h-60 overflow-y-auto pr-0.5">
            {teamChoices.map((choice) => {
              const isBusy = busyTeamId === choice.id;
              return (
                <button
                  key={choice.id}
                  type="button"
                  data-testid={`session-team-option-${choice.id}`}
                  disabled={Boolean(busyTeamId) || creating}
                  onClick={() => void handleSelectTeam(choice)}
                  className="w-full min-h-[44px] text-left p-3 rounded-xl bg-surface-2 hover:bg-surface-hover border border-border hover:border-primary/60 transition-colors flex items-center justify-between gap-3 group cursor-pointer disabled:opacity-50 touch-manipulation"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex items-center gap-2 min-w-0">
                      <Shield className="w-4 h-4 text-primary shrink-0" />
                      <span className="font-bold text-sm text-foreground truncate">
                        {choice.name}
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-surface border border-border text-xs font-mono tabular-nums font-bold text-primary shrink-0">
                        {choice.code}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-xs text-muted font-mono tabular-nums pl-6">
                      <span>{choice.format}</span>
                      <span>{choice.playerCount} players</span>
                      <span>{choice.formation}</span>
                    </div>
                  </div>
                </button>
              );
            })}
          </div>
        ) : (
          <div className="p-3.5 rounded-xl bg-surface-2/60 border border-white/10 text-xs text-muted flex items-center gap-2.5">
            <Users className="w-4 h-4 text-primary shrink-0" />
            <span>No saved teams found on this device yet. Create a new team below to start.</span>
          </div>
        )}

        {/* Prominent + Create New Team option & inline form */}
        {!showCreateForm ? (
          <button
            type="button"
            data-testid="token-modal-create-team-btn"
            onClick={() => {
              setError(null);
              setShowCreateForm(true);
            }}
            className="w-full h-11 px-4 rounded-xl border border-dashed border-primary/50 bg-primary/10 hover:bg-primary/20 text-primary font-bold text-sm flex items-center justify-center gap-2 transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>+ Create New Team</span>
          </button>
        ) : (
          <form
            data-testid="token-modal-create-form"
            onSubmit={handleCreateAndActivate}
            className="p-3.5 rounded-xl bg-surface-2 border border-border space-y-3"
          >
            <div className="flex items-center justify-between">
              <span className="text-sm font-bold text-primary flex items-center gap-1.5">
                <Plus className="w-3.5 h-3.5" />
                <span>Create New Team</span>
              </span>
              {teamChoices.length > 0 && (
                <button
                  type="button"
                  onClick={() => setShowCreateForm(false)}
                  className="min-h-[44px] px-2 text-sm text-muted hover:text-foreground cursor-pointer touch-manipulation"
                >
                  Cancel
                </button>
              )}
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <input
                type="text"
                required
                aria-label="Team name"
                data-testid="token-modal-team-name"
                placeholder="Team name (e.g. Rovers FC)"
                value={teamName}
                onChange={(e) => setTeamName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary"
              />
              <input
                type="text"
                aria-label="Your name"
                data-testid="token-modal-owner-name"
                placeholder="Your name (optional)"
                value={ownerName}
                onChange={(e) => setOwnerName(e.target.value)}
                className="w-full h-11 px-3 rounded-xl bg-surface border border-border text-sm text-foreground placeholder:text-muted focus:outline-none focus:border-primary"
              />
            </div>
            <div>
              <label
                htmlFor="token-modal-format-select"
                className="block text-sm font-bold text-foreground mb-1"
              >
                Match Format
              </label>
              <select
                id="token-modal-format-select"
                data-testid="token-modal-format-select"
                value={selectedFormat}
                onChange={(e) => setSelectedFormat(normalizeMatchFormat(e.target.value))}
                className="w-full h-11 px-3 rounded-xl bg-surface border border-border text-sm text-foreground focus:outline-none focus:border-primary"
              >
                {MATCH_FORMATS.map((fmt) => {
                  const cfg = getFormatConfig(fmt);
                  return (
                    <option key={fmt} value={fmt}>
                      {cfg.label}
                    </option>
                  );
                })}
              </select>
            </div>
            <Button
              type="submit"
              variant="primary"
              loading={creating}
              disabled={Boolean(busyTeamId) || teamName.trim().length < 2}
              data-testid="token-modal-create-submit"
              className="w-full h-11 font-semibold rounded-xl gap-2"
            >
              <span>Create &amp; Start {is2h ? "2h" : "30d"} Session</span>
            </Button>
          </form>
        )}
          </>
        )}
      </div>
    </BottomSheet>
  );
}

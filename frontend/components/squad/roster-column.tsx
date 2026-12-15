"use client";

import React, { useState } from "react";
import { PlayerRosterItem } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { DissolveSearchInput } from "@/components/ui/dissolve-search-input";
import { UserPlus, Search, GripVertical, Check, AlertTriangle, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

interface RosterColumnProps {
  roster: PlayerRosterItem[];
  pitchAssignments: Record<string, PlayerRosterItem>;
  selectedSlotId: string | null;
  canManageRoster: boolean;
  onAssignPlayerToSelectedSlot: (player: PlayerRosterItem) => void;
  onOpenAddPlayerModal: () => void;
  onSelectPlayerForDetails?: (player: PlayerRosterItem) => void;
}

const POSITION_FILTERS = ["ALL", "DEF", "MID", "FWD", "GK"] as const;

function getRosterPosGroup(pos: string): "gk" | "def" | "mid" | "fwd" {
  const p = pos.toUpperCase();
  if (p.includes("GK")) return "gk";
  if (["CB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => p.includes(k))) return "def";
  if (["CM", "DM", "AM", "LM", "RM"].some((k) => p.includes(k))) return "mid";
  return "fwd";
}

export function RosterColumn({
  roster,
  pitchAssignments,
  selectedSlotId,
  canManageRoster,
  onAssignPlayerToSelectedSlot,
  onOpenAddPlayerModal,
  onSelectPlayerForDetails,
}: RosterColumnProps) {
  const [filter, setFilter] = useState<(typeof POSITION_FILTERS)[number]>("ALL");
  const [search, setSearch] = useState("");

  // Set of player IDs currently fielded on the pitch
  const fieldedPlayerIds = new Set(Object.values(pitchAssignments).map((p) => p.id));

  const filteredRoster = roster.filter((p) => {
    // Position category filter
    if (filter !== "ALL") {
      const pos = p.position.toUpperCase();
      if (filter === "GK" && !pos.includes("GK")) return false;
      if (filter === "DEF" && !["CB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => pos.includes(k))) return false;
      if (filter === "MID" && !["CM", "DM", "AM", "LM", "RM", "MID"].some((k) => pos.includes(k))) return false;
      if (filter === "FWD" && !["ST", "CF", "LW", "RW", "FWD"].some((k) => pos.includes(k))) return false;
    }
    // Search query
    if (search.trim()) {
      const q = search.toLowerCase();
      return p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q) || String(p.number).includes(q);
    }
    return true;
  });

  const handleDragStart = (e: React.DragEvent, player: PlayerRosterItem) => {
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({
        type: "roster_player",
        player,
      })
    );
  };

  return (
    <div className="flex flex-col h-full rounded-card border border-border bg-surface text-foreground shadow-md card-metallic">
      {/* Roster Header */}
      <div className="p-4 border-b border-border/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-sm text-foreground">Squad Roster</h2>
            <Badge variant="outline" size="sm" className="tabular-metric">
              {roster.length} Players
            </Badge>
          </div>

          {canManageRoster && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenAddPlayerModal}
              className="gap-1 text-sm h-8 px-2.5"
              title="Add player (up to 40 roster limit)"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add</span>
            </Button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted pointer-events-none z-10" />
          <DissolveSearchInput
            type="text"
            aria-label="Search squad players"
            value={search}
            onValueChange={setSearch}
            placeholder="Search name, #, or position..."
            ghostOffsetClassName="left-8"
            className="pl-8 rounded-control border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary placeholder:text-muted/60"
          />
        </div>

        {/* Position Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
          {POSITION_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-2.5 py-1 rounded-control text-sm font-mono font-medium transition-colors shrink-0",
                filter === f
                  ? "bg-primary text-[var(--on-primary)] font-bold shadow-xs"
                  : "bg-surface-2 text-muted hover:text-foreground hover:bg-surface-hover"
              )}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      {/* Selected Slot Notice on Mobile */}
      {selectedSlotId && (
        <div className="px-3 py-1.5 bg-primary/10 border-b border-primary/20 text-xs text-primary flex items-center justify-between animate-in fade-in-0">
          <span>Tap a player to assign to selected slot</span>
          <span className="font-mono font-bold uppercase">{selectedSlotId}</span>
        </div>
      )}

      {/* Scrollable Player List */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1.5 max-h-[560px] divide-y divide-border/20">
        {filteredRoster.length === 0 ? (
          <div className="p-6 text-center text-xs text-muted">
            No players matching "{search || filter}"
          </div>
        ) : (
          filteredRoster.map((player) => {
            const isFielded = fieldedPlayerIds.has(player.id);
            const posGroup = getRosterPosGroup(player.position);
            const avatarRing = {
              gk: "border-amber-400/80 text-amber-200 ring-1 ring-amber-400/40",
              def: "border-sky-400/80 text-sky-200 ring-1 ring-sky-400/40",
              mid: "border-emerald-400/80 text-emerald-200 ring-1 ring-emerald-400/40",
              fwd: "border-rose-400/80 text-rose-200 ring-1 ring-rose-400/40",
            }[posGroup];

            return (
              <div
                key={player.id}
                onClick={() => onAssignPlayerToSelectedSlot(player)}
                className={cn(
                  "p-3 min-h-[44px] rounded-xl border transition-all duration-200 flex items-center justify-between gap-3 cursor-pointer group select-none",
                  isFielded
                    ? "bg-surface-2/40 border-white/10 opacity-75 hover:opacity-100 hover:border-white/20"
                    : "bg-surface-2/80 border-white/15 hover:border-emerald-400/60 hover:bg-surface-hover hover:-translate-y-0.5 hover:scale-[1.01] hover:shadow-[0_8px_24px_-4px_rgba(16,185,129,0.25)] shadow-sm"
                )}
              >
                {/* Left: Drag Handle & Square Avatar Thumbnail */}
                <div className="flex items-center gap-2.5 min-w-0">
                  <GripVertical className="w-4 h-4 text-muted/40 group-hover:text-muted shrink-0" />

                  {/* Square Avatar with Jersey Number & Position Ring */}
                  <div
                    className={cn(
                      "w-10 h-10 rounded-xl border-2 flex items-center justify-center font-mono font-black text-xs shrink-0 shadow-md relative overflow-hidden transition-transform group-hover:scale-105",
                      isFielded
                        ? "bg-surface border-border text-muted"
                        : cn("bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900", avatarRing)
                    )}
                  >
                    <span>{player.number}</span>
                    <div
                      className={cn(
                        "absolute bottom-0 inset-x-0 h-1",
                        isFielded ? "bg-muted" : "bg-primary"
                      )}
                    />
                  </div>

                  {/* Player Name & Role */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-foreground truncate max-w-[120px] sm:max-w-[150px]">
                        {player.name}
                      </span>
                      {player.role && (
                        <span className="text-xs font-mono font-semibold px-1.5 py-0.2 rounded-badge bg-surface border border-white/10 text-muted">
                          {player.role}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-2 mt-1">
                      <Badge variant="outline" size="sm" className={cn("text-xs", avatarRing)}>
                        {player.position}
                      </Badge>
                      <span className="text-xs font-mono text-muted uppercase font-semibold">
                        {player.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Fielded Status & Tap-to-Assign Action */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {isFielded ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded-badge text-xs font-mono font-bold bg-primary-subtle text-primary border border-primary/20">
                      <Check className="w-3 h-3" />
                      <span>XI</span>
                    </span>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onAssignPlayerToSelectedSlot(player)}
                      className="text-sm h-7 px-2 font-mono"
                    >
                      {selectedSlotId ? "Assign" : "Field"}
                    </Button>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* Roster Footer with 40-player limit status */}
      <div className="p-3 border-t border-border/80 flex items-center justify-between text-xs font-mono text-muted">
        <span>Capacity: {roster.length}/40</span>
        <span>Drag or tap to assign</span>
      </div>
    </div>
  );
}

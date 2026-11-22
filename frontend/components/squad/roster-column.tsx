"use client";

import React, { useState } from "react";
import { PlayerRosterItem } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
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
    <div className="flex flex-col h-full rounded-2xl border border-border bg-surface text-foreground shadow-md card-metallic">
      {/* Roster Header */}
      <div className="p-4 border-b border-border/80 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="font-bold text-sm text-foreground">Squad Roster</h2>
            <Badge variant="outline" size="sm">
              {roster.length} Players
            </Badge>
          </div>

          {canManageRoster && (
            <Button
              variant="primary"
              size="sm"
              onClick={onOpenAddPlayerModal}
              className="gap-1 text-xs h-8 px-2.5"
              title="Add player (up to 40 roster limit)"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span>Add</span>
            </Button>
          )}
        </div>

        {/* Search Input */}
        <div className="relative">
          <Search className="w-3.5 h-3.5 absolute left-2.5 top-1/2 -translate-y-1/2 text-muted" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search name, #, or position..."
            className="w-full h-8 pl-8 pr-3 text-xs rounded-lg border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary placeholder:text-muted/60"
          />
        </div>

        {/* Position Filter Pills */}
        <div className="flex items-center gap-1 overflow-x-auto pb-0.5 scrollbar-none">
          {POSITION_FILTERS.map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={cn(
                "px-2.5 py-1 rounded-md text-[11px] font-mono font-medium transition-colors shrink-0",
                filter === f
                  ? "bg-primary text-slate-950 font-bold shadow-xs"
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
        <div className="px-3 py-1.5 bg-primary/10 border-b border-primary/20 text-[11px] text-primary flex items-center justify-between animate-in fade-in-0">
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

            return (
              <div
                key={player.id}
                draggable={true}
                onDragStart={(e) => handleDragStart(e, player)}
                className={cn(
                  "p-2.5 rounded-xl border transition-all flex items-center justify-between gap-2.5 cursor-grab active:cursor-grabbing group",
                  isFielded
                    ? "bg-surface-2/40 border-border/40 opacity-80"
                    : "bg-surface-2/70 border-border hover:border-primary/60 hover:bg-surface-hover shadow-xs"
                )}
              >
                {/* Left: Drag Handle & Square Avatar Thumbnail */}
                <div className="flex items-center gap-2 min-w-0">
                  <GripVertical className="w-3.5 h-3.5 text-muted/40 group-hover:text-muted shrink-0" />

                  {/* Square Avatar with Jersey Number */}
                  <div
                    className={cn(
                      "w-9 h-9 rounded-lg border flex items-center justify-center font-mono font-black text-xs shrink-0 shadow-xs relative overflow-hidden",
                      isFielded
                        ? "bg-surface border-border text-muted"
                        : "bg-gradient-to-br from-surface via-surface-2 to-surface border-border/80 text-foreground"
                    )}
                  >
                    <span>{player.number}</span>
                    <div
                      className={cn(
                        "absolute bottom-0 inset-x-0 h-0.5",
                        isFielded ? "bg-muted" : "bg-primary"
                      )}
                    />
                  </div>

                  {/* Player Name & Role */}
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-semibold text-foreground truncate max-w-[110px] sm:max-w-[130px]">
                        {player.name}
                      </span>
                      {player.role && (
                        <span className="text-[9px] font-mono px-1 py-0.2 rounded bg-surface border border-border text-muted">
                          {player.role}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <Badge variant="outline" size="sm">
                        {player.position}
                      </Badge>
                      <span className="text-[10px] font-mono text-muted uppercase">
                        {player.status}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Right: Fielded Status & Tap-to-Assign Action */}
                <div className="flex items-center gap-1.5 shrink-0">
                  {isFielded ? (
                    <span className="inline-flex items-center gap-1 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold bg-primary-subtle text-primary border border-primary/20">
                      <Check className="w-3 h-3" />
                      <span>XI</span>
                    </span>
                  ) : (
                    <Button
                      variant="secondary"
                      size="sm"
                      onClick={() => onAssignPlayerToSelectedSlot(player)}
                      className="text-[10px] h-7 px-2 font-mono"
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
      <div className="p-3 border-t border-border/80 flex items-center justify-between text-[11px] font-mono text-muted">
        <span>Capacity: {roster.length}/40</span>
        <span>Drag or tap to assign</span>
      </div>
    </div>
  );
}

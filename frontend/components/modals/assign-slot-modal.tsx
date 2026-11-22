"use client";

import React, { useState } from "react";
import { FormationSlot } from "@/lib/formations";
import { PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { UserPlus, Users, Search, Check, Sparkles, AlertCircle } from "lucide-react";
import { cn } from "@/lib/utils";

interface AssignSlotModalProps {
  isOpen: boolean;
  slot: FormationSlot | null;
  unassignedPlayers: PlayerRosterItem[];
  onAssignExisting: (player: PlayerRosterItem) => void;
  onCreateAndAssign: (playerData: {
    name: string;
    number: number;
    position: string;
    status: PlayerStatus;
    preferredFoot?: "Right" | "Left" | "Both";
    canAlsoPlay?: string[];
  }) => Promise<void>;
  onClose: () => void;
}

const COMMON_POSITIONS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "ST"];

export function AssignSlotModal({
  isOpen,
  slot,
  unassignedPlayers,
  onAssignExisting,
  onCreateAndAssign,
  onClose,
}: AssignSlotModalProps) {
  const [tab, setTab] = useState<"pick" | "create">("pick");
  const [search, setSearch] = useState("");

  // Create form state
  const [name, setName] = useState("");
  const [number, setNumber] = useState<number>(() => {
    return Math.floor(Math.random() * 80) + 12;
  });
  const [position, setPosition] = useState(slot?.label || "CM");
  const [foot, setFoot] = useState<"Right" | "Left" | "Both">("Right");
  const [canAlsoPlay, setCanAlsoPlay] = useState<string[]>([]);
  const [status, setStatus] = useState<PlayerStatus>("starter");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Sync position whenever slot changes
  React.useEffect(() => {
    if (slot) {
      setPosition(slot.label);
      setCanAlsoPlay([]);
      // Auto-switch to create if no unassigned players available
      if (unassignedPlayers.length === 0) {
        setTab("create");
      } else {
        setTab("pick");
      }
    }
  }, [slot, unassignedPlayers.length]);

  if (!slot) return null;

  const toggleSecondaryPosition = (p: string) => {
    setCanAlsoPlay((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const filteredPlayers = unassignedPlayers.filter((p) => {
    const q = search.toLowerCase();
    return p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q);
  });

  // Sort best position matches first
  const sortedPlayers = [...filteredPlayers].sort((a, b) => {
    const aMatch = a.position.includes(slot.label) ? 1 : 0;
    const bMatch = b.position.includes(slot.label) ? 1 : 0;
    return bMatch - aMatch;
  });

  const handleCreateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter the player's full name.");
      return;
    }
    setError(null);
    setSubmitting(true);
    try {
      await onCreateAndAssign({
        name: name.trim(),
        number: Number(number),
        position: position.trim().toUpperCase(),
        status,
        preferredFoot: foot,
        canAlsoPlay,
      });
      setName("");
      setCanAlsoPlay([]);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to create player.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={`Assign Position Slot: ${slot.label}`}
      description={`Select a teammate from your squad or register a new player to lock into the ${slot.label} position on the pitch.`}
    >
      <div className="space-y-5 pt-1">
        {/* Slot Identity Pill */}
        <div className="flex items-center justify-between p-3.5 rounded-2xl border border-white/15 bg-surface-2/80 backdrop-blur-md shadow-md">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-full border-2 border-primary flex items-center justify-center font-mono font-black text-base text-primary bg-primary-subtle shadow-md">
              {slot.label}
            </div>
            <div>
              <div className="text-base font-bold text-foreground">Position Slot #{slot.id}</div>
              <div className="text-xs text-muted">
                Pitch Coordinates: ({Math.round(slot.x)}%, {Math.round(slot.y)}%)
              </div>
            </div>
          </div>
          <Badge variant="primary" size="md">
            Starting XI
          </Badge>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface border border-white/10">
          <button
            type="button"
            onClick={() => setTab("pick")}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-bold transition-all",
              tab === "pick"
                ? "bg-primary text-slate-950 shadow-md"
                : "text-muted hover:text-foreground hover:bg-surface-2"
            )}
          >
            <Users className="w-4 h-4" />
            <span>Pick Teammate ({unassignedPlayers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("create")}
            className={cn(
              "flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg text-sm font-bold transition-all",
              tab === "create"
                ? "bg-primary text-slate-950 shadow-md"
                : "text-muted hover:text-foreground hover:bg-surface-2"
            )}
          >
            <UserPlus className="w-4 h-4" />
            <span>Create & Assign</span>
          </button>
        </div>

        {/* TAB 1: PICK EXISTING UNASSIGNED PLAYER */}
        {tab === "pick" && (
          <div className="space-y-3">
            {unassignedPlayers.length > 3 && (
              <div className="relative">
                <Search className="w-4 h-4 text-muted absolute left-3.5 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Filter players by name or position..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-11 pl-10 pr-4 text-sm rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary"
                />
              </div>
            )}

            {sortedPlayers.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-white/15 bg-surface-2/40 space-y-3">
                <AlertCircle className="w-8 h-8 text-warn mx-auto" />
                <div className="text-sm font-semibold text-foreground">No available players found</div>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  All squad players are currently assigned or match the filter. Create a new player to fill this slot.
                </p>
                <Button variant="primary" size="sm" onClick={() => setTab("create")} className="gap-2">
                  <UserPlus className="w-4 h-4" />
                  <span>Create Player for {slot.label}</span>
                </Button>
              </div>
            ) : (
              <div className="max-h-72 overflow-y-auto space-y-2 pr-1">
                {sortedPlayers.map((player) => {
                  const isMatch = player.position.includes(slot.label);
                  return (
                    <div
                      key={player.id}
                      onClick={() => {
                        onAssignExisting(player);
                        onClose();
                      }}
                      className={cn(
                        "group flex items-center justify-between p-3 rounded-xl border transition-all duration-200 cursor-pointer select-none",
                        "hover:-translate-y-0.5 hover:shadow-lg active:translate-y-0",
                        isMatch
                          ? "border-emerald-500/40 bg-emerald-950/20 hover:border-emerald-400 hover:bg-emerald-950/40"
                          : "border-white/10 bg-surface-2 hover:border-primary/50 hover:bg-surface-hover"
                      )}
                    >
                      <div className="flex items-center gap-3">
                        <div className="w-10 h-10 rounded-full border border-white/20 bg-slate-900 flex items-center justify-center font-mono font-bold text-sm text-white group-hover:border-primary">
                          #{player.number}
                        </div>
                        <div>
                          <div className="text-sm font-bold text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                            <span>{player.name}</span>
                            {isMatch && (
                              <span className="flex items-center gap-1 text-[10px] text-emerald-400 font-mono font-semibold">
                                <Sparkles className="w-3 h-3" /> Fit
                              </span>
                            )}
                          </div>
                          <div className="text-xs text-muted">
                            Preferred: {player.position} • {player.status}
                          </div>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant={isMatch ? "primary" : "secondary"}
                        size="sm"
                        className="text-xs gap-1.5 font-bold h-9 pointer-events-none"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Select</span>
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CREATE & ASSIGN ON THE SPOT */}
        {tab === "create" && (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {error && (
              <div className="p-3 text-xs rounded-xl border border-bad/40 bg-bad/10 text-bad flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div>
              <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                Full Name *
              </label>
              <input
                type="text"
                required
                autoFocus
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Cole Palmer, Eduardo Camavinga"
                className="w-full h-12 px-4 text-sm sm:text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary"
              />
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                  Jersey #
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={number}
                  onChange={(e) => setNumber(Number(e.target.value))}
                  className="w-full h-12 px-3 text-sm sm:text-base font-mono rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                  Position
                </label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full h-12 px-2 text-sm sm:text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary font-bold"
                >
                  {COMMON_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p} {p === slot.label ? `(Slot)` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                  Foot
                </label>
                <select
                  value={foot}
                  onChange={(e) => setFoot(e.target.value as any)}
                  className="w-full h-12 px-2 text-sm sm:text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary font-bold"
                >
                  <option value="Right">Right</option>
                  <option value="Left">Left</option>
                  <option value="Both">Both</option>
                </select>
              </div>
            </div>

            {/* Optional Secondary "Can Also Play" Position Chips */}
            <div>
              <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1.5">
                Can Also Play (Optional Versatility)
              </label>
              <div className="flex flex-wrap gap-1.5">
                {COMMON_POSITIONS.filter((p) => p !== position).map((p) => {
                  const isSelected = canAlsoPlay.includes(p);
                  return (
                    <button
                      key={p}
                      type="button"
                      onClick={() => toggleSecondaryPosition(p)}
                      className={cn(
                        "px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all border",
                        isSelected
                          ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black"
                          : "bg-surface-2 text-muted border-white/10 hover:border-white/30"
                      )}
                    >
                      {p}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="pt-2">
              <Button
                type="submit"
                variant="primary"
                size="lg"
                loading={submitting}
                className="w-full gap-2 text-sm sm:text-base font-black shadow-lg"
              >
                <Sparkles className="w-4 h-4" />
                <span>Create & Drop into {slot.label}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}

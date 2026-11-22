"use client";

import React, { useState } from "react";
import { Formation, FormationSlot, FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { PitchSlot } from "./pitch-slot";
import { Player3DCard } from "./player-3d-card";
import { AssignSlotModal } from "@/components/modals/assign-slot-modal";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Sparkles,
  Trash2,
  ChevronDown,
  Check,
  Users,
  X,
  UserPlus,
  Search,
  GripVertical,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";

export interface TacticalPitchProps {
  roster: PlayerRosterItem[];
  pitchAssignments: Record<string, PlayerRosterItem>; // slotId -> player
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string | null) => void;
  onAssignPlayerToSlot: (slotId: string, player: PlayerRosterItem) => void;
  onSwapSlots: (sourceSlotId: string, targetSlotId: string) => void;
  onRemovePlayerFromSlot: (slotId: string) => void;
  onAutoFill: () => void;
  onClearPitch: () => void;
  onCreateAndAssignPlayer: (
    slotId: string,
    playerData: { name: string; number: number; position: string; status: PlayerStatus }
  ) => Promise<void>;
  onOpenAddPlayerModal: () => void;
}

export function TacticalPitch({
  roster,
  pitchAssignments,
  selectedSlotId,
  onSelectSlot,
  onAssignPlayerToSlot,
  onSwapSlots,
  onRemovePlayerFromSlot,
  onAutoFill,
  onClearPitch,
  onCreateAndAssignPlayer,
  onOpenAddPlayerModal,
}: TacticalPitchProps) {
  const [activeFormationId, setActiveFormationId] = useState<string>(DEFAULT_FORMATION_ID);
  const [formationPickerOpen, setFormationPickerOpen] = useState(false);
  const [rosterDrawerOpen, setRosterDrawerOpen] = useState(false);
  const [drawerSearch, setDrawerSearch] = useState("");

  // 3D Card modal state
  const [cardPlayer, setCardPlayer] = useState<{ player: PlayerRosterItem; slotLabel: string } | null>(null);

  // Assign slot modal state (when empty + slot is clicked)
  const [assigningSlot, setAssigningSlot] = useState<FormationSlot | null>(null);

  const activeFormation = FORMATIONS[activeFormationId] || FORMATIONS[DEFAULT_FORMATION_ID];
  const assignedCount = Object.keys(pitchAssignments).length;
  const assignedPlayerIds = new Set(Object.values(pitchAssignments).map((p) => p.id));
  const unassignedPlayers = roster.filter((p) => !assignedPlayerIds.has(p.id));

  // Filter for roster drawer
  const filteredDrawerPlayers = roster.filter((p) => {
    const q = drawerSearch.toLowerCase();
    return p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q);
  });

  // Group formations for the dropdown
  const formationsByCategory = Object.values(FORMATIONS).reduce<Record<string, Formation[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  const handleSlotClick = (slot: FormationSlot) => {
    const player = pitchAssignments[slot.id];
    if (player) {
      setCardPlayer({ player, slotLabel: slot.label });
    } else {
      // Empty slot clicked -> immediately open direct assignment modal!
      onSelectSlot(slot.id);
      setAssigningSlot(slot);
    }
  };

  const handleDrawerDragStart = (e: React.DragEvent, player: PlayerRosterItem) => {
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({
        type: "roster_player",
        player,
      })
    );
  };

  return (
    <div className="relative w-full flex flex-col space-y-4">
      {/* 85% FULL-VIEWPORT STADIUM PITCH CONTAINER FRAMED BY /images/football_sta.jpg */}
      <div
        className="relative w-full min-h-[78vh] sm:min-h-[82vh] rounded-3xl overflow-hidden border border-white/20 shadow-[0_25px_65px_rgba(0,0,0,0.85)] flex flex-col justify-between"
        style={{
          backgroundImage: "url('/images/football_sta.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundColor: "#06130b",
        }}
      >
        <img
          src="/images/football_sta.jpg"
          alt="Stadium floodlights and stands"
          className="absolute inset-0 w-full h-full object-cover object-center -z-10 pointer-events-none"
        />
        {/* Tuned overlay vignette: bg-slate-950/45 with soft edge gradient so stadium arch, crowd & sky are unmistakably visible */}
        <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />
        <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)] pointer-events-none" />

        {/* FLOATING GLASS HUD TOP BAR */}
        <div className="relative z-20 p-3 sm:p-5 flex flex-wrap items-center justify-between gap-3">
          {/* Left Controls: Formation Selector Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFormationPickerOpen(!formationPickerOpen)}
              className="flex items-center gap-2.5 px-4 py-2.5 rounded-xl border border-white/20 bg-slate-950/80 hover:bg-slate-900 text-foreground transition-all duration-200 text-sm font-bold shadow-xl backdrop-blur-xl hover:-translate-y-0.5 hover:border-emerald-400/60"
              aria-expanded={formationPickerOpen}
            >
              <span className="text-emerald-400 font-mono tracking-tight font-black">{activeFormation.name}</span>
              <Badge variant="primary" size="sm">
                {activeFormation.category.split(" ")[0]} Def
              </Badge>
              <ChevronDown className="w-4 h-4 opacity-70" />
            </button>

            {/* Formations Dropdown Menu */}
            {formationPickerOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setFormationPickerOpen(false)} />
                <div className="absolute left-0 mt-2 w-80 max-h-96 overflow-y-auto rounded-2xl border border-white/20 bg-slate-950/95 shadow-2xl p-2.5 z-50 backdrop-blur-2xl animate-in fade-in-0 zoom-in-95">
                  <div className="px-3 py-1.5 text-xs font-mono uppercase text-muted border-b border-white/10 mb-2 font-bold tracking-wider">
                    Tactical Formations (29 Presets)
                  </div>
                  {Object.entries(formationsByCategory).map(([cat, list]) => (
                    <div key={cat} className="mb-2.5">
                      <span className="text-xs uppercase font-mono text-emerald-400/80 px-2.5 block font-bold mb-1">
                        {cat}
                      </span>
                      <div className="space-y-1">
                        {list.map((f) => {
                          const isCurrent = f.id === activeFormationId;
                          return (
                            <button
                              key={f.id}
                              onClick={() => {
                                setActiveFormationId(f.id);
                                setFormationPickerOpen(false);
                              }}
                              className={cn(
                                "w-full text-left px-3 py-2 rounded-xl text-xs sm:text-sm flex items-center justify-between transition-all",
                                isCurrent
                                  ? "bg-primary text-slate-950 font-black shadow-md"
                                  : "text-foreground hover:bg-white/10"
                              )}
                            >
                              <span>{f.name}</span>
                              {isCurrent && <Check className="w-4 h-4 text-slate-950" />}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              </>
            )}
          </div>

          {/* Right Controls: XI Counter, Auto-Fill, Clear, & Squad Roster Drawer Trigger */}
          <div className="flex items-center gap-2 sm:gap-2.5">
            {/* Fielded XI Counter Badge */}
            <div
              className={cn(
                "px-3.5 py-1.5 rounded-xl border font-mono font-bold text-xs sm:text-sm backdrop-blur-xl shadow-lg flex items-center gap-1.5",
                assignedCount === 11
                  ? "bg-emerald-950/80 border-emerald-400/60 text-emerald-300"
                  : "bg-slate-950/80 border-white/20 text-muted"
              )}
            >
              <span className={assignedCount === 11 ? "text-emerald-400 font-black" : "text-white font-black"}>
                {assignedCount}/11
              </span>
              <span>Fielded XI</span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={onAutoFill}
              className="gap-1.5 text-xs sm:text-sm font-bold bg-slate-950/80 border-white/20 hover:border-emerald-400 backdrop-blur-xl"
              title="Auto-fill open slots from squad roster"
            >
              <Sparkles className="w-4 h-4 text-emerald-400" />
              <span className="hidden md:inline">Auto-Fill</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onClearPitch}
              disabled={assignedCount === 0}
              className="text-xs sm:text-sm text-muted hover:text-bad bg-slate-950/60 border border-white/10 hover:border-bad/40 backdrop-blur-xl"
              title="Clear all assigned players from pitch"
            >
              <Trash2 className="w-4 h-4 md:mr-1" />
              <span className="hidden md:inline">Clear</span>
            </Button>

            {/* Collapsible Squad Roster Drawer Button */}
            <Button
              variant={rosterDrawerOpen ? "primary" : "secondary"}
              size="sm"
              onClick={() => setRosterDrawerOpen(!rosterDrawerOpen)}
              className={cn(
                "gap-2 text-xs sm:text-sm font-bold backdrop-blur-xl transition-all shadow-xl",
                !rosterDrawerOpen && "bg-slate-950/80 border-white/20 hover:border-emerald-400 text-foreground"
              )}
            >
              <Users className="w-4 h-4" />
              <span>Squad Roster ({roster.length})</span>
            </Button>
          </div>
        </div>

        {/* INNER GREEN PITCH CANVAS (Broadcast Landscape 16:10 Orientation) */}
        <div className="relative z-10 w-full flex-1 flex items-center justify-center p-3 sm:p-6 lg:p-8">
          <div
            className="relative w-full max-w-[1520px] rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.8)] overflow-hidden border-2 border-white/40"
            style={{
              aspectRatio: "16 / 10",
              backgroundColor: "var(--pitch-a)",
            }}
          >
            {/* Pitch SVG markings */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 1000 625"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* Alternating Mown Grass Stripes (10 Vertical Turf Bands) */}
              {[0, 100, 200, 300, 400, 500, 600, 700, 800, 900].map((x, i) => (
                <rect
                  key={i}
                  x={x}
                  y="0"
                  width="100"
                  height="625"
                  fill={i % 2 === 0 ? "var(--pitch-a)" : "var(--pitch-b)"}
                />
              ))}

              {/* Pitch Outer Boundary Line */}
              <rect
                x="35"
                y="30"
                width="930"
                height="565"
                rx="2"
                stroke="var(--pitch-line)"
                strokeWidth="3"
              />

              {/* Halfway Line (Vertical across the center) */}
              <line
                x1="500"
                y1="30"
                x2="500"
                y2="595"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />

              {/* Center Circle & Spot */}
              <circle
                cx="500"
                cy="312.5"
                r="75"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              <circle cx="500" cy="312.5" r="4" fill="var(--pitch-line)" />

              {/* LEFT (Home / Goalkeeper) Goal & Penalty Area */}
              <rect
                x="15"
                y="262.5"
                width="20"
                height="100"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              {/* Left 18-yard Box */}
              <rect
                x="35"
                y="142.5"
                width="165"
                height="340"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              {/* Left 6-yard Box */}
              <rect
                x="35"
                y="217.5"
                width="55"
                height="190"
                stroke="var(--pitch-line)"
                strokeWidth="2"
              />
              {/* Left Penalty Spot & Arc */}
              <circle cx="145" cy="312.5" r="3.5" fill="var(--pitch-line)" />
              <path
                d="M 200 242.5 A 75 75 0 0 1 200 382.5"
                stroke="var(--pitch-line)"
                strokeWidth="2"
                fill="none"
              />

              {/* RIGHT (Opponent / Attack) Goal & Penalty Area */}
              <rect
                x="965"
                y="262.5"
                width="20"
                height="100"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              {/* Right 18-yard Box */}
              <rect
                x="800"
                y="142.5"
                width="165"
                height="340"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              {/* Right 6-yard Box */}
              <rect
                x="910"
                y="217.5"
                width="55"
                height="190"
                stroke="var(--pitch-line)"
                strokeWidth="2"
              />
              {/* Right Penalty Spot & Arc */}
              <circle cx="855" cy="312.5" r="3.5" fill="var(--pitch-line)" />
              <path
                d="M 800 242.5 A 75 75 0 0 0 800 382.5"
                stroke="var(--pitch-line)"
                strokeWidth="2"
                fill="none"
              />

              {/* Corner Arcs */}
              <path d="M 35 55 A 25 25 0 0 0 60 30" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              <path d="M 940 30 A 25 25 0 0 0 965 55" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              <path d="M 35 570 A 25 25 0 0 1 60 595" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              <path d="M 940 595 A 25 25 0 0 1 965 570" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
            </svg>

            {/* 11 FORMATION SLOTS */}
            {activeFormation.slots.map((slot) => {
              const assigned = pitchAssignments[slot.id];
              const isSelected = selectedSlotId === slot.id;

              return (
                <PitchSlot
                  key={slot.id}
                  slot={slot}
                  assignedPlayer={assigned}
                  isSelected={isSelected}
                  onClick={() => handleSlotClick(slot)}
                  onDropPlayer={onAssignPlayerToSlot}
                  onSwapSlots={onSwapSlots}
                  onSlotDragStart={(id) => onSelectSlot(id)}
                />
              );
            })}
          </div>
        </div>

        {/* Pitch Hint Footer Bar */}
        <div className="relative z-10 px-4 py-2.5 bg-black/60 backdrop-blur-md border-t border-white/10 flex items-center justify-between text-xs text-white/80">
          <div className="flex items-center gap-3">
            <span className="font-bold text-emerald-400">Tactics Hint:</span>
            <span>Click any empty <strong>+</strong> slot to pick or create a player • Click player for 3D card • Drag between slots to swap</span>
          </div>
          <div className="font-mono text-muted hidden sm:block">
            {activeFormation.name} Broadcast 16:10
          </div>
        </div>

        {/* FLOATING COLLAPSIBLE SQUAD ROSTER DRAWER */}
        {rosterDrawerOpen && (
          <div className="absolute top-16 right-3 sm:right-6 bottom-14 w-[310px] sm:w-[380px] z-30 rounded-2xl border border-white/20 bg-slate-950/90 backdrop-blur-2xl shadow-2xl p-4 flex flex-col overflow-hidden animate-in slide-in-from-right-4 duration-200">
            {/* Drawer Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-2">
                <Users className="w-5 h-5 text-emerald-400" />
                <span className="text-base font-black text-foreground">Squad Roster</span>
                <Badge variant="primary" size="sm">
                  {roster.length} Players
                </Badge>
              </div>
              <button
                type="button"
                onClick={() => setRosterDrawerOpen(false)}
                className="p-1 rounded-lg text-muted hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close roster drawer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Quick Actions & Search inside Drawer */}
            <div className="py-3 space-y-2.5">
              <div className="relative">
                <Search className="w-4 h-4 text-muted absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Search player or role..."
                  value={drawerSearch}
                  onChange={(e) => setDrawerSearch(e.target.value)}
                  className="w-full h-10 pl-9 pr-3 text-xs rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary"
                />
              </div>

              <Button
                variant="primary"
                size="sm"
                onClick={onOpenAddPlayerModal}
                className="w-full gap-2 text-xs font-bold h-9"
              >
                <UserPlus className="w-4 h-4" />
                <span>Add Player to Roster</span>
              </Button>
            </div>

            {/* Player List */}
            <div className="flex-1 overflow-y-auto space-y-1.5 pr-1">
              {filteredDrawerPlayers.map((player) => {
                const isFielded = assignedPlayerIds.has(player.id);
                return (
                  <div
                    key={player.id}
                    draggable
                    onDragStart={(e) => handleDrawerDragStart(e, player)}
                    onClick={() => {
                      // If slot is currently selected, assign this player to it
                      if (selectedSlotId) {
                        onAssignPlayerToSlot(selectedSlotId, player);
                      }
                    }}
                    className={cn(
                      "group flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-grab active:cursor-grabbing select-none",
                      isFielded
                        ? "border-emerald-500/30 bg-emerald-950/20 text-emerald-200"
                        : "border-white/10 bg-surface-2 hover:border-white/25 hover:bg-surface-hover"
                    )}
                  >
                    <div className="flex items-center gap-2.5">
                      <GripVertical className="w-3.5 h-3.5 text-muted opacity-50 group-hover:opacity-100" />
                      <div className="w-8 h-8 rounded-full border border-white/20 bg-slate-900 flex items-center justify-center font-mono font-bold text-xs text-white">
                        #{player.number}
                      </div>
                      <div>
                        <div className="text-xs font-bold text-foreground truncate max-w-[140px]">
                          {player.name}
                        </div>
                        <div className="text-[10px] text-muted">
                          {player.position} • {player.preferredFoot || "Right"}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {isFielded ? (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono font-black bg-emerald-400 text-slate-950 uppercase shadow-xs">
                          XI
                        </span>
                      ) : (
                        <span className="px-2 py-0.5 rounded text-[10px] font-mono text-muted bg-black/40 border border-white/10 uppercase">
                          Bench
                        </span>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* 3D Flip Card Modal when an assigned slot is tapped */}
      {cardPlayer && (
        <Player3DCard
          player={cardPlayer.player}
          slotLabel={cardPlayer.slotLabel}
          isOpen={true}
          onClose={() => setCardPlayer(null)}
          onRemoveFromPitch={() => {
            const slotEntry = Object.entries(pitchAssignments).find(
              ([_, p]) => p.id === cardPlayer.player.id
            );
            if (slotEntry) {
              onRemovePlayerFromSlot(slotEntry[0]);
            }
          }}
        />
      )}

      {/* Direct Click-to-Add Modal for Empty Slots */}
      <AssignSlotModal
        isOpen={!!assigningSlot}
        slot={assigningSlot}
        unassignedPlayers={unassignedPlayers}
        onAssignExisting={(player) => {
          if (assigningSlot) {
            onAssignPlayerToSlot(assigningSlot.id, player);
          }
        }}
        onCreateAndAssign={async (data) => {
          if (assigningSlot) {
            await onCreateAndAssignPlayer(assigningSlot.id, data);
          }
        }}
        onClose={() => setAssigningSlot(null)}
      />
    </div>
  );
}

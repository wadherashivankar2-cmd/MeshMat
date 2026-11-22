"use client";

import React, { useState } from "react";
import { Formation, FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { PlayerRosterItem } from "@/lib/api";
import { PitchSlot } from "./pitch-slot";
import { Player3DCard } from "./player-3d-card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Sparkles, Trash2, ChevronDown, Check } from "lucide-react";
import { cn } from "@/lib/utils";

interface TacticalPitchProps {
  roster: PlayerRosterItem[];
  pitchAssignments: Record<string, PlayerRosterItem>; // slotId -> player
  selectedSlotId: string | null;
  onSelectSlot: (slotId: string | null) => void;
  onAssignPlayerToSlot: (slotId: string, player: PlayerRosterItem) => void;
  onSwapSlots: (sourceSlotId: string, targetSlotId: string) => void;
  onRemovePlayerFromSlot: (slotId: string) => void;
  onAutoFill: () => void;
  onClearPitch: () => void;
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
}: TacticalPitchProps) {
  const [activeFormationId, setActiveFormationId] = useState<string>(DEFAULT_FORMATION_ID);
  const [formationPickerOpen, setFormationPickerOpen] = useState(false);
  const [cardPlayer, setCardPlayer] = useState<{ player: PlayerRosterItem; slotLabel: string } | null>(null);

  const activeFormation = FORMATIONS[activeFormationId] || FORMATIONS[DEFAULT_FORMATION_ID];
  const assignedCount = Object.keys(pitchAssignments).length;

  // Group formations for the dropdown
  const formationsByCategory = Object.values(FORMATIONS).reduce<Record<string, Formation[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  const handleSlotClick = (slotId: string) => {
    const player = pitchAssignments[slotId];
    if (player) {
      const slot = activeFormation.slots.find((s) => s.id === slotId);
      setCardPlayer({ player, slotLabel: slot?.label || "PLY" });
    } else {
      onSelectSlot(selectedSlotId === slotId ? null : slotId);
    }
  };

  return (
    <div className="flex flex-col space-y-3">
      {/* Top Formation Controls Bar */}
      <div className="flex flex-wrap items-center justify-between gap-2 p-2.5 rounded-xl border border-border bg-surface-2/70 backdrop-blur-sm">
        {/* Formation Selector Dropdown Trigger */}
        <div className="relative">
          <button
            type="button"
            onClick={() => setFormationPickerOpen(!formationPickerOpen)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-surface text-foreground hover:bg-surface-hover transition-colors text-xs font-semibold shadow-xs"
            aria-expanded={formationPickerOpen}
          >
            <span className="text-primary font-mono">{activeFormation.name}</span>
            <Badge variant="outline" size="sm">
              {activeFormation.category.split(" ")[0]} Def
            </Badge>
            <ChevronDown className="w-3.5 h-3.5 opacity-70" />
          </button>

          {/* Formations Dropdown Menu */}
          {formationPickerOpen && (
            <>
              <div className="fixed inset-0 z-40" onClick={() => setFormationPickerOpen(false)} />
              <div className="absolute left-0 mt-2 w-72 max-h-80 overflow-y-auto rounded-xl border border-border bg-surface shadow-2xl p-2 z-50 animate-in fade-in-0 zoom-in-95">
                <div className="px-2 py-1 text-[11px] font-mono uppercase text-muted border-b border-border mb-1">
                  Tactical Formations (28+)
                </div>
                {Object.entries(formationsByCategory).map(([cat, list]) => (
                  <div key={cat} className="mb-2">
                    <span className="text-[10px] uppercase font-mono text-muted/70 px-2 block font-bold mb-0.5">
                      {cat}
                    </span>
                    <div className="space-y-0.5">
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
                              "w-full text-left px-2 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors",
                              isCurrent
                                ? "bg-primary-subtle text-primary font-bold"
                                : "text-foreground hover:bg-surface-2"
                            )}
                          >
                            <span>{f.name}</span>
                            {isCurrent && <Check className="w-3.5 h-3.5 text-primary" />}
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

        {/* Quick Lineup Actions */}
        <div className="flex items-center gap-1.5">
          <Button
            variant="secondary"
            size="sm"
            onClick={onAutoFill}
            className="text-xs gap-1"
            title="Auto-fill open slots from squad roster"
          >
            <Sparkles className="w-3 h-3 text-primary" />
            <span className="hidden sm:inline">Auto-Fill</span>
          </Button>

          <Button
            variant="ghost"
            size="sm"
            onClick={onClearPitch}
            disabled={assignedCount === 0}
            className="text-xs text-muted hover:text-bad"
            title="Clear all assigned players from pitch"
          >
            <Trash2 className="w-3 h-3 sm:mr-1" />
            <span className="hidden sm:inline">Clear</span>
          </Button>

          <span className="text-[11px] font-mono px-2 py-1 rounded bg-surface border border-border text-muted">
            {assignedCount}/11 XI
          </span>
        </div>
      </div>

      {/* Coastal Scenic Outer Frame with Fallback Horizon Gradient */}
      <div
        className="relative rounded-2xl p-2.5 sm:p-4 shadow-2xl overflow-hidden border border-border"
        style={{
          backgroundImage: "url('/images/seashore.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundColor: "var(--pitch-a)",
        }}
      >
        {/* Soft scenic overlay tint for contrast */}
        <div className="absolute inset-0 bg-black/40 backdrop-blur-[1px] pointer-events-none" />

        {/* SVG FOOTBALL PITCH CONTAINER (Landscape Broadcast 16:10 Orientation) */}
        <div
          className="relative w-full mx-auto max-w-[980px] rounded-2xl shadow-2xl overflow-hidden border-2 border-white/40"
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
                onClick={() => handleSlotClick(slot.id)}
                onDropPlayer={onAssignPlayerToSlot}
                onSwapSlots={onSwapSlots}
                onSlotDragStart={(id) => onSelectSlot(id)}
              />
            );
          })}
        </div>

        {/* Pitch Hint Footer */}
        <div className="mt-2 text-center text-[10px] font-mono text-white/80 drop-shadow-md">
          Drag players onto pitch &bull; Drag between slots to swap &bull; Tap player for 3D card
        </div>
      </div>

      {/* 3D Flip Card Modal when an assigned slot is tapped */}
      {cardPlayer && (
        <Player3DCard
          player={cardPlayer.player}
          slotLabel={cardPlayer.slotLabel}
          isOpen={true}
          onClose={() => setCardPlayer(null)}
          onRemoveFromPitch={() => {
            // Find slot with this player
            const slotEntry = Object.entries(pitchAssignments).find(
              ([_, p]) => p.id === cardPlayer.player.id
            );
            if (slotEntry) {
              onRemovePlayerFromSlot(slotEntry[0]);
            }
          }}
        />
      )}
    </div>
  );
}

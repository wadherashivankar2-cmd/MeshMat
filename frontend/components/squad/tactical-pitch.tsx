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

        {/* SVG FOOTBALL PITCH CONTAINER */}
        <div
          className="relative w-full mx-auto max-w-[500px] rounded-xl shadow-2xl overflow-hidden border-2 border-white/40"
          style={{
            aspectRatio: "3 / 4.1",
            backgroundColor: "var(--pitch-a)",
          }}
        >
          {/* Pitch SVG markings */}
          <svg
            className="absolute inset-0 w-full h-full pointer-events-none"
            viewBox="0 0 300 410"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
          >
            {/* Alternating Mown Grass Stripes */}
            {[0, 41, 82, 123, 164, 205, 246, 287, 328, 369].map((y, i) => (
              <rect
                key={i}
                x="0"
                y={y}
                width="300"
                height="41"
                fill={i % 2 === 0 ? "var(--pitch-a)" : "var(--pitch-b)"}
              />
            ))}

            {/* Pitch Outer Boundary Line */}
            <rect
              x="12"
              y="12"
              width="276"
              height="386"
              stroke="var(--pitch-line)"
              strokeWidth="2.5"
            />

            {/* Halfway Line */}
            <line
              x1="12"
              y1="205"
              x2="288"
              y2="205"
              stroke="var(--pitch-line)"
              strokeWidth="2"
            />

            {/* Center Circle & Spot */}
            <circle
              cx="150"
              cy="205"
              r="34"
              stroke="var(--pitch-line)"
              strokeWidth="2"
            />
            <circle cx="150" cy="205" r="2.5" fill="var(--pitch-line)" />

            {/* TOP (Opponent) Penalty Area (16.5m) */}
            <rect
              x="62"
              y="12"
              width="176"
              height="60"
              stroke="var(--pitch-line)"
              strokeWidth="2"
            />

            {/* TOP 6-yard Box */}
            <rect
              x="102"
              y="12"
              width="96"
              height="22"
              stroke="var(--pitch-line)"
              strokeWidth="1.8"
            />

            {/* TOP Penalty Spot & Arc */}
            <circle cx="150" cy="46" r="2" fill="var(--pitch-line)" />
            <path
              d="M 124 72 A 28 28 0 0 0 176 72"
              stroke="var(--pitch-line)"
              strokeWidth="1.8"
              fill="none"
            />

            {/* BOTTOM (Home) Penalty Area (16.5m) */}
            <rect
              x="62"
              y="338"
              width="176"
              height="60"
              stroke="var(--pitch-line)"
              strokeWidth="2"
            />

            {/* BOTTOM 6-yard Box */}
            <rect
              x="102"
              y="376"
              width="96"
              height="22"
              stroke="var(--pitch-line)"
              strokeWidth="1.8"
            />

            {/* BOTTOM Penalty Spot & Arc */}
            <circle cx="150" cy="364" r="2" fill="var(--pitch-line)" />
            <path
              d="M 124 338 A 28 28 0 0 1 176 338"
              stroke="var(--pitch-line)"
              strokeWidth="1.8"
              fill="none"
            />

            {/* Corner Arcs */}
            <path d="M 12 24 A 12 12 0 0 0 24 12" stroke="var(--pitch-line)" strokeWidth="1.8" fill="none" />
            <path d="M 288 24 A 12 12 0 0 1 276 12" stroke="var(--pitch-line)" strokeWidth="1.8" fill="none" />
            <path d="M 12 386 A 12 12 0 0 1 24 398" stroke="var(--pitch-line)" strokeWidth="1.8" fill="none" />
            <path d="M 288 386 A 12 12 0 0 0 276 398" stroke="var(--pitch-line)" strokeWidth="1.8" fill="none" />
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

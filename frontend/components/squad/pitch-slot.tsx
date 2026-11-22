"use client";

import React, { useState } from "react";
import { FormationSlot } from "@/lib/formations";
import { PlayerRosterItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Plus, User, AlertCircle } from "lucide-react";

interface PitchSlotProps {
  slot: FormationSlot;
  assignedPlayer?: PlayerRosterItem;
  isSelected?: boolean;
  onClick: () => void;
  onDropPlayer: (slotId: string, player: PlayerRosterItem) => void;
  onSwapSlots: (sourceSlotId: string, targetSlotId: string) => void;
  onSlotDragStart: (slotId: string) => void;
}

export function PitchSlot({
  slot,
  assignedPlayer,
  isSelected,
  onClick,
  onDropPlayer,
  onSwapSlots,
  onSlotDragStart,
}: PitchSlotProps) {
  const [isOver, setIsOver] = useState(false);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    if (!isOver) setIsOver(true);
  };

  const handleDragLeave = () => {
    setIsOver(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsOver(false);

    try {
      const dataStr = e.dataTransfer.getData("application/json");
      if (!dataStr) return;
      const data = JSON.parse(dataStr);

      if (data.type === "roster_player") {
        onDropPlayer(slot.id, data.player);
      } else if (data.type === "pitch_slot" && data.sourceSlotId !== slot.id) {
        onSwapSlots(data.sourceSlotId, slot.id);
      }
    } catch {
      // ignore parse error
    }
  };

  const handleDragStart = (e: React.DragEvent) => {
    if (!assignedPlayer) return;
    onSlotDragStart(slot.id);
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({
        type: "pitch_slot",
        sourceSlotId: slot.id,
        player: assignedPlayer,
      })
    );
  };

  return (
    <div
      style={{
        left: `${slot.x}%`,
        top: `${slot.y}%`,
      }}
      className="absolute -translate-x-1/2 -translate-y-1/2 select-none z-10"
    >
      <div
        draggable={!!assignedPlayer}
        onDragStart={handleDragStart}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={onClick}
        className={cn(
          "group flex flex-col items-center cursor-pointer transition-all duration-200",
          "hover:scale-110 active:scale-95 focus:outline-none"
        )}
      >
        {assignedPlayer ? (
          /* ASSIGNED PLAYER TOKEN */
          <div className="flex flex-col items-center">
            {/* Jersey Disc */}
            <div
              className={cn(
                "relative w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 flex items-center justify-center font-black text-sm shadow-lg transition-all",
                "bg-gradient-to-b from-surface via-surface-2 to-surface",
                isSelected
                  ? "border-primary ring-4 ring-primary/40 scale-105"
                  : isOver
                  ? "border-accent ring-4 ring-accent/50 scale-110"
                  : "border-white/80 hover:border-primary"
              )}
            >
              {/* Number */}
              <span className="font-mono text-foreground font-bold text-sm tracking-tight drop-shadow-sm">
                {assignedPlayer.number}
              </span>

              {/* Position badge tab */}
              <span className="absolute -top-1.5 -right-1 px-1 py-0.2 rounded text-[9px] font-mono font-bold bg-primary text-slate-950 uppercase shadow-xs">
                {slot.label}
              </span>

              {/* Struggle indicator dot if reports exist */}
              {assignedPlayer.reportCount > 0 && (
                <span
                  title={`${assignedPlayer.reportCount} struggle reports`}
                  className="absolute -bottom-1 -left-1 w-3.5 h-3.5 rounded-full bg-warn text-slate-950 text-[8px] font-bold flex items-center justify-center shadow-xs"
                >
                  !
                </span>
              )}
            </div>

            {/* Player Name Pill */}
            <div
              className={cn(
                "mt-1 px-2 py-0.5 rounded-md text-[10px] font-medium text-center truncate max-w-[76px] sm:max-w-[84px] shadow-sm backdrop-blur-md transition-colors",
                isSelected
                  ? "bg-primary text-slate-950 font-bold"
                  : "bg-black/75 text-white/95 border border-white/20 group-hover:bg-black/90 group-hover:border-primary/60"
              )}
            >
              {assignedPlayer.name.split(" ")[0]}
            </div>
          </div>
        ) : (
          /* EMPTY SLOT TARGET */
          <div className="flex flex-col items-center">
            <div
              className={cn(
                "w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 border-dashed flex flex-col items-center justify-center transition-all",
                isOver
                  ? "border-accent bg-accent/30 scale-115 ring-2 ring-accent"
                  : isSelected
                  ? "border-primary bg-primary/20 scale-105"
                  : "border-white/60 bg-black/35 hover:border-primary hover:bg-black/50"
              )}
            >
              <Plus className="w-3.5 h-3.5 text-white/70" />
            </div>

            {/* Slot Role Label */}
            <span className="mt-1 px-1.5 py-0.5 rounded text-[9px] font-mono font-bold bg-black/60 text-white/80 border border-white/10 uppercase">
              {slot.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

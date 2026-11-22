"use client";

import React, { useState } from "react";
import { FormationSlot } from "@/lib/formations";
import { PlayerRosterItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { Plus } from "lucide-react";

interface PitchSlotProps {
  slot: FormationSlot;
  assignedPlayer?: PlayerRosterItem;
  isSelected?: boolean;
  onClick: () => void;
  onDropPlayer: (slotId: string, player: PlayerRosterItem) => void;
  onSwapSlots: (sourceSlotId: string, targetSlotId: string) => void;
  onSlotDragStart: (slotId: string) => void;
}

function getPosGroup(label: string): "gk" | "def" | "mid" | "fwd" {
  const l = label.toUpperCase();
  if (l.includes("GK")) return "gk";
  if (["CB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => l.includes(k))) return "def";
  if (["CM", "DM", "AM", "LM", "RM"].some((k) => l.includes(k))) return "mid";
  return "fwd";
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
  const posGroup = getPosGroup(slot.label);

  const posColorMap = {
    gk: {
      ring: "border-amber-400 text-amber-200 shadow-[0_0_16px_rgba(245,158,11,0.35)]",
      badge: "bg-amber-400 text-slate-950",
    },
    def: {
      ring: "border-sky-400 text-sky-200 shadow-[0_0_16px_rgba(56,189,248,0.35)]",
      badge: "bg-sky-400 text-slate-950",
    },
    mid: {
      ring: "border-emerald-400 text-emerald-200 shadow-[0_0_16px_rgba(16,185,129,0.35)]",
      badge: "bg-emerald-400 text-slate-950",
    },
    fwd: {
      ring: "border-rose-400 text-rose-200 shadow-[0_0_16px_rgba(251,113,133,0.35)]",
      badge: "bg-rose-400 text-slate-950",
    },
  }[posGroup];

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
          "group flex flex-col items-center cursor-pointer transition-all duration-200 ease-out",
          "hover:-translate-y-1 hover:scale-110 active:scale-95 focus:outline-none"
        )}
      >
        {assignedPlayer ? (
          /* ASSIGNED PLAYER TOKEN */
          <div className="flex flex-col items-center">
            {/* Jersey Disc with Position Ring & Metallic Glow */}
            <div
              className={cn(
                "relative w-11 h-11 sm:w-12 sm:h-12 rounded-full border-2 flex items-center justify-center font-black text-sm shadow-xl transition-all duration-200",
                "bg-gradient-to-b from-slate-900 via-slate-950 to-slate-900 backdrop-blur-md",
                posColorMap.ring,
                isSelected
                  ? "border-primary ring-4 ring-primary/50 scale-105"
                  : isOver
                  ? "border-accent ring-4 ring-accent/60 scale-110"
                  : "group-hover:ring-2 group-hover:ring-white/40"
              )}
            >
              {/* Inner metallic highlight edge */}
              <div className="absolute inset-0 rounded-full border border-white/20 pointer-events-none" />

              {/* Number */}
              <span className="font-mono text-white font-extrabold text-sm tracking-tight drop-shadow-md">
                {assignedPlayer.number}
              </span>

              {/* Position badge tab */}
              <span
                className={cn(
                  "absolute -top-1.5 -right-1 px-1.5 py-0.2 rounded text-[9px] font-mono font-black uppercase shadow-md border border-black/30",
                  posColorMap.badge
                )}
              >
                {slot.label}
              </span>

              {/* Struggle indicator dot if reports exist */}
              {assignedPlayer.reportCount > 0 && (
                <span
                  title={`${assignedPlayer.reportCount} struggle reports`}
                  className="absolute -bottom-1 -left-1 w-4 h-4 rounded-full bg-warn text-slate-950 text-[9px] font-black flex items-center justify-center shadow-md border border-black/30"
                >
                  !
                </span>
              )}
            </div>

            {/* Player Name Pill */}
            <div
              className={cn(
                "mt-1 px-2 py-0.5 rounded-lg text-[10px] font-bold text-center truncate max-w-[80px] sm:max-w-[90px] shadow-lg backdrop-blur-md transition-all border",
                isSelected
                  ? "bg-primary text-slate-950 border-primary"
                  : "bg-slate-950/90 text-white/95 border-white/25 group-hover:bg-slate-900 group-hover:border-emerald-400 group-hover:text-emerald-300"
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
                "w-10 h-10 sm:w-11 sm:h-11 rounded-full border-2 border-dashed flex flex-col items-center justify-center transition-all duration-200",
                isOver
                  ? "border-accent bg-accent/30 scale-115 ring-2 ring-accent shadow-[0_0_16px_rgba(59,130,246,0.5)]"
                  : isSelected
                  ? "border-primary bg-primary/25 scale-105 shadow-[0_0_16px_rgba(16,185,129,0.5)]"
                  : "border-white/50 bg-black/45 hover:border-emerald-400 hover:bg-black/60 shadow-md"
              )}
            >
              <Plus className="w-4 h-4 text-white/80 group-hover:text-emerald-300" />
            </div>

            {/* Slot Role Label */}
            <span className="mt-1 px-2 py-0.5 rounded text-[9px] font-mono font-bold bg-black/80 text-white/90 border border-white/20 uppercase shadow-xs">
              {slot.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}

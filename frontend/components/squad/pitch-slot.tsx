"use client";

import React, { useState, memo } from "react";
import { FormationSlot } from "@/lib/formations";
import { PlayerRosterItem } from "@/lib/api";
import { cn } from "@/lib/utils";
import { TOKEN_SIZE_STYLE, toDisplayCoords } from "@/components/pitch-utils";
import { getPlayerInitials, getAvatarColorClass } from "@/lib/neutral-squad";
import { getSlotFitFeedback, overallRating, toEnginePlayer } from "@/lib/engine";
import { Plus } from "lucide-react";

interface PitchSlotProps {
  slot: FormationSlot;
  assignedPlayer?: PlayerRosterItem;
  draggedPlayer?: PlayerRosterItem | null;
  isSelected?: boolean;
  isPortrait?: boolean;
  onClick: () => void;
  onDropPlayer: (slotId: string, player: PlayerRosterItem) => void;
  onSwapSlots: (sourceSlotId: string, targetSlotId: string) => void;
  onSlotDragStart: (slotId: string) => void;
  onSlotDragEnd?: () => void;
  onAssignArmband?: (playerId: string, role: "captain" | "vice_captain") => void;
}

function getPosGroup(label: string): "gk" | "def" | "mid" | "fwd" {
  const l = label.toUpperCase();
  if (l.includes("GK")) return "gk";
  if (["CB", "LB", "RB", "WB", "LWB", "RWB"].some((k) => l.includes(k))) return "def";
  if (["CM", "DM", "AM", "LM", "RM"].some((k) => l.includes(k))) return "mid";
  return "fwd";
}

export const PitchSlot = memo(function PitchSlot({
  slot,
  assignedPlayer,
  draggedPlayer,
  isSelected,
  isPortrait,
  onClick,
  onDropPlayer,
  onSwapSlots,
  onSlotDragStart,
  onSlotDragEnd,
  onAssignArmband,
}: PitchSlotProps) {
  const [isOver, setIsOver] = useState(false);
  const posGroup = getPosGroup(slot.label);

  const posColorMap = {
    gk: {
      ring: "border-amber-400 text-amber-200 shadow-[0_0_20px_rgba(245,158,11,0.45)]",
      badge: "bg-amber-400 text-slate-950",
    },
    def: {
      ring: "border-sky-400 text-sky-200 shadow-[0_0_20px_rgba(56,189,248,0.45)]",
      badge: "bg-sky-400 text-slate-950",
    },
    mid: {
      ring: "border-emerald-400 text-emerald-200 shadow-[0_0_20px_rgba(16,185,129,0.45)]",
      badge: "bg-emerald-400 text-slate-950",
    },
    fwd: {
      ring: "border-rose-400 text-rose-200 shadow-[0_0_20px_rgba(251,113,133,0.45)]",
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

      if (data.type === "armband" && assignedPlayer) {
        onAssignArmband?.(assignedPlayer.id, data.role);
      } else if (data.type === "roster_player") {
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

  const clampedX = Math.max(5, Math.min(95, slot.x));
  const clampedY = Math.max(5, Math.min(95, slot.y));
  const displayPos = toDisplayCoords(clampedX, clampedY, !!isPortrait);

  const dragFit = isOver && draggedPlayer ? getSlotFitFeedback(draggedPlayer, slot.label) : null;

  return (
    <div
      style={{
        left: `${displayPos.x}%`,
        top: `${displayPos.y}%`,
      }}
      data-testid={`pitch-slot-${slot.id}`}
      className="absolute -translate-x-1/2 -translate-y-1/2 select-none z-10"
    >
      {dragFit && (
        <div
          data-testid={`fit-feedback-${slot.id}`}
          className={cn(
            "absolute -top-7 left-1/2 -translate-x-1/2 z-40 px-2 py-0.5 rounded-full text-[10px] font-mono font-black whitespace-nowrap shadow-xl border pointer-events-none",
            dragFit.status === "out_of_position"
              ? "bg-amber-500 text-slate-950 border-amber-200"
              : "bg-emerald-500 text-slate-950 border-emerald-200"
          )}
        >
          {dragFit.label}
        </div>
      )}
      <div
        draggable={!!assignedPlayer}
        onDragStart={handleDragStart}
        onDragEnd={() => onSlotDragEnd?.()}
        onDragEnter={(e) => {
          e.preventDefault();
          setIsOver(true);
        }}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        onClick={onClick}
        className={cn(
          "group min-w-[44px] min-h-[44px] flex flex-col items-center justify-center cursor-pointer transition-all duration-200 ease-out",
          "hover:-translate-y-1.5 hover:scale-110 active:scale-95 focus:outline-none"
        )}
      >
        {assignedPlayer ? (
          /* ASSIGNED PLAYER TOKEN */
          <div className="flex flex-col items-center">
            {/* Jersey Disc or Photo with Position Ring & Captain/VC Glow */}
            <div className="relative">
              <div
                style={TOKEN_SIZE_STYLE}
                className={cn(
                  "relative rounded-full border-2 flex items-center justify-center font-black shadow-2xl transition-all duration-200 overflow-hidden",
                  getAvatarColorClass(assignedPlayer.name || assignedPlayer.id),
                  assignedPlayer.leadershipRole === "captain"
                    ? "border-amber-300 ring-4 ring-amber-400/90 shadow-[0_0_22px_rgba(251,191,36,0.75)]"
                    : assignedPlayer.leadershipRole === "vice_captain"
                      ? "border-white ring-4 ring-slate-200/90 shadow-[0_0_20px_rgba(226,232,240,0.7)]"
                      : posColorMap.ring,
                  isSelected
                    ? "border-primary ring-4 ring-primary/60 scale-105"
                    : isOver
                      ? "border-accent ring-4 ring-accent/70 scale-110"
                      : "group-hover:ring-2 group-hover:ring-white/50"
                )}
              >
                {assignedPlayer.avatarUrl ? (
                  <img
                    src={assignedPlayer.avatarUrl}
                    alt={assignedPlayer.name}
                    className="w-full h-full object-cover object-top"
                  />
                ) : (
                  <div className="flex flex-col items-center justify-center select-none pointer-events-none">
                    <span className="font-mono text-white font-black text-sm sm:text-base tracking-tight drop-shadow-md">
                      {getPlayerInitials(assignedPlayer.name)}
                    </span>
                  </div>
                )}
              </div>

              {/* Crisp, bold, high-contrast Jersey Number Badge */}
              <span className="absolute -bottom-1 -right-1 z-20 px-1.5 py-0.5 rounded-md text-[10px] sm:text-[11px] font-mono font-black bg-slate-950 text-amber-300 border border-amber-400/85 shadow-[0_2px_6px_rgba(0,0,0,0.95)] leading-none">
                #{assignedPlayer.number}
              </span>

              {/* Overall Rating Badge */}
              <span
                data-testid={`token-ovr-${assignedPlayer.id}`}
                className="absolute -bottom-1 -left-1 z-20 px-1.5 py-0.5 rounded-md text-[10px] font-mono font-black bg-emerald-500 text-slate-950 border border-emerald-200 shadow-[0_2px_6px_rgba(0,0,0,0.95)] leading-none"
              >
                {overallRating(toEnginePlayer(assignedPlayer).value, slot.label).value}
              </span>

              {/* Position badge tab (top-left) */}
              <span
                className={cn(
                  "absolute -top-1.5 -left-1 px-1.5 py-0.5 rounded text-[10px] sm:text-xs font-mono font-black uppercase shadow-lg border border-black/40 z-10",
                  posColorMap.badge
                )}
              >
                {slot.label}
              </span>

              {/* 22px Circular Captain (C) / Vice-Captain (VC) Badge on top-right with glow */}
              {assignedPlayer.leadershipRole === "captain" && (
                <span
                  title="Team Captain (C)"
                  className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full flex items-center justify-center text-[10px] font-mono font-black bg-gradient-to-br from-amber-300 via-amber-400 to-yellow-500 text-slate-950 shadow-[0_0_14px_rgba(251,191,36,0.95)] border border-amber-200 ring-2 ring-slate-950 z-20"
                >
                  C
                </span>
              )}
              {assignedPlayer.leadershipRole === "vice_captain" && (
                <span
                  title="Vice-Captain (VC)"
                  className="absolute -top-1.5 -right-1.5 w-[22px] h-[22px] rounded-full flex items-center justify-center text-[9px] font-mono font-black bg-gradient-to-br from-white via-slate-100 to-slate-300 text-slate-950 shadow-[0_0_14px_rgba(255,255,255,0.9)] border border-white ring-2 ring-slate-950 z-20"
                >
                  VC
                </span>
              )}

              {/* Struggle indicator dot if reports exist */}
              {assignedPlayer.reportCount > 0 && (
                <span
                  title={`${assignedPlayer.reportCount} struggle reports`}
                  className="absolute -bottom-1 -left-1 w-5 h-5 rounded-full bg-warn text-slate-950 text-[10px] font-black flex items-center justify-center shadow-lg border border-black/40 animate-pulse z-10"
                >
                  !
                </span>
              )}
            </div>

            {/* Player Name Pill */}
            <div
              className={cn(
                "mt-1.5 px-2.5 py-0.5 rounded-lg text-xs sm:text-sm font-bold text-center truncate max-w-[90px] sm:max-w-[120px] shadow-xl backdrop-blur-md transition-all border",
                isSelected ? "block" : "hidden sm:block",
                isSelected
                  ? "bg-primary text-slate-950 border-primary"
                  : "bg-slate-950/90 text-white/95 border-white/25 group-hover:bg-slate-900 group-hover:border-emerald-400 group-hover:text-emerald-300"
              )}
            >
              {(assignedPlayer.name ? assignedPlayer.name.split(" ")[0] : "?")}
            </div>
          </div>
        ) : (
          /* EMPTY SLOT TARGET - Direct click-to-add */
          <div className="flex flex-col items-center">
            <div
              style={TOKEN_SIZE_STYLE}
              className={cn(
                "rounded-full border-2 border-dashed flex flex-col items-center justify-center transition-all duration-200",
                isOver
                  ? "border-accent bg-accent/40 scale-115 ring-4 ring-accent/60 shadow-[0_0_24px_rgba(59,130,246,0.6)]"
                  : isSelected
                    ? "border-primary bg-primary/35 scale-105 shadow-[0_0_24px_rgba(16,185,129,0.6)]"
                    : "border-white/60 bg-black/55 hover:border-emerald-400 hover:bg-black/75 shadow-xl hover:shadow-[0_0_20px_rgba(16,185,129,0.4)]"
              )}
              title={`Click to assign player to ${slot.label}`}
            >
              <Plus className="w-5 h-5 sm:w-6 sm:h-6 text-white group-hover:text-emerald-300 transition-colors" />
            </div>

            {/* Slot Role Label */}
            <span className="mt-1.5 px-2.5 py-0.5 rounded-md text-[10px] sm:text-xs font-mono font-black bg-black/85 text-white/95 border border-white/25 uppercase shadow-md group-hover:border-emerald-400">
              {slot.label}
            </span>
          </div>
        )}
      </div>
    </div>
  );
});

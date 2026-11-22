"use client";

import React, { useEffect, useState } from "react";
import { PlayerRosterItem } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { X, RotateCw, Shield, Footprints, AlertTriangle, Sparkles } from "lucide-react";
import { cn } from "@/lib/utils";

interface Player3DCardProps {
  player: PlayerRosterItem;
  slotLabel?: string;
  isOpen: boolean;
  onClose: () => void;
  onRemoveFromPitch?: () => void;
}

// Deterministic helper for tactical attributes if not specified in graph
function getPlayerTacticalMeta(player: PlayerRosterItem) {
  const feet: ("Right" | "Left" | "Both")[] = ["Right", "Left", "Both"];
  const foot = player.preferredFoot || feet[player.number % 3];

  const posStrengths: Record<string, string[]> = {
    GK: ["Shot stopping", "Reflexes", "Box command"],
    CB: ["Aerial duels", "Tackling", "Passing from back"],
    RB: ["Recovery pace", "Overlapping", "Crossing"],
    LB: ["1v1 defending", "Stamina", "Line hugging"],
    DM: ["Scanning", "Interceptions", "Short triangles"],
    CM: ["Ball retention", "Progressive carries", "Vision"],
    AM: ["Final ball", "Pocket movements", "Long shots"],
    RW: ["Dribbling", "Acceleration", "Cut-backs"],
    LW: ["Inverted runs", "Weak foot", "Pressing"],
    ST: ["Clinical finishing", "Hold-up play", "Blindside runs"],
  };

  const posWeaknesses: Record<string, string[]> = {
    GK: ["Distribution under press", "Punching clearances"],
    CB: ["Turn speed against dribblers", "Isolated in wide areas"],
    RB: ["Tucked-in marking", "Tracking back late"],
    LB: ["Aerial coverage back post", "Loose second balls"],
    DM: ["Receiving with back to goal", "High fouls under trap"],
    CM: ["Fatigue in transition", "Late defensive drop"],
    AM: ["Physical duels", "Tracking defensive runners"],
    RW: ["Becomes isolated wide", "Low defensive work rate"],
    LW: ["Lack of passing outlets", "Traffic when cutting inside"],
    ST: ["Starved of service", "Pressing stamina"],
  };

  const key = Object.keys(posStrengths).find((k) => player.position.toUpperCase().includes(k)) || "CM";
  return {
    foot,
    strengths: player.strengths || posStrengths[key] || ["Work rate", "Discipline"],
    weaknesses: player.weaknesses || posWeaknesses[key] || ["High pressure turnovers"],
  };
}

export function Player3DCard({ player, slotLabel, isOpen, onClose, onRemoveFromPitch }: Player3DCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const meta = getPlayerTacticalMeta(player);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div className="fixed inset-0 bg-black/60 backdrop-blur-sm" onClick={onClose} aria-hidden="true" />

      {/* 3D Perspective Card Container */}
      <div
        className="relative z-10 w-full max-w-[340px]"
        style={{ perspective: "1000px" }}
        role="dialog"
        aria-modal="true"
        aria-label={`${player.name} Player Details`}
      >
        <div
          className={cn(
            "relative w-full transition-transform duration-500 rounded-2xl",
            "[transform-style:preserve-3d]",
            isFlipped && "[transform:rotateY(180deg)]"
          )}
        >
          {/* FRONT FACE */}
          <div
            className={cn(
              "w-full rounded-2xl border border-border bg-surface text-foreground shadow-2xl p-5 card-metallic card-band-top",
              "[backface-visibility:hidden]"
            )}
          >
            {/* Top controls */}
            <div className="flex items-center justify-between pb-3 border-b border-border/70">
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] font-mono text-muted uppercase tracking-wider">TACTICAL BADGE</span>
                {slotLabel && <Badge variant="primary">{slotLabel}</Badge>}
              </div>
              <button
                onClick={onClose}
                className="p-1 rounded-lg text-muted hover:text-foreground hover:bg-surface-2 transition-colors min-h-[32px] min-w-[32px] flex items-center justify-center"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {/* Main Profile Info */}
            <div className="py-4 flex items-center gap-4">
              <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-primary/20 via-surface-2 to-accent/20 border border-border flex items-center justify-center text-foreground font-black text-2xl shadow-inner shrink-0 relative overflow-hidden">
                <span className="font-mono">{player.number}</span>
                <div className="absolute bottom-0 inset-x-0 h-1 bg-primary" />
              </div>

              <div className="flex-1 min-w-0">
                <h3 className="text-base font-bold text-foreground truncate">{player.name}</h3>
                <div className="flex items-center gap-1.5 mt-1">
                  <Badge variant="outline">{player.position}</Badge>
                  {player.role ? (
                    <Badge variant="primary">{player.role}</Badge>
                  ) : (
                    <Badge variant="default">Teammate</Badge>
                  )}
                </div>
              </div>
            </div>

            {/* Quick Metrics */}
            <div className="grid grid-cols-2 gap-2 py-3 border-y border-border/60 text-xs">
              <div className="p-2 rounded-lg bg-surface-2/60">
                <span className="text-[10px] text-muted block uppercase font-mono">Preferred Foot</span>
                <span className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                  <Footprints className="w-3.5 h-3.5 text-primary" />
                  {meta.foot}
                </span>
              </div>
              <div className="p-2 rounded-lg bg-surface-2/60">
                <span className="text-[10px] text-muted block uppercase font-mono">Struggle Reports</span>
                <span className="font-semibold text-foreground flex items-center gap-1 mt-0.5">
                  <AlertTriangle className={cn("w-3.5 h-3.5", player.reportCount > 0 ? "text-warn" : "text-good")} />
                  {player.reportCount} {player.reportCount === 1 ? "report" : "reports"}
                </span>
              </div>
            </div>

            {/* Footer action buttons */}
            <div className="pt-4 flex items-center gap-2">
              <Button
                variant="primary"
                size="sm"
                onClick={() => setIsFlipped(true)}
                className="flex-1 gap-1.5 text-xs"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Flip Tactical Details</span>
              </Button>
              {onRemoveFromPitch && (
                <Button
                  variant="danger"
                  size="sm"
                  onClick={() => {
                    onRemoveFromPitch();
                    onClose();
                  }}
                  className="text-xs shrink-0"
                  title="Remove from pitch to bench"
                >
                  Bench
                </Button>
              )}
            </div>
          </div>

          {/* BACK FACE (Flipped 180deg) */}
          <div
            className={cn(
              "absolute inset-0 w-full h-full rounded-2xl border border-primary/40 bg-surface-2 text-foreground shadow-2xl p-5 card-metallic",
              "[backface-visibility:hidden] [transform:rotateY(180deg)] flex flex-col justify-between"
            )}
          >
            <div>
              {/* Back Header */}
              <div className="flex items-center justify-between pb-2 border-b border-border/80">
                <span className="text-[11px] font-mono text-primary font-bold uppercase tracking-wider">
                  TACTICAL DOSSIER
                </span>
                <button
                  onClick={() => setIsFlipped(false)}
                  className="p-1 rounded-lg text-muted hover:text-foreground hover:bg-surface transition-colors"
                  aria-label="Flip back"
                >
                  <RotateCw className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Strengths */}
              <div className="mt-3 space-y-1">
                <span className="text-[10px] font-mono uppercase text-muted block flex items-center gap-1">
                  <Sparkles className="w-3 h-3 text-good" />
                  Tactical Strengths
                </span>
                <div className="flex flex-wrap gap-1">
                  {meta.strengths.map((str, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded text-[11px] bg-good/15 text-good border border-good/30 font-medium"
                    >
                      {str}
                    </span>
                  ))}
                </div>
              </div>

              {/* Weaknesses */}
              <div className="mt-3 space-y-1">
                <span className="text-[10px] font-mono uppercase text-muted block flex items-center gap-1">
                  <AlertTriangle className="w-3 h-3 text-bad" />
                  Reported Weaknesses
                </span>
                <div className="flex flex-wrap gap-1">
                  {meta.weaknesses.map((w, i) => (
                    <span
                      key={i}
                      className="px-2 py-0.5 rounded text-[11px] bg-bad/15 text-bad border border-bad/30 font-medium"
                    >
                      {w}
                    </span>
                  ))}
                </div>
              </div>

              {/* Relate Graph Connection note */}
              <div className="mt-3 p-2.5 rounded-lg bg-surface border border-border text-[11px] text-muted">
                <span className="font-semibold text-foreground">Relate Graph node:</span>{" "}
                Connected to {player.reportCount} struggle reports. Submissions feed team build-up patterns dynamically.
              </div>
            </div>

            {/* Back Footer */}
            <div className="pt-2 flex items-center justify-between border-t border-border/60 text-[10px] font-mono text-muted">
              <span>ID: {player.id}</span>
              <button
                onClick={() => setIsFlipped(false)}
                className="text-primary hover:underline font-bold"
              >
                Flip Front &rarr;
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

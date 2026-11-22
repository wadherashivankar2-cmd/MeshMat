"use client";

import React, { useEffect, useState } from "react";
import { PlayerRosterItem, api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { X, RotateCw, Footprints, Edit3, Check, Save, ArrowLeft, Shield } from "lucide-react";
import { cn } from "@/lib/utils";

export interface Player3DCardProps {
  player: PlayerRosterItem;
  slotLabel?: string;
  isOpen: boolean;
  onClose: () => void;
  onRemoveFromPitch?: () => void;
  onUpdatePlayer?: (updatedPlayer: PlayerRosterItem) => void;
}

const ALL_POSITIONS = ["GK", "CB", "LB", "RB", "LWB", "RWB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "ST"];

export function getDefaultSecondaryPositions(position: string): string[] {
  const p = (position || "").toUpperCase();
  if (p.includes("GK")) return [];
  if (p === "CB") return ["RB", "DM"];
  if (p === "LB") return ["LWB", "LM"];
  if (p === "RB") return ["RWB", "RM"];
  if (p === "LWB") return ["LB", "LM"];
  if (p === "RWB") return ["RB", "RM"];
  if (p === "DM" || p === "CDM") return ["CM", "CB"];
  if (p === "CM") return ["DM", "AM"];
  if (p === "AM" || p === "CAM") return ["CM", "LW", "RW"];
  if (p === "LM") return ["LW", "LB"];
  if (p === "RM") return ["RW", "RB"];
  if (p === "LW") return ["LM", "RW", "ST"];
  if (p === "RW") return ["RM", "LW", "ST"];
  if (p === "ST" || p === "CF") return ["LW", "RW", "AM"];
  return ["CM"];
}

function getPlayerTacticalMeta(player: PlayerRosterItem) {
  const feet: ("Right" | "Left" | "Both")[] = ["Right", "Left", "Both"];
  const foot = player.preferredFoot || feet[player.number % 3];

  const posStrengths: Record<string, string[]> = {
    GK: ["Reflex shot stopping", "Command of area", "Aerial claims"],
    CB: ["Dominant aerial duels", "Last-ditch tackling", "Distribution from back"],
    RB: ["Recovery sprint speed", "Overlapping width", "Defensive tracking"],
    LB: ["1v1 wide defending", "Stamina on touchline", "Accurate low crosses"],
    DM: ["Field scanning", "Passing lane disruption", "Short link triangles"],
    CM: ["Press resistance", "Progressive carries", "Tempo control"],
    AM: ["Key final third pass", "Pocket movements", "Long-range finishing"],
    RW: ["Explosive acceleration", "Direct dribbling", "Cut-back delivery"],
    LW: ["Inverted channel runs", "Weak-foot shooting", "High press trigger"],
    ST: ["Clinical box finishing", "Hold-up link play", "Near-post darting runs"],
  };

  const posFocus: Record<string, string[]> = {
    GK: ["Quick distribution under counter-press", "Footwork on back passes"],
    CB: ["Body orientation vs quick turners", "Covering space in behind"],
    RB: ["Defensive tuck-in discipline", "Early aerial awareness"],
    LB: ["Back post blindside tracking", "Second-ball reactions"],
    DM: ["Receiving under back-to-goal pressure", "Foul prevention in transition"],
    CM: ["Recovery transition sprint", "Guarding central pockets"],
    AM: ["Physical defensive duels", "Tracking deep midfield runners"],
    RW: ["Defensive recovery work rate", "Avoiding wide isolation"],
    LW: ["Off-ball release timing", "Avoiding traffic in central channel"],
    ST: ["Pressing coordination with midfield", "Run variation against low blocks"],
  };

  const key = Object.keys(posStrengths).find((k) => (player.position || "").toUpperCase().includes(k)) || "CM";
  return {
    foot,
    strengths: player.strengths || posStrengths[key] || ["Positional discipline", "Work rate", "Tactical IQ"],
    focus: player.weaknesses || posFocus[key] || ["Compactness under press", "Transition reaction"],
  };
}

export function Player3DCard({
  player,
  slotLabel,
  isOpen,
  onClose,
  onRemoveFromPitch,
  onUpdatePlayer,
}: Player3DCardProps) {
  const [isFlipped, setIsFlipped] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState(player.name);
  const [editNumber, setEditNumber] = useState(player.number);
  const [editPosition, setEditPosition] = useState(player.position);
  const [editFoot, setEditFoot] = useState<"Right" | "Left" | "Both">(player.preferredFoot || "Right");
  const [editCanAlsoPlay, setEditCanAlsoPlay] = useState<string[]>(
    player.canAlsoPlay && player.canAlsoPlay.length > 0
      ? player.canAlsoPlay
      : getDefaultSecondaryPositions(player.position)
  );
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);

  // Sync state if player prop changes
  useEffect(() => {
    setEditName(player.name);
    setEditNumber(player.number);
    setEditPosition(player.position);
    setEditFoot(player.preferredFoot || "Right");
    setEditCanAlsoPlay(
      player.canAlsoPlay && player.canAlsoPlay.length > 0
        ? player.canAlsoPlay
        : getDefaultSecondaryPositions(player.position)
    );
    setIsEditing(false);
    setIsFlipped(false);
  }, [player]);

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

  const meta = getPlayerTacticalMeta(player);
  const canAlsoPlayList =
    player.canAlsoPlay && player.canAlsoPlay.length > 0
      ? player.canAlsoPlay
      : getDefaultSecondaryPositions(player.position);

  const toggleSecondaryPosition = (pos: string) => {
    setEditCanAlsoPlay((prev) =>
      prev.includes(pos) ? prev.filter((p) => p !== pos) : [...prev, pos]
    );
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    const updated: PlayerRosterItem = {
      ...player,
      name: editName.trim() || player.name,
      number: Number(editNumber) || player.number,
      position: editPosition.trim().toUpperCase() || player.position,
      preferredFoot: editFoot,
      canAlsoPlay: editCanAlsoPlay,
    };

    try {
      await api.updatePlayer(player.id, {
        name: updated.name,
        number: updated.number,
        position: updated.position,
        preferredFoot: updated.preferredFoot,
        canAlsoPlay: updated.canAlsoPlay,
      });
    } catch {
      // Local state update proceeds even if offline or demo
    }

    if (onUpdatePlayer) {
      onUpdatePlayer(updated);
    }
    setSaving(false);
    setSaveSuccess(true);
    setTimeout(() => {
      setSaveSuccess(false);
      setIsEditing(false);
    }, 400);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Dimmed backdrop */}
      <div
        className="fixed inset-0 bg-black/75 backdrop-blur-md transition-opacity"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 3D Perspective Card Container with Luxurious Golden Rim Glow on Hover */}
      <div
        className="relative z-10 w-full max-w-[460px]"
        style={{ perspective: "1200px" }}
        role="dialog"
        aria-modal="true"
        aria-label={`${player.name} Tactical Card`}
      >
        <div
          className={cn(
            "relative w-full transition-transform duration-500 rounded-3xl",
            "[transform-style:preserve-3d]",
            isFlipped && "[transform:rotateY(180deg)]"
          )}
        >
          {/* ==================== FRONT FACE ==================== */}
          <div
            className={cn(
              "w-full rounded-3xl border-2 border-white/20 bg-slate-950/95 text-foreground shadow-[0_25px_60px_rgba(0,0,0,0.85)] p-6 sm:p-7 backdrop-blur-2xl transition-all duration-300",
              "hover:border-amber-400/80 hover:shadow-[0_0_32px_rgba(251,191,36,0.28)]",
              "[backface-visibility:hidden]"
            )}
          >
            {/* Top Bar Controls */}
            <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-[11px] font-mono uppercase tracking-widest text-amber-400 font-bold flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  Tactical Badge
                </span>
                {slotLabel && (
                  <Badge variant="primary" size="sm">
                    Slot: {slotLabel}
                  </Badge>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="p-1.5 rounded-xl text-muted hover:text-white hover:bg-white/10 transition-colors"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isEditing ? (
              /* ===== NORMAL VIEW MODE ===== */
              <div className="py-5 space-y-5">
                {/* Main Hero Row: Big Jersey & Name */}
                <div className="flex items-center gap-4.5">
                  {/* Big Golden Metallic Jersey Circle */}
                  <div className="w-20 h-20 sm:w-22 sm:h-22 rounded-2xl bg-gradient-to-br from-slate-900 via-slate-950 to-slate-900 border-2 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.3)] flex items-center justify-center font-mono font-black text-3xl sm:text-4xl text-amber-300 shrink-0 relative overflow-hidden group">
                    <span className="drop-shadow-[0_2px_8px_rgba(0,0,0,0.8)]">
                      {player.number}
                    </span>
                    <div className="absolute inset-x-0 bottom-0 h-1.5 bg-gradient-to-r from-amber-500 via-amber-300 to-amber-500" />
                  </div>

                  {/* Name & Primary Role */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
                      {player.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-2">
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-emerald-400 text-slate-950 uppercase shadow-md">
                        {player.position}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-white/10 text-white/90 border border-white/15">
                        {meta.foot} Foot
                      </span>
                    </div>
                  </div>
                </div>

                {/* Minimal "Can Also Play" Pill Row */}
                <div className="p-3.5 rounded-2xl bg-surface-2/60 border border-white/10 space-y-2">
                  <div className="text-[11px] font-mono uppercase tracking-wider text-muted font-bold">
                    Can Also Play (Versatility)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {canAlsoPlayList.length > 0 ? (
                      canAlsoPlayList.map((pos) => (
                        <span
                          key={pos}
                          className="px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-emerald-950/60 border border-emerald-400/40 text-emerald-300 shadow-xs"
                        >
                          {pos}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted italic">Specialist role only</span>
                    )}
                  </div>
                </div>

                {/* Bottom Action Buttons: Edit, Flip, Bench */}
                <div className="pt-2 flex items-center gap-2.5">
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing(true)}
                    className="flex-1 gap-1.5 text-xs sm:text-sm font-bold border-white/20 hover:border-amber-400 hover:text-amber-300"
                  >
                    <Edit3 className="w-4 h-4" />
                    <span>Edit</span>
                  </Button>

                  <Button
                    variant="primary"
                    size="sm"
                    onClick={() => setIsFlipped(true)}
                    className="flex-1 gap-1.5 text-xs sm:text-sm font-bold shadow-lg"
                  >
                    <RotateCw className="w-4 h-4" />
                    <span>Tactical View</span>
                  </Button>

                  {onRemoveFromPitch && (
                    <Button
                      variant="danger"
                      size="sm"
                      onClick={() => {
                        onRemoveFromPitch();
                        onClose();
                      }}
                      className="text-xs sm:text-sm font-bold shrink-0 px-3.5"
                      title="Move player to bench"
                    >
                      Bench
                    </Button>
                  )}
                </div>
              </div>
            ) : (
              /* ===== INLINE EDIT FORM MODE ===== */
              <form onSubmit={handleSaveEdit} className="py-4 space-y-4">
                <div className="flex items-center justify-between pb-1">
                  <span className="text-xs font-mono uppercase text-amber-400 font-bold">
                    Edit Player Attributes
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="text-xs text-muted hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                {/* Name */}
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1 font-bold">
                    Full Name
                  </label>
                  <input
                    type="text"
                    required
                    value={editName}
                    onChange={(e) => setEditName(e.target.value)}
                    className="w-full h-10 px-3 text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                  />
                </div>

                {/* Jersey & Primary Position & Foot */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label className="block text-xs font-mono uppercase text-muted mb-1 font-bold">
                      Jersey #
                    </label>
                    <input
                      type="number"
                      min={1}
                      max={99}
                      required
                      value={editNumber}
                      onChange={(e) => setEditNumber(Number(e.target.value))}
                      className="w-full h-10 px-3 text-sm font-mono rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-muted mb-1 font-bold">
                      Position
                    </label>
                    <select
                      value={editPosition}
                      onChange={(e) => setEditPosition(e.target.value)}
                      className="w-full h-10 px-2 text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                    >
                      {ALL_POSITIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="block text-xs font-mono uppercase text-muted mb-1 font-bold">
                      Foot
                    </label>
                    <select
                      value={editFoot}
                      onChange={(e) => setEditFoot(e.target.value as any)}
                      className="w-full h-10 px-2 text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                    >
                      <option value="Right">Right</option>
                      <option value="Left">Left</option>
                      <option value="Both">Both</option>
                    </select>
                  </div>
                </div>

                {/* "Can Also Play" Multi-select Chips */}
                <div>
                  <label className="block text-xs font-mono uppercase text-muted mb-1.5 font-bold">
                    Can Also Play (Tap to toggle)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {ALL_POSITIONS.filter((p) => p !== editPosition).map((pos) => {
                      const isSelected = editCanAlsoPlay.includes(pos);
                      return (
                        <button
                          key={pos}
                          type="button"
                          onClick={() => toggleSecondaryPosition(pos)}
                          className={cn(
                            "px-2.5 py-1 rounded-lg text-xs font-mono font-bold transition-all border",
                            isSelected
                              ? "bg-amber-400 text-slate-950 border-amber-300 shadow-md font-black"
                              : "bg-surface-2 text-muted border-white/10 hover:border-white/30"
                          )}
                        >
                          {pos}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Form Buttons */}
                <div className="pt-2 flex items-center gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={saving}
                    className="flex-1 gap-2 text-xs sm:text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950"
                  >
                    {saveSuccess ? (
                      <>
                        <Check className="w-4 h-4" />
                        <span>Saved!</span>
                      </>
                    ) : (
                      <>
                        <Save className="w-4 h-4" />
                        <span>{saving ? "Saving..." : "Save Profile"}</span>
                      </>
                    )}
                  </Button>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => setIsEditing(false)}
                    className="text-xs sm:text-sm border-white/20"
                  >
                    Cancel
                  </Button>
                </div>
              </form>
            )}
          </div>

          {/* ==================== BACK FACE (Minimal Tactical Dossier) ==================== */}
          <div
            className={cn(
              "absolute inset-0 w-full h-full rounded-3xl border-2 border-amber-400/60 bg-slate-950/98 text-foreground shadow-[0_25px_60px_rgba(0,0,0,0.85)] p-6 sm:p-7 backdrop-blur-2xl flex flex-col justify-between transition-all duration-300",
              "hover:border-amber-400/90 hover:shadow-[0_0_32px_rgba(251,191,36,0.28)]",
              "[backface-visibility:hidden] [transform:rotateY(180deg)]"
            )}
          >
            <div>
              {/* Back Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
                <span className="text-xs font-mono text-amber-400 font-bold uppercase tracking-widest flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  Tactical Dossier
                </span>
                <button
                  type="button"
                  onClick={() => setIsFlipped(false)}
                  className="p-1.5 rounded-xl text-muted hover:text-white hover:bg-white/10 transition-colors"
                  aria-label="Flip back"
                >
                  <RotateCw className="w-4 h-4" />
                </button>
              </div>

              {/* Strengths */}
              <div className="mt-4 space-y-1.5">
                <span className="text-[11px] font-mono uppercase text-emerald-400 font-bold block">
                  Tactical Strengths
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {meta.strengths.map((str, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-xl text-xs bg-emerald-950/60 text-emerald-300 border border-emerald-400/30 font-medium"
                    >
                      {str}
                    </span>
                  ))}
                </div>
              </div>

              {/* Tactical Focus Areas */}
              <div className="mt-4 space-y-1.5">
                <span className="text-[11px] font-mono uppercase text-amber-400 font-bold block">
                  Tactical Focus Areas
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {meta.focus.map((foc, i) => (
                    <span
                      key={i}
                      className="px-2.5 py-1 rounded-xl text-xs bg-amber-950/60 text-amber-300 border border-amber-400/30 font-medium"
                    >
                      {foc}
                    </span>
                  ))}
                </div>
              </div>
            </div>

            {/* Back Footer Return Button */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsFlipped(false)}
                className="gap-2 text-xs font-bold w-full border-white/20 hover:border-amber-400 hover:text-amber-300"
              >
                <ArrowLeft className="w-4 h-4" />
                <span>Return to Profile</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

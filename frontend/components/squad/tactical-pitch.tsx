"use client";

import React, { useState, useRef, useEffect } from "react";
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
  UserPlus,
  Shield,
  Layers,
  ArrowRight,
  ArrowDownToLine,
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
    playerData: {
      name: string;
      number: number;
      position: string;
      status: PlayerStatus;
      preferredFoot?: "Right" | "Left" | "Both";
      canAlsoPlay?: string[];
      avatarUrl?: string;
      strengths?: string[];
      weaknesses?: string[];
    }
  ) => Promise<void>;
  onOpenAddPlayerModal: () => void;
  onUpdatePlayer?: (player: PlayerRosterItem) => void;
  onDeletePlayer?: (playerId: string) => void;
  dynamicFormationName?: string;
  onFormationChange?: (name: string) => void;
  formationId?: string;
  placedSlots?: FormationSlot[];
  onFormationSelect?: (formationId: string, slots: FormationSlot[]) => void;
  onSlotsChange?: (slots: FormationSlot[], formationName: string) => void;
  onAssignArmband?: (playerId: string, role: "captain" | "vice_captain") => void;
  activeArmbandAssignRole?: "captain" | "vice_captain" | null;
}

/**
 * Infer tactical role and label based on pitch (x, y) coordinates:
 * x: 0 (GK) -> 100 (Opponent Goal)
 * y: 0 (Left sideline) -> 100 (Right sideline)
 */
export function inferTacticalRole(x: number, y: number): { label: string; role: string; zone: "gk" | "def" | "dm" | "mid" | "att" } {
  if (x < 20) {
    return { label: "GK", role: "Goalkeeper", zone: "gk" };
  }
  // Defensive zone (x: 20-36.9%)
  if (x >= 20 && x < 37) {
    if (y < 28) return { label: "LB", role: "Left Back", zone: "def" };
    if (y > 72) return { label: "RB", role: "Right Back", zone: "def" };
    if (y <= 50) return { label: "LCB", role: "Left Centre Back", zone: "def" };
    return { label: "RCB", role: "Right Centre Back", zone: "def" };
  }
  // Defensive-mid zone (x: 37-47.9%)
  if (x >= 37 && x < 48) {
    if (y < 26) return { label: "LWB", role: "Left Wing-Back", zone: "dm" };
    if (y > 74) return { label: "RWB", role: "Right Wing-Back", zone: "dm" };
    if (y < 46) return { label: "LDM", role: "Left Defensive Mid", zone: "dm" };
    if (y > 54) return { label: "RDM", role: "Right Defensive Mid", zone: "dm" };
    return { label: "DM", role: "Defensive Anchor", zone: "dm" };
  }
  // Midfield zone (x: 48-64.9%)
  if (x >= 48 && x < 65) {
    if (y < 26) return { label: "LM", role: "Left Midfielder", zone: "mid" };
    if (y > 74) return { label: "RM", role: "Right Midfielder", zone: "mid" };
    if (x > 57) {
      if (y < 44) return { label: "LAM", role: "Left Attacking Mid", zone: "mid" };
      if (y > 56) return { label: "RAM", role: "Right Attacking Mid", zone: "mid" };
      return { label: "AM", role: "Central Attacking Mid", zone: "mid" };
    }
    if (y < 46) return { label: "LCM", role: "Left Central Mid", zone: "mid" };
    if (y > 54) return { label: "RCM", role: "Right Central Mid", zone: "mid" };
    return { label: "CM", role: "Central Midfielder", zone: "mid" };
  }
  // Attacking zone (x >= 65%)
  if (y < 30) return { label: "LW", role: "Left Winger", zone: "att" };
  if (y > 70) return { label: "RW", role: "Right Winger", zone: "att" };
  if (y < 46) return { label: "LF", role: "Left Forward", zone: "att" };
  if (y > 54) return { label: "RF", role: "Right Forward", zone: "att" };
  return { label: "ST", role: "Striker", zone: "att" };
}

/**
 * Dynamically infer formation string from outfield slots coordinates:
 */
export function inferFormationName(slots: FormationSlot[]): string {
  const outfield = slots.filter((s) => s.x >= 18);
  if (outfield.length === 0) return "Custom";

  let def = 0;
  let dm = 0;
  let mid = 0;
  let att = 0;

  for (const s of outfield) {
    if (s.x < 37) def++;
    else if (s.x < 48) dm++;
    else if (s.x < 65) mid++;
    else att++;
  }

  if (dm > 0) {
    return `${def}-${dm}-${mid}-${att}`;
  }
  return `${def}-${mid}-${att}`;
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
  onUpdatePlayer,
  onDeletePlayer,
  dynamicFormationName: externalFormationName,
  onFormationChange,
  formationId: externalFormationId,
  placedSlots: externalPlacedSlots,
  onFormationSelect,
  onSlotsChange,
  onAssignArmband,
  activeArmbandAssignRole,
}: TacticalPitchProps) {
  const [activeFormationId, setActiveFormationId] = useState<string>(
    externalFormationId || DEFAULT_FORMATION_ID
  );
  const [formationPickerOpen, setFormationPickerOpen] = useState(false);

  // Placed slots state allowing free-form coordinates
  const [placedSlots, setPlacedSlots] = useState<FormationSlot[]>(() =>
    externalPlacedSlots && externalPlacedSlots.length > 0
      ? externalPlacedSlots.map((s) => ({ ...s }))
      : FORMATIONS[DEFAULT_FORMATION_ID].slots.map((s) => ({ ...s }))
  );
  const [internalFormationName, setInternalFormationName] = useState<string>(
    externalFormationName || FORMATIONS[DEFAULT_FORMATION_ID].name
  );
  const [isBenchDragOver, setIsBenchDragOver] = useState(false);

  useEffect(() => {
    if (externalFormationId) {
      setActiveFormationId(externalFormationId);
    }
  }, [externalFormationId]);

  useEffect(() => {
    if (externalPlacedSlots && externalPlacedSlots.length > 0) {
      setPlacedSlots(externalPlacedSlots);
    }
  }, [externalPlacedSlots]);

  useEffect(() => {
    if (externalFormationName) {
      setInternalFormationName(externalFormationName);
    }
  }, [externalFormationName]);

  const displayFormationName = externalFormationName || internalFormationName;

  // 3D Card modal state
  const [cardPlayer, setCardPlayer] = useState<{ player: PlayerRosterItem; slotLabel: string } | null>(null);

  // Assign slot modal state
  const [assigningSlot, setAssigningSlot] = useState<FormationSlot | null>(null);

  const pitchRef = useRef<HTMLDivElement>(null);

  const activeFormation = FORMATIONS[activeFormationId] || FORMATIONS[DEFAULT_FORMATION_ID];
  const assignedCount = Object.keys(pitchAssignments).length;
  const assignedPlayerIds = new Set(Object.values(pitchAssignments).map((p) => p.id));
  const unassignedPlayers = roster.filter((p) => !assignedPlayerIds.has(p.id));

  // Formations dropdown grouping
  const formationsByCategory = Object.values(FORMATIONS).reduce<Record<string, Formation[]>>((acc, f) => {
    if (!acc[f.category]) acc[f.category] = [];
    acc[f.category].push(f);
    return acc;
  }, {});

  // Handle formation preset switch from templates
  const handleSelectPresetFormation = (presetId: string) => {
    const preset = FORMATIONS[presetId];
    if (!preset) return;
    setActiveFormationId(presetId);
    const newSlots = preset.slots.map((s) => ({ ...s }));
    setPlacedSlots(newSlots);
    setInternalFormationName(preset.name);
    if (onFormationChange) onFormationChange(preset.name);
    if (onFormationSelect) onFormationSelect(presetId, newSlots);
    setFormationPickerOpen(false);
  };

  const handleSlotClick = (slot: FormationSlot) => {
    const player = pitchAssignments[slot.id];
    if (activeArmbandAssignRole && player) {
      onAssignArmband?.(player.id, activeArmbandAssignRole);
      return;
    }
    if (player) {
      setCardPlayer({ player, slotLabel: slot.label });
    } else {
      onSelectSlot(slot.id);
      setAssigningSlot(slot);
    }
  };

  // Free-form Drag Over & Drop on Pitch Canvas
  const handlePitchDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handlePitchDrop = (e: React.DragEvent) => {
    e.preventDefault();
    if (!pitchRef.current) return;
    const rect = pitchRef.current.getBoundingClientRect();
    const rawX = ((e.clientX - rect.left) / rect.width) * 100;
    const rawY = ((e.clientY - rect.top) / rect.height) * 100;
    const dropX = Math.max(8, Math.min(92, Math.round(rawX * 10) / 10));
    const dropY = Math.max(10, Math.min(90, Math.round(rawY * 10) / 10));

    try {
      const dataStr = e.dataTransfer.getData("application/json");
      if (!dataStr) return;
      const data = JSON.parse(dataStr);

      // Find closest slot
      let closestSlot: FormationSlot | null = null;
      let minDistance = Infinity;
      for (const s of placedSlots) {
        const dist = Math.hypot(s.x - dropX, s.y - dropY);
        if (dist < minDistance) {
          minDistance = dist;
          closestSlot = s;
        }
      }

      // Dropping within 8% of any existing formation slot snaps directly into that slot
      const isSnapTarget = closestSlot !== null && minDistance <= 8;

      if (data.type === "roster_player") {
        const player = data.player;
        if (isSnapTarget && closestSlot) {
          // Snap directly into that slot, replacing its + circle cleanly without duplicates
          onAssignPlayerToSlot(closestSlot.id, player);
        } else {
          // If dropped on open grass, find closest slot (preferring empty slot) and assign
          const emptySlot = placedSlots.find((s) => !pitchAssignments[s.id]);
          const destSlot = emptySlot || closestSlot;
          if (destSlot) {
            onAssignPlayerToSlot(destSlot.id, player);
          }
        }
      } else if (data.type === "pitch_slot") {
        const sourceSlotId = data.sourceSlotId;
        if (isSnapTarget && closestSlot && closestSlot.id !== sourceSlotId) {
          // Dropped on another slot -> swap the two slots cleanly
          onSwapSlots(sourceSlotId, closestSlot.id);
        } else {
          // Free-form repositioning of slot to open pitch coordinates
          const roleInfo = inferTacticalRole(dropX, dropY);
          setPlacedSlots((prev) => {
            const next = prev.map((s) => {
              if (s.id === sourceSlotId) {
                return {
                  ...s,
                  x: dropX,
                  y: dropY,
                  label: roleInfo.label,
                  role: roleInfo.role,
                };
              }
              return s;
            });
            const inferred = inferFormationName(next);
            const matchingPreset = Object.values(FORMATIONS).find(
              (f) => f.id === inferred || f.name.toLowerCase().startsWith(inferred.toLowerCase())
            );
            const newName = matchingPreset ? matchingPreset.name : `${inferred} Adaptive`;
            setInternalFormationName(newName);
            if (onFormationChange) onFormationChange(newName);
            if (onSlotsChange) onSlotsChange(next, newName);
            return next;
          });
        }
      }
    } catch {
      // Ignore drop errors
    }
  };

  const handleBenchDragStart = (e: React.DragEvent, player: PlayerRosterItem) => {
    e.dataTransfer.setData(
      "application/json",
      JSON.stringify({
        type: "roster_player",
        player,
      })
    );
  };

  return (
    <div className="relative w-full h-full flex flex-col justify-between overflow-hidden">
      {/* 85% STADIUM PITCH CONTAINER FRAMED BY /images/football_sta.jpg */}
      <div
        className="relative w-full flex-1 min-h-0 rounded-2xl lg:rounded-3xl overflow-hidden border border-white/20 shadow-[0_25px_65px_rgba(0,0,0,0.85)] flex flex-col justify-between"
        style={{
          backgroundImage: "url('/images/football_sta.jpg')",
          backgroundSize: "cover",
          backgroundPosition: "center",
          backgroundColor: "#06130b",
        }}
      >
        <img
          src="/images/football_sta.jpg"
          alt="Stadium backdrop"
          className="absolute inset-0 w-full h-full object-cover object-center -z-10 pointer-events-none"
        />
        {/* Tuned overlay vignette: bg-slate-950/45 with soft edge gradient so stadium arch, crowd & sky are unmistakably visible */}
        <div className="absolute inset-0 bg-slate-950/45 pointer-events-none" />
        <div className="absolute inset-0 [background:radial-gradient(ellipse_at_center,transparent_35%,rgba(2,6,23,0.7)_100%)] pointer-events-none" />

        {/* COMPACT FLOATING GLASS HUD TOP BAR */}
        <div className="relative z-20 p-2 sm:p-3 flex items-center justify-between gap-2.5">
          {/* Left: Dynamic Formation Picker Dropdown */}
          <div className="relative">
            <button
              type="button"
              onClick={() => setFormationPickerOpen(!formationPickerOpen)}
              className="flex items-center gap-2 px-3 py-1.5 sm:px-4 sm:py-2 rounded-xl border border-white/20 bg-slate-950/85 hover:bg-slate-900 text-foreground transition-all duration-200 text-xs sm:text-sm font-bold shadow-xl backdrop-blur-xl hover:border-emerald-400/70"
              aria-expanded={formationPickerOpen}
              title="Click to choose preset template or drag tokens freely"
            >
              <Layers className="w-3.5 h-3.5 text-emerald-400" />
              <span className="text-emerald-400 font-mono tracking-tight font-black">
                {displayFormationName}
              </span>
              <ChevronDown className="w-3.5 h-3.5 opacity-70" />
            </button>

            {/* Formations Dropdown Menu */}
            {formationPickerOpen && (
              <>
                <div className="fixed inset-0 z-40" onClick={() => setFormationPickerOpen(false)} />
                <div className="absolute left-0 mt-2 w-80 max-h-80 overflow-y-auto rounded-2xl border border-white/20 bg-slate-950/95 shadow-2xl p-2.5 z-50 backdrop-blur-2xl animate-in fade-in-0 zoom-in-95">
                  <div className="px-3 py-1.5 text-xs font-mono uppercase text-muted border-b border-white/10 mb-2 font-bold tracking-wider flex items-center justify-between">
                    <span>29 Formation Presets</span>
                    <span className="text-[10px] text-emerald-400 font-normal">Free drag active</span>
                  </div>
                  {Object.entries(formationsByCategory).map(([cat, list]) => (
                    <div key={cat} className="mb-2.5">
                      <span className="text-[11px] uppercase font-mono text-emerald-400/90 px-2.5 block font-bold mb-1">
                        {cat}
                      </span>
                      <div className="space-y-0.5">
                        {list.map((f) => {
                          const isCurrent = f.id === activeFormationId;
                          return (
                            <button
                              key={f.id}
                              onClick={() => handleSelectPresetFormation(f.id)}
                              className={cn(
                                "w-full text-left px-2.5 py-1.5 rounded-xl text-xs flex items-center justify-between transition-all",
                                isCurrent
                                  ? "bg-primary text-slate-950 font-black shadow-md"
                                  : "text-foreground hover:bg-white/10"
                              )}
                            >
                              <span>{f.name}</span>
                              {isCurrent && <Check className="w-3.5 h-3.5 text-slate-950" />}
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

          {/* Right HUD: XI Counter, Auto-Fill, Clear, Add Player */}
          <div className="flex items-center gap-1.5 sm:gap-2">
            <div
              className={cn(
                "px-2.5 py-1 sm:px-3 sm:py-1.5 rounded-xl border font-mono font-bold text-xs backdrop-blur-xl shadow-lg flex items-center gap-1.5",
                assignedCount === 11
                  ? "bg-emerald-950/85 border-emerald-400/60 text-emerald-300"
                  : "bg-slate-950/85 border-white/20 text-muted"
              )}
            >
              <span className={assignedCount === 11 ? "text-emerald-400 font-black" : "text-white font-black"}>
                {assignedCount}/11
              </span>
              <span className="hidden sm:inline">Fielded XI</span>
            </div>

            <Button
              variant="secondary"
              size="sm"
              onClick={onAutoFill}
              className="gap-1.5 text-xs font-bold bg-slate-950/85 border-white/20 hover:border-emerald-400 backdrop-blur-xl h-8 px-2.5 sm:px-3"
              title="Auto-fill open slots from squad roster"
            >
              <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
              <span className="hidden md:inline">Auto-Fill</span>
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={onClearPitch}
              disabled={assignedCount === 0}
              className="text-xs text-muted hover:text-bad bg-slate-950/65 border border-white/10 hover:border-bad/40 backdrop-blur-xl h-8 px-2.5"
              title="Clear all assigned players from pitch"
            >
              <Trash2 className="w-3.5 h-3.5 md:mr-1" />
              <span className="hidden md:inline">Clear</span>
            </Button>

            <Button
              variant="primary"
              size="sm"
              onClick={onOpenAddPlayerModal}
              className="gap-1.5 text-xs font-bold shadow-lg h-8 px-2.5 sm:px-3"
            >
              <UserPlus className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Add Player</span>
            </Button>
          </div>
        </div>

        {/* INNER GREEN PITCH CANVAS WITH FREE-FORM DRAG & DROP - Fits viewport 105:68, never cropped, 16px container padding */}
        <div className="relative z-10 w-full flex-1 min-h-0 flex items-center justify-center p-4">
          <div
            ref={pitchRef}
            onDragOver={handlePitchDragOver}
            onDrop={handlePitchDrop}
            className="relative w-full max-w-full max-h-full rounded-2xl shadow-[0_20px_50px_rgba(0,0,0,0.85)] overflow-hidden border-2 border-white/40"
            style={{
              aspectRatio: "105 / 68",
              backgroundColor: "var(--pitch-a)",
            }}
          >
            {/* SVG Pitch Markings & Standard FIFA 105:68 Dimensions */}
            <svg
              className="absolute inset-0 w-full h-full pointer-events-none"
              viewBox="0 0 1050 680"
              fill="none"
              xmlns="http://www.w3.org/2000/svg"
            >
              {/* 10 Vertical Turf Stripes */}
              {[0, 105, 210, 315, 420, 525, 630, 735, 840, 945].map((x, i) => (
                <rect
                  key={i}
                  x={x}
                  y="0"
                  width="105"
                  height="680"
                  fill={i % 2 === 0 ? "var(--pitch-a)" : "var(--pitch-b)"}
                />
              ))}

              {/* Pitch Outer Boundary Line */}
              <rect
                x="40"
                y="30"
                width="970"
                height="620"
                rx="2"
                stroke="var(--pitch-line)"
                strokeWidth="3"
              />

              {/* Halfway Line */}
              <line
                x1="525"
                y1="30"
                x2="525"
                y2="650"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />

              {/* Center Circle & Spot */}
              <circle
                cx="525"
                cy="340"
                r="90"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              <circle cx="525" cy="340" r="4" fill="var(--pitch-line)" />

              {/* LEFT (GK / Defence) Goal & Penalty Area */}
              <rect
                x="15"
                y="290"
                width="25"
                height="100"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              <rect
                x="40"
                y="150"
                width="165"
                height="380"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              <rect
                x="40"
                y="240"
                width="55"
                height="200"
                stroke="var(--pitch-line)"
                strokeWidth="2"
              />
              <circle cx="150" cy="340" r="3.5" fill="var(--pitch-line)" />
              <path
                d="M 205 270 A 90 90 0 0 1 205 410"
                stroke="var(--pitch-line)"
                strokeWidth="2"
                fill="none"
              />

              {/* RIGHT (Opponent / Attack) Goal & Penalty Area */}
              <rect
                x="1010"
                y="290"
                width="25"
                height="100"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              <rect
                x="845"
                y="150"
                width="165"
                height="380"
                stroke="var(--pitch-line)"
                strokeWidth="2.5"
              />
              <rect
                x="955"
                y="240"
                width="55"
                height="200"
                stroke="var(--pitch-line)"
                strokeWidth="2"
              />
              <circle cx="900" cy="340" r="3.5" fill="var(--pitch-line)" />
              <path
                d="M 845 270 A 90 90 0 0 0 845 410"
                stroke="var(--pitch-line)"
                strokeWidth="2"
                fill="none"
              />

              {/* Corner Arcs */}
              <path d="M 40 55 A 25 25 0 0 0 65 30" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              <path d="M 985 30 A 25 25 0 0 0 1010 55" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              <path d="M 40 625 A 25 25 0 0 1 65 650" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />
              <path d="M 985 650 A 25 25 0 0 1 1010 625" stroke="var(--pitch-line)" strokeWidth="2" fill="none" />

              {/* ========================================================= */}
              {/* BOLD DESIGNER ATTACK-DIRECTION ARROW (Translucent Gradient) */}
              {/* ========================================================= */}
              <g className="select-none pointer-events-none">
                <defs>
                  <linearGradient id="attackArrowGrad" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#10B981" stopOpacity="0.12" />
                    <stop offset="35%" stopColor="#10B981" stopOpacity="0.6" />
                    <stop offset="75%" stopColor="#34D399" stopOpacity="0.9" />
                    <stop offset="100%" stopColor="#F59E0B" stopOpacity="0.98" />
                  </linearGradient>
                  <filter id="arrowGlow" x="-20%" y="-20%" width="140%" height="140%">
                    <feGaussianBlur stdDeviation="3.5" result="blur" />
                    <feComposite in="SourceGraphic" in2="blur" operator="over" />
                  </filter>
                </defs>

                {/* Translucent background track pill */}
                <rect
                  x="210"
                  y="566"
                  width="580"
                  height="26"
                  rx="13"
                  fill="#022c22"
                  fillOpacity="0.75"
                  stroke="rgba(16,185,129,0.55)"
                  strokeWidth="1.5"
                />

                {/* Triple glowing forward chevrons */}
                <g fill="none" stroke="url(#attackArrowGrad)" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" opacity="0.9">
                  <path d="M 235 573 L 246 579 L 235 585" />
                  <path d="M 252 573 L 263 579 L 252 585" />
                  <path d="M 269 573 L 280 579 L 269 585" />
                </g>

                {/* Glowing gradient directional runner line */}
                <line
                  x1="295"
                  y1="579"
                  x2="745"
                  y2="579"
                  stroke="url(#attackArrowGrad)"
                  strokeWidth="3.5"
                  strokeDasharray="10 5"
                  filter="url(#arrowGlow)"
                />

                {/* Sharp arrowhead pointing right toward opponent goal */}
                <polygon
                  points="745,570 770,579 745,588 752,579"
                  fill="#F59E0B"
                  filter="url(#arrowGlow)"
                />

                {/* Prominent High-Contrast Monospace Label */}
                <text
                  x="515"
                  y="583.5"
                  textAnchor="middle"
                  fill="#F0FDF4"
                  fontSize="11.5"
                  fontWeight="900"
                  fontFamily="ui-monospace, monospace"
                  letterSpacing="0.28em"
                  style={{ textShadow: "0 2px 10px rgba(0,0,0,0.95)" }}
                >
                  ATTACKING DIRECTION ➔
                </text>
              </g>
            </svg>

            {/* 11 FORMATION SLOTS (Free-form repositionable) */}
            {placedSlots.map((slot) => {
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
                  onAssignArmband={onAssignArmband}
                />
              );
            })}
          </div>
        </div>

        {/* ========================================================= */}
        {/* DOCKED VISIBLE BENCH STRIP (Active Drop Target to Bench) */}
        {/* ========================================================= */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            e.dataTransfer.dropEffect = "move";
            if (!isBenchDragOver) setIsBenchDragOver(true);
          }}
          onDragLeave={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget as Node)) {
              setIsBenchDragOver(false);
            }
          }}
          onDrop={(e) => {
            e.preventDefault();
            setIsBenchDragOver(false);
            try {
              const dataStr = e.dataTransfer.getData("application/json");
              if (!dataStr) return;
              const data = JSON.parse(dataStr);
              if (data.type === "pitch_slot" && data.sourceSlotId) {
                onRemovePlayerFromSlot(data.sourceSlotId);
              }
            } catch {
              // ignore
            }
          }}
          className={cn(
            "relative z-20 w-full min-h-[96px] px-3.5 py-2.5 bg-slate-950/92 backdrop-blur-2xl border-t transition-all flex flex-col justify-between gap-1.5 shadow-2xl",
            isBenchDragOver
              ? "border-amber-400 bg-amber-950/40 ring-2 ring-amber-400/50 shadow-[0_-5px_30px_rgba(251,191,36,0.3)]"
              : "border-white/20"
          )}
        >
          {/* Glowing Drop-to-Bench Highlight Overlay */}
          {isBenchDragOver && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-slate-950/85 border-2 border-dashed border-amber-400 rounded-xl backdrop-blur-md shadow-[0_0_30px_rgba(251,191,36,0.35)] animate-pulse pointer-events-none">
              <div className="flex items-center gap-2 px-4 py-2 rounded-xl bg-amber-400/20 text-amber-300 font-mono font-bold text-sm border border-amber-400/50">
                <ArrowDownToLine className="w-5 h-5 text-amber-400" />
                <span>Drop here to move to Bench</span>
              </div>
            </div>
          )}

          <div className="flex items-center justify-between px-1">
            <div className="flex items-center gap-2">
              <Users className="w-4 h-4 text-amber-400" />
              <span className="text-xs font-mono font-black uppercase text-foreground tracking-wider">
                Substitute Bench
              </span>
              <span className="px-2.5 py-0.5 rounded-md text-xs font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40">
                {unassignedPlayers.length} Available
              </span>
            </div>
            <div className="text-[11px] font-mono text-muted hidden sm:flex items-center gap-2">
              <span>Drag sub to pitch to field • Drag fielded token here to bench</span>
            </div>
          </div>

          {/* Horizontal Bench Scroll Strip (Non-wrapping, smooth horizontal scroll for 6+ subs) */}
          <div className="flex items-center flex-nowrap gap-3 overflow-x-auto overflow-y-hidden py-1 px-1 scrollbar-thin scroll-smooth min-w-0 w-full shrink-0">
            {unassignedPlayers.length > 0 ? (
              unassignedPlayers.map((player) => (
                <div
                  key={player.id}
                  draggable
                  onDragStart={(e) => handleBenchDragStart(e, player)}
                  onClick={() => setCardPlayer({ player, slotLabel: "Bench" })}
                  className={cn(
                    "group flex items-center gap-3 px-3.5 py-2 rounded-2xl border transition-all cursor-grab active:cursor-grabbing select-none shrink-0",
                    "bg-slate-900/90 hover:bg-slate-800 border-white/20 hover:border-amber-400/80 hover:shadow-[0_0_24px_rgba(251,191,36,0.25)]"
                  )}
                  title={`Drag ${player.name} onto pitch or click to inspect`}
                >
                  {/* Photo or Jersey disc */}
                  {player.avatarUrl ? (
                    <div className="w-11 h-11 rounded-full border border-amber-400/80 overflow-hidden shadow-md shrink-0 relative">
                      <img
                        src={player.avatarUrl}
                        alt={player.name}
                        className="w-full h-full object-cover"
                      />
                      {player.leadershipRole === "captain" && (
                        <span className="absolute top-0 left-0 px-1 py-0.2 rounded-br text-[9px] font-mono font-black bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 uppercase border border-amber-300 ring-1 ring-slate-950 shadow">
                          C
                        </span>
                      )}
                      {player.leadershipRole === "vice_captain" && (
                        <span className="absolute top-0 left-0 px-1 py-0.2 rounded-br text-[8px] font-mono font-black bg-white text-slate-950 uppercase border border-white ring-1 ring-slate-950 shadow">
                          VC
                        </span>
                      )}
                    </div>
                  ) : (
                    <div className="w-11 h-11 rounded-full bg-gradient-to-br from-slate-950 to-slate-900 border border-amber-400/70 flex items-center justify-center font-mono font-black text-sm text-amber-300 shadow-md shrink-0 relative">
                      #{player.number}
                      {player.leadershipRole === "captain" && (
                        <span className="absolute -top-1 -left-1 px-1 py-0.2 rounded text-[9px] font-mono font-black bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 uppercase border border-amber-300 ring-1 ring-slate-950 shadow">
                          C
                        </span>
                      )}
                      {player.leadershipRole === "vice_captain" && (
                        <span className="absolute -top-1 -left-1 px-1 py-0.2 rounded text-[8px] font-mono font-black bg-white text-slate-950 uppercase border border-white ring-1 ring-slate-950 shadow">
                          VC
                        </span>
                      )}
                    </div>
                  )}

                  {/* Name & Primary Pos */}
                  <div className="flex flex-col min-w-0 max-w-[140px]">
                    <div className="flex items-center gap-1.5 truncate">
                      <span className="text-[15px] sm:text-[16px] font-black text-white truncate group-hover:text-amber-200">
                        {player.name}
                      </span>
                    </div>
                    <div className="flex items-center gap-1.5 mt-0.5">
                      <span className="px-2 py-0.2 rounded text-[10px] sm:text-[11px] font-mono font-black bg-emerald-400 text-slate-950 uppercase">
                        {player.position}
                      </span>
                      {player.significantFactor && (
                        <span className="px-1.5 py-0.2 rounded text-[10px] font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/30 truncate max-w-[85px]">
                          {player.significantFactor}
                        </span>
                      )}
                      <span className="text-[10px] sm:text-[11px] font-mono text-muted">
                        {player.preferredFoot || "Right"}
                      </span>
                    </div>
                  </div>

                  {/* Secondary pills preview */}
                  {player.canAlsoPlay && player.canAlsoPlay.length > 0 && (
                    <div className="hidden lg:flex items-center gap-1 shrink-0">
                      {player.canAlsoPlay.slice(0, 2).map((sec) => (
                        <span
                          key={sec}
                          className="px-1.5 py-0.2 rounded text-[9px] font-mono bg-white/10 text-white/80 border border-white/10"
                        >
                          {sec}
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              ))
            ) : (
              <div className="py-2 px-3 text-xs sm:text-sm text-muted font-mono italic">
                All squad players are currently assigned to the pitch.
              </div>
            )}

            {/* Quick Add Player to Bench */}
            <button
              type="button"
              onClick={onOpenAddPlayerModal}
              className="flex items-center gap-2 px-4 py-2.5 rounded-2xl border border-dashed border-white/25 hover:border-amber-400 bg-white/5 hover:bg-white/10 text-xs sm:text-sm font-bold text-muted hover:text-white transition-all shrink-0 hover:shadow-[0_0_20px_rgba(251,191,36,0.2)]"
            >
              <UserPlus className="w-4 h-4 text-amber-400" />
              <span>+ Add Sub</span>
            </button>
          </div>
        </div>
      </div>

      {/* 3D Flip Card Modal with Golden Hover Glow & Inline Edit */}
      {cardPlayer && (
        <Player3DCard
          player={cardPlayer.player}
          slotLabel={cardPlayer.slotLabel}
          isOpen={true}
          onClose={() => setCardPlayer(null)}
          onUpdatePlayer={(updated) => {
            if (onUpdatePlayer) {
              onUpdatePlayer(updated);
            }
            setCardPlayer({ player: updated, slotLabel: cardPlayer.slotLabel });
          }}
          onRemoveFromPitch={() => {
            const slotEntry = Object.entries(pitchAssignments).find(
              ([_, p]) => p.id === cardPlayer.player.id
            );
            if (slotEntry) {
              onRemovePlayerFromSlot(slotEntry[0]);
            }
          }}
          onDeletePlayer={(id) => {
            if (onDeletePlayer) {
              onDeletePlayer(id);
            }
            setCardPlayer(null);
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

"use client";

import React, { useState, useRef } from "react";
import { FormationSlot } from "@/lib/formations";
import { PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import {
  UserPlus,
  Users,
  Search,
  Check,
  Sparkles,
  AlertCircle,
  Camera,
  X,
  Plus,
} from "lucide-react";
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
    avatarUrl?: string;
    strengths?: string[];
    weaknesses?: string[];
    leadershipRole?: "none" | "captain" | "vice_captain";
    significantFactor?: string;
  }) => Promise<void>;
  onClose: () => void;
}

const COMMON_POSITIONS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "ST"];

export const SIGNIFICANT_FACTORS = [
  "Playmaker",
  "Ball Winner",
  "Speedster",
  "Aerial Threat",
  "Shot Stopper",
  "Press Resistant",
  "Clinical Finisher",
  "Box-to-Box Engine",
] as const;

export const CURATED_STRENGTHS = [
  "1v1 Defending",
  "Crossing",
  "Pace",
  "Passing Range",
  "Finishing",
  "Dribbling",
  "Aerial",
  "Press Resistance",
  "Work Rate",
  "Vision",
];

export const CURATED_WEAKNESSES = [
  "Weak Foot",
  "Aerial Duels",
  "Tracking Back",
  "First Touch",
  "Stamina",
  "Composure",
  "Discipline",
];

// Helper to compress client-side uploaded photo to lightweight JPEG data URL
export function compressImageToDataUrl(file: File, callback: (dataUrl: string) => void) {
  const reader = new FileReader();
  reader.onload = (event) => {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");
      const maxSize = 200;
      let width = img.width;
      let height = img.height;
      if (width > height) {
        if (width > maxSize) {
          height = Math.round((height * maxSize) / width);
          width = maxSize;
        }
      } else {
        if (height > maxSize) {
          width = Math.round((width * maxSize) / height);
          height = maxSize;
        }
      }
      canvas.width = width;
      canvas.height = height;
      ctx?.drawImage(img, 0, 0, width, height);
      const dataUrl = canvas.toDataURL("image/jpeg", 0.82);
      callback(dataUrl);
    };
    img.src = event.target?.result as string;
  };
  reader.readAsDataURL(file);
}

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
  const [number, setNumber] = useState<number>(() => Math.floor(Math.random() * 80) + 12);
  const [position, setPosition] = useState(slot?.label || "CM");
  const [foot, setFoot] = useState<"Right" | "Left" | "Both">("Right");
  const [significantFactor, setSignificantFactor] = useState<string>("");
  const [leadershipRole, setLeadershipRole] = useState<"none" | "captain" | "vice_captain">("none");
  const [canAlsoPlay, setCanAlsoPlay] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [selectedStrengths, setSelectedStrengths] = useState<string[]>([]);
  const [selectedWeaknesses, setSelectedWeaknesses] = useState<string[]>([]);
  const [customStrength, setCustomStrength] = useState("");
  const [customWeakness, setCustomWeakness] = useState("");
  const [showTraits, setShowTraits] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);

  // Sync position whenever slot changes
  React.useEffect(() => {
    if (slot) {
      setPosition(slot.label);
      setCanAlsoPlay([]);
      setAvatarUrl(undefined);
      setSelectedStrengths([]);
      setSelectedWeaknesses([]);
      if (unassignedPlayers.length === 0) {
        setTab("create");
      } else {
        setTab("pick");
      }
    }
  }, [slot, unassignedPlayers.length]);

  // Support Esc key to close modal
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };
    if (isOpen) {
      window.addEventListener("keydown", handleKeyDown);
    }
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!slot) return null;

  const toggleSecondaryPosition = (p: string) => {
    setCanAlsoPlay((prev) =>
      prev.includes(p) ? prev.filter((item) => item !== p) : [...prev, p]
    );
  };

  const toggleStrength = (s: string) => {
    setSelectedStrengths((prev) =>
      prev.includes(s) ? prev.filter((x) => x !== s) : [...prev, s]
    );
  };

  const toggleWeakness = (w: string) => {
    setSelectedWeaknesses((prev) =>
      prev.includes(w) ? prev.filter((x) => x !== w) : [...prev, w]
    );
  };

  const handleAddCustomStrength = (e: React.FormEvent) => {
    e.preventDefault();
    if (customStrength.trim() && !selectedStrengths.includes(customStrength.trim())) {
      setSelectedStrengths((prev) => [...prev, customStrength.trim()]);
      setCustomStrength("");
    }
  };

  const handleAddCustomWeakness = (e: React.FormEvent) => {
    e.preventDefault();
    if (customWeakness.trim() && !selectedWeaknesses.includes(customWeakness.trim())) {
      setSelectedWeaknesses((prev) => [...prev, customWeakness.trim()]);
      setCustomWeakness("");
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      compressImageToDataUrl(file, (dataUrl) => {
        setAvatarUrl(dataUrl);
      });
    }
  };

  const filteredPlayers = unassignedPlayers.filter((p) => {
    const q = search.toLowerCase();
    return p.name.toLowerCase().includes(q) || p.position.toLowerCase().includes(q);
  });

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
        status: "starter",
        preferredFoot: foot,
        canAlsoPlay,
        avatarUrl,
        strengths: selectedStrengths,
        weaknesses: selectedWeaknesses,
        leadershipRole,
        significantFactor: significantFactor || undefined,
      });
      setName("");
      setCanAlsoPlay([]);
      setAvatarUrl(undefined);
      setSelectedStrengths([]);
      setSelectedWeaknesses([]);
      setSignificantFactor("");
      setLeadershipRole("none");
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
      title={`Assign ${slot.label}`}
      description="Choose a substitute or register a new teammate."
    >
      <div className="space-y-4 pt-1">
        {/* Tab Switcher */}
        <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-surface border border-white/10">
          <button
            type="button"
            onClick={() => setTab("pick")}
            className={cn(
              "flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all",
              tab === "pick"
                ? "bg-primary text-slate-950 shadow-md"
                : "text-muted hover:text-foreground hover:bg-surface-2"
            )}
          >
            <Users className="w-4 h-4" />
            <span>Squad Subs ({unassignedPlayers.length})</span>
          </button>
          <button
            type="button"
            onClick={() => setTab("create")}
            className={cn(
              "flex items-center justify-center gap-2 py-2 px-3 rounded-lg text-xs sm:text-sm font-bold transition-all",
              tab === "create"
                ? "bg-primary text-slate-950 shadow-md"
                : "text-muted hover:text-foreground hover:bg-surface-2"
            )}
          >
            <UserPlus className="w-4 h-4" />
            <span>Create & Field</span>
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
                  placeholder="Filter subs by name or position..."
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  className="w-full h-10 pl-10 pr-4 text-sm rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-primary"
                />
              </div>
            )}

            {sortedPlayers.length === 0 ? (
              <div className="text-center py-8 px-4 rounded-2xl border border-dashed border-white/15 bg-surface-2/40 space-y-3">
                <AlertCircle className="w-8 h-8 text-warn mx-auto" />
                <div className="text-sm font-semibold text-foreground">No available subs</div>
                <p className="text-xs text-muted max-w-sm mx-auto">
                  All squad players are currently fielded. Create a new player to fill this slot.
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
                        {player.avatarUrl ? (
                          <img
                            src={player.avatarUrl}
                            alt={player.name}
                            className="w-10 h-10 rounded-full border border-amber-400/70 object-cover"
                          />
                        ) : (
                          <div className="w-10 h-10 rounded-full border border-white/20 bg-slate-900 flex items-center justify-center font-mono font-bold text-sm text-white group-hover:border-primary">
                            #{player.number}
                          </div>
                        )}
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
                            {player.position} • {player.preferredFoot || "Right"} Foot
                          </div>
                        </div>
                      </div>

                      <Button
                        type="button"
                        variant={isMatch ? "primary" : "secondary"}
                        size="sm"
                        className="text-xs gap-1.5 font-bold h-8 pointer-events-none"
                      >
                        <Check className="w-3.5 h-3.5" />
                        <span>Field</span>
                      </Button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: CLEAN, SPACIOUS CREATE FORM */}
        {tab === "create" && (
          <form onSubmit={handleCreateSubmit} className="space-y-4">
            {error && (
              <div className="p-3 text-xs rounded-xl border border-bad/40 bg-bad/10 text-bad flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            {/* Photo Avatar Upload & Name Row */}
            <div className="flex items-center gap-3.5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleFileChange}
                className="hidden"
              />
              <div
                onClick={() => fileInputRef.current?.click()}
                className={cn(
                  "relative w-16 h-16 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all shrink-0 overflow-hidden",
                  avatarUrl
                    ? "border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)]"
                    : "border-white/25 hover:border-amber-400 bg-surface-2 text-muted hover:text-white"
                )}
                title="Upload player photo"
              >
                {avatarUrl ? (
                  <>
                    <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setAvatarUrl(undefined);
                      }}
                      className="absolute top-0.5 right-0.5 w-5 h-5 bg-black/80 rounded-full flex items-center justify-center text-white hover:text-bad"
                    >
                      <X className="w-3 h-3" />
                    </button>
                  </>
                ) : (
                  <>
                    <Camera className="w-5 h-5 text-amber-400/80 mb-0.5" />
                    <span className="text-[9px] font-mono font-bold text-muted">Photo</span>
                  </>
                )}
              </div>

              <div className="flex-1">
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1">
                  Full Name *
                </label>
                <input
                  type="text"
                  required
                  autoFocus
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Bukayo Saka"
                  className="w-full h-11 px-3.5 text-sm sm:text-base rounded-xl border border-white/20 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400"
                />
              </div>
            </div>

            {/* Jersey, Position, Foot */}
            <div className="grid grid-cols-3 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1">
                  Jersey #
                </label>
                <input
                  type="number"
                  min={1}
                  max={99}
                  required
                  value={number}
                  onChange={(e) => setNumber(Number(e.target.value))}
                  className="w-full h-11 px-3 text-sm font-mono rounded-xl border border-white/20 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400 font-bold"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1">
                  Position
                </label>
                <select
                  value={position}
                  onChange={(e) => setPosition(e.target.value)}
                  className="w-full h-11 px-2 text-sm rounded-xl border border-white/20 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400 font-bold"
                >
                  {COMMON_POSITIONS.map((p) => (
                    <option key={p} value={p}>
                      {p} {p === slot.label ? `(Slot)` : ""}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1">
                  Foot
                </label>
                <select
                  value={foot}
                  onChange={(e) => setFoot(e.target.value as any)}
                  className="w-full h-11 px-2 text-sm rounded-xl border border-white/20 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400 font-bold"
                >
                  <option value="Right">Right</option>
                  <option value="Left">Left</option>
                  <option value="Both">Both</option>
                </select>
              </div>
            </div>

            {/* Significant Factor (Prominent Highlight Selector) & Leadership Role */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
              <div>
                <label className="block text-xs font-bold text-amber-400 uppercase tracking-wider mb-1">
                  Significant Factor (Tactical Identity)
                </label>
                <select
                  value={significantFactor}
                  onChange={(e) => setSignificantFactor(e.target.value)}
                  className="w-full h-11 px-3 text-sm font-bold rounded-xl border border-amber-400/60 bg-surface-2 text-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                >
                  <option value="">None (Standard Role)</option>
                  {SIGNIFICANT_FACTORS.map((sf) => (
                    <option key={sf} value={sf}>
                      ⭐ {sf}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-foreground uppercase tracking-wider mb-1">
                  Leadership Role
                </label>
                <select
                  value={leadershipRole}
                  onChange={(e) => setLeadershipRole(e.target.value as any)}
                  className="w-full h-11 px-3 text-sm font-bold rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400 focus:ring-2 focus:ring-amber-400/20"
                >
                  <option value="none">None (Squad Player)</option>
                  <option value="captain">Captain (C)</option>
                  <option value="vice_captain">Vice-Captain (VC)</option>
                </select>
              </div>
            </div>

            {/* Secondary Positions (Clean Compact Dropdown Selector) */}
            <div className="space-y-1.5">
              <label className="block text-xs font-bold text-foreground uppercase tracking-wider">
                Can Also Play (Versatility)
              </label>
              <div className="flex items-center gap-2">
                <select
                  value=""
                  onChange={(e) => {
                    if (e.target.value && !canAlsoPlay.includes(e.target.value)) {
                      setCanAlsoPlay([...canAlsoPlay, e.target.value]);
                    }
                  }}
                  className="flex-1 h-10 px-3 text-xs sm:text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                >
                  <option value="">+ Add versatile position...</option>
                  {COMMON_POSITIONS.filter((p) => p !== position && !canAlsoPlay.includes(p)).map((p) => (
                    <option key={p} value={p}>
                      {p}
                    </option>
                  ))}
                </select>
              </div>
              {canAlsoPlay.length > 0 && (
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {canAlsoPlay.map((p) => (
                    <span
                      key={p}
                      className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-mono font-bold bg-amber-400 text-slate-950 border border-amber-300 shadow-sm"
                    >
                      <span>{p}</span>
                      <button
                        type="button"
                        onClick={() => toggleSecondaryPosition(p)}
                        className="hover:text-red-900 font-bold ml-0.5"
                      >
                        ×
                      </button>
                    </span>
                  ))}
                </div>
              )}
            </div>

            {/* Compact Collapsible Strengths & Weaknesses */}
            <div className="pt-1">
              <button
                type="button"
                onClick={() => setShowTraits(!showTraits)}
                className="text-xs font-mono font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1.5"
              >
                <span>{showTraits ? "− Hide Player Traits" : "+ Add Strengths & Weaknesses (Optional)"}</span>
              </button>

              {showTraits && (
                <div className="mt-2.5 p-3 rounded-2xl border border-white/10 bg-slate-950/60 space-y-3">
                  {/* Tactical Strengths Dropdown */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-mono uppercase text-emerald-400 font-bold">
                      Tactical Strengths
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value && !selectedStrengths.includes(e.target.value)) {
                            setSelectedStrengths([...selectedStrengths, e.target.value]);
                          }
                        }}
                        className="flex-1 h-9 px-3 text-xs rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-emerald-400"
                      >
                        <option value="">+ Select strength from list...</option>
                        {CURATED_STRENGTHS.filter((s) => !selectedStrengths.includes(s)).map((s) => (
                          <option key={s} value={s}>
                            {s}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 mt-1">
                      <input
                        type="text"
                        placeholder="Or custom strength..."
                        value={customStrength}
                        onChange={(e) => setCustomStrength(e.target.value)}
                        className="h-8 px-2.5 text-xs rounded-lg border border-white/15 bg-surface-2 text-white focus:outline-none focus:border-emerald-400 flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleAddCustomStrength}
                        className="h-8 px-2.5 text-xs font-bold"
                      >
                        Add
                      </Button>
                    </div>

                    {selectedStrengths.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedStrengths.map((s) => (
                          <span
                            key={s}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-medium bg-emerald-500 text-slate-950 font-bold border border-emerald-400 shadow-xs"
                          >
                            <span>{s}</span>
                            <button
                              type="button"
                              onClick={() => toggleStrength(s)}
                              className="hover:text-red-900 font-bold ml-0.5"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Focus Areas / Weaknesses Dropdown */}
                  <div className="space-y-1.5">
                    <label className="block text-[11px] font-mono uppercase text-amber-400 font-bold">
                      Focus Areas / Weaknesses
                    </label>
                    <div className="flex items-center gap-2">
                      <select
                        value=""
                        onChange={(e) => {
                          if (e.target.value && !selectedWeaknesses.includes(e.target.value)) {
                            setSelectedWeaknesses([...selectedWeaknesses, e.target.value]);
                          }
                        }}
                        className="flex-1 h-9 px-3 text-xs rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                      >
                        <option value="">+ Select focus area from list...</option>
                        {CURATED_WEAKNESSES.filter((w) => !selectedWeaknesses.includes(w)).map((w) => (
                          <option key={w} value={w}>
                            {w}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div className="flex items-center gap-1.5 mt-1">
                      <input
                        type="text"
                        placeholder="Or custom weakness..."
                        value={customWeakness}
                        onChange={(e) => setCustomWeakness(e.target.value)}
                        className="h-8 px-2.5 text-xs rounded-lg border border-white/15 bg-surface-2 text-white focus:outline-none focus:border-amber-400 flex-1"
                      />
                      <Button
                        type="button"
                        size="sm"
                        variant="secondary"
                        onClick={handleAddCustomWeakness}
                        className="h-8 px-2.5 text-xs font-bold"
                      >
                        Add
                      </Button>
                    </div>

                    {selectedWeaknesses.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {selectedWeaknesses.map((w) => (
                          <span
                            key={w}
                            className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-lg text-xs font-medium bg-amber-400 text-slate-950 font-bold border border-amber-300 shadow-xs"
                          >
                            <span>{w}</span>
                            <button
                              type="button"
                              onClick={() => toggleWeakness(w)}
                              className="hover:text-red-900 font-bold ml-0.5"
                            >
                              ×
                            </button>
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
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
                <span>Create & Field into {slot.label}</span>
              </Button>
            </div>
          </form>
        )}
      </div>
    </BottomSheet>
  );
}

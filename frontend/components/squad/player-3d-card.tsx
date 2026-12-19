"use client";

import React, { useEffect, useState, useRef } from "react";
import { PlayerRosterItem, api } from "@/lib/api";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { HoldToConfirmButton } from "@/components/ui/hold-to-confirm-button";
import { useDialogFocusTrap } from "@/components/ui/bottom-sheet";
import { useAnimatedPresence } from "@/lib/use-animated-presence";
import {
  X,
  RotateCw,
  Edit3,
  Check,
  Save,
  Shield,
  Camera,
  Trash2,
  Plus,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { getPlayerInitials, getAvatarColorClass } from "@/lib/neutral-squad";
import { InitialsAvatar, isGeneratedAvatarUrl } from "@/components/avatars/initials-avatar";
import {
  ATTRIBUTE_CATALOG,
  ATTRIBUTE_KEYS,
  deriveAttributes,
  overallRating,
  toEnginePlayer,
  validatePlayerForm,
  type AnyAttributeKey,
  type AttributeKey,
} from "@/lib/engine";
import { PlayerTraitsFields } from "./player-traits-fields";
import { CURATED_STRENGTHS, CURATED_WEAKNESSES, SIGNIFICANT_FACTORS, compressImageToDataUrl } from "../modals/assign-slot-modal";
import { useAppStore } from "@/lib/app-store";
import { computeManagerFit, formatManagerFit, MANAGER_FIT_LABEL } from "@/lib/manager-fit";

export interface Player3DCardProps {
  player: PlayerRosterItem;
  slotLabel?: string;
  isOpen: boolean;
  onClose: () => void;
  onRemoveFromPitch?: () => void;
  onUpdatePlayer?: (updatedPlayer: PlayerRosterItem) => void;
  onDeletePlayer?: (playerId: string) => void;
  teamId?: string;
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

export function Player3DCard({
  player,
  slotLabel,
  isOpen,
  onClose,
  onRemoveFromPitch,
  onUpdatePlayer,
  onDeletePlayer,
  teamId,
}: Player3DCardProps) {
  const { selectedManager } = useAppStore();
  const managerFitDelta = computeManagerFit(player as unknown as Record<string, unknown>, selectedManager);
  const [isFlipped, setIsFlipped] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // Edit form state
  const [editName, setEditName] = useState(player.name);
  const [editNumber, setEditNumber] = useState(player.number);
  const [editPosition, setEditPosition] = useState(player.position);
  const [editFoot, setEditFoot] = useState<"Right" | "Left" | "Both">(player.preferredFoot || "Right");
  const [editLeadershipRole, setEditLeadershipRole] = useState<"none" | "captain" | "vice_captain">(
    player.leadershipRole || "none"
  );
  const [editSignificantFactor, setEditSignificantFactor] = useState<string>(
    player.significantFactor || ""
  );
  const [editCanAlsoPlay, setEditCanAlsoPlay] = useState<string[]>(
    player.canAlsoPlay && player.canAlsoPlay.length > 0
      ? player.canAlsoPlay
      : getDefaultSecondaryPositions(player.position)
  );
  const [editAvatarUrl, setEditAvatarUrl] = useState<string | undefined>(player.avatarUrl);
  const [editStrengths, setEditStrengths] = useState<string[]>(player.strengths || []);
  const [editWeaknesses, setEditWeaknesses] = useState<string[]>(player.weaknesses || []);
  const [editExplicitAttrs, setEditExplicitAttrs] = useState<Partial<Record<AnyAttributeKey, number>>>(
    (player as any).explicitAttributes || {}
  );

  const [confirmDelete, setConfirmDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [editError, setEditError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const { rendered, isExiting } = useAnimatedPresence(isOpen, 150);
  useDialogFocusTrap(isOpen, dialogRef, onClose);

  // Sync state if player prop changes
  useEffect(() => {
    setEditName(player.name);
    setEditNumber(player.number);
    setEditPosition(player.position);
    setEditFoot(player.preferredFoot || "Right");
    setEditLeadershipRole(player.leadershipRole || "none");
    setEditSignificantFactor(player.significantFactor || "");
    setEditCanAlsoPlay(
      player.canAlsoPlay && player.canAlsoPlay.length > 0
        ? player.canAlsoPlay
        : getDefaultSecondaryPositions(player.position)
    );
    setEditAvatarUrl(player.avatarUrl);
    setEditStrengths(player.strengths || []);
    setEditWeaknesses(player.weaknesses || []);
    setEditExplicitAttrs((player as any).explicitAttributes || {});
    setConfirmDelete(false);
    setEditError(null);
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

  if (!rendered) return null;

  const canAlsoPlayList =
    player.canAlsoPlay && player.canAlsoPlay.length > 0
      ? player.canAlsoPlay
      : getDefaultSecondaryPositions(player.position);

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      compressImageToDataUrl(file, (dataUrl) => {
        setEditAvatarUrl(dataUrl);
      });
    }
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePlayerForm({
      name: editName,
      number: editNumber,
      position: editPosition,
      preferredFoot: editFoot,
      canAlsoPlay: editCanAlsoPlay,
      strengths: editStrengths,
      weaknesses: editWeaknesses,
      significantFactor: editSignificantFactor || undefined,
      explicitAttributes: Object.keys(editExplicitAttrs).length > 0 ? editExplicitAttrs : undefined,
    });
    if (!validation.success || !validation.data) {
      setEditError(validation.error || "Please check the player's name, shirt number, and position.");
      return;
    }
    setEditError(null);
    setSaving(true);
    const updated: PlayerRosterItem & { explicitAttributes?: Partial<Record<AnyAttributeKey, number>> } = {
      ...player,
      name: validation.data.name,
      number: validation.data.number,
      position: validation.data.position.toUpperCase(),
      preferredFoot: validation.data.preferredFoot,
      leadershipRole: editLeadershipRole,
      significantFactor: validation.data.significantFactor || undefined,
      canAlsoPlay: validation.data.canAlsoPlay,
      avatarUrl: editAvatarUrl,
      strengths: validation.data.strengths,
      weaknesses: validation.data.weaknesses,
      explicitAttributes: validation.data.explicitAttributes,
    };

    try {
      await api.updatePlayer(player.id, {
        name: updated.name,
        number: updated.number,
        position: updated.position,
        preferredFoot: updated.preferredFoot,
        leadershipRole: updated.leadershipRole,
        significantFactor: updated.significantFactor,
        canAlsoPlay: updated.canAlsoPlay,
        avatarUrl: updated.avatarUrl,
        strengths: updated.strengths,
        weaknesses: updated.weaknesses,
      }, teamId);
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

  const handleDeletePlayer = async () => {
    setDeleting(true);
    try {
      await api.removePlayer(player.id, teamId);
    } catch (err) { }
    if (onDeletePlayer) {
      onDeletePlayer(player.id);
    }
    setDeleting(false);
    onClose();
  };

  const hasAnyTraits =
    (player.strengths && player.strengths.length > 0) ||
    (player.weaknesses && player.weaknesses.length > 0);

  return (
    <div
      className={cn(
        "fixed inset-0 z-50 flex items-center justify-center p-4",
        isExiting && "pointer-events-none"
      )}
    >
      {/* Dimmed backdrop */}
      <div
        className={cn(
          "fixed inset-0 bg-black/80 backdrop-blur-md",
          isExiting ? "animate-backdrop-out" : "animate-backdrop-in"
        )}
        onClick={onClose}
        aria-hidden="true"
      />

      {/* 3D Perspective Card Container with Luxurious Golden Rim Glow on Hover */}
      <div
        ref={dialogRef}
        className={cn(
          "relative z-10 w-full max-w-[480px] max-h-[92vh] overflow-y-auto focus:outline-none",
          isExiting ? "animate-modal-out" : "animate-modal-in"
        )}
        style={{ perspective: "1200px" }}
        role="dialog"
        aria-modal="true"
        tabIndex={-1}
        aria-label={`${player.name} Tactical Card`}
      >
        <div
          className={cn(
            "relative w-full transition-transform duration-300 ease-[cubic-bezier(0.22,1,0.36,1)] rounded-modal",
            "[transform-style:preserve-3d]",
            isFlipped && "[transform:rotateY(180deg)]"
          )}
        >
          {/* ==================== FRONT FACE ==================== */}
          <div
            className={cn(
              "dark-surface w-full rounded-modal border-2 border-white/20 bg-slate-950/95 text-foreground shadow-[0_25px_60px_rgba(0,0,0,0.85)] p-5 sm:p-6 backdrop-blur-2xl transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
              "hover:border-amber-400/80 hover:shadow-[0_0_32px_rgba(251,191,36,0.28)]",
              "[backface-visibility:hidden]"
            )}
          >
            {/* Top Bar Controls */}
            <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
              <div className="flex items-center gap-2">
                <span className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
                  <Shield className="w-3.5 h-3.5 text-amber-400" />
                  Tactical Badge
                </span>
                {slotLabel && (
                  <Badge
                    variant="primary"
                    size="sm"
                    className="bg-emerald-950/90 !text-emerald-200 border-emerald-400/50"
                  >
                    Slot: {slotLabel}
                  </Badge>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                className="min-w-[44px] min-h-[44px] flex items-center justify-center rounded-xl text-muted hover:text-white hover:bg-white/10 transition-colors shrink-0"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {!isEditing ? (
              /* ===== NORMAL VIEW MODE ===== */
              <div className="py-4 space-y-4">
                {/* Main Hero Row: Big Avatar Photo or Jersey Number */}
                <div className="flex items-center gap-4">
                  <div className={cn("relative w-20 h-20 sm:w-22 sm:h-22 rounded-2xl border-2 border-amber-400/80 shadow-[0_0_24px_rgba(251,191,36,0.3)] flex items-center justify-center font-mono font-black text-2xl sm:text-3xl shrink-0 overflow-hidden", getAvatarColorClass(player.name || player.id))}>
                    {!isGeneratedAvatarUrl(player.avatarUrl) ? (
                      <img
                        src={player.avatarUrl}
                        alt={player.name}
                        width={80}
                        height={80}
                        className="w-full h-full object-cover object-top"
                      />
                    ) : (
                      <InitialsAvatar name={player.name} size={80} className="w-full h-full" />
                    )}
                    <span className="absolute bottom-0 left-0 px-2 py-0.5 rounded-tr-lg text-xs font-mono font-black bg-slate-950/95 text-amber-300 border-t border-r border-amber-400/60 shadow-md">
                      #{player.number}
                    </span>
                  </div>

                  {/* Name & Primary Role */}
                  <div className="flex-1 min-w-0">
                    <h3 className="text-xl sm:text-2xl font-black text-white tracking-tight truncate">
                      {player.name}
                    </h3>
                    <div className="flex flex-wrap items-center gap-2 mt-1.5">
                      <span
                        data-testid="card-ovr"
                        className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-emerald-500/25 text-emerald-300 border border-emerald-400/60 shadow-md"
                      >
                        OVR {overallRating(toEnginePlayer(player).value, slotLabel || player.position).value}
                      </span>
                      <span
                        data-testid="card-manager-fit"
                        title={MANAGER_FIT_LABEL}
                        aria-label={`${MANAGER_FIT_LABEL}: ${formatManagerFit(managerFitDelta)}`}
                        className={cn(
                          "px-2 py-0.5 rounded-badge text-sm font-mono font-bold border",
                          managerFitDelta > 0
                            ? "bg-emerald-500/15 text-emerald-300 border-emerald-400/35"
                            : managerFitDelta < 0
                              ? "bg-amber-500/15 text-amber-200/80 border-amber-400/30"
                              : "bg-white/10 text-muted border-white/15"
                        )}
                      >
                        Fit {formatManagerFit(managerFitDelta)} — {MANAGER_FIT_LABEL}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-emerald-400 text-slate-950 uppercase shadow-md">
                        {player.position}
                      </span>
                      {player.leadershipRole === "captain" && (
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-gradient-to-r from-amber-400 to-yellow-500 text-slate-950 uppercase shadow-md border border-amber-300">
                          Captain (C)
                        </span>
                      )}
                      {player.leadershipRole === "vice_captain" && (
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-black bg-white text-slate-950 uppercase shadow-md border border-white">
                          Vice-Captain (VC)
                        </span>
                      )}
                      {player.significantFactor ? (
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-amber-400/20 text-amber-300 border border-amber-400/40 shadow-xs">
                          {player.significantFactor}
                        </span>
                      ) : (
                        <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-white/10 text-muted border border-white/10">
                          Role: None
                        </span>
                      )}
                      <span className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-white/10 text-white/90 border border-white/15">
                        {player.preferredFoot || "Right"} Foot
                      </span>
                    </div>
                  </div>
                </div>

                {/* Top 6 & Weakest 2 Attributes */}
                {(() => {
                  const engPlayer = toEnginePlayer(player).value;
                  const derived = deriveAttributes(engPlayer).value.attributes;
                  const isGk = engPlayer.position === "GK";
                  const entries = ATTRIBUTE_KEYS.filter(
                    (k) => isGk || ATTRIBUTE_CATALOG[k].category !== "goalkeeping"
                  )
                    .map((k) => ({ key: k, label: ATTRIBUTE_CATALOG[k].label, val: derived[k] }))
                    .sort((a, b) => b.val - a.val);
                  const top6 = entries.slice(0, 6);
                  const weakest2 = entries.slice(-2).reverse();
                  return (
                    <div
                      data-testid="card-attr-bars"
                      className="p-3 rounded-inner bg-surface-2/60 border border-white/10 space-y-2.5"
                    >
                      <div className="text-xs font-mono uppercase tracking-wider text-emerald-400 font-bold">
                        Top 6 Attributes
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                        {top6.map((item) => (
                          <div key={item.key} className="space-y-0.5">
                            <div className="flex justify-between text-xs font-mono">
                              <span className="text-foreground/90 truncate">{item.label}</span>
                              <span className="font-bold text-emerald-300 tabular-nums">{item.val}</span>
                            </div>
                            <div className="h-1.5 rounded-badge bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-badge bg-emerald-400"
                                style={{ width: `${item.val}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                      <div className="text-xs font-mono uppercase tracking-wider text-amber-400 font-bold pt-1">
                        Weakest 2
                      </div>
                      <div className="grid grid-cols-2 gap-x-3 gap-y-1.5">
                        {weakest2.map((item) => (
                          <div key={item.key} className="space-y-0.5">
                            <div className="flex justify-between text-xs font-mono">
                              <span className="text-foreground/90 truncate">{item.label}</span>
                              <span className="font-bold text-amber-300 tabular-nums">{item.val}</span>
                            </div>
                            <div className="h-1.5 rounded-badge bg-white/10 overflow-hidden">
                              <div
                                className="h-full rounded-badge bg-amber-400"
                                style={{ width: `${item.val}%` }}
                              />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  );
                })()}

                {/* Versatility: Can Also Play */}
                <div className="p-3 rounded-inner bg-surface-2/60 border border-white/10 space-y-1.5">
                  <div className="text-xs font-mono uppercase tracking-wider text-muted font-bold">
                    Can Also Play (Versatility)
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {canAlsoPlayList.length > 0 ? (
                      canAlsoPlayList.map((pos) => (
                        <span
                          key={pos}
                          className="px-2.5 py-0.5 rounded-lg text-xs font-mono font-bold bg-emerald-950/60 border border-emerald-400/40 text-emerald-300 shadow-xs"
                        >
                          {pos}
                        </span>
                      ))
                    ) : (
                      <span className="text-xs text-muted">Specialist role only</span>
                    )}
                  </div>
                </div>

                {/* Curated Strengths & Weaknesses (Zero Random Defaults) */}
                {hasAnyTraits ? (
                  <div className="space-y-2.5">
                    {player.strengths && player.strengths.length > 0 && (
                      <div className="p-3 rounded-2xl bg-emerald-950/20 border border-emerald-400/30 space-y-1.5">
                        <span className="text-xs font-mono uppercase text-emerald-400 font-bold block">
                          Strengths
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {player.strengths.map((str, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-0.5 rounded-lg text-xs bg-emerald-950/80 text-emerald-300 border border-emerald-400/40 font-medium"
                            >
                              {str}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}

                    {player.weaknesses && player.weaknesses.length > 0 && (
                      <div className="p-3 rounded-2xl bg-amber-950/20 border border-amber-400/30 space-y-1.5">
                        <span className="text-xs font-mono uppercase text-amber-400 font-bold block">
                          Focus Areas / Weaknesses
                        </span>
                        <div className="flex flex-wrap gap-1.5">
                          {player.weaknesses.map((w, i) => (
                            <span
                              key={i}
                              className="px-2.5 py-0.5 rounded-lg text-xs bg-amber-950/80 text-amber-300 border border-amber-400/40 font-medium"
                            >
                              {w}
                            </span>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                ) : (
                  /* Clean Empty State */
                  <div className="p-3 rounded-2xl border border-dashed border-white/15 bg-white/5 flex items-center justify-between gap-3">
                    <span className="text-xs text-muted">No traits selected — click Edit to choose</span>
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => setIsEditing(true)}
                      className="text-sm h-8 border-amber-400/60 text-amber-300 hover:bg-amber-400/10 font-bold"
                    >
                      <Edit3 className="w-3.5 h-3.5 mr-1" />
                      Edit
                    </Button>
                  </div>
                )}

                {/* Bottom Action Buttons: Edit, Flip, Bench, Delete */}
                <div className="pt-2 space-y-2">
                  {confirmDelete ? (
                    <div className="p-3 rounded-2xl border border-red-500/60 bg-red-950/70 text-sm flex flex-wrap items-center justify-between gap-3 shadow-lg">
                      <div className="flex items-center gap-2 text-red-200 font-bold">
                        <Trash2 className="w-4 h-4 text-red-400 shrink-0" />
                        <span>Remove {player.name} from squad?</span>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <HoldToConfirmButton
                          data-testid="player-delete-confirm-btn"
                          label="Hold to Delete"
                          holdingLabel="Hold 2s..."
                          durationMs={2000}
                          disabled={deleting}
                          onConfirm={() => void handleDeletePlayer()}
                          className="px-3 text-sm"
                        />
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setConfirmDelete(false)}
                          className="min-h-[44px] text-sm px-3 text-slate-200 hover:text-white"
                        >
                          Cancel
                        </Button>
                      </div>
                    </div>
                  ) : (
                    <div className="flex items-center gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => setIsEditing(true)}
                        className="flex-1 gap-1.5 text-sm font-bold border-white/20 hover:border-amber-400 hover:text-amber-300"
                      >
                        <Edit3 className="w-4 h-4" />
                        <span>Edit Profile</span>
                      </Button>

                      <Button
                        variant="primary"
                        size="sm"
                        onClick={() => setIsFlipped(true)}
                        className="flex-1 gap-1.5 text-sm font-bold shadow-lg"
                      >
                        <RotateCw className="w-4 h-4" />
                        <span>Tactical View</span>
                      </Button>

                      {onRemoveFromPitch && (
                        <Button
                          variant="secondary"
                          size="sm"
                          onClick={() => {
                            onRemoveFromPitch();
                            onClose();
                          }}
                          className="text-sm font-bold shrink-0 px-3 border-white/20"
                          title="Move player to bench"
                        >
                          Bench
                        </Button>
                      )}

                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => setConfirmDelete(true)}
                        className="text-sm font-bold shrink-0 px-2.5 text-muted hover:text-bad hover:bg-bad/10 border border-white/10"
                        title="Remove player from squad"
                        aria-label="Remove player from squad"
                      >
                        <Trash2 className="w-4 h-4" />
                      </Button>
                    </div>
                  )}
                </div>
              </div>
            ) : (
              /* ===== INLINE EDIT FORM MODE ===== */
              <form onSubmit={handleSaveEdit} noValidate className="py-3 space-y-3.5">
                <div className="flex items-center justify-between pb-1 border-b border-white/10">
                  <span className="text-xs font-mono uppercase text-amber-400 font-bold">
                    Edit Player Attributes
                  </span>
                  <button
                    type="button"
                    onClick={() => setIsEditing(false)}
                    className="text-sm text-muted hover:text-white"
                  >
                    Cancel
                  </button>
                </div>

                {/* Photo Upload Area */}
                <div className="flex items-center gap-3">
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    aria-label="Upload player photo file"
                    onChange={handleFileChange}
                    className="hidden"
                  />
                  <div className="relative shrink-0">
                    <button
                      type="button"
                      onClick={() => fileInputRef.current?.click()}
                      aria-label="Change player photo"
                      className={cn(
                        "w-16 h-16 rounded-2xl border-2 border-dashed flex flex-col items-center justify-center cursor-pointer transition-all overflow-hidden",
                        editAvatarUrl
                          ? "border-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.3)]"
                          : "border-white/25 hover:border-amber-400 bg-surface-2 text-muted hover:text-white"
                      )}
                      title="Change player photo"
                    >
                      {!isGeneratedAvatarUrl(editAvatarUrl) ? (
                        <img
                          src={editAvatarUrl}
                          alt={editName.trim() ? `${editName.trim()} photo preview` : "Player photo preview"}
                          width={64}
                          height={64}
                          className="w-full h-full object-cover"
                        />
                      ) : (
                        <>
                          <Camera className="w-5 h-5 text-amber-400/80 mb-0.5" aria-hidden="true" />
                          <span className="text-xs font-mono font-bold text-muted">Photo</span>
                        </>
                      )}
                    </button>
                    {!isGeneratedAvatarUrl(editAvatarUrl) && (
                      <button
                        type="button"
                        aria-label="Remove player photo"
                        onClick={() => setEditAvatarUrl(undefined)}
                        className="absolute -top-1 -right-1 w-5 h-5 bg-black/80 rounded-control flex items-center justify-center text-white hover:text-bad"
                      >
                        <X className="w-3 h-3" />
                      </button>
                    )}
                  </div>

                  <div className="flex-1">
                    <label htmlFor="edit-player-name" className="block text-sm font-mono uppercase text-muted mb-1 font-bold">
                      Full Name
                    </label>
                    <input
                      id="edit-player-name"
                      type="text"
                      required
                      value={editName}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        if (editError) setEditError(null);
                      }}
                      className="w-full h-10 px-3 text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400"
                    />
                  </div>
                </div>

                {/* Jersey, Position, Foot */}
                <div className="grid grid-cols-3 gap-2.5">
                  <div>
                    <label htmlFor="edit-player-number" className="block text-sm font-mono uppercase text-muted mb-1 font-bold">
                      Jersey #
                    </label>
                    <input
                      id="edit-player-number"
                      type="number"
                      min={1}
                      max={99}
                      required
                      value={editNumber}
                      onChange={(e) => {
                        setEditNumber(Number(e.target.value));
                        if (editError) setEditError(null);
                      }}
                      className="w-full h-10 px-3 text-sm font-mono rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400 font-bold"
                    />
                  </div>

                  <div>
                    <label htmlFor="edit-player-position" className="block text-sm font-mono uppercase text-muted mb-1 font-bold">
                      Position
                    </label>
                    <select
                      id="edit-player-position"
                      value={editPosition}
                      onChange={(e) => setEditPosition(e.target.value)}
                      className="w-full h-10 px-2 text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400 font-bold"
                    >
                      {ALL_POSITIONS.map((p) => (
                        <option key={p} value={p}>
                          {p}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label htmlFor="edit-player-foot" className="block text-sm font-mono uppercase text-muted mb-1 font-bold">
                      Foot
                    </label>
                    <select
                      id="edit-player-foot"
                      value={editFoot}
                      onChange={(e) => setEditFoot(e.target.value as any)}
                      className="w-full h-10 px-2 text-sm rounded-xl border border-white/20 bg-surface-2 text-white focus:outline-none focus:border-amber-400 font-bold"
                    >
                      <option value="Right">Right</option>
                      <option value="Left">Left</option>
                      <option value="Both">Both</option>
                    </select>
                  </div>
                </div>

                <PlayerTraitsFields
                  name={editName}
                  position={editPosition}
                  preferredFoot={editFoot}
                  role={editSignificantFactor}
                  onRoleChange={setEditSignificantFactor}
                  canAlsoPlay={editCanAlsoPlay}
                  onCanAlsoPlayChange={setEditCanAlsoPlay}
                  strengths={editStrengths}
                  onStrengthsChange={setEditStrengths}
                  weaknesses={editWeaknesses}
                  onWeaknessesChange={setEditWeaknesses}
                  explicitAttributes={editExplicitAttrs}
                  onExplicitAttributesChange={setEditExplicitAttrs}
                />

                {editError && (
                  <p role="alert" className="text-sm font-medium text-bad">
                    {editError}
                  </p>
                )}

                {/* Form Buttons */}
                <div className="pt-2 flex items-center gap-2">
                  <Button
                    type="submit"
                    variant="primary"
                    size="sm"
                    disabled={saving}
                    className="flex-1 gap-2 text-sm font-bold bg-amber-400 hover:bg-amber-300 text-slate-950 shadow-md"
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
                    className="text-sm border-white/20"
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
              "dark-surface absolute inset-0 w-full h-full rounded-modal border-2 border-amber-400/60 bg-slate-950/98 text-foreground shadow-[0_25px_60px_rgba(0,0,0,0.85)] p-5 sm:p-6 backdrop-blur-2xl flex flex-col justify-between transition-all duration-200 ease-[cubic-bezier(0.22,1,0.36,1)]",
              "hover:border-amber-400/90 hover:shadow-[0_0_32px_rgba(251,191,36,0.28)]",
              "[backface-visibility:hidden] [transform:rotateY(180deg)]"
            )}
          >
            <div>
              {/* Back Header */}
              <div className="flex items-center justify-between pb-3.5 border-b border-white/10">
                <span className="text-sm font-bold text-amber-400 flex items-center gap-1.5">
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

              {hasAnyTraits ? (
                <div className="mt-4 space-y-4">
                  {/* Strengths */}
                  {player.strengths && player.strengths.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono uppercase text-emerald-400 font-bold block">
                        Tactical Strengths
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {player.strengths.map((str, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-xl text-xs bg-emerald-950/80 text-emerald-300 border border-emerald-400/30 font-medium"
                          >
                            {str}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Tactical Focus Areas */}
                  {player.weaknesses && player.weaknesses.length > 0 && (
                    <div className="space-y-1.5">
                      <span className="text-xs font-mono uppercase text-amber-400 font-bold block">
                        Focus Areas / Weaknesses
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {player.weaknesses.map((foc, i) => (
                          <span
                            key={i}
                            className="px-2.5 py-1 rounded-xl text-xs bg-amber-950/80 text-amber-300 border border-amber-400/30 font-medium"
                          >
                            {foc}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>
              ) : (
                <div className="mt-8 text-center p-6 rounded-2xl border border-dashed border-white/15 bg-white/5 space-y-3">
                  <span className="text-xs text-muted block">No traits selected — click Edit to choose</span>
                  <Button
                    variant="outline"
                    size="sm"
                    onClick={() => {
                      setIsFlipped(false);
                      setIsEditing(true);
                    }}
                    className="text-sm border-amber-400/60 text-amber-300 hover:bg-amber-400/10 font-bold"
                  >
                    <Edit3 className="w-3.5 h-3.5 mr-1" />
                    Edit Traits
                  </Button>
                </div>
              )}
            </div>

            {/* Back Footer Return Button */}
            <div className="pt-4 border-t border-white/10 flex items-center justify-between">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setIsFlipped(false)}
                className="gap-2 text-sm font-bold w-full border-white/20 hover:border-amber-400 hover:text-amber-300"
              >
                <RotateCw className="w-4 h-4" aria-hidden="true" />
                <span>Return to Profile</span>
              </Button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

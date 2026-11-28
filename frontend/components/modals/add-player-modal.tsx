"use client";

import React, { useState, useEffect, useRef } from "react";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { api, PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Camera, X } from "lucide-react";
import { cn } from "@/lib/utils";
import { compressImageToDataUrl } from "./assign-slot-modal";
import { PlayerTraitsFields } from "@/components/squad/player-traits-fields";
import { validatePlayerForm, type AnyAttributeKey } from "@/lib/engine";

interface AddPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayerAdded: (newPlayer: PlayerRosterItem) => void;
}

const COMMON_POSITIONS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LW", "RW", "ST"];

export function AddPlayerModal({ isOpen, onClose, onPlayerAdded }: AddPlayerModalProps) {
  const { session } = useAuth();
  const { t } = useAppStore();
  const [name, setName] = useState("");
  const [number, setNumber] = useState(16);
  const [position, setPosition] = useState("CM");
  const [preferredFoot, setPreferredFoot] = useState<"Right" | "Left" | "Both">("Right");
  const [canAlsoPlay, setCanAlsoPlay] = useState<string[]>([]);
  const [strengths, setStrengths] = useState<string[]>([]);
  const [weaknesses, setWeaknesses] = useState<string[]>([]);
  const [avatarUrl, setAvatarUrl] = useState<string | undefined>(undefined);
  const [status, setStatus] = useState<PlayerStatus>("starter");
  const [significantFactor, setSignificantFactor] = useState<string>("");
  const [explicitAttributes, setExplicitAttributes] = useState<Partial<Record<AnyAttributeKey, number>>>({});
  const [leadershipRole, setLeadershipRole] = useState<"none" | "captain" | "vice_captain">("none");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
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

  const handlePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      compressImageToDataUrl(file, (dataUrl) => setAvatarUrl(dataUrl));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const validation = validatePlayerForm({
      name,
      number,
      position,
      preferredFoot,
      canAlsoPlay,
      strengths,
      weaknesses,
      significantFactor: significantFactor || undefined,
      explicitAttributes: Object.keys(explicitAttributes).length > 0 ? explicitAttributes : undefined,
    });
    if (!validation.success || !validation.data) {
      setError(validation.error || t["addPlayer.errorName"] || "Please enter the player's name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const payload = {
        name: validation.data.name,
        number: validation.data.number,
        position: validation.data.position.toUpperCase(),
        status,
        playing: status === "starter",
        teamId: session?.team?.id,
        preferredFoot: validation.data.preferredFoot,
        canAlsoPlay: validation.data.canAlsoPlay,
        strengths: validation.data.strengths,
        weaknesses: validation.data.weaknesses,
        avatarUrl,
        significantFactor: validation.data.significantFactor || undefined,
        explicitAttributes: validation.data.explicitAttributes,
        leadershipRole,
      };
      const res = await api.addPlayer(payload);
      const createdPlayer: PlayerRosterItem & { explicitAttributes?: Partial<Record<AnyAttributeKey, number>> } = {
        ...payload,
        ...res?.player,
        id: res?.player?.id || `ply_${Date.now().toString(36)}`,
        name: payload.name,
        number: payload.number,
        position: payload.position,
        preferredFoot: payload.preferredFoot,
        canAlsoPlay: payload.canAlsoPlay,
        strengths: payload.strengths,
        weaknesses: payload.weaknesses,
        avatarUrl: payload.avatarUrl,
        significantFactor: payload.significantFactor,
        explicitAttributes: payload.explicitAttributes,
        leadershipRole: payload.leadershipRole,
        reportCount: res?.player?.reportCount ?? 0,
      };
      onPlayerAdded(createdPlayer);
      setName("");
      setPreferredFoot("Right");
      setCanAlsoPlay([]);
      setStrengths([]);
      setWeaknesses([]);
      setAvatarUrl(undefined);
      setSignificantFactor("");
      setExplicitAttributes({});
      setLeadershipRole("none");
      setNumber((n) => n + 1);
      onClose();
    } catch (err: any) {
      setError(err.message || t["addPlayer.errorRosterFull"] || "Failed to add player. Roster may have reached 40 players.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t["addPlayer.modalTitle"] || "Add Player to Roster"}
      description={t["addPlayer.modalDesc"] || "Register a new player in the squad (up to 40 players)."}
    >
      <form onSubmit={handleSubmit} className="space-y-3.5 pt-1 max-h-[75vh] overflow-y-auto pr-1">
        {error && (
          <div className="p-3 text-xs rounded-lg border border-bad/30 bg-bad/10 text-bad">
            {error}
          </div>
        )}

        {/* Photo Upload & Name */}
        <div className="flex items-center gap-3">
          <div className="relative shrink-0">
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="w-14 h-14 rounded-2xl border-2 border-dashed border-white/20 hover:border-amber-400 bg-surface-2 flex items-center justify-center overflow-hidden transition-colors"
              title="Upload player photo"
            >
              {avatarUrl ? (
                <img src={avatarUrl} alt="Preview" className="w-full h-full object-cover object-top" />
              ) : (
                <Camera className="w-5 h-5 text-muted" />
              )}
            </button>
            {avatarUrl && (
              <button
                type="button"
                onClick={() => setAvatarUrl(undefined)}
                className="absolute -top-1.5 -right-1.5 w-5 h-5 rounded-full bg-red-500 text-white flex items-center justify-center shadow"
              >
                <X className="w-3 h-3" />
              </button>
            )}
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              onChange={handlePhotoUpload}
              className="hidden"
            />
          </div>

          <div className="flex-1">
            <label className="block text-xs font-bold text-foreground mb-1">
              {t["addPlayer.nameLabel"] || "Player Name"}
            </label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder={t["addPlayer.namePlaceholder"] || "e.g. Kiro, Dax"}
              className="w-full h-11 px-3.5 text-sm rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>
        </div>

        <div className="grid grid-cols-3 gap-2.5">
          <div>
            <label className="block text-xs font-bold text-foreground mb-1">
              {t["addPlayer.numberLabel"] || "Number"}
            </label>
            <input
              type="number"
              min={1}
              max={99}
              required
              value={number}
              onChange={(e) => setNumber(Number(e.target.value))}
              className="w-full h-10 px-3 text-sm font-mono rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1">
              {t["addPlayer.positionLabel"] || "Position"}
            </label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full h-10 px-2.5 text-sm font-bold rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80"
            >
              {COMMON_POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1">
              Preferred Foot
            </label>
            <select
              value={preferredFoot}
              onChange={(e) => setPreferredFoot(e.target.value as "Right" | "Left" | "Both")}
              className="w-full h-10 px-2.5 text-sm font-bold rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80"
            >
              <option value="Right">Right</option>
              <option value="Left">Left</option>
              <option value="Both">Both</option>
            </select>
          </div>
        </div>

        <PlayerTraitsFields
          name={name}
          position={position}
          preferredFoot={preferredFoot}
          role={significantFactor}
          onRoleChange={setSignificantFactor}
          canAlsoPlay={canAlsoPlay}
          onCanAlsoPlayChange={setCanAlsoPlay}
          strengths={strengths}
          onStrengthsChange={setStrengths}
          weaknesses={weaknesses}
          onWeaknessesChange={setWeaknesses}
          explicitAttributes={explicitAttributes}
          onExplicitAttributesChange={setExplicitAttributes}
        />

        <div>
          <label className="block text-xs font-bold text-foreground mb-1">
            {t["addPlayer.statusLabel"] || "Squad Status"}
          </label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as PlayerStatus)}
            className="w-full h-10 px-3 text-sm rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80"
          >
            <option value="starter">{t["addPlayer.statusStarter"] || "Starter"}</option>
            <option value="bench">{t["addPlayer.statusBench"] || "Bench"}</option>
            <option value="reserve">{t["addPlayer.statusReserve"] || "Reserve"}</option>
          </select>
        </div>

        <div className="pt-2 flex justify-end gap-2">
          <Button type="button" variant="outline" onClick={onClose} className="h-10 rounded-xl px-4">
            {t["addPlayer.cancelBtn"] || "Cancel"}
          </Button>
          <Button type="submit" variant="primary" loading={loading} className="h-10 rounded-xl px-5 font-black">
            {t["addPlayer.submitBtn"] || "Add Player"}
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

"use client";

import React, { useState, useEffect } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { SIGNIFICANT_FACTORS } from "./assign-slot-modal";

interface AddPlayerModalProps {
  isOpen: boolean;
  onClose: () => void;
  onPlayerAdded: (newPlayer: PlayerRosterItem) => void;
}

const COMMON_POSITIONS = ["GK", "CB", "LB", "RB", "DM", "CM", "AM", "LW", "RW", "ST"];

export function AddPlayerModal({ isOpen, onClose, onPlayerAdded }: AddPlayerModalProps) {
  const { session } = useAuth();
  const [name, setName] = useState("");
  const [number, setNumber] = useState(16);
  const [position, setPosition] = useState("CM");
  const [status, setStatus] = useState<PlayerStatus>("bench");
  const [significantFactor, setSignificantFactor] = useState<string>("");
  const [leadershipRole, setLeadershipRole] = useState<"none" | "captain" | "vice_captain">("none");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError("Please enter the player's name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      const res = await api.addPlayer({
        name: name.trim(),
        number: Number(number),
        position: position.trim().toUpperCase(),
        status,
        playing: true,
        teamId: session?.team?.id,
        significantFactor: significantFactor || undefined,
        leadershipRole,
      });
      onPlayerAdded(res.player);
      setName("");
      setSignificantFactor("");
      setLeadershipRole("none");
      setNumber(number + 1);
      onClose();
    } catch (err: any) {
      setError(err.message || "Failed to add player. Roster may have reached 40 players.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Add Player to Roster"
      description="Register a new player in the Relate graph (up to 40 players)."
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-3 text-xs rounded-lg border border-bad/30 bg-bad/10 text-bad">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">Player Name</label>
          <input
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Mateo Kovac, Julian Draxler"
            className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">Jersey Number</label>
            <input
              type="number"
              min={1}
              max={99}
              required
              value={number}
              onChange={(e) => setNumber(Number(e.target.value))}
              className="w-full h-12 px-3.5 text-base font-mono rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">Position</label>
            <select
              value={position}
              onChange={(e) => setPosition(e.target.value)}
              className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
            >
              {COMMON_POSITIONS.map((p) => (
                <option key={p} value={p}>
                  {p}
                </option>
              ))}
            </select>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-xs font-bold text-amber-400 mb-1.5">Significant Factor</label>
            <select
              value={significantFactor}
              onChange={(e) => setSignificantFactor(e.target.value)}
              className="w-full h-12 px-3 text-sm font-bold rounded-xl border border-amber-400/50 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400"
            >
              <option value="">None (Standard)</option>
              {SIGNIFICANT_FACTORS.map((sf) => (
                <option key={sf} value={sf}>
                  ⭐ {sf}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">Leadership Role</label>
            <select
              value={leadershipRole}
              onChange={(e) => setLeadershipRole(e.target.value as any)}
              className="w-full h-12 px-3 text-sm font-bold rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400"
            >
              <option value="none">None</option>
              <option value="captain">Captain (C)</option>
              <option value="vice_captain">Vice-Captain (VC)</option>
            </select>
          </div>
        </div>

        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">Squad Status</label>
          <select
            value={status}
            onChange={(e) => setStatus(e.target.value as PlayerStatus)}
            className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
          >
            <option value="starter">Starter</option>
            <option value="bench">Bench</option>
            <option value="reserve">Reserve</option>
          </select>
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" loading={loading} className="w-full h-12 text-base font-black rounded-xl">
            Save Player to Graph
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

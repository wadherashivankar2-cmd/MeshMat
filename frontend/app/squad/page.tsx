"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem, PlayerStatus } from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { TacticalPitch } from "@/components/squad/tactical-pitch";
import { AddPlayerModal } from "@/components/modals/add-player-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { AlertCircle, RefreshCw, Sparkles, UserPlus } from "lucide-react";

export default function SquadPage() {
  const { session } = useAuth();
  const [roster, setRoster] = useState<PlayerRosterItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Pitch assignments: slotId -> PlayerRosterItem
  const [pitchAssignments, setPitchAssignments] = useState<Record<string, PlayerRosterItem>>({});
  const [selectedSlotId, setSelectedSlotId] = useState<string | null>(null);

  // Add player modal state
  const [addModalOpen, setAddModalOpen] = useState(false);

  const fetchRoster = async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await api.getRoster();
      setRoster(res.roster);

      // Auto-assign starters to default 4-4-2 slots initially
      const defaultSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots;
      const initialMap: Record<string, PlayerRosterItem> = {};

      // Match positions intelligently
      const unassigned = [...res.roster];
      for (const slot of defaultSlots) {
        // Find best match by exact position or compatible role
        const matchIdx = unassigned.findIndex((p) => {
          if (slot.label === "GK" && p.position.includes("GK")) return true;
          if (slot.label === "CB" && p.position === "CB") return true;
          if (slot.label === "LB" && (p.position === "LB" || p.position === "LWB")) return true;
          if (slot.label === "RB" && (p.position === "RB" || p.position === "RWB")) return true;
          if (slot.label === "LM" && (p.position === "LM" || p.position === "LW")) return true;
          if (slot.label === "RM" && (p.position === "RM" || p.position === "RW")) return true;
          if (slot.label === "CM" && (p.position === "CM" || p.position === "DM" || p.position === "AM")) return true;
          if (slot.label === "ST" && (p.position === "ST" || p.position === "CF")) return true;
          return false;
        });

        if (matchIdx !== -1) {
          initialMap[slot.id] = unassigned[matchIdx];
          unassigned.splice(matchIdx, 1);
        } else if (unassigned.length > 0) {
          // Fallback to next available starter
          const starterIdx = unassigned.findIndex((p) => p.status === "starter");
          const idx = starterIdx !== -1 ? starterIdx : 0;
          initialMap[slot.id] = unassigned[idx];
          unassigned.splice(idx, 1);
        }
      }
      setPitchAssignments(initialMap);
    } catch (err: any) {
      setError(err.message || "Failed to load squad roster from Relate graph.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchRoster();
  }, []);

  const canManageRoster = session?.member?.role
    ? ["owner", "coach", "captain", "vice_captain"].includes(session.member.role.toLowerCase() as any)
    : false;

  // Drag and drop assignment
  const handleAssignPlayerToSlot = (slotId: string, player: PlayerRosterItem) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      // If player was already in another slot, clear that slot
      for (const [sId, p] of Object.entries(next)) {
        if (p.id === player.id) {
          delete next[sId];
        }
      }
      next[slotId] = player;
      return next;
    });
    setSelectedSlotId(null);
  };

  // Create new player and immediately assign to slot
  const handleCreateAndAssignPlayer = async (
    slotId: string,
    playerData: { name: string; number: number; position: string; status: PlayerStatus }
  ) => {
    const res = await api.addPlayer({
      name: playerData.name,
      number: playerData.number,
      position: playerData.position,
      status: playerData.status,
      playing: true,
    });
    setRoster((prev) => [...prev, res.player]);
    handleAssignPlayerToSlot(slotId, res.player);
  };

  // Swap two slots on pitch
  const handleSwapSlots = (sourceSlotId: string, targetSlotId: string) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      const sourcePlayer = next[sourceSlotId];
      const targetPlayer = next[targetSlotId];

      if (sourcePlayer && targetPlayer) {
        next[sourceSlotId] = targetPlayer;
        next[targetSlotId] = sourcePlayer;
      } else if (sourcePlayer) {
        next[targetSlotId] = sourcePlayer;
        delete next[sourceSlotId];
      }
      return next;
    });
  };

  // Remove player from pitch
  const handleRemovePlayerFromSlot = (slotId: string) => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      delete next[slotId];
      return next;
    });
  };

  // Auto-fill open slots from squad roster
  const handleAutoFill = () => {
    setPitchAssignments((prev) => {
      const next = { ...prev };
      const assignedIds = new Set(Object.values(next).map((p) => p.id));
      const available = roster.filter((p) => !assignedIds.has(p.id));

      const defaultSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots;
      for (const slot of defaultSlots) {
        if (!next[slot.id] && available.length > 0) {
          const matchIdx = available.findIndex((p) => p.position.includes(slot.label));
          const idx = matchIdx !== -1 ? matchIdx : 0;
          next[slot.id] = available[idx];
          available.splice(idx, 1);
        }
      }
      return next;
    });
  };

  // Clear all pitch assignments
  const handleClearPitch = () => {
    setPitchAssignments({});
    setSelectedSlotId(null);
  };

  if (loading) {
    return (
      <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-12 w-80 rounded-2xl" />
          <Skeleton className="h-12 w-32 rounded-2xl" />
        </div>
        <Skeleton className="min-h-[80vh] w-full rounded-3xl" />
      </div>
    );
  }

  return (
    <div className="w-[94%] max-w-[1760px] mx-auto px-4 sm:px-6 lg:px-8 py-6 space-y-6">
      {/* Squad Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-3xl sm:text-4xl lg:text-5xl font-black tracking-tight text-foreground">
              Tactical Squad Builder
            </h1>
            <Badge variant="primary" size="md">
              {session?.team?.name || "Apex FC"}
            </Badge>
          </div>
          <p className="text-sm sm:text-base text-muted mt-1.5 max-w-3xl">
            Broadcast-grade 11-player tactical positioning canvas framed by stadium floodlights. Tap any slot to assign or create teammates.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          {canManageRoster && (
            <Button
              variant="primary"
              size="sm"
              onClick={() => setAddModalOpen(true)}
              className="gap-2 text-xs sm:text-sm font-bold shadow-lg"
            >
              <UserPlus className="w-4 h-4" />
              <span>Add Player</span>
            </Button>
          )}

          <Button
            variant="secondary"
            size="sm"
            onClick={fetchRoster}
            className="gap-2 text-xs sm:text-sm font-bold shadow-md"
          >
            <RefreshCw className="w-4 h-4" />
            <span>Sync Graph</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-bad/30 bg-bad/10 text-bad text-sm flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-5 h-5 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchRoster} className="text-xs h-9 font-bold">
            Retry
          </Button>
        </div>
      )}

      {/* 85% FULL-VIEWPORT TACTICAL PITCH HERO CANVAS FRAMED BY /images/football_sta.jpg */}
      <TacticalPitch
        roster={roster}
        pitchAssignments={pitchAssignments}
        selectedSlotId={selectedSlotId}
        onSelectSlot={setSelectedSlotId}
        onAssignPlayerToSlot={handleAssignPlayerToSlot}
        onSwapSlots={handleSwapSlots}
        onRemovePlayerFromSlot={handleRemovePlayerFromSlot}
        onAutoFill={handleAutoFill}
        onClearPitch={handleClearPitch}
        onCreateAndAssignPlayer={handleCreateAndAssignPlayer}
        onOpenAddPlayerModal={() => setAddModalOpen(true)}
      />

      {/* Add Player Modal */}
      <AddPlayerModal
        isOpen={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onPlayerAdded={(newPlayer) => {
          setRoster((prev) => [...prev, newPlayer]);
        }}
      />
    </div>
  );
}

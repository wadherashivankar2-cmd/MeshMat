"use client";

import React, { useEffect, useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { api, PlayerRosterItem } from "@/lib/api";
import { FORMATIONS, DEFAULT_FORMATION_ID } from "@/lib/formations";
import { TacticalPitch } from "@/components/squad/tactical-pitch";
import { RosterColumn } from "@/components/squad/roster-column";
import { AddPlayerModal } from "@/components/modals/add-player-modal";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Users, AlertCircle, RefreshCw } from "lucide-react";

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

  // Assign clicked player from roster column to currently selected slot
  const handleAssignPlayerToSelectedSlot = (player: PlayerRosterItem) => {
    if (selectedSlotId) {
      handleAssignPlayerToSlot(selectedSlotId, player);
    } else {
      // Find first empty slot
      const defaultSlots = FORMATIONS[DEFAULT_FORMATION_ID].slots;
      const emptySlot = defaultSlots.find((s) => !pitchAssignments[s.id]);
      if (emptySlot) {
        handleAssignPlayerToSlot(emptySlot.id, player);
      }
    }
  };

  if (loading) {
    return (
      <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-8">
        <div className="flex items-center justify-between">
          <Skeleton className="h-10 w-72 rounded-xl" />
          <Skeleton className="h-10 w-28 rounded-xl" />
        </div>
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          <Skeleton className="lg:col-span-5 h-[560px] rounded-2xl" />
          <Skeleton className="lg:col-span-7 h-[560px] rounded-2xl" />
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1600px] w-full mx-auto px-4 sm:px-6 lg:px-10 py-8 space-y-8">
      {/* Squad Header Bar */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-4xl font-black tracking-tight text-foreground">
              Tactical Squad Builder
            </h1>
            <Badge variant="primary" size="md">
              {session?.team?.name || "Apex FC"}
            </Badge>
          </div>
          <p className="text-sm text-muted mt-1">
            FIFA / Football Manager-style tactical positioning with 28+ formations and 3D player flip cards.
          </p>
        </div>

        <div className="flex items-center gap-2.5 self-start sm:self-auto">
          <Button variant="secondary" size="sm" onClick={fetchRoster} className="gap-2 text-xs font-bold">
            <RefreshCw className="w-4 h-4" />
            <span>Sync Roster</span>
          </Button>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-2xl border border-bad/30 bg-bad/10 text-bad text-xs flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2.5">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
          <Button variant="outline" size="sm" onClick={fetchRoster} className="text-xs h-8 font-bold">
            Retry
          </Button>
        </div>
      )}

      {/* Roster Column + Tactical Pitch Split Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Left Column: Scrollable Squad Roster (handles up to 40 players) */}
        <div className="lg:col-span-5 order-2 lg:order-1">
          <RosterColumn
            roster={roster}
            pitchAssignments={pitchAssignments}
            selectedSlotId={selectedSlotId}
            canManageRoster={canManageRoster}
            onAssignPlayerToSelectedSlot={handleAssignPlayerToSelectedSlot}
            onOpenAddPlayerModal={() => setAddModalOpen(true)}
          />
        </div>

        {/* Right Column: Football Pitch with Coastal Backdrop & 28+ Formations */}
        <div className="lg:col-span-7 order-1 lg:order-2">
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
          />
        </div>
      </div>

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

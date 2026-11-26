"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";

interface JoinTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartLoading?: () => void;
}

export function JoinTeamModal({ isOpen, onClose, onStartLoading }: JoinTeamModalProps) {
  const router = useRouter();
  const { joinTeam } = useAuth();
  const { t } = useAppStore();

  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !displayName.trim()) {
      setError(t["joinTeam.errorEmpty"] || "Please enter the team code and your name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      onStartLoading?.();
      await joinTeam(code.trim(), displayName.trim());
      onClose();
      setCode("");
      setDisplayName("");
      router.push("/squad");
    } catch (err: any) {
      setError(err.message || t["joinTeam.errorInvalid"] || "Invalid team code or join failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={t["joinTeam.modalTitle"] || "Join With Team Code"}
      description={t["joinTeam.modalDesc"] || "Enter the 8-character code provided by your team leader."}
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-3 text-xs rounded-lg border border-bad/30 bg-bad/10 text-bad">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">
            {t["joinTeam.teamCodeLabel"] || "Team Code"}
          </label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder={t["joinTeam.teamCodePlaceholder"] || "e.g. FC7K-9PQ2 or DEMO"}
            className="w-full h-12 px-3.5 text-base font-mono tracking-wider uppercase rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
          />
        </div>

        <div>
          <label className="block text-xs font-bold text-foreground mb-1.5">
            {t["joinTeam.yourNameLabel"] || "Your Name"}
          </label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder={t["joinTeam.yourNamePlaceholder"] || "e.g. Kiro, Dax"}
            className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
          />
        </div>

        <div className="pt-2 space-y-2">
          <Button type="submit" variant="primary" loading={loading} className="w-full h-12 text-base font-black rounded-xl">
            {t["joinTeam.joinBtn"] || "Join Team"}
          </Button>
          <p className="text-[11px] text-muted text-center">Codes work on this device.</p>
        </div>
      </form>
    </BottomSheet>
  );
}

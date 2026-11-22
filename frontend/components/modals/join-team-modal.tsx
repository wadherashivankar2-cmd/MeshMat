"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";

interface JoinTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function JoinTeamModal({ isOpen, onClose }: JoinTeamModalProps) {
  const router = useRouter();
  const { joinTeam } = useAuth();

  const [code, setCode] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!code.trim() || !displayName.trim()) {
      setError("Please enter the team code and your name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      await joinTeam(code.trim(), displayName.trim());
      onClose();
      setCode("");
      setDisplayName("");
      router.push("/squad");
    } catch (err: any) {
      setError(err.message || "Invalid team code or join failed.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title="Join With Team Code"
      description="Enter the 8-character code provided by your team leader."
    >
      <form onSubmit={handleSubmit} className="space-y-4 pt-1">
        {error && (
          <div className="p-3 text-xs rounded-lg border border-bad/30 bg-bad/10 text-bad">
            {error}
          </div>
        )}

        <div>
          <label className="block text-xs font-medium text-foreground mb-1">Team Code</label>
          <input
            type="text"
            required
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            placeholder="e.g. FC7K-9PQ2 or DEMO2026"
            className="w-full h-11 px-3 text-sm font-mono tracking-wider uppercase rounded-lg border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary"
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-foreground mb-1">Your Name</label>
          <input
            type="text"
            required
            value={displayName}
            onChange={(e) => setDisplayName(e.target.value)}
            placeholder="e.g. Leo Silva, Jordan M."
            className="w-full h-11 px-3 text-sm rounded-lg border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary"
          />
        </div>

        <div className="pt-2">
          <Button type="submit" variant="primary" loading={loading} className="w-full">
            Join Team
          </Button>
        </div>
      </form>
    </BottomSheet>
  );
}

"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { triggerKickTransition } from "@/components/ui/football-kick-transition";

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
  const [codeError, setCodeError] = useState<string | null>(null);
  const [shakeTick, setShakeTick] = useState(0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = code.trim().toUpperCase();
    if (!normalized || !displayName.trim()) {
      setCodeError(t["joinTeam.errorEmpty"] || "Please enter the team code and your name.");
      setShakeTick((prev) => prev + 1);
      return;
    }
    if (normalized.length < 4) {
      setCodeError("Code not found — check the 6-character invite code");
      setShakeTick((prev) => prev + 1);
      return;
    }
    setCodeError(null);
    setLoading(true);
    try {
      await joinTeam(normalized, displayName.trim());
      onClose();
      setCode("");
      setDisplayName("");
      triggerKickTransition("/squad", router.push);
    } catch (err: any) {
      setCodeError(err.message || t["joinTeam.errorInvalid"] || "Code not found — check the 6-character invite code");
      setShakeTick((prev) => prev + 1);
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
      <form onSubmit={handleSubmit} noValidate className="space-y-4 pt-1">
        <div>
          <label htmlFor="join-team-code" className="block text-sm font-bold text-foreground mb-1.5">
            {t["joinTeam.teamCodeLabel"] || "Team Code"}
          </label>
          <div key={shakeTick} className={codeError ? "animate-error-shake" : ""}>
            <input
              id="join-team-code"
              type="text"
              aria-invalid={codeError ? "true" : "false"}
              value={code}
              onChange={(e) => {
                setCode(e.target.value.toUpperCase());
                if (codeError) setCodeError(null);
              }}
              placeholder={t["joinTeam.teamCodePlaceholder"] || "e.g. FC7K-9PQ2 or DEMO"}
              className={`w-full h-12 px-3.5 text-base font-mono tracking-wider uppercase rounded-xl border bg-surface-2 text-foreground focus:outline-none focus:ring-2 ${
                codeError
                  ? "border-bad focus:border-bad focus:ring-bad/30"
                  : "border-white/15 focus:border-amber-400/80 focus:ring-amber-400/20"
              }`}
            />
          </div>
          {codeError && (
            <p role="alert" className="mt-1.5 text-sm text-bad font-medium">
              {codeError}
            </p>
          )}
        </div>

        <div>
          <label htmlFor="join-display-name" className="block text-sm font-bold text-foreground mb-1.5">
            {t["joinTeam.yourNameLabel"] || "Your Name"}
          </label>
          <input
            id="join-display-name"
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
          <p className="text-sm text-muted text-center">Codes work on this device.</p>
          <p className="text-sm text-muted text-center">
            By continuing, you agree to the{" "}
            <Link
              href="/terms"
              onClick={onClose}
              className="text-sm text-muted underline underline-offset-2 hover:underline hover:text-foreground transition-colors"
            >
              Terms
            </Link>{" "}
            and{" "}
            <Link
              href="/privacy"
              onClick={onClose}
              className="text-sm text-muted underline underline-offset-2 hover:underline hover:text-foreground transition-colors"
            >
              Privacy Policy
            </Link>
            .
          </p>
        </div>
      </form>
    </BottomSheet>
  );
}

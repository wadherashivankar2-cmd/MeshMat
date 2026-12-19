"use client";

import React, { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { useAppStore } from "@/lib/app-store";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Copy, Check, ShieldAlert, Globe } from "lucide-react";
import { TeamQrPass } from "@/components/modals/team-qr-pass";
import { LanguageSelector } from "@/components/language-selector";
import { api } from "@/lib/api";
import { clearStoredSquad } from "@/lib/v2-store";
import { MATCH_FORMATS, normalizeMatchFormat, type MatchFormat } from "@/lib/formats";
import { triggerBlueprintReveal } from "@/components/fx/blueprint-reveal";
import { triggerTeamEntryFootballTransition } from "@/components/TeamEntryFootballTransition";

const COUNTRIES = [
  { id: "India", label: "India", flag: "🇮🇳" },
  { id: "England", label: "England", flag: "🏴󠁧󠁢󠁥󠁮󠁧󠁿" },
  { id: "Spain", label: "Spain", flag: "🇪🇸" },
  { id: "Germany", label: "Germany", flag: "🇩🇪" },
  { id: "Brazil", label: "Brazil", flag: "🇧🇷" },
  { id: "Argentina", label: "Argentina", flag: "🇦🇷" },
  { id: "France", label: "France", flag: "🇫🇷" },
  { id: "Japan / Korea", label: "Japan / Korea", flag: "🇯🇵🇰🇷" },
  { id: "USA / Mexico", label: "USA / Mexico", flag: "🇺🇸🇲🇽" },
  { id: "Nigeria / Morocco", label: "Nigeria / Morocco", flag: "🇳🇬🇲🇦" },
];

interface CreateTeamModalProps {
  isOpen: boolean;
  onClose: () => void;
  onStartLoading?: () => void;
}

export function CreateTeamModal({ isOpen, onClose, onStartLoading }: CreateTeamModalProps) {
  const router = useRouter();
  const { createTeam } = useAuth();
  const { language, setLanguage, setMatchFormat, t } = useAppStore();

  const [teamName, setTeamName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [formatStr, setFormatStr] = useState<MatchFormat>("11v11");
  const [country, setCountry] = useState<string>("England");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRegion = localStorage.getItem("meshmat_selected_region");
      if (storedRegion) setCountry(storedRegion);
    }
  }, []);

  // Success view state
  const [createdInfo, setCreatedInfo] = useState<{ team_code: string; recovery_key: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);
  const [entering, setEntering] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !ownerName.trim()) {
      setError(t["createTeam.errorRequired"] || "Please provide both team name and your name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("meshmat_selected_region", country);
      }
      clearStoredSquad();
      const fmt = normalizeMatchFormat(formatStr);
      setMatchFormat(fmt);
      const res = await createTeam(teamName.trim(), ownerName.trim(), "30d", fmt);
      api.setTeamRegion(country).catch(() => { });
      setCreatedInfo(res);
    } catch (err: any) {
      setError(err.message || t["createTeam.errorRequired"] || "Failed to create team");
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = (text: string, type: "code" | "key") => {
    navigator.clipboard.writeText(text);
    if (type === "code") {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2000);
    } else {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2000);
    }
  };

  const handleFinish = () => {
    if (entering) return;
    setEntering(true);
    triggerBlueprintReveal();
    triggerTeamEntryFootballTransition({
      targetPath: "/squad",
      onNavigate: router.push,
      onBeforeNavigate: () => {
        onClose();
        setCreatedInfo(null);
        setTeamName("");
        setOwnerName("");
        setEntering(false);
      },
    });
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={createdInfo ? (t["createTeam.successTitle"] || "Team Created Successfully") : (t["createTeam.title"] || "Create Team")}
      description={
        createdInfo
          ? (t["createTeam.teamCodeLabel"] || "Save your credentials. Anyone with the code can join as a player.")
          : (t["createTeam.subtitle"] || "Launch a new tactical squad.")
      }
    >
      {createdInfo ? (
        <div className="space-y-4 pt-1">
          {/* Team Code Display */}
          <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 space-y-1">
            <span className="text-sm font-medium text-muted">
              {t["createTeam.teamCodeLabel"] || "Team Access Code"}
            </span>
            <div className="flex items-center justify-between">
              <span className="text-2xl font-mono font-bold tracking-widest text-primary">
                {createdInfo.team_code}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleCopy(createdInfo.team_code, "code")}
                className="gap-1.5"
              >
                {copiedCode ? <Check className="w-3.5 h-3.5 text-good" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedCode ? "Copied" : (t["createTeam.copy"] || "Copy")}</span>
              </Button>
            </div>
          </div>

          {/* Recovery Key Display */}
          <div className="rounded-xl border border-warn/30 bg-warn/10 p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-warn text-xs font-semibold">
              <ShieldAlert className="w-4 h-4" />
              <span>{t["createTeam.recoveryKeyLabel"] || "Owner Recovery Key"}</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-base sm:text-lg font-mono font-bold tracking-wider text-foreground break-all">
                {createdInfo.recovery_key}
              </span>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() => handleCopy(createdInfo.recovery_key, "key")}
                className="gap-1.5 shrink-0 ml-2"
              >
                {copiedKey ? <Check className="w-3.5 h-3.5 text-good" /> : <Copy className="w-3.5 h-3.5" />}
                <span>{copiedKey ? "Copied" : (t["createTeam.copy"] || "Copy")}</span>
              </Button>
            </div>
          </div>

          {/* On-Demand Team Join QR Code & Downloadable Pass */}
          <TeamQrPass teamName={teamName.trim() || "MeshMat Squad"} teamCode={createdInfo.team_code} />

          <Button variant="primary" disabled={entering} className="w-full gap-2 mt-2" onClick={handleFinish}>
            <span>{t["createTeam.enterAppBtn"] || "Enter Squad Workspace"}</span>
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {error && (
            <div className="p-3 text-sm rounded-lg border border-bad/30 bg-bad/10 text-bad">
              {error}
            </div>
          )}

          <div>
            <label htmlFor="create-team-name" className="block text-sm font-bold text-foreground mb-1.5">
              {t["createTeam.teamName"] || "Team Name"}
            </label>
            <input
              id="create-team-name"
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="Team name"
              className="w-full h-12 px-3.5 text-base rounded-xl border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label htmlFor="create-owner-name" className="block text-sm font-bold text-foreground mb-1.5">
              {t["createTeam.yourName"] || "Your Name (Owner)"}
            </label>
            <input
              id="create-owner-name"
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="Your name"
              className="w-full h-12 px-3.5 text-base rounded-xl border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary"
            />
          </div>

          <div>
            <label className="block text-sm font-bold text-foreground mb-1.5">
              {t["createTeam.format"] || "Squad Format"}
            </label>
            <div role="group" aria-label={t["createTeam.format"] || "Squad Format"} className="grid grid-cols-4 gap-2">
              {MATCH_FORMATS.map((fmt) => {
                const active = formatStr === fmt;
                return (
                  <button
                    key={fmt}
                    type="button"
                    data-testid={`create-format-pill-${fmt}`}
                    aria-pressed={active}
                    onClick={() => setFormatStr(fmt)}
                    className={`min-h-[44px] min-w-[44px] px-2 rounded-xl border text-sm font-mono font-black transition-colors touch-manipulation cursor-pointer ${
                      active
                        ? "bg-primary text-[var(--on-primary)] border-primary"
                        : "bg-surface-2 text-muted border-white/15 hover:text-foreground"
                    }`}
                  >
                    {fmt}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Side-by-side Country/Continent and Preferred Language Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div className="min-w-0">
              <label htmlFor="create-country-select" className="block text-sm font-bold text-foreground mb-1.5 flex items-center gap-1.5">
                <Globe className="w-3.5 h-3.5 text-primary shrink-0" />
                <span>{t["settings.country"] || "Country / Continent"}</span>
              </label>
              <select
                id="create-country-select"
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  if (typeof window !== "undefined") {
                    localStorage.setItem("meshmat_selected_region", e.target.value);
                  }
                }}
                className="w-full h-12 px-3.5 text-sm rounded-xl border border-border bg-surface-2 text-foreground focus:outline-none focus:border-primary"
              >
                {COUNTRIES.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.flag} {c.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <LanguageSelector
                value={language}
                onChange={(l) => setLanguage(l)}
                label={t["createTeam.preferredLanguage"] || "Preferred Language"}
                usePortal
              />
            </div>
          </div>

          <div className="pt-2 space-y-2">
            <Button type="submit" variant="primary" loading={loading} className="w-full h-12 text-base font-black rounded-xl">
              {t["createTeam.submitBtn"] || "Create Team & Get Code"}
            </Button>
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
      )}
    </BottomSheet>
  );
}

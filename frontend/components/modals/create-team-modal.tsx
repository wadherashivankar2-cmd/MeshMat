"use client";

import React, { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { BottomSheet } from "@/components/ui/bottom-sheet";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Copy, Check, ShieldAlert, ArrowRight, Sparkles, Globe } from "lucide-react";
import { LanguageSelector } from "@/components/language-selector";
import { getStoredLanguage } from "@/lib/languages";
import { api } from "@/lib/api";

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

  const [teamName, setTeamName] = useState("");
  const [ownerName, setOwnerName] = useState("");
  const [formatStr, setFormatStr] = useState("11v11");
  const [country, setCountry] = useState<string>("England");
  const [language, setLanguage] = useState<string>("English");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  React.useEffect(() => {
    if (typeof window !== "undefined") {
      const storedRegion = localStorage.getItem("meshmat_selected_region");
      if (storedRegion) setCountry(storedRegion);
      const storedLang = localStorage.getItem("meshmat_preferred_language");
      if (storedLang) setLanguage(storedLang);
    }
  }, []);

  // Success view state
  const [createdInfo, setCreatedInfo] = useState<{ team_code: string; recovery_key: string } | null>(null);
  const [copiedCode, setCopiedCode] = useState(false);
  const [copiedKey, setCopiedKey] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!teamName.trim() || !ownerName.trim()) {
      setError("Please provide both team name and your name.");
      return;
    }
    setError(null);
    setLoading(true);
    try {
      if (typeof window !== "undefined") {
        localStorage.setItem("meshmat_selected_region", country);
        localStorage.setItem("meshmat_preferred_language", language);
      }
      api.setTeamRegion(country).catch(() => {});
      const res = await createTeam(teamName.trim(), ownerName.trim());
      setCreatedInfo(res);
    } catch (err: any) {
      setError(err.message || "Failed to create team");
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
    onStartLoading?.();
    onClose();
    setCreatedInfo(null);
    setTeamName("");
    setOwnerName("");
    router.push("/squad");
  };

  return (
    <BottomSheet
      isOpen={isOpen}
      onClose={onClose}
      title={createdInfo ? "Team Created!" : "Start Free Team"}
      description={
        createdInfo
          ? "Save your credentials. Anyone with the code can join as a player."
          : "Create your squad. You will be designated the team Owner."
      }
    >
      {createdInfo ? (
        <div className="space-y-4 pt-1">
          {/* Team Code Display */}
          <div className="rounded-xl border border-primary/30 bg-primary/10 p-4 space-y-1">
            <span className="text-[11px] font-mono uppercase text-muted tracking-wider">Share with Teammates</span>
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
                <span>{copiedCode ? "Copied" : "Copy"}</span>
              </Button>
            </div>
            <p className="text-[11px] text-muted">Teammates use this code to join from their phone.</p>
          </div>

          {/* Recovery Key Display */}
          <div className="rounded-xl border border-warn/30 bg-warn/10 p-4 space-y-1">
            <div className="flex items-center gap-1.5 text-warn text-xs font-semibold">
              <ShieldAlert className="w-4 h-4" />
              <span>One-Time Owner Recovery Key</span>
            </div>
            <div className="flex items-center justify-between pt-1">
              <span className="text-xs font-mono font-bold text-foreground break-all">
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
                <span>{copiedKey ? "Copied" : "Copy"}</span>
              </Button>
            </div>
            <p className="text-[10px] text-muted pt-1">
              Save this key offline. If you lose access, this restores your Owner rights.
            </p>
          </div>

          <Button variant="primary" className="w-full gap-2 mt-2" onClick={handleFinish}>
            <span>Continue to Squad</span>
            <ArrowRight className="w-4 h-4" />
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4 pt-1">
          {error && (
            <div className="p-3 text-xs rounded-lg border border-bad/30 bg-bad/10 text-bad">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">Team Name</label>
            <input
              type="text"
              required
              value={teamName}
              onChange={(e) => setTeamName(e.target.value)}
              placeholder="e.g. Real Madrid, Vanguard FC"
              className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">Your Display Name</label>
            <input
              type="text"
              required
              value={ownerName}
              onChange={(e) => setOwnerName(e.target.value)}
              placeholder="e.g. Head Coach, Lead Tactician"
              className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
            />
          </div>

          <div>
            <label className="block text-xs font-bold text-foreground mb-1.5">Match Format</label>
            <select
              value={formatStr}
              onChange={(e) => setFormatStr(e.target.value)}
              className="w-full h-12 px-3.5 text-base rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
            >
              <option value="11v11">11v11 (Full Pitch)</option>
              <option value="9v9">9v9</option>
              <option value="7v7">7v7</option>
              <option value="5v5">5v5 (Futsal / Small Sided)</option>
            </select>
          </div>

          {/* Side-by-side Country/Continent and Preferred Language Selectors */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <div>
              <label className="block text-xs font-bold text-foreground mb-1.5 flex items-center gap-1.5">
                <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                <span>Country / Region</span>
              </label>
              <select
                value={country}
                onChange={(e) => {
                  setCountry(e.target.value);
                  if (typeof window !== "undefined") {
                    localStorage.setItem("meshmat_selected_region", e.target.value);
                  }
                }}
                className="w-full h-12 px-3.5 text-sm rounded-xl border border-white/15 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400/80 focus:ring-2 focus:ring-amber-400/20"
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
                onChange={(l) => {
                  setLanguage(l);
                  if (typeof window !== "undefined") {
                    localStorage.setItem("meshmat_preferred_language", l);
                  }
                }}
                label="Preferred Language"
              />
            </div>
          </div>

          <div className="pt-2">
            <Button type="submit" variant="primary" loading={loading} className="w-full h-12 text-base font-black rounded-xl">
              Create Team & Get Code
            </Button>
          </div>
        </form>
      )}
    </BottomSheet>
  );
}

"use client";

import React, { useState } from "react";
import { useAuth } from "@/lib/auth-context";
import { PlayerRole } from "@/lib/api";
import { Badge } from "./ui/badge";
import { ChevronDown, ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";

const ROLES: { id: PlayerRole; label: string; desc: string }[] = [
  { id: "owner", label: "Owner", desc: "Full control & transfer" },
  { id: "coach", label: "Coach", desc: "Tactics & line-up" },
  { id: "captain", label: "Captain", desc: "On-pitch leader" },
  { id: "vice_captain", label: "Vice-Captain", desc: "Deputy leader" },
  { id: "player", label: "Player", desc: "Grassroots teammate" },
];

export function DemoRoleSwitcher({ className }: { className?: string }) {
  const { session, switchDemoRole } = useAuth();
  const [open, setOpen] = useState(false);
  const [switching, setSwitching] = useState(false);

  if (!session || !session?.team?.is_demo) {
    return null;
  }

  const currentRole = session?.member?.role || "Player";

  const handleRoleSelect = async (role: PlayerRole) => {
    if (role === currentRole) {
      setOpen(false);
      return;
    }
    setSwitching(true);
    try {
      await switchDemoRole(role);
    } catch {
      // handled in context
    } finally {
      setSwitching(false);
      setOpen(false);
    }
  };

  return (
    <div className={cn("relative inline-block text-left", className)}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        disabled={switching}
        className="flex items-center gap-1.5 px-2.5 py-1 text-xs rounded-lg border border-accent/40 bg-accent/10 text-accent hover:bg-accent/20 transition-colors"
        aria-expanded={open}
        aria-haspopup="true"
        title="Switch demo role to inspect judge permissions"
      >
        <ShieldCheck className="w-3.5 h-3.5" />
        <span className="font-semibold uppercase font-mono tracking-wider">Demo Role: {currentRole}</span>
        <ChevronDown className="w-3 h-3 opacity-70" />
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 mt-1.5 w-52 rounded-xl border border-border bg-surface p-1 shadow-2xl z-50 animate-in fade-in-0 zoom-in-95">
            <div className="px-2.5 py-1.5 text-[11px] font-medium text-muted border-b border-border mb-1">
              Test Permissions as:
            </div>
            {ROLES.map((r) => {
              const active = r.id === currentRole;
              return (
                <button
                  key={r.id}
                  onClick={() => handleRoleSelect(r.id)}
                  className={cn(
                    "w-full text-left px-2.5 py-1.5 rounded-lg text-xs flex items-center justify-between transition-colors",
                    active ? "bg-primary-subtle text-primary font-bold" : "text-foreground hover:bg-surface-2"
                  )}
                >
                  <div>
                    <div className="font-semibold">{r.label}</div>
                    <div className="text-[10px] text-muted">{r.desc}</div>
                  </div>
                  {active && <span className="text-primary text-[10px] font-mono">ACTIVE</span>}
                </button>
              );
            })}
          </div>
        </>
      )}
    </div>
  );
}

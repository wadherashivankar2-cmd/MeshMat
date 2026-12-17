"use client";

import React, { useMemo, useState } from "react";
import {
  ATTRIBUTE_CATALOG,
  ATTRIBUTE_KEYS,
  OPTIONAL_ATTRIBUTE_KEYS,
  ROLE_CATALOG_OPTIONS,
  STRENGTH_CATALOG_GROUPS,
  WEAKNESS_CATALOG_GROUPS,
  deriveAttributes,
  getOptionalPositionBaseline,
  overallRating,
  type AnyAttributeKey,
  type OptionalAttributeKey,
} from "@/lib/engine";
import { useAppStore } from "@/lib/app-store";
import { ChevronDown, ChevronUp, RotateCcw } from "lucide-react";
import { cn } from "@/lib/utils";

const ALL_VERSATILITY_POSITIONS = [
  "GK", "CB", "LB", "RB", "LWB", "RWB", "DM", "CM", "AM", "LM", "RM", "LW", "RW", "SS", "ST",
];

const OPTIONAL_ATTR_FALLBACK_LABELS: Record<OptionalAttributeKey, string> = {
  offBallMovement: "Off-Ball Movement",
};

export interface PlayerTraitsFieldsProps {
  name: string;
  position: string;
  preferredFoot: "Right" | "Left" | "Both";
  role: string;
  onRoleChange: (role: string) => void;
  canAlsoPlay: string[];
  onCanAlsoPlayChange: (next: string[]) => void;
  strengths: string[];
  onStrengthsChange: (next: string[]) => void;
  weaknesses: string[];
  onWeaknessesChange: (next: string[]) => void;
  explicitAttributes: Partial<Record<AnyAttributeKey, number>>;
  onExplicitAttributesChange: (next: Partial<Record<AnyAttributeKey, number>>) => void;
  hidePreview?: boolean;
}

export function PlayerTraitsFields({
  name,
  position,
  preferredFoot,
  role,
  onRoleChange,
  canAlsoPlay,
  onCanAlsoPlayChange,
  strengths,
  onStrengthsChange,
  weaknesses,
  onWeaknessesChange,
  explicitAttributes,
  onExplicitAttributesChange,
  hidePreview = false,
}: PlayerTraitsFieldsProps) {
  const { t } = useAppStore();
  const [advancedOpen, setAdvancedOpen] = useState(false);

  const toggle = (list: string[], setList: (v: string[]) => void, item: string) => {
    setList(list.includes(item) ? list.filter((x) => x !== item) : [...list, item]);
  };

  const previewPlayer = useMemo(
    () => ({
      id: "preview",
      name: name || "Preview",
      position: position || "CM",
      canAlsoPlay,
      role: role || "None",
      strengths,
      weaknesses,
      preferredFoot,
      explicitAttributes:
        Object.keys(explicitAttributes).length > 0 ? explicitAttributes : undefined,
    }),
    [name, position, canAlsoPlay, role, strengths, weaknesses, preferredFoot, explicitAttributes]
  );

  const previewOvr = useMemo(
    () => overallRating(previewPlayer, position || "CM").value,
    [previewPlayer, position]
  );

  const derivedAttrs = useMemo(
    () => deriveAttributes({ ...previewPlayer, explicitAttributes: undefined }).value.attributes,
    [previewPlayer]
  );

  const isGk = position.toUpperCase() === "GK";
  const visibleAttrKeys: AnyAttributeKey[] = [
    ...ATTRIBUTE_KEYS.filter(
      (k) => isGk || ATTRIBUTE_CATALOG[k].category !== "goalkeeping"
    ),
    ...OPTIONAL_ATTRIBUTE_KEYS,
  ];
  const optBaseline = useMemo(
    () => getOptionalPositionBaseline(position || "CM"),
    [position]
  );

  return (
    <div className="space-y-3">
      {/* Live Overall Rating Preview */}
      {!hidePreview && (
        <div className="flex items-center justify-between px-3 py-2 rounded-xl bg-emerald-500/10 border border-emerald-400/30">
          <span className="text-xs font-bold text-emerald-300">Live Overall Preview ({position || "CM"})</span>
          <span
            data-testid="form-ovr-preview"
            className="px-2.5 py-0.5 rounded-lg bg-emerald-500 text-slate-950 font-mono font-black text-sm tabular-nums"
          >
            {previewOvr}
          </span>
        </div>
      )}

      {/* All 19 Roles with 3-word effect hint */}
      <div>
        <label htmlFor="form-role-select" className="block text-sm font-bold text-amber-400 mb-1">
          Tactical Role (19)
        </label>
        <select
          id="form-role-select"
          data-testid="form-role-select"
          value={role || "None"}
          onChange={(e) => onRoleChange(e.target.value === "None" ? "" : e.target.value)}
          className="w-full h-10 px-3 text-sm font-bold rounded-xl border border-amber-400/50 bg-surface-2 text-foreground focus:outline-none focus:border-amber-400"
        >
          {ROLE_CATALOG_OPTIONS.map((r) => (
            <option key={r.name} value={r.name}>
              {r.name} — {r.hint}
            </option>
          ))}
        </select>
      </div>

      {/* Can Also Play */}
      <div>
        <label className="block text-sm font-bold text-foreground mb-1">
          Can Also Play (Versatility)
        </label>
        <div className="flex flex-wrap gap-1.5">
          {ALL_VERSATILITY_POSITIONS.filter((p) => p !== position.toUpperCase()).map((pos) => (
            <button
              key={pos}
              type="button"
              onClick={() => toggle(canAlsoPlay, onCanAlsoPlayChange, pos)}
              className={cn(
                "px-2 py-0.5 rounded-badge text-sm font-mono font-bold border transition-all",
                canAlsoPlay.includes(pos)
                  ? "bg-emerald-500/25 border-emerald-400 text-emerald-300"
                  : "bg-surface-2 border-white/10 text-muted hover:text-foreground"
              )}
            >
              {pos}
            </button>
          ))}
        </div>
      </div>

      {/* Grouped Strengths */}
      <div className="space-y-1.5">
        <label className="block text-sm font-bold text-emerald-400">
          Strengths ({strengths.length})
        </label>
        <div className="max-h-36 overflow-y-auto space-y-2 p-2 rounded-xl bg-surface-2/60 border border-white/10">
          {STRENGTH_CATALOG_GROUPS.map((grp) => (
            <div key={grp.label} className="space-y-1">
              <div className="text-xs font-mono uppercase text-muted font-bold">
                {grp.label}
              </div>
              <div className="flex flex-wrap gap-1">
                {grp.items.map((s) => (
                  <button
                    key={s}
                    type="button"
                    onClick={() => toggle(strengths, onStrengthsChange, s)}
                    className={cn(
                      "px-2 py-0.5 rounded-badge text-sm border transition-all",
                      strengths.includes(s)
                        ? "bg-emerald-500/25 border-emerald-400 text-emerald-300 font-bold"
                        : "bg-surface-2 border-white/10 text-muted hover:text-foreground"
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Grouped Weaknesses */}
      <div className="space-y-1.5">
        <label className="block text-sm font-bold text-amber-400">
          Weaknesses ({weaknesses.length})
        </label>
        <div className="max-h-32 overflow-y-auto space-y-2 p-2 rounded-xl bg-surface-2/60 border border-white/10">
          {WEAKNESS_CATALOG_GROUPS.map((grp) => (
            <div key={grp.label} className="space-y-1">
              <div className="text-xs font-mono uppercase text-muted font-bold">
                {grp.label}
              </div>
              <div className="flex flex-wrap gap-1">
                {grp.items.map((w) => (
                  <button
                    key={w}
                    type="button"
                    onClick={() => toggle(weaknesses, onWeaknessesChange, w)}
                    className={cn(
                      "px-2 py-0.5 rounded-badge text-sm border transition-all",
                      weaknesses.includes(w)
                        ? "bg-amber-500/25 border-amber-400 text-amber-300 font-bold"
                        : "bg-surface-2 border-white/10 text-muted hover:text-foreground"
                    )}
                  >
                    {w}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Collapsible Advanced Attribute Sliders */}
      <div className="rounded-xl border border-white/10 bg-surface-2/40 overflow-hidden">
        <button
          type="button"
          data-testid="advanced-attrs-toggle"
          onClick={() => setAdvancedOpen((o) => !o)}
          className="w-full px-3 py-2 flex items-center justify-between text-sm font-bold text-foreground hover:bg-white/5"
        >
          <span>Advanced Attributes (0-100)</span>
          {advancedOpen ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
        </button>

        {advancedOpen && (
          <div className="p-3 pt-1 space-y-2 border-t border-white/10 max-h-56 overflow-y-auto">
            <div className="flex justify-end">
              <button
                type="button"
                data-testid="reset-derived-btn"
                onClick={() => onExplicitAttributesChange({})}
                className="flex items-center gap-1 px-2 py-1 rounded-control bg-white/10 hover:bg-white/20 text-sm font-bold text-amber-300"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset to derived</span>
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              {visibleAttrKeys.map((key) => {
                const derivedVal =
                  typeof derivedAttrs[key] === "number"
                    ? derivedAttrs[key]!
                    : optBaseline[key as OptionalAttributeKey] ?? 60;
                const val =
                  typeof explicitAttributes[key] === "number"
                    ? explicitAttributes[key]!
                    : derivedVal;
                const isOverridden = typeof explicitAttributes[key] === "number";
                const label =
                  key in ATTRIBUTE_CATALOG
                    ? ATTRIBUTE_CATALOG[key as keyof typeof ATTRIBUTE_CATALOG].label
                    : (t as Record<string, string>)[`attr.${key}`] ||
                      OPTIONAL_ATTR_FALLBACK_LABELS[key as OptionalAttributeKey] ||
                      key;
                return (
                  <div key={key} className="space-y-0.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className={isOverridden ? "text-amber-300 font-bold" : "text-muted"}>
                        {label}
                      </span>
                      <span
                        data-testid={`attr-value-${key}`}
                        className="font-bold text-foreground tabular-nums"
                      >
                        {val}
                      </span>
                    </div>
                    <input
                      type="range"
                      min={0}
                      max={100}
                      aria-label={label}
                      data-testid={`attr-slider-${key}`}
                      value={val}
                      onChange={(e) =>
                        onExplicitAttributesChange({
                          ...explicitAttributes,
                          [key]: Number(e.target.value),
                        })
                      }
                      className="w-full accent-emerald-400 h-1.5 cursor-pointer"
                    />
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

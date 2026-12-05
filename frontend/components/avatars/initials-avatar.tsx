import React from "react";

const AVATAR_PALETTE = [
  "#065F46", // emerald-800
  "#1E40AF", // blue-800
  "#6B21A8", // purple-800
  "#92400E", // amber-800
  "#9F1239", // rose-800
  "#115E59", // teal-800
  "#3730A3", // indigo-800
  "#155E75", // cyan-800
] as const;

export function getAvatarInitials(name?: string): string {
  if (!name) return "?";
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}

export function getAvatarHex(name?: string): string {
  if (!name) return AVATAR_PALETTE[0];
  let hash = 0;
  for (let i = 0; i < name.length; i++) {
    hash = name.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_PALETTE[Math.abs(hash) % AVATAR_PALETTE.length];
}

export function isGeneratedAvatarUrl(url?: string | null): boolean {
  if (!url) return true;
  const trimmed = url.trim();
  if (!trimmed) return true;
  const pathOnly = trimmed.toLowerCase().split(/[?#]/)[0];
  if (pathOnly === "/images/statsbomb-logo.png") return false;
  return pathOnly.startsWith("/images/");
}

export interface InitialsAvatarProps {
  name: string;
  size?: number;
  className?: string;
}

export function InitialsAvatar({ name, size = 40, className }: InitialsAvatarProps) {
  const bg = getAvatarHex(name);
  const initials = getAvatarInitials(name);

  return (
    <svg
      viewBox="0 0 64 64"
      width={size}
      height={size}
      role="img"
      aria-label={name}
      className={className}
    >
      <title>{name}</title>
      <circle cx="32" cy="32" r="32" fill={bg} />
      <text
        x="32"
        y="32"
        dy="0.35em"
        textAnchor="middle"
        fill="#FFFFFF"
        fontSize="24"
        fontWeight="800"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace"
      >
        {initials}
      </text>
    </svg>
  );
}

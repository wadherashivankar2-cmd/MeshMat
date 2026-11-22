import * as React from "react";
import { cn } from "@/lib/utils";

export interface BadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  variant?: "default" | "primary" | "accent" | "good" | "warn" | "bad" | "outline";
  size?: "sm" | "md" | "lg";
}

export function Badge({ className, variant = "default", size = "sm", children, ...props }: BadgeProps) {
  const variantStyles = {
    default:
      "bg-surface-2 text-foreground border-white/15 shadow-xs hover:border-white/30",
    primary:
      "bg-primary-subtle text-primary border-primary/40 shadow-[0_0_10px_rgba(16,185,129,0.15)] hover:border-primary/70",
    accent:
      "bg-accent-subtle text-accent border-accent/40 shadow-[0_0_10px_rgba(59,130,246,0.15)] hover:border-accent/70",
    good:
      "bg-good/15 text-good border-good/40 shadow-[0_0_10px_rgba(16,185,129,0.15)] hover:border-good/70",
    warn:
      "bg-warn/15 text-warn border-warn/40 shadow-[0_0_10px_rgba(245,158,11,0.15)] hover:border-warn/70",
    bad:
      "bg-bad/15 text-bad border-bad/40 shadow-[0_0_10px_rgba(239,68,68,0.15)] hover:border-bad/70",
    outline:
      "bg-surface/50 backdrop-blur-sm text-foreground border-white/20 hover:border-primary/50",
  }[variant];

  const sizeStyles = {
    sm: "px-2.5 py-0.5 text-[11px] font-semibold leading-normal",
    md: "px-3 py-1 text-xs font-bold leading-normal",
    lg: "px-3.5 py-1.5 text-sm font-bold leading-normal",
  }[size];

  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 rounded-full border tracking-wide uppercase font-mono select-none transition-all duration-150 backdrop-blur-sm",
        variantStyles,
        sizeStyles,
        className
      )}
      {...props}
    >
      {children}
    </span>
  );
}

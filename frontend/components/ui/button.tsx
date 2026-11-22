import * as React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger" | "accent";
  size?: "sm" | "md" | "lg" | "icon";
  loading?: boolean;
}

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant = "primary", size = "md", loading = false, disabled, children, ...props }, ref) => {
    const variantStyles = {
      primary:
        "bg-primary text-slate-950 font-black border border-primary/80 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_8px_20px_rgba(16,185,129,0.3)] hover:border-amber-300/80 hover:shadow-[0_12px_30px_-4px_rgba(16,185,129,0.4)] hover:bg-primary-hover",
      secondary:
        "bg-surface-2/90 text-foreground border border-white/15 shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_8px_20px_rgba(0,0,0,0.35)] backdrop-blur-xl hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)] hover:bg-white/[0.06]",
      outline:
        "border border-white/15 bg-surface/80 backdrop-blur-xl text-foreground shadow-[inset_0_1px_0_rgba(255,255,255,0.12)] hover:border-amber-400/75 hover:shadow-[0_12px_28px_-4px_rgba(251,191,36,0.22)] hover:bg-white/[0.06]",
      ghost:
        "bg-transparent text-muted hover:text-foreground hover:bg-white/[0.06] hover:border-white/20 border border-transparent active:bg-surface-2",
      danger:
        "bg-bad/20 text-bad border border-bad/50 hover:bg-bad/30 hover:border-bad shadow-[0_8px_20px_rgba(239,68,68,0.25)] active:translate-y-[1px]",
      accent:
        "bg-accent text-white font-bold hover:opacity-95 shadow-[inset_0_1px_0_rgba(255,255,255,0.3),0_10px_26px_rgba(59,130,246,0.35)] hover:border-amber-300/80 hover:shadow-[0_12px_30px_-4px_rgba(59,130,246,0.4)] border border-sky-400/50",
    }[variant];

    const sizeStyles = {
      sm: "h-10 px-4 text-xs sm:text-sm rounded-xl min-h-[40px] font-bold",
      md: "h-12 px-5 text-sm sm:text-base rounded-2xl min-h-[48px] font-bold",
      lg: "h-14 px-7 text-base sm:text-lg rounded-2xl min-h-[56px] font-black",
      icon: "h-11 w-11 min-h-[44px] min-w-[44px] rounded-xl p-0 flex items-center justify-center",
    }[size];

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all duration-200 ease-out select-none cursor-pointer",
          "hover:-translate-y-0.5 active:translate-y-0",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400/40 focus-visible:ring-offset-2",
          "disabled:pointer-events-none disabled:opacity-50 disabled:transform-none disabled:shadow-none",
          variantStyles,
          sizeStyles,
          className
        )}
        {...props}
      >
        {loading ? (
          <span className="flex items-center gap-2">
            <svg
              className="h-4 w-4 animate-spin text-current"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            <span>Loading...</span>
          </span>
        ) : (
          children
        )}
      </button>
    );
  }
);

Button.displayName = "Button";

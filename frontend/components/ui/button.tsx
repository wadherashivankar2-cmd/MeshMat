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
        "bg-gradient-to-r from-emerald-500 to-teal-500 text-slate-950 font-black border border-emerald-300/60 shadow-[0_6px_20px_rgba(0,0,0,0.45),0_0_16px_rgba(16,185,129,0.28)] backdrop-blur-md hover:border-emerald-300 hover:shadow-[0_8px_24px_rgba(16,185,129,0.42)] hover:from-emerald-400 hover:to-teal-400",
      secondary:
        "bg-surface-2/90 text-foreground border border-white/15 shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md hover:border-emerald-400/70 hover:bg-white/[0.08] hover:shadow-[0_8px_22px_rgba(16,185,129,0.18)]",
      outline:
        "border border-white/15 bg-surface/90 text-foreground shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md hover:border-emerald-400/70 hover:bg-white/[0.08] hover:shadow-[0_8px_22px_rgba(16,185,129,0.18)]",
      ghost:
        "bg-transparent text-muted hover:text-emerald-300 hover:bg-emerald-500/10 border border-transparent hover:border-emerald-400/40 active:bg-surface-2",
      danger:
        "bg-bad/20 text-bad border border-bad/50 shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md hover:bg-bad/30 hover:border-bad hover:shadow-[0_8px_22px_rgba(239,68,68,0.3)]",
      accent:
        "bg-accent text-white font-bold shadow-[0_6px_20px_rgba(0,0,0,0.45)] backdrop-blur-md hover:border-amber-400/70 hover:shadow-[0_8px_24px_rgba(59,130,246,0.4)] border border-sky-400/50",
    }[variant];

    const sizeStyles = {
      sm: "h-10 px-4 text-sm rounded-control min-h-[40px] font-bold",
      md: "h-12 px-5 text-sm sm:text-base rounded-control min-h-[48px] font-bold",
      lg: "h-14 px-7 text-base sm:text-lg rounded-control min-h-[56px] font-black",
      icon: "h-11 w-11 min-h-[44px] min-w-[44px] rounded-control p-0 flex items-center justify-center",
    }[size];

    return (
      <button
        ref={ref}
        disabled={disabled || loading}
        className={cn(
          "inline-flex items-center justify-center font-medium transition-all duration-150 ease-out select-none cursor-pointer",
          "hover:-translate-y-0.5 active:scale-[0.97] active:brightness-95",
          "focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/50 focus-visible:ring-offset-2 focus-visible:ring-offset-background",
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

import * as React from "react";
import { cn } from "@/lib/utils";

export interface CardProps extends React.HTMLAttributes<HTMLDivElement> {
  withTopBand?: boolean;
  bandColor?: string;
  withSheen?: boolean;
  interactive?: boolean;
}

export function Card({
  className,
  withTopBand = true,
  bandColor,
  withSheen = true,
  interactive = false,
  children,
  style,
  ...props
}: CardProps) {
  return (
    <div
      className={cn(
        "rounded-3xl border border-white/15 bg-surface/90 text-foreground shadow-xl shadow-black/50 backdrop-blur-xl transition-all duration-200 ease-out relative overflow-hidden",
        "[box-shadow:0_12px_35px_-10px_rgba(0,0,0,0.65),inset_0_1px_0_rgba(255,255,255,0.15)]",
        interactive && "hover:-translate-y-1 hover:scale-[1.015] hover:border-emerald-400/60 hover:shadow-[0_18px_40px_-6px_rgba(16,185,129,0.3)] cursor-pointer",
        withSheen && "card-metallic",
        withTopBand && "card-band-top",
        className
      )}
      style={{
        ...(bandColor ? { color: bandColor } : {}),
        ...style,
      }}
      {...props}
    >
      {children}
    </div>
  );
}

export function CardHeader({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 sm:p-7 pb-2.5 flex flex-col space-y-2", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn("font-black text-xl sm:text-2xl leading-snug tracking-tight text-foreground", className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-sm sm:text-base text-muted leading-relaxed", className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 sm:p-7 pt-3", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 sm:p-7 pt-0 flex items-center gap-3", className)} {...props}>
      {children}
    </div>
  );
}

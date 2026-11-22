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
        "rounded-2xl border border-white/15 bg-surface text-foreground shadow-lg shadow-black/40 backdrop-blur-md transition-all duration-200 ease-out relative overflow-hidden",
        "[box-shadow:0_10px_30px_-10px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.12)]",
        interactive && "hover:-translate-y-0.5 hover:scale-[1.01] hover:border-emerald-400/50 hover:shadow-[0_14px_34px_-6px_rgba(16,185,129,0.25)] cursor-pointer",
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
    <div className={cn("p-6 pb-2.5 flex flex-col space-y-2", className)} {...props}>
      {children}
    </div>
  );
}

export function CardTitle({ className, children, ...props }: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h3 className={cn("font-bold text-xl leading-snug tracking-tight text-foreground", className)} {...props}>
      {children}
    </h3>
  );
}

export function CardDescription({ className, children, ...props }: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p className={cn("text-xs text-muted leading-relaxed", className)} {...props}>
      {children}
    </p>
  );
}

export function CardContent({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 pt-2.5", className)} {...props}>
      {children}
    </div>
  );
}

export function CardFooter({ className, children, ...props }: React.HTMLAttributes<HTMLDivElement>) {
  return (
    <div className={cn("p-6 pt-0 flex items-center gap-3", className)} {...props}>
      {children}
    </div>
  );
}

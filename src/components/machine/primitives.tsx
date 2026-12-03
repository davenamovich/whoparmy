"use client";

import { cn } from "@/lib/utils";
import { useReveal } from "@/hooks/use-reveal";
import type { ReactNode } from "react";

export function Reveal({
  children,
  className,
  delay = 0,
  as: As = "div",
}: {
  children: ReactNode;
  className?: string;
  delay?: number;
  as?: "div" | "section" | "li" | "span";
}) {
  const { ref, shown } = useReveal<HTMLDivElement>();
  return (
    <As
      ref={ref as never}
      style={{ transitionDelay: `${delay}ms` }}
      className={cn("reveal", shown && "reveal-in", className)}
    >
      {children}
    </As>
  );
}

export function StatusDot({ color = "acid" }: { color?: "acid" | "cyan" | "violet" | "amber" }) {
  const map = {
    acid: "bg-acid shadow-[0_0_10px_2px_var(--neon-acid)]",
    cyan: "bg-cyan shadow-[0_0_10px_2px_var(--neon-cyan)]",
    violet: "bg-violet shadow-[0_0_10px_2px_var(--neon-violet)]",
    amber: "bg-amber shadow-[0_0_10px_2px_var(--neon-amber)]",
  } as const;
  return <span className={cn("inline-block size-2 rounded-full animate-pulse-dot", map[color])} />;
}

export function SectionTag({ children }: { children: ReactNode }) {
  return (
    <div className="flex items-center gap-3">
      <span className="h-px w-8 bg-gradient-to-r from-transparent to-cyan/70" />
      <span className="label-mono text-cyan/90">{children}</span>
      <span className="h-px flex-1 bg-gradient-to-r from-cyan/30 to-transparent" />
    </div>
  );
}

export function Chip({
  children,
  tone = "muted",
  className,
}: {
  children: ReactNode;
  tone?: "muted" | "cyan" | "violet" | "amber" | "acid";
  className?: string;
}) {
  const tones = {
    muted: "border-border text-muted-foreground",
    cyan: "border-cyan/40 text-cyan bg-cyan/5",
    violet: "border-violet/40 text-violet bg-violet/5",
    amber: "border-amber/40 text-amber bg-amber/5",
    acid: "border-acid/40 text-acid bg-acid/5",
  } as const;
  return (
    <span
      className={cn(
        "rounded-full border px-3 py-1 font-mono text-[11px] tracking-[0.14em] uppercase",
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

export function Arrow({ className }: { className?: string }) {
  return (
    <div className={cn("flex flex-col items-center gap-1 py-1", className)}>
      <span className="h-6 w-px bg-gradient-to-b from-cyan/10 via-cyan/70 to-violet/70" />
      <span className="size-1.5 rotate-45 border-r border-b border-violet" />
    </div>
  );
}

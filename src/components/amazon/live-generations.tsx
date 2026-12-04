"use client";

import { useEffect, useState } from "react";
import { fetchLiveGenerations, type LiveGeneration } from "@/lib/amazon-articles";

const POLL_MS = 5000;
const MAX_ROWS = 8;

/**
 * LIVE GENERATIONS — what the review machine is doing right now.
 * Polls the bot's existing job store every 5s (the stack already polls; no SSE
 * or websocket added). Renders nothing while the store is empty or the API is
 * unreachable, so it never leaves an empty box on the page.
 */
export function LiveGenerations() {
  const [items, setItems] = useState<LiveGeneration[]>([]);
  const [running, setRunning] = useState(0);

  useEffect(() => {
    let alive = true;
    const tick = async () => {
      if (document.hidden) return;
      const data = await fetchLiveGenerations();
      if (!alive || !data) return;
      setItems(data.items.slice(0, MAX_ROWS));
      setRunning(data.running);
    };
    void tick();
    const timer = setInterval(() => void tick(), POLL_MS);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, []);

  if (items.length === 0) return null;

  return (
    <section
      aria-label="Live generations"
      className="mt-6 rounded-2xl border border-foreground/20 bg-background/70 p-4"
    >
      <div className="mb-3 flex items-center gap-2">
        <span className="size-2 animate-pulse-dot rounded-full bg-primary" aria-hidden="true" />
        <h3 className="label-mono font-bold text-primary">LIVE GENERATIONS</h3>
        <span className="label-mono ml-auto text-muted-foreground">
          {running > 0 ? `${running} WORKING` : "JUST PUBLISHED"}
        </span>
      </div>
      <ul className="space-y-1.5" aria-live="polite">
        {items.map((g) =>
          g.status === "working" ? (
            <li key={g.id} className="flex min-w-0 items-baseline gap-2 text-sm">
              <span className="label-mono shrink-0 text-primary">
                {(g.stageLabel ?? "WORKING").toUpperCase()}
              </span>
              <span className="min-w-0 flex-1 truncate font-semibold">
                {g.title ?? "New review in the machine…"}
              </span>
              <span className="shrink-0 text-primary" aria-hidden="true">
                ···
              </span>
            </li>
          ) : (
            <li key={g.id} className="flex min-w-0 items-baseline gap-2 text-sm">
              <span className="label-mono shrink-0 text-muted-foreground">PUBLISHED</span>
              {g.slug ? (
                <a
                  href={`/blog/amazon/${encodeURIComponent(g.slug)}`}
                  className="min-w-0 flex-1 truncate font-semibold underline decoration-foreground/30 underline-offset-2 transition-colors hover:text-primary hover:decoration-primary"
                >
                  {g.title ?? g.slug} <span aria-hidden="true">↗</span>
                </a>
              ) : (
                <span className="min-w-0 flex-1 truncate font-semibold">{g.title ?? "Review"}</span>
              )}
            </li>
          ),
        )}
      </ul>
    </section>
  );
}

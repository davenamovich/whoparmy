"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Brain, Loader2 } from "lucide-react";

/**
 * ─── YOUR MEMORY — /bridge-code card (Dave, 2026-11-30) ────────────
 * "What about visibility into mnemos brain like /agents had" — the
 * member sees the facts their agents hold about them and can correct
 * or forget any one of them. Served by /api/bridge/memory from the
 * member's own scope only; the words shown are the cleaned recall
 * facts (never the context digest), and edits ride mnemos_correct by
 * engram id. The old words are archived by the store, and the
 * member's agents pick the correction up on their next recall.
 */

interface Fact {
  id: string;
  text: string;
}

type Load =
  | { state: "loading" }
  | { state: "unavailable" }
  | { state: "ready"; facts: Fact[] };

export function MemoryCard({ ready }: { ready: boolean }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [editing, setEditing] = useState<{ id: string; text: string } | null>(null);
  const [confirmingForget, setConfirmingForget] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch("/api/bridge/memory", { cache: "no-store" });
      if (!res.ok) throw new Error("load failed");
      const json = (await res.json()) as { status: string; facts?: Fact[] };
      if (json.status === "unavailable") setLoad({ state: "unavailable" });
      else setLoad({ state: "ready", facts: json.facts ?? [] });
    } catch {
      setLoad({ state: "unavailable" });
    }
  }, []);

  useEffect(() => {
    if (ready) void refresh();
  }, [ready, refresh]);

  if (!ready) return null;

  const act = async (body: Record<string, unknown>, id: string) => {
    setBusy(id);
    setError(null);
    try {
      const res = await fetch("/api/bridge/memory", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
      });
      const json = (await res.json().catch(() => ({}))) as { error?: string };
      if (!res.ok) throw new Error(json.error || "That didn't save. Try again.");
      setEditing(null);
      setConfirmingForget(null);
      await refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "That didn't save. Try again.");
    } finally {
      setBusy(null);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Brain className="h-5 w-5" /> Your memory
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        <p className="text-muted-foreground">
          One memory, shared by your Muse and your Telegram agent. This is what they remember about you and your
          business — correct anything that's wrong, or forget it.
        </p>
        {load.state === "loading" && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Reading your memory…
          </p>
        )}
        {load.state === "unavailable" && (
          <p className="text-muted-foreground">Memory is unreachable right now — your agents still have it; this view will be back.</p>
        )}
        {load.state === "ready" && load.facts.length === 0 && (
          <p className="text-muted-foreground">Nothing stored yet. Your agents add memories as they work — they'll show up here.</p>
        )}
        {load.state === "ready" &&
          load.facts.map((fact) => (
            <div key={fact.id} className="space-y-2 border-t pt-3">
              {editing?.id === fact.id ? (
                <>
                  <textarea
                    aria-label="Corrected memory"
                    className="min-h-20 w-full rounded-md border border-border bg-background p-2 text-sm"
                    maxLength={2000}
                    value={editing.text}
                    onChange={(e) => setEditing({ id: fact.id, text: e.target.value })}
                  />
                  <p className="text-xs text-muted-foreground">Your words replace this memory. The old words are archived, not lost.</p>
                  <div className="flex gap-2">
                    <Button size="sm" disabled={busy === fact.id} onClick={() => void act({ action: "correct", id: fact.id, text: editing.text }, fact.id)}>
                      {busy === fact.id ? "Saving…" : "Save correction"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setEditing(null)}>
                      Cancel
                    </Button>
                  </div>
                </>
              ) : confirmingForget === fact.id ? (
                <>
                  <p>{fact.text}</p>
                  <p className="text-xs text-muted-foreground">Forget this? Your agents will stop recalling it. This can't be undone from here.</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="destructive" disabled={busy === fact.id} onClick={() => void act({ action: "forget", id: fact.id }, fact.id)}>
                      {busy === fact.id ? "Forgetting…" : "Yes, forget it"}
                    </Button>
                    <Button size="sm" variant="outline" onClick={() => setConfirmingForget(null)}>
                      Keep it
                    </Button>
                  </div>
                </>
              ) : (
                <>
                  <p>{fact.text}</p>
                  <div className="flex gap-2">
                    <Button size="sm" variant="outline" onClick={() => setEditing({ id: fact.id, text: fact.text })}>
                      Correct
                    </Button>
                    <Button size="sm" variant="ghost" onClick={() => setConfirmingForget(fact.id)}>
                      Forget
                    </Button>
                  </div>
                </>
              )}
            </div>
          ))}
        {error && (
          <p role="alert" className="text-sm text-destructive">
            {error}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

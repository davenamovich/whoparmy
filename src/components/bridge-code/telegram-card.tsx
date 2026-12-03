"use client";

import { useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Loader2, Send } from "lucide-react";
import { instanceMemoryLine, type Agent37Status } from "@/lib/agent37-panel-core";

/**
 * ─── YOUR TELEGRAM AGENT — /bridge-code card (Dave, 2026-11-30) ────
 * "Where is telegram connection on site?" — here. A member's Telegram
 * connection is their own Agent37 agent (the house-bot pair codes were
 * retired in the lean reset; pairing lives in the member's own lane).
 * State comes from the same bot payload the /keys panel reads, so the
 * two surfaces can never disagree. No instance yet: the card says what
 * it is and sends them to the one-click create on /keys.
 */

type Load =
  | { state: "loading" }
  | { state: "unavailable" }
  | { state: "ready"; status: Agent37Status };

export function TelegramCard({ ready }: { ready: boolean }) {
  const [load, setLoad] = useState<Load>({ state: "loading" });

  useEffect(() => {
    if (!ready) return;
    let live = true;
    void fetch("/api/agent37/instance", { cache: "no-store" })
      .then(async (res) => {
        if (!res.ok) throw new Error("load failed");
        return (await res.json()) as Agent37Status;
      })
      .then((status) => {
        if (live) setLoad({ state: "ready", status });
      })
      .catch(() => {
        if (live) setLoad({ state: "unavailable" });
      });
    return () => {
      live = false;
    };
  }, [ready]);

  if (!ready) return null;

  const instance = load.state === "ready" ? load.status.instance : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2 text-lg">
          <Send className="h-5 w-5" /> Your Telegram agent
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {load.state === "loading" && (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Checking your Telegram agent…
          </p>
        )}
        {load.state === "unavailable" && (
          <p className="text-muted-foreground">Couldn't read your agent's state just now — the /keys page shows the same panel.</p>
        )}
        {load.state === "ready" && instance && (
          <>
            <p>
              <strong>Live on Telegram.</strong> Your own agent, running on your key — message it any time.
            </p>
            <p className="text-muted-foreground">
              Address:{" "}
              <a className="underline" href={instance.url} target="_blank" rel="noreferrer">
                {instance.url.replace(/^https?:\/\//, "")}
              </a>{" "}
              · status {instance.status}
            </p>
            <p className="text-muted-foreground">{instanceMemoryLine(instance)}</p>
          </>
        )}
        {load.state === "ready" && !instance && (
          <>
            <p>
              <strong>Not set up yet.</strong> Your Telegram agent is your own always-on agent: you talk to it in
              Telegram, it works on your credits, and it shares the memory below with your Muse.
            </p>
            <p className="text-muted-foreground">Creating one takes a minute: one tap opens BotFather, you name your bot, paste its token, done.</p>
            <Button asChild>
              <a href="/keys">Set up my Telegram agent</a>
            </Button>
          </>
        )}
      </CardContent>
    </Card>
  );
}

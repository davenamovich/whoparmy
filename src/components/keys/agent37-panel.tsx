"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, ExternalLink, Loader2, Server } from "lucide-react";
import {
  AGENT37_LLM_PROVIDERS,
  buildProvisionBody,
  instanceMemoryLine,
  instancePayerLine,
  isProvisioningStatus,
  provisionReadiness,
  type Agent37ProvisionReply,
  type Agent37Status,
} from "@/lib/agent37-panel-core";

/**
 * Your own agent instance (Dave, 2026-11-30): the one-click Agent37
 * provisioning the hub panel offers, as a second caller of the SAME
 * bot routes — nothing about provisioning is reimplemented here. The
 * panel talks only to this app's /api/agent37/instance proxy; the
 * member's derived engine key stays server-side, and the BotFather
 * token is write-only (password field, sent once on create, cleared
 * from state on success, never read back).
 *
 * Two ways to pay, and the difference is the point:
 *   - paste your own Agent37 key: it runs on YOUR Agent37 account,
 *     so nothing is charged here.
 *   - leave it blank: the platform runs it and it costs the credits
 *     the engine itself quotes in its status payload (rendered from
 *     that payload, never hardcoded here), refunded on a failed create.
 */

const selectCls =
  "w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring sm:w-56";

type Note = { kind: "ok" | "warn" | "error"; text: string };

export function Agent37Panel() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Agent37Status | null>(null);
  const [loading, setLoading] = useState(true);
  const [botToken, setBotToken] = useState("");
  const [agent37Key, setAgent37Key] = useState("");
  const [databaseUrl, setDatabaseUrl] = useState("");
  const [llmProvider, setLlmProvider] = useState("");
  const [llmKey, setLlmKey] = useState("");
  const [busy, setBusy] = useState<"create" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [note, setNote] = useState<Note | null>(null);
  const pollCount = useRef(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/agent37/instance", { cache: "no-store" });
      const reply = (await res.json()) as Agent37Status;
      if (reply && reply.success) {
        setStatus(reply);
      } else {
        setStatus(null);
        if (reply?.error) setNote({ kind: "error", text: reply.error });
      }
    } catch {
      setStatus(null);
      setNote({ kind: "error", text: "Could not read your instance from the engine. Try again in a moment." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const instance = status?.instance ?? null;
  const provisioning = isProvisioningStatus(instance?.status);

  // While the new machine boots, re-read its state until it settles
  // (about two minutes, then leave the last state on screen as-is).
  useEffect(() => {
    if (!provisioning) {
      pollCount.current = 0;
      return;
    }
    if (pollCount.current >= 24) return;
    const t = setTimeout(() => {
      pollCount.current += 1;
      void load();
    }, 5_000);
    return () => clearTimeout(t);
  }, [provisioning, status, load]);

  async function create() {
    setBusy("create");
    setNote(null);
    try {
      const res = await fetch("/api/agent37/instance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(buildProvisionBody({ botToken, agent37Key, databaseUrl, llmProvider, llmKey })),
      });
      const reply = (await res.json()) as Agent37ProvisionReply;
      if (!reply?.success) {
        setNote({ kind: "error", text: reply?.error ?? "Couldn't create the instance — try again." });
        return;
      }
      setBotToken("");
      setAgent37Key("");
      setLlmKey("");
      if (reply.warning) setNote({ kind: "warn", text: reply.warning });
      else if (reply.pending) setNote({ kind: "ok", text: "Created — the machine is still warming up; its state below updates on its own." });
      await load();
    } catch {
      toast({ title: "Could not reach the server", description: "Nothing was created — try again in a moment." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    setNote(null);
    try {
      const res = await fetch("/api/agent37/instance", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const reply = (await res.json()) as { success?: boolean; error?: string };
      if (!reply?.success) {
        setNote({ kind: "error", text: reply?.error ?? "Couldn't delete it — try again." });
        return;
      }
      setConfirmingDelete(false);
      await load();
    } catch {
      toast({ title: "Could not reach the server", description: "Nothing was deleted — try again in a moment." });
    } finally {
      setBusy(null);
    }
  }

  const { ready, dbUrlWarning } = provisionReadiness({ botToken, agent37Key, databaseUrl, llmProvider, llmKey });
  const canProvision = !!status?.enabled;
  const platformPrice = status?.platformPaid && typeof status.credits === "number" ? status.credits : null;

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          <Server className="h-5 w-5" /> Your own agent instance
          {instance && !provisioning && (
            <span className="flex items-center gap-1 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Live
            </span>
          )}
          {provisioning && (
            <span className="flex items-center gap-1 text-sm font-medium text-amber-600">
              <Loader2 className="h-4 w-4 animate-spin" /> Starting
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {loading && !status ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Reading your instance…
          </p>
        ) : instance ? (
          <>
            <p>
              <a className="inline-flex items-center gap-1 font-medium underline underline-offset-2" href={`${instance.url}/health`} target="_blank" rel="noreferrer">
                {instance.url} <ExternalLink className="h-3.5 w-3.5" />
              </a>{" "}
              <span className="text-muted-foreground">· {instance.status}</span>
            </p>
            <p className="text-muted-foreground">{instancePayerLine(instance.payer)}</p>
            <p className="text-muted-foreground">{instanceMemoryLine(instance)}</p>
            {provisioning && <p className="text-muted-foreground">Still warming up — this page re-checks on its own for about two minutes.</p>}
            {confirmingDelete ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-medium text-red-600">Delete it? Its disk is destroyed and its Telegram bot stops responding. This cannot be undone.</span>
                <Button variant="destructive" onClick={() => void remove()} disabled={busy !== null}>
                  {busy === "delete" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Deleting…</> : "Delete it"}
                </Button>
                <Button variant="outline" onClick={() => setConfirmingDelete(false)} disabled={busy !== null}>Keep it</Button>
              </div>
            ) : (
              <Button variant="outline" onClick={() => setConfirmingDelete(true)} disabled={busy !== null}>
                Delete instance
              </Button>
            )}
          </>
        ) : (
          <>
            <p>
              One click stands up a whole bot on its own Agent37 machine — your BotFather token, your files, your renders.
              Paste your own{" "}
              <a className="font-medium underline underline-offset-2" href="https://www.agent37.com/dashboard/cloud/api-keys" target="_blank" rel="noreferrer">
                Agent37 key
              </a>{" "}
              and it runs on your account, nothing charged here. Leave it out and the platform runs it
              {platformPrice !== null ? <> for {platformPrice} credits, refunded if the create fails</> : <> on the platform's account</>}.
            </p>

            {status?.ownKey.saved && (
              <p className="flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Using your own Agent37 key{status.ownKey.masked ? ` (${status.ownKey.masked})` : ""} — no credits charged.
              </p>
            )}

            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <label htmlFor="a37-bottoken" className="font-medium">BotFather token</label>
                <a
                  className="inline-flex items-center gap-1 rounded-md border px-2.5 py-1 text-sm font-medium hover:bg-accent"
                  href="https://t.me/BotFather"
                  target="_blank"
                  rel="noreferrer"
                >
                  Open BotFather <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
              <Input
                id="a37-bottoken"
                type="password"
                autoComplete="off"
                placeholder="123456789:AA..."
                value={botToken}
                onChange={(e) => setBotToken(e.target.value)}
              />
              <p className="text-muted-foreground">One tap opens BotFather in Telegram: send /newbot, name your bot, and paste the token it gives you here. Write-only: it goes straight into the new machine's environment and is never shown back.</p>
            </div>

            {!status?.ownKey.saved && (
              <div className="space-y-1">
                <label htmlFor="a37-key" className="font-medium">Your Agent37 key <span className="text-muted-foreground">(optional — skip to pay with credits)</span></label>
                <Input
                  id="a37-key"
                  type="password"
                  autoComplete="off"
                  placeholder="sk_live_..."
                  value={agent37Key}
                  onChange={(e) => setAgent37Key(e.target.value)}
                />
              </div>
            )}

            <div className="space-y-1">
              <label htmlFor="a37-db" className="font-medium">Postgres URL <span className="text-muted-foreground">(optional — we create one for you)</span></label>
              <Input
                id="a37-db"
                type="password"
                autoComplete="off"
                placeholder="postgres://…"
                value={databaseUrl}
                onChange={(e) => setDatabaseUrl(e.target.value)}
              />
              <p className="text-muted-foreground">A database we create is deleted with the instance. One you paste is left alone when the instance goes.</p>
              {dbUrlWarning && <p className="font-medium text-amber-600">That doesn't look like a Postgres URL — fix it, or clear the field and we'll create one.</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="a37-llm-provider" className="font-medium">Model key <span className="text-muted-foreground">(optional)</span></label>
              <div className="flex flex-col gap-2 sm:flex-row">
                <select id="a37-llm-provider" className={selectCls} value={llmProvider} onChange={(e) => setLlmProvider(e.target.value)} aria-label="LLM provider">
                  <option value="">No model key</option>
                  {AGENT37_LLM_PROVIDERS.map((p) => (
                    <option key={p.id} value={p.id}>{p.label}</option>
                  ))}
                </select>
                <Input
                  type="password"
                  autoComplete="off"
                  placeholder="LLM API key"
                  value={llmKey}
                  onChange={(e) => setLlmKey(e.target.value)}
                  disabled={!llmProvider}
                  aria-label="LLM API key"
                />
              </div>
            </div>

            <Button onClick={() => void create()} disabled={!ready || !canProvision || busy !== null}>
              {busy === "create" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Building… this takes about two minutes</> : "Create my instance"}
            </Button>
            {!canProvision && !status?.ownKey.saved && (
              <p className="font-medium text-amber-600">Instances aren't available right now. Try again later.</p>
            )}
          </>
        )}

        {note && (
          <p className={note.kind === "error" ? "font-medium text-red-600" : note.kind === "warn" ? "font-medium text-amber-600" : "font-medium text-emerald-700"}>
            {note.text}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

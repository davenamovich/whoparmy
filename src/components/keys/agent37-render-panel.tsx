"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Clapperboard, ExternalLink, Loader2 } from "lucide-react";
import {
  buildRenderAccountBody,
  buildRenderTopUpBody,
  isRenderStarting,
  renderAccountReadiness,
  renderBalanceLine,
  renderRoutingLine,
  renderTestLine,
  type Agent37RenderReply,
  type Agent37RenderStatus,
} from "@/lib/agent37-render-core";

/**
 * Your render worker (Dave, 2026-11-30): the one-click Agent37
 * render flow the hub panel offers, as a second caller of the SAME
 * bot routes — and the replacement for the paste-a-worker field this
 * page used to carry. The member never pastes a worker address or a
 * RECORD_API_TOKEN: the bot connects their Agent37 account (their
 * own key, or an account created under their email), stands the
 * worker up on it, generates its token itself and saves it to the
 * same engine store the status read above checks — which is what
 * drops MP4s from 25 credits to 1.
 *
 * The panel talks only to this app's /api/agent37/render proxy; the
 * member's derived engine key stays server-side, and their Agent37
 * key is write-only (password field, sent once on connect, cleared
 * from state on success, never read back). Every number on screen —
 * the balance, the top-up size — comes from the bot's payload.
 */

type Note = { kind: "ok" | "warn" | "error"; text: string };

export function Agent37RenderPanel() {
  const { toast } = useToast();
  const [status, setStatus] = useState<Agent37RenderStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [mode, setMode] = useState<"email" | "key">("email");
  const [agent37Key, setAgent37Key] = useState("");
  const [email, setEmail] = useState("");
  const [acceptTerms, setAcceptTerms] = useState(false);
  const [busy, setBusy] = useState<"account" | "topup" | "start" | "test" | "delete" | null>(null);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [replacePrompt, setReplacePrompt] = useState<string | null>(null);
  const [actionLink, setActionLink] = useState<{ href: string; label: string } | null>(null);
  const [note, setNote] = useState<Note | null>(null);
  const pollCount = useRef(0);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/agent37/render", { cache: "no-store" });
      const reply = (await res.json()) as Agent37RenderStatus;
      if (reply && reply.success) {
        setStatus(reply);
      } else {
        setStatus(null);
        if (reply?.error) setNote({ kind: "error", text: reply.error });
      }
    } catch {
      setStatus(null);
      setNote({ kind: "error", text: "Could not read your render worker from the engine. Try again in a moment." });
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const worker = status?.worker ?? null;
  const starting = isRenderStarting(worker?.status);
  const enabled = !!status?.enabled;
  const effectiveMode = status && !status.emailSignup ? "key" : mode;

  // While the new worker boots, re-read its state until it settles
  // (about two minutes, then leave the last state on screen as-is).
  useEffect(() => {
    if (!starting) {
      pollCount.current = 0;
      return;
    }
    if (pollCount.current >= 24) return;
    const t = setTimeout(() => {
      pollCount.current += 1;
      void load();
    }, 5_000);
    return () => clearTimeout(t);
  }, [starting, status, load]);

  async function post(action: string, body: unknown): Promise<{ res: Response; reply: Agent37RenderReply }> {
    const res = await fetch(`/api/agent37/render/${action}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    return { res, reply: (await res.json()) as Agent37RenderReply };
  }

  async function connectAccount() {
    setBusy("account");
    setNote(null);
    setActionLink(null);
    try {
      const { reply } = await post("account", buildRenderAccountBody({ mode: effectiveMode, agent37Key, email, acceptTerms }));
      if (!reply?.success) {
        setNote({ kind: "error", text: reply?.error ?? "Couldn't connect your Agent37 account — try again." });
        if (reply?.claimUrl) setActionLink({ href: reply.claimUrl, label: "Open your Agent37 account" });
        return;
      }
      setAgent37Key("");
      setEmail("");
      setNote({
        kind: "ok",
        text: reply.created ? "Your Agent37 account is made and connected." : "Your Agent37 account is connected.",
      });
      if (reply.topUpUrl) setActionLink({ href: reply.topUpUrl, label: "Add funds to your Agent37 account" });
      await load();
    } catch {
      toast({ title: "Could not reach the server", description: "Nothing was connected — try again in a moment." });
    } finally {
      setBusy(null);
    }
  }

  async function topUp() {
    setBusy("topup");
    setNote(null);
    try {
      const { reply } = await post("top-up", buildRenderTopUpBody(status?.minTopUpUsd));
      if (!reply?.success || !reply.url) {
        setNote({ kind: "error", text: reply?.error ?? "Couldn't make a payment link — try again." });
        return;
      }
      window.open(reply.url, "_blank", "noopener,noreferrer");
      setNote({ kind: "ok", text: "Payment page opened in a new tab — once it's paid, this page catches up." });
      await load();
    } catch {
      toast({ title: "Could not reach the server", description: "No payment link was made — try again in a moment." });
    } finally {
      setBusy(null);
    }
  }

  async function start(replace: boolean) {
    setBusy("start");
    setNote(null);
    setActionLink(null);
    try {
      const { res, reply } = await post("start", replace ? { replace: true } : {});
      if (!reply?.success) {
        if (res.status === 409 && reply?.code === "has_worker") {
          // The bot's own words say what replacing means; the member
          // confirms here, then the same start goes out with replace.
          setReplacePrompt(reply.error ?? "You already have a render worker saved. Starting this one replaces it.");
          return;
        }
        setNote({ kind: "error", text: reply?.error ?? "Couldn't start your render worker — try again." });
        if (res.status === 402 && reply?.topUpUrl) setActionLink({ href: reply.topUpUrl, label: "Add funds to your Agent37 account" });
        return;
      }
      setReplacePrompt(null);
      if (reply.warning) setNote({ kind: "warn", text: reply.warning });
      else if (reply.next) setNote({ kind: "ok", text: reply.next });
      else setNote({ kind: "ok", text: "Your render worker is started." });
      await load();
    } catch {
      toast({ title: "Could not reach the server", description: "Nothing was started — try again in a moment." });
    } finally {
      setBusy(null);
    }
  }

  async function testWorker() {
    setBusy("test");
    setNote(null);
    try {
      const { reply } = await post("test", {});
      if (!reply?.success) {
        setNote({ kind: "error", text: reply?.error ?? "Couldn't test your worker — try again." });
        return;
      }
      setNote({ kind: reply.ok ? "ok" : "warn", text: renderTestLine(reply) });
      await load();
    } catch {
      toast({ title: "Could not reach the server", description: "The test didn't run — try again in a moment." });
    } finally {
      setBusy(null);
    }
  }

  async function remove() {
    setBusy("delete");
    setNote(null);
    try {
      const res = await fetch("/api/agent37/render", {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirm: true }),
      });
      const reply = (await res.json()) as Agent37RenderReply;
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

  const { ready: accountReady } = renderAccountReadiness({ mode: effectiveMode, agent37Key, email, acceptTerms });
  const routingLine = status ? renderRoutingLine(status.routing) : null;
  const topUpLabel =
    typeof status?.minTopUpUsd === "number" && status.minTopUpUsd > 0 ? `Add $${status.minTopUpUsd}` : "Add funds";

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
          <Clapperboard className="h-5 w-5" /> Your render worker
          {worker && worker.status === "running" && (
            <span className="flex items-center gap-1 text-sm font-medium text-emerald-700">
              <CheckCircle2 className="h-4 w-4" /> Live
            </span>
          )}
          {starting && (
            <span className="flex items-center gap-1 text-sm font-medium text-amber-600">
              <Loader2 className="h-4 w-4 animate-spin" /> Starting
            </span>
          )}
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-3 text-sm">
        {loading && !status ? (
          <p className="flex items-center gap-2 text-muted-foreground">
            <Loader2 className="h-4 w-4 animate-spin" /> Reading your render worker…
          </p>
        ) : (
          <>
            {status?.step !== "ready" && (
              <>
                <p>
                  Your own MP4 renderer on your Agent37 account. Set it up here and your MP4s render on your worker
                  instead of house servers — no worker address or token to paste; the engine stands it up and saves
                  it for you.
                </p>
                <p className="text-muted-foreground">This is the setup that drops MP4s from 25 credits to 1.</p>
              </>
            )}

            {status?.ownKey.saved && (
              <p className="flex items-center gap-1 font-medium text-emerald-700">
                <CheckCircle2 className="h-4 w-4" /> Your Agent37 account is connected
                {status.ownKey.masked ? ` (${status.ownKey.masked})` : ""}.
              </p>
            )}

            {status?.claimUrl && (
              <p>
                <a className="inline-flex items-center gap-1 font-medium underline underline-offset-2" href={status.claimUrl} target="_blank" rel="noreferrer">
                  Your Agent37 account — admin page <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </p>
            )}

            {worker && (
              <p>
                {worker.url ? (
                  <a className="inline-flex items-center gap-1 font-medium underline underline-offset-2" href={worker.url} target="_blank" rel="noreferrer">
                    {worker.url} <ExternalLink className="h-3.5 w-3.5" />
                  </a>
                ) : (
                  <span className="font-medium">Its public address hasn't landed yet.</span>
                )}{" "}
                <span className="text-muted-foreground">· {worker.status}</span>
              </p>
            )}
            {starting && <p className="text-muted-foreground">Still warming up — this page re-checks on its own for about two minutes.</p>}
            {status?.step === "ready" && routingLine && <p className="text-muted-foreground">{routingLine}</p>}

            {!enabled && status && (
              <p className="font-medium text-amber-600">One-click render workers aren't available right now. Try again later.</p>
            )}

            {enabled && status?.step === "account" && (
              <>
                {effectiveMode === "email" ? (
                  <div className="space-y-1">
                    <label htmlFor="a37r-email" className="font-medium">Email for your Agent37 account</label>
                    <Input
                      id="a37r-email"
                      type="email"
                      autoComplete="email"
                      placeholder="you@example.com"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                    />
                    <p className="text-muted-foreground">
                      We create the account under this email and connect it — you get the admin link to own it.{" "}
                      <button type="button" className="font-medium underline underline-offset-2" onClick={() => setMode("key")}>
                        I already have an Agent37 key
                      </button>
                    </p>
                  </div>
                ) : (
                  <div className="space-y-1">
                    <label htmlFor="a37r-key" className="font-medium">Your Agent37 key</label>
                    <Input
                      id="a37r-key"
                      type="password"
                      autoComplete="off"
                      placeholder="sk_live_..."
                      value={agent37Key}
                      onChange={(e) => setAgent37Key(e.target.value)}
                    />
                    <p className="text-muted-foreground">
                      From your{" "}
                      <a className="font-medium underline underline-offset-2" href="https://www.agent37.com/dashboard/cloud/api-keys" target="_blank" rel="noreferrer">
                        Agent37 dashboard
                      </a>
                      . Write-only: it goes straight to the engine and is never shown back.
                      {status.emailSignup && (
                        <>
                          {" "}
                          <button type="button" className="font-medium underline underline-offset-2" onClick={() => setMode("email")}>
                            Create an account for me instead
                          </button>
                        </>
                      )}
                    </p>
                  </div>
                )}

                <label htmlFor="a37r-terms" className="flex items-start gap-2">
                  <input
                    id="a37r-terms"
                    type="checkbox"
                    className="mt-0.5 h-4 w-4 shrink-0"
                    checked={acceptTerms}
                    onChange={(e) => setAcceptTerms(e.target.checked)}
                  />
                  <span>The account is yours, in your name, and it bills your card.</span>
                </label>

                <Button onClick={() => void connectAccount()} disabled={!accountReady || busy !== null}>
                  {busy === "account" ? (
                    <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Connecting…</>
                  ) : effectiveMode === "email" ? (
                    "Create my Agent37 account"
                  ) : (
                    "Connect my Agent37 key"
                  )}
                </Button>
              </>
            )}

            {enabled && status?.step === "fund" && (
              <>
                <p>{renderBalanceLine(status.balanceUsd)}</p>
                <p className="text-muted-foreground">The worker runs on your Agent37 account, so the account needs funds before it can start.</p>
                <Button onClick={() => void topUp()} disabled={busy !== null}>
                  {busy === "topup" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Making your payment link…</> : topUpLabel}
                </Button>
              </>
            )}

            {enabled && status?.step === "start" && (
              <>
                {status.otherWorker && (
                  <p className="text-muted-foreground">You already have a render worker saved. Starting this one replaces it.</p>
                )}
                {replacePrompt ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-medium text-amber-600">{replacePrompt}</span>
                    <Button onClick={() => void start(true)} disabled={busy !== null}>
                      {busy === "start" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Starting…</> : "Replace it and start"}
                    </Button>
                    <Button variant="outline" onClick={() => setReplacePrompt(null)} disabled={busy !== null}>Keep the saved one</Button>
                  </div>
                ) : (
                  <Button onClick={() => void start(false)} disabled={busy !== null}>
                    {busy === "start" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Starting… this can take a minute or two</> : "Start my render worker"}
                  </Button>
                )}
              </>
            )}

            {enabled && status?.step === "ready" && worker && (
              <div className="flex flex-wrap items-center gap-2">
                <Button variant="outline" onClick={() => void testWorker()} disabled={busy !== null}>
                  {busy === "test" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Testing…</> : "Test my worker"}
                </Button>
                {confirmingDelete ? (
                  <>
                    <span className="font-medium text-red-600">Delete it? The worker machine is destroyed and your MP4s go back to house servers. This cannot be undone.</span>
                    <Button variant="destructive" onClick={() => void remove()} disabled={busy !== null}>
                      {busy === "delete" ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Deleting…</> : "Delete it"}
                    </Button>
                    <Button variant="outline" onClick={() => setConfirmingDelete(false)} disabled={busy !== null}>Keep it</Button>
                  </>
                ) : (
                  <Button variant="outline" onClick={() => setConfirmingDelete(true)} disabled={busy !== null}>
                    Delete worker
                  </Button>
                )}
              </div>
            )}
          </>
        )}

        {actionLink && (
          <p>
            <a className="inline-flex items-center gap-1 font-medium underline underline-offset-2" href={actionLink.href} target="_blank" rel="noreferrer">
              {actionLink.label} <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </p>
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

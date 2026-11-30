"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, ExternalLink, KeyRound, Loader2 } from "lucide-react";
import { KEY_SLOTS, PASTE_PROVIDER_SPECS, PROVIDER_SAVED_FLAG, keyProgress, type PasteProvider } from "@/lib/bridge-key-save";
import { Agent37Panel } from "@/components/keys/agent37-panel";

/**
 * Your keys (Dave, 2026-11-30): the member-facing key-saving surface.
 *
 * Agents never handle these keys — a key on an agent's secure card is
 * write-only in its vault, so the agent's save reaches the engine
 * empty. Here the member pastes each key in their own browser; the
 * server saves it to their engine record with their own derived key
 * and reads the state back. The page only ever sees saved/not-saved,
 * the live MP4 quote, and the verify-on-save result.
 */

interface KeysState {
  saved: { links: boolean; llm: boolean; giphy: boolean; fish: boolean; herenow: boolean; renderer: boolean };
  anySaved: boolean;
  ownWorker: boolean;
  mp4QuoteCredits: number | null;
  signups?: Partial<Record<PasteProvider, { url: string; source: string }>>;
}

interface SaveReply {
  saved: KeysState["saved"];
  mp4QuoteCredits: number | null;
  justSaved: boolean;
  verified?: "ok" | "rejected" | "unchecked";
  warning?: string;
  error?: string;
}

export default function KeysPage() {
  const { toast } = useToast();
  const [gate, setGate] = useState<"loading" | "teaser" | "open">("loading");
  const [state, setState] = useState<KeysState | null>(null);
  const [values, setValues] = useState<Partial<Record<PasteProvider, string>>>({});
  /** Renderer only: the worker's public address (sent as base_url). */
  const [workerUrl, setWorkerUrl] = useState("");
  const [saving, setSaving] = useState<PasteProvider | null>(null);
  const [notes, setNotes] = useState<Partial<Record<PasteProvider, { kind: "ok" | "warn" | "error"; text: string }>>>({});

  const load = useCallback(async () => {
    const res = await fetch("/api/bridge/keys");
    if (res.status === 401) {
      setGate("teaser");
      return;
    }
    if (res.ok) {
      setState((await res.json()) as KeysState);
      setGate("open");
    } else {
      setGate("open");
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  async function save(provider: PasteProvider) {
    const value = (values[provider] ?? "").trim();
    if (!value) {
      setNotes((n) => ({ ...n, [provider]: { kind: "error", text: "Paste the key first — the box was empty, so nothing was sent." } }));
      return;
    }
    if (provider === "renderer" && !workerUrl.trim()) {
      setNotes((n) => ({ ...n, [provider]: { kind: "error", text: "Paste your worker's address too — the render worker needs both its address and its token." } }));
      return;
    }
    setSaving(provider);
    try {
      const res = await fetch("/api/bridge/keys", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(provider === "renderer" ? { provider, value, baseUrl: workerUrl.trim() } : { provider, value }),
      });
      const reply = (await res.json()) as SaveReply;
      if (res.ok && reply.justSaved) {
        setValues((v) => ({ ...v, [provider]: "" }));
        if (provider === "renderer") setWorkerUrl("");
        setState((s) => (s ? { ...s, saved: reply.saved, mp4QuoteCredits: reply.mp4QuoteCredits } : s));
        if (reply.warning) {
          setNotes((n) => ({ ...n, [provider]: { kind: "warn", text: reply.warning! } }));
        } else if (provider === "renderer") {
          // The engine health-checked the worker live before saving —
          // a landed save means the worker answered with this token.
          setNotes((n) => ({ ...n, [provider]: { kind: "ok", text: reply.mp4QuoteCredits === 1 ? "Saved — your worker answered when the engine connected it, and MP4s now read 1 credit." : "Saved — your worker answered when the engine connected it." } }));
        } else if (reply.verified === "ok") {
          setNotes((n) => ({ ...n, [provider]: { kind: "ok", text: "Saved — and the key answered when we checked it live." } }));
        } else {
          setNotes((n) => ({ ...n, [provider]: { kind: "ok", text: "Saved on your record." } }));
        }
      } else {
        setNotes((n) => ({ ...n, [provider]: { kind: "error", text: reply.error ?? "That save did not land. Try again in a moment." } }));
      }
    } catch {
      toast({ title: "Could not reach the server", description: "Nothing was saved — try again in a moment." });
    } finally {
      setSaving(null);
    }
  }

  if (gate === "loading") {
    return (
      <main className="paper min-h-screen w-full px-4 py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Reading your saved keys…</p>
        </div>
      </main>
    );
  }

  if (gate === "teaser") {
    return (
      <main className="paper min-h-screen w-full px-4 py-12">
        <div className="mx-auto max-w-3xl space-y-6">
          <h1 className="text-3xl font-bold">Your keys</h1>
          <p className="text-muted-foreground">Sign in with Whop and this page shows which of your keys are saved on your Plunder &amp; Riffle record — and lets you add the rest yourself, right here.</p>
          <Button asChild><a href="/api/auth/whop?next=/keys">Connect with Whop</a></Button>
        </div>
      </main>
    );
  }

  const progress = state ? keyProgress(state.saved) : { done: 0, total: KEY_SLOTS.length };
  const quote = state?.mp4QuoteCredits ?? 25;

  return (
    <main className="paper min-h-screen w-full px-4 py-12">
      <div className="mx-auto max-w-3xl space-y-6">
        <div>
          <h1 className="text-3xl font-bold">Your keys</h1>
          <p className="mt-1 text-sm text-muted-foreground">
            Paste each key here yourself — it goes straight onto your Plunder &amp; Riffle record, and your agent never has to handle it.
            Keys are never shown back, here or anywhere.
          </p>
        </div>

        <Card>
          <CardContent className="space-y-2 pt-6 text-sm">
            <p className="flex flex-wrap items-center gap-2 font-medium">
              <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${progress.done === progress.total ? "bg-emerald-500" : "bg-muted-foreground"}`} aria-hidden />
              {progress.done} of {progress.total} saved · MP4s {quote} credit{quote === 1 ? "" : "s"}{quote === 1 ? " on your own setup" : " on house servers"}
            </p>
            <p className="text-muted-foreground">
              Offer links: {state?.saved.links ? "saved." : "not saved yet — those go in on your links page, not here."}
            </p>
          </CardContent>
        </Card>

        {PASTE_PROVIDER_SPECS.map((spec) => {
          const savedFlag = state?.saved[PROVIDER_SAVED_FLAG[spec.provider]] ?? false;
          const signup = state?.signups?.[spec.provider]?.url ?? spec.signupUrl;
          const note = notes[spec.provider];
          return (
            <Card key={spec.provider}>
              <CardHeader>
                <CardTitle className="flex flex-wrap items-center gap-2 text-lg">
                  <KeyRound className="h-5 w-5" /> {spec.label}
                  {savedFlag && (
                    <span className="flex items-center gap-1 text-sm font-medium text-emerald-700">
                      <CheckCircle2 className="h-4 w-4" /> Saved
                    </span>
                  )}
                </CardTitle>
              </CardHeader>
              <CardContent className="space-y-3 text-sm">
                <p>{spec.blurb}</p>
                <p className="text-muted-foreground">{spec.costLine}</p>
                {signup && (
                  <p>
                    <a className="inline-flex items-center gap-1 font-medium underline underline-offset-2" href={signup} target="_blank" rel="noreferrer">
                      {spec.signupLabel} <ExternalLink className="h-3.5 w-3.5" />
                    </a>
                    {state?.signups?.[spec.provider]?.source === "referrer" && <span className="text-muted-foreground"> — your referrer's link</span>}
                  </p>
                )}
                {spec.provider === "renderer" && (
                  <Input
                    type="text"
                    autoComplete="off"
                    placeholder={spec.addressPlaceholder}
                    value={workerUrl}
                    onChange={(e) => setWorkerUrl(e.target.value)}
                    aria-label={spec.addressPlaceholder}
                  />
                )}
                <div className="flex flex-col gap-2 sm:flex-row">
                  <Input
                    type="password"
                    autoComplete="off"
                    placeholder={savedFlag ? "Paste a key to replace the saved one" : spec.placeholder}
                    value={values[spec.provider] ?? ""}
                    onChange={(e) => setValues((v) => ({ ...v, [spec.provider]: e.target.value }))}
                    aria-label={spec.placeholder}
                  />
                  <Button onClick={() => void save(spec.provider)} disabled={saving !== null}>
                    {saving === spec.provider ? <><Loader2 className="mr-2 h-4 w-4 animate-spin" /> Saving…</> : savedFlag ? "Replace key" : "Save key"}
                  </Button>
                </div>
                {note && (
                  <p className={note.kind === "error" ? "font-medium text-red-600" : note.kind === "warn" ? "font-medium text-amber-600" : "font-medium text-emerald-700"}>
                    {note.text}
                  </p>
                )}
              </CardContent>
            </Card>
          );
        })}

        <Agent37Panel />

        <p className="text-sm text-muted-foreground">
          Back to <a className="font-medium underline underline-offset-2" href="/bridge-code">Connect your agent</a> — your BYOK light there reads this same state.
        </p>
      </div>
    </main>
  );
}

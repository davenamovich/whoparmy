"use client";

import { useCallback, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { useToast } from "@/hooks/use-toast";
import { CheckCircle2, Copy, KeyRound, Loader2, Lock, ShieldOff } from "lucide-react";
import { bridgeAgentBrief, permanentAgentBrief } from "@/lib/bridge-agent-brief";
import { deriveWhopConnection, type WhopConnectionTone } from "@/lib/whop-connection";
import { deriveWhopHeader } from "@/lib/whop-header";
import { TelegramLinkCard } from "@/components/factory/telegram-link";
import { ReferralLinkCard } from "@/components/referral-link-card";
import type { ByokRewards } from "@/lib/byok-reward";

interface BridgeAccount {
  connected: boolean;
  credits: number | null;
  granted: number;
  period: string | null;
  byok?: {
    anySaved: boolean;
    saved: { links: boolean; llm: boolean; giphy: boolean; fish: boolean; herenow: boolean; renderer: boolean };
    ownWorker: boolean;
    mp4QuoteCredits: number | null;
  } | null;
  rewards?: ByokRewards | null;
  tokens: Array<{ id: string; budgetCredits: number; spentCredits: number; expiresAt: string; active: boolean }>;
  error: string | null;
  errorCode: string | null;
}
interface SessionState {
  connected: boolean;
  mode?: string;
  user: { name?: string | null; whopUsername?: string | null; planName?: string | null; plan?: string | null } | null;
}
interface UpdateTokenStatus {
  active: boolean;
  createdAt: string | null;
  lastUsedAt: string | null;
}
const WHOP_DOT_CLASS: Record<WhopConnectionTone, string> = {
  checking: "bg-muted-foreground", disconnected: "bg-red-500", connected: "bg-emerald-500", unlinked: "bg-amber-500",
};

const BYOK_KEY_LABELS: Array<{ key: "llm" | "giphy" | "fish" | "links" | "herenow" | "renderer"; label: string }> = [
  { key: "llm", label: "LLM" },
  { key: "giphy", label: "Giphy" },
  { key: "fish", label: "Fish" },
  { key: "links", label: "Links" },
  { key: "herenow", label: "here.now" },
  { key: "renderer", label: "Render worker" },
];

/**
 * The BYOK light (Dave, 2026-11-30): green when the member's own keys
 * carry their generation AND their render worker is saved (the engine
 * then quotes MP4s at 1 credit). Otherwise a plain status line naming
 * what is saved and what is still missing — never green on a partial
 * state. Renders nothing when the BYOK check could not run (byok null),
 * so the page keeps its plain presentation rather than guessing.
 */
function ByokPill({ account }: { account: BridgeAccount | null }) {
  const byok = account?.byok;
  if (!account?.connected || !byok) return null;
  const savedCount = BYOK_KEY_LABELS.filter(({ key }) => byok.saved[key]).length;
  const missing = BYOK_KEY_LABELS.filter(({ key }) => !byok.saved[key]).map(({ label }) => label);
  const full = byok.saved.llm && byok.ownWorker;
  return (
    <div className="space-y-2 border-t pt-3">
      {full ? (
        <p className="flex flex-wrap items-center gap-2 font-semibold text-emerald-700">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-emerald-500" aria-hidden />
          BYOK active — running on your keys · MP4s {byok.mp4QuoteCredits ?? 1} credit
        </p>
      ) : (
        <p className="flex flex-wrap items-center gap-2 font-medium">
          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-muted-foreground" aria-hidden />
          BYOK {byok.anySaved ? "partly set up" : "not set up"} — {savedCount} of {BYOK_KEY_LABELS.length} saved · MP4s {byok.mp4QuoteCredits ?? 25} credits on house servers
        </p>
      )}
      <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[13px]">
        {BYOK_KEY_LABELS.map(({ key, label }) => (
          <li key={key} className="flex items-center gap-1.5">
            <span className={`h-2 w-2 shrink-0 rounded-full ${byok.saved[key] ? "bg-emerald-500" : "bg-muted-foreground/40"}`} aria-hidden />
            <span className={byok.saved[key] ? "font-medium" : "text-muted-foreground"}>{label}</span>
            <span className="sr-only">{byok.saved[key] ? "saved" : "not saved"}</span>
          </li>
        ))}
      </ul>
      {!full && missing.length > 0 && (
        <p className="text-muted-foreground">Still to save: {missing.join(", ")} — add them yourself on <a className="font-medium text-foreground underline underline-offset-2" href="/keys">Your keys</a>. Your agent never has to handle them.</p>
      )}
      <p>
        <Button size="sm" variant="outline" asChild><a href="/keys"><KeyRound className="mr-2 h-4 w-4" /> Enter your keys</a></Button>
      </p>
    </div>
  );
}

function WhopConnectionPill({ session, account }: { session: SessionState | null; account: BridgeAccount | null }) {
  const state = deriveWhopConnection(session, account);
  const [signingOut, setSigningOut] = useState(false);
  const welcome = session?.connected ? deriveWhopHeader(session).welcomeText : null;
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className={`h-2.5 w-2.5 shrink-0 rounded-full ${WHOP_DOT_CLASS[state.tone]}`} aria-hidden />
      <span className="font-medium">{state.text}</span>
      {welcome && <span className="font-semibold text-emerald-700">{welcome}</span>}
      {state.tone === "disconnected" && <Button size="sm" variant="outline" asChild><a href="/api/auth/whop?next=/bridge-code">Connect with Whop</a></Button>}
      {session?.connected && <Button size="sm" variant="outline" disabled={signingOut} onClick={async () => {
        setSigningOut(true);
        try { await fetch("/api/auth/whop/logout", { method: "POST" }); } finally { window.location.reload(); }
      }}>{signingOut ? "Disconnecting…" : "Disconnect"}</Button>}
    </div>
  );
}

export default function BridgeCodePage() {
  const { toast } = useToast();
  const [gate, setGate] = useState<"loading" | "teaser" | "open">("loading");
  const [session, setSession] = useState<SessionState | null>(null);
  const [account, setAccount] = useState<BridgeAccount | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [expiresAt, setExpiresAt] = useState<string | null>(null);
  const [budgetCredits, setBudgetCredits] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [permanentStatus, setPermanentStatus] = useState<UpdateTokenStatus | null>(null);
  const [permanentBrief, setPermanentBrief] = useState<string | null>(null);
  const [permanentBusy, setPermanentBusy] = useState(true);

  const loadAccount = useCallback(async () => {
    const res = await fetch("/api/bridge/account");
    if (res.ok) {
      const json = (await res.json()) as { account: BridgeAccount };
      setAccount(json.account);
    }
  }, []);

  useEffect(() => {
    (async () => {
      try {
        const res = await fetch("/api/auth/session");
        const json = (await res.json()) as SessionState;
        setSession({ connected: Boolean(json.connected), mode: json.mode, user: json.user ?? null });
        if (!json.connected) { setGate("teaser"); return; }
        setGate("open");
        await loadAccount();
      } catch {
        setSession({ connected: false, user: null });
        setGate("teaser");
      }
    })();
  }, [loadAccount]);

  const loadPermanentStatus = useCallback(async () => {
    try {
      const res = await fetch("/api/bridge/update-token", { cache: "no-store" });
      if (!res.ok) throw new Error("Could not read permanent connection status");
      setPermanentStatus(await res.json() as UpdateTokenStatus);
    } catch {
      setPermanentStatus(null);
    }
  }, []);

  useEffect(() => {
    if (gate === "open") void loadPermanentStatus().finally(() => setPermanentBusy(false));
  }, [gate, loadPermanentStatus]);

  const agentConnected = Boolean(account?.tokens.some((t) => t.active));

  // Reach-style waiting state: while a pairing code is out and no agent has
  // claimed it yet, quietly re-check the account so "You're connected"
  // appears on this screen without a manual reload.
  useEffect(() => {
    if (!code || agentConnected) return;
    const t = setInterval(() => { void loadAccount(); }, 8000);
    return () => clearInterval(t);
  }, [code, agentConnected, loadAccount]);

  const generateCode = async () => {
    setBusy(true);
    try {
      const res = await fetch("/api/bridge/code", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({}) });
      const json = (await res.json()) as { code?: string; expiresAt?: string; budgetCredits?: number; error?: string };
      if (!res.ok || !json.code) throw new Error(json.error || "Could not generate a code");
      setCode(json.code);
      setExpiresAt(json.expiresAt ?? null);
      setBudgetCredits(json.budgetCredits ?? null);
      setCopied(null);
      await loadAccount();
    } catch (err) {
      toast({ title: "Pairing code failed", description: err instanceof Error ? err.message : "Try again", variant: "destructive" });
    } finally { setBusy(false); }
  };

  const revoke = async (tokenId: string) => {
    await fetch("/api/bridge/revoke", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ tokenId }) });
    await loadAccount();
  };

  const generatePermanentConnection = async () => {
    setPermanentBusy(true);
    try {
      const res = await fetch("/api/bridge/key-claim", { method: "POST" });
      const json = (await res.json()) as { code?: string; token?: string; error?: string };
      if (!res.ok || !json.code || !json.token) throw new Error(json.error || "Could not generate a permanent connection brief");
      setPermanentBrief(permanentAgentBrief(json.code, json.token));
      setCopied(null);
      await loadPermanentStatus();
    } catch (err) {
      toast({ title: "Permanent connection failed", description: err instanceof Error ? err.message : "Try again", variant: "destructive" });
    } finally { setPermanentBusy(false); }
  };

  const revokePermanentConnection = async () => {
    setPermanentBusy(true);
    try {
      const res = await fetch("/api/bridge/update-token", { method: "DELETE" });
      if (!res.ok) {
        const json = (await res.json()) as { error?: string };
        throw new Error(json.error || "Could not revoke the permanent connection");
      }
      setPermanentBrief(null);
      await loadPermanentStatus();
      toast({ title: "Update token and unclaimed code revoked" });
    } catch (err) {
      toast({ title: "Revocation failed", description: err instanceof Error ? err.message : "Try again", variant: "destructive" });
    } finally { setPermanentBusy(false); }
  };

  const copy = async (label: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(label);
    } catch {
      toast({ title: "Copy failed", description: "Your browser could not copy this text.", variant: "destructive" });
    }
  };

  if (gate === "loading") return <main className="paper min-h-screen w-full px-4 py-12"><div className="mx-auto max-w-3xl space-y-6"><WhopConnectionPill session={session} account={account} /><p className="flex items-center gap-2 text-sm text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Checking your connection…</p></div></main>;

  if (gate === "teaser") return (
    <main className="paper min-h-screen w-full px-4 py-12"><div className="mx-auto max-w-3xl space-y-6">
      <WhopConnectionPill session={session} account={account} />
      <h1 className="text-3xl font-bold">Connect your agent</h1>
      <p className="text-muted-foreground">Step 1 of 2 — sign in with Whop, then your pairing code connects any AI agent you use — Muse, ChatGPT, or another — to your Plunder &amp; Riffle account, on your own credits.</p>
      <Button asChild><a href="/api/auth/whop?next=/bridge-code">Connect with Whop</a></Button>
    </div></main>
  );

  const instructions = code ? bridgeAgentBrief(code) : "";
  return (
    <main className="paper min-h-screen w-full px-4 py-12"><div className="mx-auto max-w-3xl space-y-6">
      <WhopConnectionPill session={session} account={account} />
      <div>
        <h1 className="text-3xl font-bold">Connect your agent</h1>
        <p className="mt-1 text-sm text-muted-foreground">Step 1 of 2 — add Plunder &amp; Riffle to your agent with your pairing code. Step 2 happens in your agent: it says what this is, waits for your yes, and sets itself up.</p>
      </div>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><Lock className="h-5 w-5" /> Your credits</CardTitle></CardHeader>
        <CardContent className="space-y-2 text-sm">
          {!account && <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Reading your P&amp;R balance…</p>}
          {account?.connected && <p>Balance: <strong>{account.credits === -1 ? "Unlimited" : `${account.credits} credits`}</strong>{account.granted > 0 && <> · {account.granted} granted this cycle</>}{account.period && <> · cycle {account.period.replace("paid:", "")}</>}</p>}
          <ByokPill account={account} />
          {account?.rewards && account.rewards.enabled && account.rewards.total > 0 && (
            <section aria-labelledby="setup-rewards-title" className="space-y-2 border-t pt-3">
              <h2 id="setup-rewards-title" className="font-semibold">Setup rewards</h2>
              <p className="font-medium">Earned {account.rewards.earned} of {account.rewards.total} pieces</p>
              <p className="text-muted-foreground">Your Muse earns these with you as each connection lands.</p>
              <ul className="space-y-1">
                {account.rewards.steps.map(({ key, label, amount, granted }) => (
                  <li key={key} className="flex items-center justify-between gap-2">
                    <span>{label}</span>
                    <span className={granted ? "font-semibold" : "text-muted-foreground"}>
                      <span aria-hidden="true">{granted ? "✓" : "○"}</span>
                      <span className="sr-only">{granted ? "Earned" : "Pending"}: </span> +{amount}
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
          {account && !account.connected && <p className="flex items-start gap-2 text-amber-700"><Lock className="mt-0.5 h-4 w-4 shrink-0" />{account.errorCode === "NO_WHOP_ID" ? "Sign in with Whop (not the operator fallback) so your account can be linked to its credits." : account.error ?? "The bridge is not reachable yet."}</p>}
          {account && account.tokens.length > 0 && <div className="space-y-1 pt-2"><p className="font-medium">Connected agents</p>{account.tokens.map((t) => <p key={t.id} className="flex items-center justify-between gap-2 text-muted-foreground"><span>{t.active ? "Active" : "Dead"} · spent {t.spentCredits} of {t.budgetCredits} credits · expires {new Date(t.expiresAt).toLocaleDateString()}</span>{t.active && <Button size="sm" variant="ghost" onClick={() => revoke(t.id)}><ShieldOff className="mr-1 h-3.5 w-3.5" /> Revoke</Button>}</p>)}</div>}
        </CardContent>
      </Card>
      <Card>
        <CardHeader><CardTitle className="flex items-center gap-2 text-lg"><KeyRound className="h-5 w-5" /> Your pairing code</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          <ol className="list-none space-y-1.5">
            <li><strong>1.</strong> Copy the message below.</li>
            <li><strong>2.</strong> Paste it into your agent and send <strong>“start”</strong>.</li>
            <li><strong>3.</strong> Your agent speaks first — it says what Plunder &amp; Riffle is, waits for your yes, then sets itself up and tells you what&apos;s left.</li>
          </ol>
          {!code ? <><p>This code works once, expires in 24 hours, and generating a fresh one kills the previous unused code.</p><Button onClick={generateCode} disabled={busy || !account?.connected}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Generate my pairing code</Button></> : <>
            <p className="text-muted-foreground">Your code is</p>
            <p className="break-all font-mono text-3xl font-bold tracking-[0.12em]">{code}</p>
            <p className="text-muted-foreground">Expires {expiresAt ? new Date(expiresAt).toLocaleString() : "in 24 hours"} · budget {budgetCredits ?? "—"} credits</p>
            <div className="flex flex-wrap gap-2">
              <Button onClick={() => copy("instructions", instructions)}>{copied === "instructions" ? <CheckCircle2 className="mr-2 h-4 w-4" /> : <Copy className="mr-2 h-4 w-4" />}{copied === "instructions" ? "Copied — now paste it to your agent" : "Copy the message for my agent"}</Button>
              <Button variant="outline" onClick={() => copy("code", code)}>{copied === "code" ? "Copied" : "Copy code only"}</Button>
              <Button variant="outline" onClick={() => copy("link", `https://whop.plunderandriffle.com/connect/${code}`)}>{copied === "link" ? "Copied" : "Copy agent link"}</Button>
            </div>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-4 text-xs leading-relaxed">{instructions}</pre>
            {agentConnected ? <p className="flex items-center gap-2 font-semibold text-emerald-700"><CheckCircle2 className="h-4 w-4" /> You&apos;re connected. Your agent is working for you — it shows up above under your credits.</p> : <p className="flex items-center gap-2 text-muted-foreground"><Loader2 className="h-4 w-4 animate-spin" /> Waiting for your agent to connect… paste the message into it and send “start”.</p>}
            <Button variant="outline" onClick={generateCode} disabled={busy}>{busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}Fresh code (kills the old one)</Button>
          </>}
          <p className="text-muted-foreground">Give the code — or just the link — to your agent. The link shows the same instructions; viewing it does not use the code.</p>
        </CardContent>
      </Card>
      <ReferralLinkCard ready={gate === "open"} connected={Boolean(session?.connected)} />
      <Card>
        <CardHeader><CardTitle className="text-lg">Permanent connection — for your Muse</CardTitle></CardHeader>
        <CardContent className="space-y-3 text-sm">
          {permanentStatus && !permanentStatus.active ? <>
            <p className="font-medium">Retired for new accounts.</p>
            <p className="text-muted-foreground">The permanent connection — a durable key your agent holds itself — is closed. Your agent connects through the bridge with the pairing code above; that one connection carries everything, including the Support Desk. Members who already hold a permanent connection keep it, and it shows here.</p>
          </> : <>
          <p>{permanentStatus?.active
            ? (permanentStatus.createdAt ? `Active since ${new Date(permanentStatus.createdAt).toLocaleDateString()}` : "Active")
            : permanentBusy ? "Checking status…" : "Could not read permanent connection status."}</p>
          <Button onClick={generatePermanentConnection} disabled={permanentBusy}>Get my permanent connection</Button>
          </>}
          {permanentBrief && <>
            <p>Give this brief to your Muse once. It claims a durable key and keeps it in its own secure storage — this connection does not expire weekly.</p>
            <p className="text-amber-700">Anyone holding this brief can claim your key — give it only to your own agent.</p>
            <pre className="max-h-96 overflow-auto whitespace-pre-wrap rounded-md bg-muted p-4 text-xs leading-relaxed">{permanentBrief}</pre>
            <Button variant="outline" onClick={() => copy("permanent", permanentBrief)}>{copied === "permanent" ? "Copied" : "Copy permanent connection brief"}</Button>
          </>}
          {permanentStatus?.active && <div className="space-y-2">
            <Button variant="outline" onClick={revokePermanentConnection} disabled={permanentBusy}>Revoke permanent connection</Button>
            <p className="text-muted-foreground">Revoking kills the update token and any unclaimed claim code. A key already claimed keeps working until the engine rotates it — revoke here stops future claims.</p>
          </div>}
        </CardContent>
      </Card>
      {/* Moved from /muse-week at Dave's order (2026-11-28). */}
      <TelegramLinkCard />
    </div></main>
  );
}

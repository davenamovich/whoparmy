"use client";

import { useCallback, useEffect, useState } from "react";
import { readStashedGift, stashGiftFromUrl } from "@/lib/ref-stash";

/**
 * /bridge-code — ONE STEP IN.
 *
 * The old page explained the bridge before the member had a code: pairing-code
 * semantics, budget, scope, setup rewards, a copy message, a second copy link.
 * It read as a wall of text at the exact moment someone needed one button.
 *
 * This page does one job: sign in, get one code, copy it. Everything the member
 * would otherwise have to read happens in their Muse's first message.
 */

type Session = { connected: boolean; user?: { name?: string | null; whopUsername?: string | null } };

type TokenRow = { id: string; budgetCredits: number; spentCredits: number; active: boolean; scope: string };

const ENDPOINT = "https://www.plunderandriffle.com/api/bridge/mcp";

function scopeLabel(scope: string): string {
  if (scope === "clips") return "Clip Factory connection";
  if (scope === "experiment") return "Experiment connection";
  return "Content connection";
}

export default function BridgeCodePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [code, setCode] = useState<string | null>(null);
  const [gift, setGift] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tokens, setTokens] = useState<TokenRow[] | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);
  const [savedToken, setSavedToken] = useState<string | null>(null);
  const [tokenBusy, setTokenBusy] = useState(false);
  const [tokenError, setTokenError] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch("/api/auth/session")
      .then((r) => r.json())
      .then((d: Session) => alive && setSession(d))
      .catch(() => alive && setSession({ connected: false }));
    return () => {
      alive = false;
    };
  }, []);

  // A gift recipient arriving with ?gift=<code> (the /gift accept door
  // forwards here via /build) has the code stashed set-if-empty, and it
  // rides into the paste-into-Muse message below (Dave, 2026-12-02).
  useEffect(() => {
    stashGiftFromUrl();
    setGift(readStashedGift());
  }, []);

  // A member arriving with ?a=<username> or ?ref=<code> keeps that attribution.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const ref = params.get("ref") || params.get("a");
    if (!ref) return;
    void fetch("/api/referrals", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ code: ref }),
    }).catch(() => undefined);
  }, []);

  const mint = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/bridge/code", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { code?: string; error?: string };
      if (!res.ok || !json.code) throw new Error(json.error ?? "Could not create a code.");
      setCode(json.code);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create a code.");
    } finally {
      setBusy(false);
    }
  }, []);

  // The member's live bridge connections (budgets + spend only — the
  // account API never returns a token value). Revoking is the only
  // way a connection dies; tokens never expire by time.
  const loadTokens = useCallback(async () => {
    try {
      const res = await fetch("/api/bridge/account");
      if (!res.ok) return;
      const json = (await res.json()) as { account?: { tokens?: TokenRow[] } };
      if (json.account?.tokens) setTokens(json.account.tokens);
    } catch {
      // The connections list is a bonus surface; the code flow stands alone.
    }
  }, []);

  useEffect(() => {
    if (session?.connected) void loadTokens();
  }, [session?.connected, loadTokens]);

  const revoke = useCallback(
    async (tokenId: string) => {
      setRevoking(tokenId);
      try {
        await fetch("/api/bridge/revoke", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ tokenId }),
        });
      } catch {
        // The refetch below shows the truth either way.
      } finally {
        setRevoking(null);
        void loadTokens();
      }
    },
    [loadTokens],
  );

  // "Save this connection in my Muse" (Dave, 2026-12-02): a member
  // whose Muse has a Secure Vault connector mints a permanent token
  // here and saves it in Muse's secure card — from then on Muse
  // connects with the stored token, no fresh code per run. The token
  // is shown ONCE, in this mint response only: the server stores just
  // a hash, so nobody can ever display it again.
  const mintSavedToken = useCallback(async () => {
    setTokenBusy(true);
    setTokenError(null);
    try {
      const res = await fetch("/api/bridge/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) throw new Error(json.error ?? "Could not create a token.");
      setSavedToken(json.token);
      void loadTokens();
    } catch (err) {
      setTokenError(err instanceof Error ? err.message : "Could not create a token.");
    } finally {
      setTokenBusy(false);
    }
  }, [loadTokens]);

  const copy = useCallback(async (what: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(what);
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }, []);

  const prompt = code
    ? `Connect me to Plunder & Riffle. My bridge code is ${code} — exchange it at https://www.plunderandriffle.com/api/bridge/exchange, keep the token to yourself, and never print it back to me. Then tell me what you can do and wait for my yes.${gift ? ` I arrived with a Plunder & Riffle gift invite (code: ${gift}) — it carries a free Space and gifted Starimg tokens for that Space. Register the gift during my onboarding, and confirm my access when the grant lands — do not promise it before then.` : ""}`
    : "";

  return (
    <main className="min-h-screen bg-[#fbfbfd] text-[#1d1d1f]">
      <div className="mx-auto flex min-h-screen w-full max-w-[620px] flex-col justify-center px-6 py-16">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-[#6e6e73]">
          Plunder &amp; Riffle
        </p>

        {!session ? (
          <p className="mt-6 text-[#6e6e73]">One moment…</p>
        ) : !session.connected ? (
          <>
            <h1 className="mt-3 font-display text-[44px] font-black leading-[1.02] tracking-tight">
              One step in.
            </h1>
            <p className="mt-4 text-[17px] leading-relaxed text-[#6e6e73]">
              Sign in with Whop. Your Muse does the rest — it asks four quick questions in chat,
              researches your business, and sets you up.
            </p>
            <a
              href="/api/auth/whop?next=/bridge-code"
              className="mt-8 inline-flex h-14 items-center justify-center rounded-full bg-[#1d1d1f] px-8 text-[15px] font-bold text-white transition hover:opacity-90"
            >
              Sign in with Whop
            </a>
            <p className="mt-6 text-[13px] text-[#6e6e73]">
              No quiz. No forms. Nothing else happens on this page.
            </p>
          </>
        ) : (
          <>
            <h1 className="mt-3 font-display text-[40px] font-black leading-[1.02] tracking-tight">
              {code ? "Give this to your Muse." : "One code. Then your Muse takes over."}
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed text-[#6e6e73]">
              {code
                ? "Paste it into your Muse. It connects you, asks four quick questions, researches your business and builds your pack."
                : "Signed in. Generate one code — that is the whole setup."}
            </p>

            {!code ? (
              <button
                onClick={() => void mint()}
                disabled={busy}
                className="mt-8 inline-flex h-14 items-center justify-center rounded-full bg-[#1d1d1f] px-8 text-[15px] font-bold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Creating…" : "Get my code"}
              </button>
            ) : (
              <div className="mt-7 rounded-2xl border border-[#d2d2d7] bg-white p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                  Bridge code
                </p>
                <p className="mt-1 font-mono text-[26px] font-bold tracking-[0.06em]">{code}</p>
                <button
                  onClick={() => void copy("prompt", prompt)}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1d1d1f] text-[15px] font-bold text-white transition hover:opacity-90"
                >
                  {copied === "prompt" ? "Copied — paste it in Muse" : "Copy the message for my Muse"}
                </button>
                <button
                  onClick={() => void copy("code", code)}
                  className="mt-2 inline-flex h-11 w-full items-center justify-center rounded-full border border-[#d2d2d7] text-[14px] font-semibold text-[#1d1d1f] transition hover:border-[#1d1d1f]"
                >
                  {copied === "code" ? "Copied" : "Copy code only"}
                </button>
                <p className="mt-3 text-[12px] leading-relaxed text-[#6e6e73]">
                  Works once. The connection it creates is permanent — it stays live until you revoke it
                  below. Endpoint: <span className="font-mono">{ENDPOINT}</span>
                </p>
              </div>
            )}

            {error ? <p className="mt-4 text-[13px] text-red-700">{error}</p> : null}

            {tokens && tokens.length > 0 ? (
              <div className="mt-8 rounded-2xl border border-[#d2d2d7] bg-white p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                  Your connections
                </p>
                <ul className="mt-3 space-y-3">
                  {tokens.map((t) => (
                    <li key={t.id} className="flex items-center justify-between gap-3">
                      <div>
                        <p className="text-[14px] font-semibold text-[#1d1d1f]">{scopeLabel(t.scope)}</p>
                        <p className="text-[12px] leading-relaxed text-[#6e6e73]">
                          {t.spentCredits} of {t.budgetCredits} budget credits used on this connection ·{" "}
                          {t.active ? "Live — stays live until you revoke it" : "Revoked"}
                        </p>
                      </div>
                      {t.active ? (
                        <button
                          onClick={() => void revoke(t.id)}
                          disabled={revoking === t.id}
                          className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#d2d2d7] px-4 text-[13px] font-semibold text-[#1d1d1f] transition hover:border-red-700 hover:text-red-700 disabled:opacity-50"
                        >
                          {revoking === t.id ? "Revoking…" : "Revoke"}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            <div className="mt-8 rounded-2xl border border-[#d2d2d7] bg-white p-5">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                Save this connection in my Muse
              </p>
              <p className="mt-2 text-[14px] leading-relaxed text-[#6e6e73]">
                Different lane from the code above. If your Muse has a Secure Vault connector,
                create a permanent token here and save it once in Muse&rsquo;s secure card — then
                your Muse connects with the stored token every time, and you never fetch a fresh
                code again.
              </p>
              {!savedToken ? (
                <button
                  onClick={() => void mintSavedToken()}
                  disabled={tokenBusy}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1d1d1f] text-[15px] font-bold text-white transition hover:opacity-90 disabled:opacity-50"
                >
                  {tokenBusy ? "Creating…" : "Create a permanent token to save in my Muse"}
                </button>
              ) : (
                <div className="mt-4">
                  <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                    Your permanent token — shown once
                  </p>
                  <p className="mt-1 break-all font-mono text-[13px] font-semibold leading-relaxed text-[#1d1d1f]">
                    {savedToken}
                  </p>
                  <button
                    onClick={() => void copy("saved-token", savedToken)}
                    className="mt-3 inline-flex h-11 w-full items-center justify-center rounded-full bg-[#1d1d1f] text-[14px] font-bold text-white transition hover:opacity-90"
                  >
                    {copied === "saved-token" ? "Copied" : "Copy token"}
                  </button>
                  <p className="mt-3 text-[12px] leading-relaxed text-[#6e6e73]">
                    This is shown once and cannot be shown again — we store only a hash of it.
                    Enter it in your Muse&rsquo;s secure card for the Plunder &amp; Riffle bridge
                    connector (host <span className="font-mono">whop.plunderandriffle.com</span>,
                    Bearer). If you lose it, revoke it in Your connections above and create a new
                    one.
                  </p>
                </div>
              )}
              {tokenError ? <p className="mt-3 text-[13px] text-red-700">{tokenError}</p> : null}
            </div>

            <ul className="mt-8 space-y-2 text-[14px] text-[#6e6e73]">
              <li>Your Muse asks four questions — what you sell, your market, your listings, your goal.</li>
              <li>It researches you from public sources.</li>
              <li>It sets up your Spaces and lands you in Mission Control.</li>
            </ul>
            <p className="mt-8 text-[13px] text-[#6e6e73]">The page&rsquo;s job ends here.</p>
            <p className="mt-4 text-[12px] text-[#6e6e73]">
              <a
                href={gift ? `/build-quiz?gift=${encodeURIComponent(gift)}` : "/build-quiz"}
                className="underline underline-offset-2 transition hover:text-[#1d1d1f]"
              >
                Rather answer a few questions on the web first? The guided quiz →
              </a>
            </p>
          </>
        )}
      </div>
    </main>
  );
}

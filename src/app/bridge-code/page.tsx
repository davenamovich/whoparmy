"use client";

import { useCallback, useEffect, useState } from "react";
import { buildConnectPrompt } from "@/lib/connect-prompt";
import { SPACE_KIT_OPTIONS } from "@/lib/space-kits";

/**
 * /bridge-code — ONE connection, one thing to copy.
 *
 * The page used to offer two lanes side by side: mint a one-time "bridge code",
 * and separately mint a "permanent token" for Muse's secure card. Same
 * destination, two names, two copy buttons, and a paragraph explaining how they
 * differ — at the exact moment someone just wants to be connected.
 *
 * There is one lane now: connect Muse, once. The token is permanent, so there is
 * nothing to re-fetch later; the member copies one message and pastes it in
 * Muse, and Muse stores the token in its own secure card.
 */

type Session = { connected: boolean; user?: { name?: string | null; whopUsername?: string | null } };

type Token = {
  id: string;
  budgetCredits: number;
  spentCredits: number;
  active: boolean;
  scope: string;
};

/**
 * Explainer video slot (Dave, 2026-12-03): the "what happens next"
 * video is produced in a parallel lane and wired in purely by URL —
 * set NEXT_PUBLIC_ONBOARDING_VIDEO_URL and the player appears; unset,
 * no player and no placeholder renders.
 */
const ONBOARDING_VIDEO_URL = process.env.NEXT_PUBLIC_ONBOARDING_VIDEO_URL;

function scopeLabel(scope: string): string {
  if (scope === "clips") return "Content factory";
  if (scope === "offers") return "Offers";
  return scope;
}

export default function BridgeCodePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [copied, setCopied] = useState<string | null>(null);
  const [spaceSlug, setSpaceSlug] = useState<string>("");
  const [tokens, setTokens] = useState<Token[] | null>(null);
  const [revoking, setRevoking] = useState<string | null>(null);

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

  // Keep the attribution a member arrived with — ?ref=CODE or ?a=<username>.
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

  const loadTokens = useCallback(async () => {
    try {
      // The account API carries the live connections (budgets and spend only —
      // it never returns a token value). Revoking is the only way one dies.
      const res = await fetch("/api/bridge/account");
      if (!res.ok) return;
      const json = (await res.json()) as { account?: { tokens?: Token[] } };
      if (json.account?.tokens) setTokens(json.account.tokens);
    } catch {
      // The list is a bonus surface; connecting stands alone.
    }
  }, []);

  useEffect(() => {
    if (session?.connected) void loadTokens();
  }, [session?.connected, loadTokens]);

  const connect = useCallback(async () => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch("/api/bridge/token", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });
      const json = (await res.json()) as { token?: string; error?: string };
      if (!res.ok || !json.token) throw new Error(json.error ?? "Could not connect.");
      setToken(json.token);
      void loadTokens();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not connect.");
    } finally {
      setBusy(false);
    }
  }, [loadTokens]);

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
        // The refetch shows the truth either way.
      } finally {
        setRevoking(null);
        void loadTokens();
      }
    },
    [loadTokens],
  );

  const copy = useCallback(async (value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied("done");
      setTimeout(() => setCopied(null), 2000);
    } catch {
      setCopied(null);
    }
  }, []);

  // THE DOING PROMPT (Dave, 2026-12-03): one canonical builder
  // (lib/connect-prompt) — connect via secure entry, verify against
  // live tools, then follow the pinned onboarding kit on GitHub. The
  // old hand-written message named no how-to and is gone.
  // Space selector (Dave, 2026-12-03): one click re-builds the
  // message with the picked Space's pinned kit git inside it. The
  // default (nothing picked) is exactly the standard prompt.
  const selectedKit = SPACE_KIT_OPTIONS.find((k) => k.slug === spaceSlug) ?? null;
  const message = token
    ? buildConnectPrompt({ token, spaceName: selectedKit?.spaceName ?? null, spaceKit: selectedKit })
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

            {/* The video sits UNDER the button, not above it (Dave, 2026-12-02).
                Someone ready to sign in should not have to scroll past 60 seconds;
                someone hesitating gets the answer right where they hesitate. */}
            <div className="mt-12">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                What happens next · 60 seconds
              </p>
              <video
                controls
                playsInline
                preload="metadata"
                className="mt-3 w-full rounded-2xl border border-[#d2d2d7] bg-black"
                src="/video/what-happens-next.mp4"
              >
                Your browser cannot play this video.
              </video>
              <p className="mt-2 text-[12px] leading-relaxed text-[#6e6e73]">
                Super Muse explains it — signing in with Whop, your key, and your first win.
              </p>
            </div>
          </>
        ) : (
          <>
            <h1 className="mt-3 font-display text-[40px] font-black leading-[1.02] tracking-tight">
              {token ? "Paste this in your Muse." : "Connect your Muse."}
            </h1>
            <p className="mt-3 text-[16px] leading-relaxed text-[#6e6e73]">
              {token
                ? "One paste. Your Muse stores the connection, asks four quick questions, and sets you up."
                : "One connection, and it stays connected. Nothing to fetch again later."}
            </p>

            {!token ? (
              <button
                onClick={() => void connect()}
                disabled={busy}
                className="mt-8 inline-flex h-14 items-center justify-center rounded-full bg-[#1d1d1f] px-8 text-[15px] font-bold text-white transition hover:opacity-90 disabled:opacity-50"
              >
                {busy ? "Connecting…" : "Connect my Muse"}
              </button>
            ) : (
              <div className="mt-7 rounded-2xl border border-[#d2d2d7] bg-white p-5">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                  Your connection
                </p>
                <p className="mt-1 break-all font-mono text-[13px] font-semibold leading-relaxed">
                  {token}
                </p>
                <p className="mt-5 text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                  Which Space should your Muse set up?
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  <button
                    onClick={() => setSpaceSlug("")}
                    className={`inline-flex h-10 items-center justify-center rounded-full px-4 text-[13px] font-semibold transition ${
                      !selectedKit
                        ? "bg-[#1d1d1f] text-white"
                        : "border border-[#d2d2d7] hover:border-[#1d1d1f]"
                    }`}
                  >
                    Thank You Engine (default)
                  </button>
                  {SPACE_KIT_OPTIONS.map((k) => (
                    <button
                      key={k.slug}
                      onClick={() => setSpaceSlug(k.slug)}
                      className={`inline-flex h-10 items-center justify-center rounded-full px-4 text-[13px] font-semibold transition ${
                        selectedKit?.slug === k.slug
                          ? "bg-[#1d1d1f] text-white"
                          : "border border-[#d2d2d7] hover:border-[#1d1d1f]"
                      }`}
                    >
                      {k.spaceName}
                    </button>
                  ))}
                </div>
                <p className="mt-2 text-[12px] leading-relaxed text-[#6e6e73]">
                  The message below updates with your pick — your Muse gets that Space&rsquo;s
                  own setup kit, pinned and ready.
                </p>
                <button
                  onClick={() => void copy(message)}
                  className="mt-4 inline-flex h-12 w-full items-center justify-center rounded-full bg-[#1d1d1f] text-[15px] font-bold text-white transition hover:opacity-90"
                >
                  {copied ? "Copied — paste it in Muse" : "Copy the message for my Muse"}
                </button>
                <p className="mt-3 text-[12px] leading-relaxed text-[#6e6e73]">
                  Shown once — we keep only a hash. Your Muse saves it; it does not expire. Lose it
                  and you can revoke it below and connect again.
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
                        <p className="text-[14px] font-semibold">{scopeLabel(t.scope)}</p>
                        <p className="text-[12px] leading-relaxed text-[#6e6e73]">
                          {t.spentCredits} of {t.budgetCredits} credits used ·{" "}
                          {t.active ? "Live" : "Revoked"}
                        </p>
                      </div>
                      {t.active ? (
                        <button
                          onClick={() => void revoke(t.id)}
                          disabled={revoking === t.id}
                          className="inline-flex h-9 shrink-0 items-center justify-center rounded-full border border-[#d2d2d7] px-4 text-[13px] font-semibold transition hover:border-red-700 hover:text-red-700 disabled:opacity-50"
                        >
                          {revoking === t.id ? "Revoking…" : "Revoke"}
                        </button>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </div>
            ) : null}

            {ONBOARDING_VIDEO_URL ? (
              <div className="mt-8">
                <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                  Watch: what happens next
                </p>
                <video
                  className="mt-3 w-full rounded-2xl border border-[#d2d2d7] bg-black"
                  src={ONBOARDING_VIDEO_URL}
                  controls
                  playsInline
                  preload="metadata"
                />
              </div>
            ) : null}

            <div className="mt-8">
              <p className="text-[11px] font-semibold uppercase tracking-[0.16em] text-[#6e6e73]">
                What happens next
              </p>
              <ol className="mt-3 list-decimal space-y-2 pl-5 text-[14px] leading-relaxed text-[#6e6e73]">
                <li>Paste the message above into your Muse.</li>
                <li>Your Muse connects to Plunder &amp; Riffle and verifies the connection live — it shows you what answered.</li>
                <li>It asks four quick questions — what you sell, your market, your listings, your goal.</li>
                <li>It researches your business and runs your first win in Thank You Engine.</li>
                <li>You land in Mission Control — from there, your Muse runs everything with you.</li>
              </ol>
            </div>
            <p className="mt-8 text-[13px] text-[#6e6e73]">The page&rsquo;s job ends here.</p>
          </>
        )}
      </div>
    </main>
  );
}

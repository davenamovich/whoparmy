import { useEffect, useState } from "react";

import { getAccessStatus } from "@/lib/bot-api";

/**
 * The landing page's single source of truth for "can this visitor get in, and
 * how much room is left?".
 *
 * One fetch of GET /api/access/status, shared by every section that renders
 * scarcity or a CTA, so the seat counter in the sticky bar, the hero, and the
 * closing CTA can never disagree with each other mid-scroll.
 *
 * ── The one rule that matters ──────────────────────────────────────────────
 * A referral link ALWAYS beats the gate. The server enforces this (checkAccess
 * short-circuits on hasReferrer, and /bot/register passes the ref through), so
 * `gated` here is deliberately false whenever a ref is present — the UI must
 * not show a waitlist form to someone the backend would happily admit.
 */
export interface AccessGate {
  /** False until the first fetch settles — render neutral copy while loading. */
  loaded: boolean;
  /**
   * The effective server gate: manual waitlist toggle OR the seat cap being
   * used up. Ignores the visitor's referral status.
   */
  waitlistActive: boolean;
  /**
   * What the UI should actually do: gate this visitor. False when they hold a
   * referral code, even if the door is otherwise closed.
   */
  gated: boolean;
  /** Operator-set cap on non-referral signups. null = uncapped, render no counter. */
  signupLimit: number | null;
  /** Non-referral signups so far. */
  seatsClaimed: number;
  /** Seats left, floored at 0. null when uncapped. */
  seatsRemaining: number | null;
  /** True when there is a real cap to count down — the scarcity UI's on-switch. */
  hasCap: boolean;
  /** Percentage of the cap consumed, 0–100. 0 when uncapped. */
  claimedPct: number;
  /** The `?ref=` code on the current URL, if any. */
  refCode: string | null;
  /** Convenience: this visitor arrived through someone's invite. */
  hasRef: boolean;
  /** Operator bot username, for operator-specific flows. */
  operatorBotUsername: string | null;
  /** The bot the site's CTAs and referrals point at (the founder bot). */
  founderBotUsername: string | null;
}

const INITIAL: AccessGate = {
  loaded: false,
  waitlistActive: false,
  gated: false,
  signupLimit: null,
  seatsClaimed: 0,
  seatsRemaining: null,
  hasCap: false,
  claimedPct: 0,
  refCode: null,
  hasRef: false,
  operatorBotUsername: null,
  founderBotUsername: null,
};

/**
 * @param refOverride Use when the referral code does NOT arrive as `?ref=` —
 *   the invite route carries it as a path param (`/invite/$ref`). Passing it
 *   here keeps that page on the same gate logic as the home page instead of
 *   forking a second, drift-prone copy.
 */
export function useAccessGate(refOverride?: string | null): AccessGate {
  const [gate, setGate] = useState<AccessGate>(INITIAL);

  useEffect(() => {
    let cancelled = false;

    // Read the ref synchronously so a referred visitor never sees a flash of
    // waitlist copy before the fetch lands.
    const refCode = refOverride ?? new URLSearchParams(window.location.search).get("ref");
    const hasRef = !!refCode;
    setGate((g) => ({ ...g, refCode, hasRef }));

    getAccessStatus()
      .then((r) => {
        if (cancelled) return;
        const signupLimit =
          typeof r.signupLimit === "number" && Number.isFinite(r.signupLimit)
            ? r.signupLimit
            : null;
        const seatsClaimed = typeof r.seatsClaimed === "number" ? r.seatsClaimed : 0;
        const seatsRemaining =
          typeof r.seatsRemaining === "number" ? Math.max(0, r.seatsRemaining) : null;
        const waitlistActive = r.waitlistEnabled === true;
        // A cap of 0 ("referrals only") is a real cap, but there is no
        // countdown to show — treat it as gated rather than as a counter at
        // 0/0, which would divide by zero below and read as broken.
        const hasCap = signupLimit !== null && signupLimit > 0;
        setGate({
          loaded: true,
          waitlistActive,
          gated: waitlistActive && !hasRef,
          signupLimit,
          seatsClaimed,
          seatsRemaining,
          hasCap,
          claimedPct: hasCap
            ? Math.min(100, Math.round((seatsClaimed / (signupLimit as number)) * 100))
            : 0,
          refCode,
          hasRef,
          operatorBotUsername: r.operatorBotUsername || null,
          founderBotUsername: r.founderBotUsername || null,
        });
      })
      .catch(() => {
        // A failed status check must never lock the page down — fail open and
        // let the server reject at registration time if it really is closed.
        if (!cancelled) setGate((g) => ({ ...g, loaded: true }));
      });

    return () => {
      cancelled = true;
    };
  }, [refOverride]);

  return gate;
}

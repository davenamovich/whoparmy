/**
 * Referral links, shown per visitor: when someone arrives through a member's
 * link (?ref=<their bot id>, the same convention /before and /100 use), every
 * signup link we show them should be THAT member's referral link, so the
 * person who invited them gets the credit — not us.
 *
 * The backend already does the resolving (GET /api/ladder/steps/referrer,
 * bot/src/lib/byok-links.ts referrerLinkFor): each step comes back with the
 * referrer's saved link when they have a real one, else our default. With no
 * ?ref it falls back to the signed-in user's own referrer, so the links stay
 * right after the visitor logs in on another device.
 *
 * The ref is remembered in localStorage (first one wins for 30 days) so it
 * survives the visitor clicking from /joblessjoe into the course, and is
 * claimed for the visitor's account once they sign in (claimStoredRef), so a
 * ?ref link counts as a referral on P&R and in Telegram, not just for links.
 */
import { useEffect, useState } from "react";
import { claimReferral, getLadderStepsWithReferrer } from "@/lib/bot-api";

const STORE_KEY = "pr_ref";
const TTL_MS = 30 * 24 * 60 * 60 * 1000;

/**
 * A ref is a positive integer bot id, or an EVM wallet (the Bankr Meme
 * Engine's ?ref= — the backend resolves it to the member who saved that
 * wallet's Bankr link). Anything else is ignored.
 * TanStack Router writes a number-like search value back to the address as JSON
 * (`?ref=%22745596535%22`), so one pair of surrounding quotes is dropped first.
 */
export function parseRef(v: string | null | undefined): string | null {
  const s = String(v ?? "").trim().replace(/^"(.*)"$/, "$1");
  if (/^[1-9]\d{0,15}$/.test(s)) return s;
  return /^0x[0-9a-fA-F]{40}$/.test(s) ? s.toLowerCase() : null;
}

/** Read ?ref= from the current URL and remember it. First ref wins until it expires. */
export function captureRef(
  search: string = typeof window !== "undefined" ? window.location.search : "",
): string | null {
  const fromUrl = parseRef(new URLSearchParams(search).get("ref"));
  const stored = storedRef();
  if (fromUrl && !stored) {
    try {
      localStorage.setItem(STORE_KEY, JSON.stringify({ ref: fromUrl, at: Date.now() }));
    } catch {
      /* private mode — the URL ref still works for this page */
    }
  }
  return stored || fromUrl;
}

export function storedRef(): string | null {
  try {
    const raw = localStorage.getItem(STORE_KEY);
    if (!raw) return null;
    const { ref, at } = JSON.parse(raw) as { ref?: string; at?: number };
    if (!at || Date.now() - at > TTL_MS) return null;
    return parseRef(ref);
  } catch {
    return null;
  }
}

const CLAIMED_KEY = "pr_ref_claimed";

/**
 * Attribute the remembered ref to the signed-in account, once per ref. The
 * backend keeps the first referrer a person ever had (web, Telegram or
 * Bankr), so a repeat or late claim never re-attributes anyone.
 */
export async function claimStoredRef(
  claim: (ref: string) => Promise<unknown> = claimReferral,
): Promise<void> {
  const ref = storedRef();
  if (!ref) return;
  try {
    if (localStorage.getItem(CLAIMED_KEY) === ref) return;
  } catch {
    /* storage blocked — claiming twice is harmless */
  }
  try {
    const r = (await claim(ref)) as { success?: boolean; error?: string } | null;
    // Done once the backend has answered for this account (attributed, kept,
    // own link, unknown ref). "Not authenticated" is retried next sign-in.
    if (r?.success || (r?.error && r.error !== "Not authenticated"))
      localStorage.setItem(CLAIMED_KEY, ref);
  } catch {
    /* not signed in yet or offline — tried again on the next sign-in */
  }
}

/** Ladder step key → the referrer's signup URL, only for steps where the referrer has their own link. */
export type ReferralLinks = Record<string, string>;

/**
 * The visitor's referrer's links, keyed by ladder step ("freebuff",
 * "fishaudio", "cheaperinference", "giphy"). Empty until loaded, and empty
 * when nobody referred them — callers fall back to their default URL.
 */
export function useReferralLinks(): { links: ReferralLinks; referred: boolean } {
  const [links, setLinks] = useState<ReferralLinks>({});
  useEffect(() => {
    let alive = true;
    const ref = captureRef();
    getLadderStepsWithReferrer(ref)
      .then((r) => {
        if (!alive) return;
        const next: ReferralLinks = {};
        for (const s of r.steps ?? []) {
          if (s.hasReferrer && s.signupUrl) next[s.key] = s.signupUrl;
        }
        setLinks(next);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return { links, referred: Object.keys(links).length > 0 };
}

/** The referrer's link for this step, else the default. */
export function referralUrl(links: ReferralLinks, stepKey: string, fallback: string): string {
  return links[stepKey] || fallback;
}

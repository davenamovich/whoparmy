/**
 * Referral capture across the Whop-connection gate (client-side).
 *
 * A visitor can arrive with ?ref=CODE before they have an account —
 * attribution must survive the Connect-with-Whop round trip. The
 * landing page and the bridge teaser stash the code in localStorage;
 * once the visitor is connected, the working bridge page applies it
 * (POST /api/referrals, one-shot server-side) and clears the stash.
 * An explicit ?ref= in the URL always wins over an older stash.
 */

const KEY = "wa_ref";

export function stashRefFromUrl(): void {
  try {
    const params = new URLSearchParams(window.location.search);
    // ?ref=CODE is ours; ?a=<whop username> is what members put on sale URLs.
    // The code wins when both are present — it is the more specific identity.
    const code = params.get("ref") || params.get("a");
    if (code) window.localStorage.setItem(KEY, code);
  } catch {
    // storage unavailable — attribution is best-effort pre-connect
  }
}

/**
 * Stash a page owner's referral code as the visitor's referrer —
 * ONLY when nothing is stashed yet (Dave, 2026-11-24: a user coming
 * through an agent's page is that agent owner's referral; they get
 * their own links later, in Muse). An explicit ?ref= arrival or an
 * earlier referrer always beats a page owner's default, so this
 * never overwrites an existing stash.
 */
export function stashOwnerRef(code: string | null | undefined): void {
  try {
    if (!code || !/^[A-Za-z0-9_-]{1,64}$/.test(code)) return;
    if (!window.localStorage.getItem(KEY)) window.localStorage.setItem(KEY, code);
  } catch {
    // storage unavailable — attribution is best-effort pre-connect
  }
}

export function readStashedRef(): string | null {
  try {
    return window.localStorage.getItem(KEY);
  } catch {
    return null;
  }
}

export function clearStashedRef(): void {
  try {
    window.localStorage.removeItem(KEY);
  } catch {
    // ignore
  }
}

const GIFT_KEY = "pr_gift_code";

/**
 * Gift-invite capture (Dave, 2026-12-02): a recipient who accepted on
 * /gift/<code> lands on /build?gift=<code>, which forwards to
 * /bridge-code — the connect surface stashes the code set-if-empty
 * (same discipline as stashOwnerRef — the FIRST invite a visitor
 * arrived on wins; a later link never silently replaces it) and rides
 * it into the paste-into-Muse message, so the recipient's Muse
 * registers the gift during onboarding. (/build-quiz still captures it
 * too, for any older links in the wild.)
 */
export function stashGiftFromUrl(): void {
  try {
    const code = new URLSearchParams(window.location.search).get("gift");
    if (!code || !/^[A-Za-z0-9_-]{1,80}$/.test(code)) return;
    if (!window.localStorage.getItem(GIFT_KEY)) window.localStorage.setItem(GIFT_KEY, code);
  } catch {
    // storage unavailable — the handover is best-effort pre-connect
  }
}

export function readStashedGift(): string | null {
  try {
    return window.localStorage.getItem(GIFT_KEY);
  } catch {
    return null;
  }
}

export function clearStashedGift(): void {
  try {
    window.localStorage.removeItem(GIFT_KEY);
  } catch {
    // ignore
  }
}

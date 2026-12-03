/**
 * bot-api — SLIM PORT for the campaign pages (2026-12-03).
 *
 * The campaign/landing pages ported from meme-loop-engine call the same live
 * bot API the source pages call (https://bot.plunderandriffle.com). Only the
 * functions those pages use are ported here, copied from
 * meme-loop-engine/src/lib/bot-api.ts; the full client stays in that repo.
 * No backend is reimplemented — every call goes to the live bot service.
 */

/**
 * The Plunder & Riffle Whop product (the 30-minute challenge). This is the
 * hosted checkout the $499 branded-bot "keep it" CTA sends buyers to FIRST;
 * onboarding (BYOK keys) happens on /brand-keys after the purchase. Kept in
 * one place so the purchase path can't drift between /meme-engine and
 * /next-steps.
 */
export const WHOP_CHALLENGE_URL =
  "https://whop.com/plunderandriffle/plunder-riffle-the-30-minute-challenge-d7/";

/** The canonical bot host. It fronts the same service as the Railway
 *  hostname, and it is the one every page calls. */
export const CANONICAL_BOT_API_URL = "https://bot.plunderandriffle.com";

/**
 * Resolve a configured bot base URL to a host pages may actually call.
 *
 * A deployed build shipped with VITE_BOT_API_URL pinned to the Railway
 * hostname, so every page — and the demo iframes — called the backend
 * directly. Only that known backend hostname is rewritten here: any other
 * value (a localhost bot, a fork's own deployment) is honoured as-is.
 */
export function resolveBotApiUrl(raw?: string | null): string {
  const value = String(raw ?? "")
    .trim()
    .replace(/\/+$/, "");
  if (!value) return CANONICAL_BOT_API_URL;
  return /^https?:\/\/bot-backend-production-[a-z0-9-]+\.up\.railway\.app$/i.test(value)
    ? CANONICAL_BOT_API_URL
    : value;
}

export const BOT_API_URL = resolveBotApiUrl(
  typeof process !== "undefined" ? process.env.NEXT_PUBLIC_BOT_API_URL : undefined,
);

export interface PublicLadderStep {
  key: string;
  kind: "tool" | "byok";
  name: string;
  icon: string;
  role: string;
  benefit: string;
  hint: string;
  credits: number;
  signupUrl: string;
  unlimited?: boolean;
  multiField?: boolean;
  field1Label?: string;
  field2Label?: string;
  optional?: boolean;
  /** True when this step also has an affiliate/referral program worth surfacing under
   *  "Affiliate & Integration Links" even though kind is 'byok' (e.g. Fish Audio). */
  affiliate?: boolean;
  /** Operator-added custom link — display-only, no credits/validation. */
  isCustom?: boolean;
  /** /ladder/steps/referrer only: signupUrl is the referrer's own link, not our default. */
  hasReferrer?: boolean;
}

export interface WebLadderStatus {
  completed: string[];
  totalCreditsEarned: number;
  hasByok: boolean;
  stepsRemaining: number;
  requiredTotal: number;
  usage: { used: number; limit: number; remaining: number; tier: string };
}

interface ApiEnvelope {
  success: boolean;
  error?: string;
  message?: string;
  steps?: PublicLadderStep[];
}

/**
 * Retry target used when the primary host is unreachable. It defaults to the
 * canonical host — so the retry is normally inert, primary and fallback being
 * the same host — and can be pointed elsewhere with VITE_BOT_API_FALLBACK_URL.
 */
const FALLBACK_BOT_API_URL = resolveBotApiUrl(CANONICAL_BOT_API_URL);

async function req<T = unknown>(path: string, init?: RequestInit): Promise<ApiEnvelope & T> {
  const primaryUrl = `${BOT_API_URL}${path}`;
  try {
    const res = await fetch(primaryUrl, {
      ...init,
      headers: {
        "Content-Type": "application/json",
        ...init?.headers,
      },
    });
    const data = (await res.json().catch(() => ({}))) as ApiEnvelope;
    if (!res.ok && !data.error) data.error = `HTTP ${res.status}`;
    return data as ApiEnvelope & T;
  } catch (err: any) {
    if (FALLBACK_BOT_API_URL !== BOT_API_URL) {
      try {
        const fallbackUrl = `${FALLBACK_BOT_API_URL}${path}`;
        const res = await fetch(fallbackUrl, {
          ...init,
          headers: {
            "Content-Type": "application/json",
            ...init?.headers,
          },
        });
        const data = (await res.json().catch(() => ({}))) as ApiEnvelope;
        if (!res.ok && !data.error) data.error = `HTTP ${res.status}`;
        return data as ApiEnvelope & T;
      } catch {
        /* fallback also failed */
      }
    }
    return { success: false, error: err?.message || "Network request failed" } as ApiEnvelope & T;
  }
}

/** Same transport as req() — auth helpers (loginUserTelegram / loginAdminTelegram /
 *  userReq) go through this so they can be retooled independently later. */
export function rawReq<T = unknown>(path: string, init?: RequestInit): Promise<ApiEnvelope & T> {
  return req<T>(path, init);
}

// ─── Public endpoints ───

export interface VipPackageInfo {
  id: string;
  label: string;
  /** ONE-TIME price in cents — VIP is a single purchase, not a subscription. */
  usdCents: number;
}

export interface CreditPackInfo {
  id: string;
  label: string;
  credits: number;
  usdCents: number;
}

/** Check whether the waitlist gate is currently on (and whether one-tap
 *  Telegram onboarding is configured). Also carries the live seat counter
 *  used by the landing page's scarcity UI, plus the upgrade catalog +
 *  whether purchases are sellable on this instance (Stripe configured AND
 *  not self-hosted/unlimited).
 *
 *  `waitlistEnabled` here is the EFFECTIVE gate (manual toggle OR seat cap
 *  used up) — gate on this one. `waitlistToggle` is the raw manual switch,
 *  only useful for telling an operator-closed door apart from a full one. */
export function getAccessStatus() {
  return req<{
    waitlistEnabled?: boolean;
    waitlistToggle?: boolean;
    /** null when the operator has set no cap — render no counter. */
    signupLimit?: number | null;
    seatsClaimed?: number;
    seatsRemaining?: number | null;
    operatorBotUsername?: string | null;
    /** The bot /founder connects to (BankrMEMEbot unless the operator overrides it). */
    founderBotUsername?: string | null;
    upgradesEnabled?: boolean;
    vipPackage?: VipPackageInfo;
    creditPacks?: CreditPackInfo[];
  }>("/api/access/status");
}

/** Web-referral plumbing — attribute an invite ref to the authenticated user. */
export function claimReferral(ref: string) {
  return req<{
    success?: boolean;
    attributed?: boolean;
    pending?: boolean;
    botId?: string;
    error?: string;
  }>("/api/bot/claim-referral", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ ref }),
  });
}

// ── Public wall feed (🧱 Send to Wall) ──

export interface WallFeedPost {
  id: string;
  pageUrl: string;
  title: string;
  format: string;
  handle: string;
  source: string;
  createdAt: number;
  /** Songs and videos post free as a demo and are never for sale. */
  demo?: boolean;
  listing?: { id: string; priceUsd: number; status: "listed" | "sold" | "dropped" };
}

export function getWallFeed(limit = 36) {
  return req<{ success?: boolean; posts?: WallFeedPost[] }>(`/api/wall/feed?limit=${limit}`);
}

export function getLadderSteps() {
  return req<{ steps?: PublicLadderStep[] }>("/api/ladder/steps");
}

/** Get ladder steps with a referrer's personal affiliate links overlaid.
 *  Falls back to admin/default links when no ref is provided. */
export async function getLadderStepsWithReferrer(refBotId?: string | number | null) {
  const qs = refBotId ? `?ref=${refBotId}` : "";
  return req<{ steps?: PublicLadderStep[]; referrerId?: number | null }>(
    `/api/ladder/steps/referrer${qs}`,
  );
}

export interface ReferrerInfo {
  botId: string | number;
  username: string | null;
  displayName: string;
  completedSteps: number;
  totalSteps: number;
  hasByok: boolean;
  /** Server-computed referral deep link (t.me/<bot>?start=ref_<id> or the web invite page). */
  startLink?: string;
}

/** Public referrer display info for the invite landing page. */
export function getReferrerInfo(refBotId: string | number) {
  return req<{ referrer?: ReferrerInfo }>(`/api/referrer-info?ref=${refBotId}`);
}


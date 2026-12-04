/**
 * ─── FOOD TRUCK DEMO — pure rules ───────────────────────────────────
 *
 * The public /foodtruck page offers a free, no-login demo of the Food
 * Truck AI Factory (Dave, 2026-12-04): a visitor names their truck,
 * its city, and its cuisine or a few menu items, and the Factory's
 * executor produces one real Plunder & Riffle creative for that truck,
 * its top hit areas, and a ready-to-post caption. This module is the
 * pure half — no db, no "server-only" — so the rules are
 * unit-testable (food-truck-demo.test.ts) and the page's form can
 * mirror them. The server half (food-truck-demo-server.ts) writes
 * the rows and works the executor's claim/complete doors.
 *
 * The row is the queue AND the result store: it lands with status
 * "pending", the executor claims it through the secret-gated
 * handoff doors (/api/food-truck/handoff), and the finished result
 * is written back onto the same row. The page polls by the row's
 * per-request token — the token is issued exactly once, at submit.
 *
 * Rules:
 *  - truckName: required, 2..120 chars (trimmed).
 *  - city: required, 2..120 chars — hit-area research is local to
 *    the city, so a request without one cannot be worked.
 *  - menuText: required, 3..600 chars — the cuisine, or 2–3 menu
 *    items, in the owner's own words. The creative is built from it.
 *  - email: OPTIONAL (a demo works without one). When present it
 *    must look like an email, capped at 254 chars, stored
 *    lowercased.
 *  - result: the executor's write-back is validated by
 *    validateDemoResult before it is stored — a creative with an
 *    http(s) image + preview link and caption, and up to
 *    MAX_DEMO_ZONES hit zones, each with a name and a heat score
 *    0..100 (an estimate from public signals, never measured foot
 *    traffic — the page labels it that way).
 */

/** The full Factory's price (Dave, 2026-12-04): $99, one time. */
export const FOOD_TRUCK_FACTORY_PRICE_USD = 99;

/**
 * The full Factory's Whop checkout link. EMPTY until the Whop
 * product exists — the /foodtruck buy section reads this constant's
 * page-side twin (same name, in the page's script) and, while it is
 * empty, points buyers at the free demo instead of a checkout.
 * Never invent a checkout URL here; wiring the real Whop checkout
 * link is the one open item on the /foodtruck launch.
 */
export const FOOD_TRUCK_FACTORY_CHECKOUT_URL = "https://whop.com/checkout/plan_CxTjYSVNjPESq";

/** A claimed demo row becomes claimable again once its lease is this old. */
export const DEMO_CLAIM_LEASE_MS = 30 * 60 * 1000;

/** The executor returns at most this many hit zones per demo. */
export const MAX_DEMO_ZONES = 10;

/** The complete door refuses result payloads above this size. */
export const MAX_RESULT_JSON_CHARS = 64 * 1024;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface FoodTruckDemoInput {
  truckName?: unknown;
  city?: unknown;
  menuText?: unknown;
  email?: unknown;
}

export interface NormalizedDemoInput {
  truckName: string;
  city: string;
  menuText: string;
  email: string | null;
}

export type DemoValidation = { ok: true; value: NormalizedDemoInput } | { ok: false; error: string };

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateDemoInput(body: FoodTruckDemoInput): DemoValidation {
  const truckName = trimmed(body?.truckName);
  if (truckName.length < 2) return { ok: false, error: "Add your truck's name — the creative is made for it." };
  if (truckName.length > 120) return { ok: false, error: "Truck name is too long (120 characters max)." };

  const city = trimmed(body?.city);
  if (city.length < 2) return { ok: false, error: "Add your city — the hit areas are researched locally to it." };
  if (city.length > 120) return { ok: false, error: "City is too long (120 characters max)." };

  const menuText = trimmed(body?.menuText);
  if (menuText.length < 3) {
    return { ok: false, error: "Add your cuisine, or two or three menu items — the creative is built from them." };
  }
  if (menuText.length > 600) return { ok: false, error: "Menu details are too long (600 characters max)." };

  let email: string | null = null;
  const emailRaw = trimmed(body?.email);
  if (emailRaw) {
    if (emailRaw.length > 254 || !EMAIL_PATTERN.test(emailRaw)) {
      return { ok: false, error: "That email does not look right — check it, or leave it blank." };
    }
    email = emailRaw.toLowerCase();
  }

  return { ok: true, value: { truckName, city, menuText, email } };
}

export interface DemoZone {
  name: string;
  heatScore: number;
  bestDaypart?: string;
  bestDays?: string;
  whyHot?: string;
}

export interface DemoCreative {
  imageUrl: string;
  previewUrl: string;
  caption: string;
  postCopy?: string;
  hashtags?: string;
}

export interface DemoResult {
  creative: DemoCreative;
  zones: DemoZone[];
}

export type DemoResultValidation = { ok: true; value: DemoResult } | { ok: false; error: string };

function httpUrl(value: unknown): string {
  const raw = trimmed(value);
  if (!raw || raw.length > 1000) return "";
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "http:" || parsed.protocol === "https:" ? parsed.toString() : "";
  } catch {
    return "";
  }
}

function cappedText(value: unknown, max: number): string {
  return trimmed(value).slice(0, max);
}

/**
 * Validate the executor's write-back before it is stored. The
 * creative is the demo's promise — no image or no preview link
 * means no result. Zones are trimmed to the cap and each must carry
 * a name and an in-range heat score; a malformed zone fails the
 * whole result rather than landing half a map on the page.
 */
export function validateDemoResult(value: unknown): DemoResultValidation {
  if (!value || typeof value !== "object") return { ok: false, error: "Result is not an object." };
  const root = value as Record<string, unknown>;
  const creativeRaw = (root.creative ?? null) as Record<string, unknown> | null;
  if (!creativeRaw || typeof creativeRaw !== "object") {
    return { ok: false, error: "Result is missing its creative." };
  }
  const imageUrl = httpUrl(creativeRaw.imageUrl);
  const previewUrl = httpUrl(creativeRaw.previewUrl);
  const caption = cappedText(creativeRaw.caption, 600);
  if (!imageUrl) return { ok: false, error: "Creative imageUrl is not an http(s) URL." };
  if (!previewUrl) return { ok: false, error: "Creative previewUrl is not an http(s) URL." };
  if (!caption) return { ok: false, error: "Creative caption is empty." };
  const creative: DemoCreative = { imageUrl, previewUrl, caption };
  const postCopy = cappedText(creativeRaw.postCopy, 1200);
  if (postCopy) creative.postCopy = postCopy;
  const hashtags = cappedText(creativeRaw.hashtags, 300);
  if (hashtags) creative.hashtags = hashtags;

  const zonesRaw = Array.isArray(root.zones) ? root.zones : [];
  if (zonesRaw.length > MAX_DEMO_ZONES) {
    return { ok: false, error: `Too many zones (max ${MAX_DEMO_ZONES}).` };
  }
  const zones: DemoZone[] = [];
  for (const entry of zonesRaw) {
    if (!entry || typeof entry !== "object") return { ok: false, error: "A zone is not an object." };
    const z = entry as Record<string, unknown>;
    const name = cappedText(z.name, 160);
    const heat = typeof z.heatScore === "number" ? Math.round(z.heatScore) : NaN;
    if (!name) return { ok: false, error: "A zone is missing its name." };
    if (!Number.isFinite(heat) || heat < 0 || heat > 100) {
      return { ok: false, error: "A zone heatScore is outside 0..100." };
    }
    const zone: DemoZone = { name, heatScore: heat };
    const bestDaypart = cappedText(z.bestDaypart, 120);
    if (bestDaypart) zone.bestDaypart = bestDaypart;
    const bestDays = cappedText(z.bestDays, 120);
    if (bestDays) zone.bestDays = bestDays;
    const whyHot = cappedText(z.whyHot, 600);
    if (whyHot) zone.whyHot = whyHot;
    zones.push(zone);
  }

  return { ok: true, value: { creative, zones } };
}

export interface DemoRowShape {
  id: string;
  createdAt: Date;
  truckName: string;
  city: string;
  menuText: string;
  status: string;
  resultJson: string | null;
  error: string | null;
  completedAt: Date | null;
}

export type DemoStage = "queued" | "working" | "done" | "failed";

export interface PublicDemo {
  id: string;
  stage: DemoStage;
  status: string;
  truckName: string;
  city: string;
  menuText: string;
  createdAt: string;
  completedAt: string | null;
  creative: DemoCreative | null;
  zones: DemoZone[];
  error: string | null;
}

/**
 * The page-facing view of a demo row. Never carries the email, the
 * token, or executor bookkeeping beyond the plain-language stage.
 * A stored result that no longer validates reads as no result —
 * the row stays "working" rather than showing a broken creative.
 */
export function publicDemoView(row: DemoRowShape): PublicDemo {
  let stage: DemoStage;
  if (row.status === "completed") stage = "done";
  else if (row.status === "failed") stage = "failed";
  else if (row.status === "claimed") stage = "working";
  else stage = "queued";

  let creative: DemoCreative | null = null;
  let zones: DemoZone[] = [];
  if (row.status === "completed" && row.resultJson) {
    try {
      const parsed = validateDemoResult(JSON.parse(row.resultJson));
      if (parsed.ok) {
        creative = parsed.value.creative;
        zones = parsed.value.zones;
      }
    } catch {
      /* stored result unreadable — view stays result-less */
    }
  }

  return {
    id: row.id,
    stage,
    status: row.status,
    truckName: row.truckName,
    city: row.city,
    menuText: row.menuText,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    creative,
    zones,
    error: row.status === "failed" ? row.error : null,
  };
}

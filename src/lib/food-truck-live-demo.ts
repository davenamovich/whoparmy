/**
 * ─── FOOD TRUCK LIVE DEMO — pure rules ─────────────────────────────
 *
 * The /foodtruck page's demo model changed (Dave, 2026-12-04):
 * "Just let users in for a demo — with loaded demo credentials —
 * with 4 memes allowed on house account." No form gate: a visitor
 * enters a live demo of the Food Truck AI Factory app, preloaded
 * with the house demo truck (Wicked Kitchen, Galveston TX) and its
 * real data, and can actually run it — including generating up to
 * DEMO_MEME_LIMIT real Plunder & Riffle memes on the house account.
 *
 * This module is the pure half — no db, no "server-only" — so the
 * session / meme-count rules are unit-testable
 * (food-truck-live-demo.test.ts) and the page can mirror them. The
 * server half (food-truck-live-demo-server.ts) owns the rows: a
 * FoodTruckDemoSession (the "loaded demo credentials" — a token
 * issued once at entry, kept by the visitor's browser) and one
 * FoodTruckDemoMeme row per queued generation, worked by the
 * Factory's executor through secret-gated handoff doors
 * (/api/food-truck/live/handoff), the same pattern as the form
 * demo's doors.
 *
 * Rules:
 *  - A session lives DEMO_SESSION_TTL_MS (24h) from creation. An
 *    expired session is gone: its token reads as unknown everywhere.
 *  - The house pays for at most DEMO_MEME_LIMIT memes per session.
 *    A meme COUNTS WHEN ITS GENERATION IS QUEUED — the count is
 *    taken server-side, atomically, before the row exists, so no
 *    client state can talk the server past the limit. A generation
 *    the executor later fails does not hand the count back: the
 *    house account was still charged the attempt's slot.
 *  - The meme write-back is validated by validateDemoMemeResult
 *    before it is stored — a creative with an http(s) image +
 *    preview link and a caption, nothing else lands.
 */

import { validateDemoResult, type DemoCreative } from "./food-truck-demo.ts";

/** Memes the house account pays for per demo session (Dave, 2026-12-04). */
export const DEMO_MEME_LIMIT = 4;

/** A demo session's lifetime from creation: 24 hours. */
export const DEMO_SESSION_TTL_MS = 24 * 60 * 60 * 1000;

/** A claimed meme row becomes claimable again once its lease is this old. */
export const DEMO_MEME_CLAIM_LEASE_MS = 30 * 60 * 1000;

/** The complete door refuses meme result payloads above this size. */
export const MAX_MEME_RESULT_JSON_CHARS = 32 * 1024;

/**
 * The loaded demo truck — the house account's own truck, with the
 * facts the page already publishes for it (the worked example and
 * the app walkthrough run on the same record). The executor builds
 * demo memes from these facts and nothing else.
 */
export const DEMO_TRUCK = {
  truckName: "Wicked Kitchen",
  city: "Galveston, TX",
  menuText: "Smash burgers, loaded fries, elote cups",
  hashtag: "#WickedKitchen",
} as const;

/** When a session created at `createdAt` stops being valid. */
export function sessionExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + DEMO_SESSION_TTL_MS);
}

/** True once `now` reaches the session's expiry stamp. */
export function isSessionExpired(expiresAt: Date, now: Date): boolean {
  return now.getTime() >= expiresAt.getTime();
}

/** Memes still available to a session that has queued `memesUsed`. */
export function memesRemaining(memesUsed: number): number {
  return Math.max(0, DEMO_MEME_LIMIT - Math.max(0, memesUsed));
}

/** True while a session may queue one more meme. */
export function canQueueMeme(memesUsed: number): boolean {
  return memesRemaining(memesUsed) > 0;
}

export type MemeResultValidation = { ok: true; value: DemoCreative } | { ok: false; error: string };

/**
 * Validate the executor's meme write-back before it is stored. A
 * demo meme result is a creative alone (no zones) — it reuses the
 * form demo's creative rules (validateDemoResult with an empty
 * zone list) so both lanes hold creatives to the same bar.
 */
export function validateDemoMemeResult(value: unknown): MemeResultValidation {
  if (!value || typeof value !== "object") return { ok: false, error: "Result is not an object." };
  const creative = (value as Record<string, unknown>).creative;
  const validated = validateDemoResult({ creative, zones: [] });
  if (!validated.ok) return { ok: false, error: validated.error };
  return { ok: true, value: validated.value.creative };
}

export interface DemoSessionShape {
  id: string;
  createdAt: Date;
  expiresAt: Date;
  memesUsed: number;
}

export interface DemoMemeShape {
  id: string;
  seq: number;
  status: string;
  resultJson: string | null;
  error: string | null;
  createdAt: Date;
  completedAt: Date | null;
}

export type DemoMemeStage = "queued" | "working" | "done" | "failed";

export interface PublicDemoMeme {
  id: string;
  seq: number;
  stage: DemoMemeStage;
  status: string;
  createdAt: string;
  completedAt: string | null;
  creative: DemoCreative | null;
  error: string | null;
}

export interface PublicLiveDemo {
  truckName: string;
  city: string;
  limit: number;
  memesUsed: number;
  memesRemaining: number;
  limitReached: boolean;
  expiresAt: string;
  memes: PublicDemoMeme[];
}

/**
 * The page-facing view of one queued demo meme. A stored result
 * that no longer validates reads as no creative — the meme stays
 * "working" rather than showing a broken image.
 */
export function publicDemoMemeView(row: DemoMemeShape): PublicDemoMeme {
  let stage: DemoMemeStage;
  if (row.status === "completed") stage = "done";
  else if (row.status === "failed") stage = "failed";
  else if (row.status === "claimed") stage = "working";
  else stage = "queued";

  let creative: DemoCreative | null = null;
  if (row.status === "completed" && row.resultJson) {
    try {
      const parsed = validateDemoMemeResult(JSON.parse(row.resultJson));
      if (parsed.ok) creative = parsed.value;
    } catch {
      /* stored result unreadable — view stays creative-less */
    }
  }

  return {
    id: row.id,
    seq: row.seq,
    stage,
    status: row.status,
    createdAt: row.createdAt.toISOString(),
    completedAt: row.completedAt ? row.completedAt.toISOString() : null,
    creative,
    error: row.status === "failed" ? row.error : null,
  };
}

/** The page-facing view of a whole demo session. */
export function publicLiveDemoView(
  session: DemoSessionShape,
  memes: DemoMemeShape[],
): PublicLiveDemo {
  const remaining = memesRemaining(session.memesUsed);
  return {
    truckName: DEMO_TRUCK.truckName,
    city: DEMO_TRUCK.city,
    limit: DEMO_MEME_LIMIT,
    memesUsed: session.memesUsed,
    memesRemaining: remaining,
    limitReached: remaining === 0,
    expiresAt: session.expiresAt.toISOString(),
    memes: memes.map(publicDemoMemeView),
  };
}

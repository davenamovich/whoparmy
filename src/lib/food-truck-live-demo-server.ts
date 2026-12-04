import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import {
  DEMO_MEME_CLAIM_LEASE_MS,
  DEMO_MEME_LIMIT,
  MAX_MEME_RESULT_JSON_CHARS,
  isSessionExpired,
  memesRemaining,
  sessionExpiresAt,
  validateDemoMemeResult,
} from "@/lib/food-truck-live-demo";

/**
 * ─── FOOD TRUCK LIVE DEMO — server half ────────────────────────────
 *
 * The live demo's rows (Dave, 2026-12-04 — "loaded demo credentials,
 * 4 memes on house account"; pure rules in food-truck-live-demo.ts):
 *
 *   createDemoSession() — entering the demo mints the session: a
 *     token shown exactly once (the page keeps it in the browser),
 *     a 24h expiry, and a zero meme count.
 *
 *   findLiveSessionByToken(token) — the only read key. An expired
 *     session reads as unknown, exactly like a bogus token.
 *
 *   queueDemoMeme(token) — THE LIMIT LIVES HERE. The count is taken
 *     with one conditional update (token matches, session unexpired,
 *     memesUsed < DEMO_MEME_LIMIT) that increments memesUsed in the
 *     same statement — two racing taps cannot both take the last
 *     slot. Only after the slot is taken does the meme row exist.
 *     A meme counts when it is queued; an executor failure does not
 *     hand the slot back.
 *
 *   claimNextDemoMeme() / completeDemoMeme() / failDemoMeme() — the
 *     executor's doors, worked through /api/food-truck/live/handoff
 *     behind CLOSING_FRAME_HANDOFF_SECRET (the closing-frame
 *     pattern): claim leases the oldest pending meme row, complete
 *     stores the validated creative, fail stores the honest reason.
 */

const SESSION_SELECT = {
  id: true,
  createdAt: true,
  expiresAt: true,
  memesUsed: true,
} as const;

export async function createDemoSession() {
  const token = randomBytes(24).toString("hex");
  const now = new Date();
  const session = await db.foodTruckDemoSession.create({
    data: { token, expiresAt: sessionExpiresAt(now) },
    select: { id: true, token: true, ...SESSION_SELECT },
  });
  return session;
}

export async function findLiveSessionByToken(token: string) {
  if (!token) return null;
  const session = await db.foodTruckDemoSession.findUnique({
    where: { token },
    select: SESSION_SELECT,
  });
  if (!session) return null;
  if (isSessionExpired(session.expiresAt, new Date())) return null;
  return session;
}

const MEME_VIEW_SELECT = {
  id: true,
  seq: true,
  status: true,
  resultJson: true,
  error: true,
  createdAt: true,
  completedAt: true,
} as const;

export async function listSessionMemes(sessionId: string) {
  return db.foodTruckDemoMeme.findMany({
    where: { sessionId },
    orderBy: [{ seq: "asc" }, { createdAt: "asc" }],
    select: MEME_VIEW_SELECT,
  });
}

export type QueueMemeResult =
  | { ok: true; memeId: string; seq: number; memesUsed: number; memesRemaining: number }
  | { ok: false; reason: "no_session" | "limit_reached"; memesUsed?: number };

export async function queueDemoMeme(token: string): Promise<QueueMemeResult> {
  const session = await findLiveSessionByToken(token);
  if (!session) return { ok: false, reason: "no_session" };

  // Atomic slot take: the WHERE clause re-checks the limit and the
  // expiry inside the same statement that increments the count, so
  // concurrent taps serialize on the row and the 5th never lands.
  const taken = await db.foodTruckDemoSession.updateMany({
    where: {
      id: session.id,
      expiresAt: { gt: new Date() },
      memesUsed: { lt: DEMO_MEME_LIMIT },
    },
    data: { memesUsed: { increment: 1 } },
  });
  if (taken.count !== 1) {
    const fresh = await db.foodTruckDemoSession.findUnique({
      where: { id: session.id },
      select: { memesUsed: true },
    });
    return { ok: false, reason: "limit_reached", memesUsed: fresh?.memesUsed ?? session.memesUsed };
  }

  // The slot number is read back AFTER the increment lands, so it
  // names the slot this call actually took.
  const after = await db.foodTruckDemoSession.findUnique({
    where: { id: session.id },
    select: { memesUsed: true },
  });
  const seq = after?.memesUsed ?? session.memesUsed + 1;
  const meme = await db.foodTruckDemoMeme.create({
    data: { sessionId: session.id, token, seq, status: "pending" },
    select: { id: true },
  });
  return {
    ok: true,
    memeId: meme.id,
    seq,
    memesUsed: seq,
    memesRemaining: memesRemaining(seq),
  };
}

export interface ClaimedDemoMeme {
  rowId: string;
  sessionToken: string;
  seq: number;
}

export async function claimNextDemoMeme(): Promise<ClaimedDemoMeme | null> {
  const leaseCutoff = new Date(Date.now() - DEMO_MEME_CLAIM_LEASE_MS);
  for (let scan = 0; scan < 5; scan++) {
    const candidate = await db.foodTruckDemoMeme.findFirst({
      where: {
        OR: [
          { status: "pending" },
          { status: "claimed", claimedAt: { lt: leaseCutoff } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, token: true, seq: true, status: true, claimedAt: true },
    });
    if (!candidate) return null;

    // Atomic flip: only the caller that still sees the row in the
    // state it read owns the lease.
    const flipped = await db.foodTruckDemoMeme.updateMany({
      where: { id: candidate.id, status: candidate.status, claimedAt: candidate.claimedAt },
      data: { status: "claimed", claimedAt: new Date() },
    });
    if (flipped.count !== 1) continue; // raced — rescan

    return { rowId: candidate.id, sessionToken: candidate.token, seq: candidate.seq };
  }
  return null;
}

export type CompleteMemeResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" | "bad_result"; error?: string };

export async function completeDemoMeme(rowId: string, result: unknown): Promise<CompleteMemeResult> {
  const row = await db.foodTruckDemoMeme.findUnique({
    where: { id: rowId },
    select: { id: true, status: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "completed") {
    // A finished meme never changes — duplicate completions return
    // it as it stands, the stored creative never overwritten.
    return { ok: true, alreadyDone: true, status: "completed" };
  }

  const validated = validateDemoMemeResult(result);
  if (!validated.ok) return { ok: false, reason: "bad_result", error: validated.error };
  const resultJson = JSON.stringify({ creative: validated.value });
  if (resultJson.length > MAX_MEME_RESULT_JSON_CHARS) {
    return { ok: false, reason: "bad_result", error: "Result is too large to store." };
  }

  const updated = await db.foodTruckDemoMeme.updateMany({
    where: { id: rowId, status: { not: "completed" } },
    data: {
      status: "completed",
      resultJson,
      error: null,
      claimedAt: null,
      completedAt: new Date(),
    },
  });
  if (updated.count !== 1) return { ok: true, alreadyDone: true, status: "completed" };
  return { ok: true, alreadyDone: false, status: "completed" };
}

export type FailMemeResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" };

export async function failDemoMeme(rowId: string, error: string): Promise<FailMemeResult> {
  const row = await db.foodTruckDemoMeme.findUnique({
    where: { id: rowId },
    select: { id: true, status: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "completed") {
    // A late failure report never un-completes a finished meme.
    return { ok: true, alreadyDone: true, status: "completed" };
  }
  await db.foodTruckDemoMeme.update({
    where: { id: rowId },
    data: { status: "failed", error: error.slice(0, 1000), claimedAt: null },
  });
  return { ok: true, alreadyDone: false, status: "failed" };
}

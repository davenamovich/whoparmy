import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import {
  CLAIM_LEASE_MS,
  MAX_CREATION_ATTEMPTS,
  MAX_PAINTING_BYTES,
  sniffImageMime,
  type NormalizedRenderInput,
} from "@/lib/closing-frame-creation";

/**
 * ─── CLOSING FRAME CREATIONS — server half ───────────────────────
 *
 * The render drain works the queue through the secret-gated routes
 * in /api/closing-frame/handoff (the vendor-quote pattern, Dave's
 * pick A applied to this lane by his 2026-12-03 render+save order):
 *
 *   claimNextCreation() — atomically leases the oldest actionable
 *     row (status "received", or "claimed" with an expired lease) to
 *     one drain run. The chain advances ONE stage per claim — queue
 *     the pull, poll the pull, queue the paint, poll the paint —
 *     because a paint takes ~half an hour (the Space's own median),
 *     far longer than any single drain run should sit open. Job ids
 *     live on the row, so a later run resumes exactly where the last
 *     one stopped; a row with a paintJobId never re-queues a paint.
 *
 *   completeCreation(rowId, { progress }) — records the stage's job
 *     ids / pulled address and renews the lease. Changes nothing
 *     else; the row stays in the chain.
 *
 *   completeCreation(rowId, { painting }) — the finish: stores the
 *     painting bytes the drain fetched from the Space (sniffed mime,
 *     size-capped) and marks the row done. Idempotent — completing a
 *     done row returns it unchanged, bytes never overwritten.
 *
 *   completeCreation(rowId, { error, retryable }) — a real failure
 *     (the Space failed the job) marks the row "failed" with the
 *     reason stored; a transient one (retryable) returns the row to
 *     "received" and counts an attempt, exhausting at the cap —
 *     visible, never silently dropped.
 *
 * Reads for the page go through findCreationForAccess: a creation
 * is visible to its signed-in owner (userId), to a signed-in user
 * whose verified Whop email matches the email saved on the row
 * (the claim-at-sign-in path), or to whoever presents the row's
 * accessToken (the anonymous browser that submitted it).
 */

export async function createCreation(input: NormalizedRenderInput, userId: string | null) {
  const accessToken = randomBytes(24).toString("hex");
  const row = await db.closingFrameCreation.create({
    data: {
      listingUrl: input.listingUrl,
      address: input.address,
      style: input.style,
      email: input.email,
      userId,
      accessToken,
      status: "received",
    },
    select: { id: true, accessToken: true, status: true },
  });
  return row;
}

export interface CreationAccess {
  userId?: string | null;
  userEmail?: string | null;
  token?: string | null;
}

const ACCESS_SELECT = {
  id: true,
  createdAt: true,
  userId: true,
  email: true,
  accessToken: true,
  listingUrl: true,
  address: true,
  style: true,
  status: true,
  pullJobId: true,
  paintJobId: true,
  paintingSize: true,
  error: true,
} as const;

export async function findCreationForAccess(id: string, access: CreationAccess) {
  if (!id) return null;
  const row = await db.closingFrameCreation.findUnique({ where: { id }, select: ACCESS_SELECT });
  if (!row) return null;
  if (access.userId && row.userId && access.userId === row.userId) return row;
  if (access.userEmail && row.email && access.userEmail.toLowerCase() === row.email) return row;
  if (access.token && access.token === row.accessToken) return row;
  return null;
}

export async function listCreationsForUser(userId: string, userEmail: string) {
  const rows = await db.closingFrameCreation.findMany({
    where: {
      OR: [{ userId }, { email: userEmail.toLowerCase() }],
    },
    orderBy: { createdAt: "desc" },
    take: 50,
    select: ACCESS_SELECT,
  });
  return rows;
}

export async function getCreationPainting(id: string): Promise<{ data: Buffer; mime: string } | null> {
  const row = await db.closingFrameCreation.findUnique({
    where: { id },
    select: { paintingData: true, paintingMime: true },
  });
  if (!row?.paintingData) return null;
  return { data: Buffer.from(row.paintingData), mime: row.paintingMime ?? "image/jpeg" };
}

export interface ClaimedCreation {
  rowId: string;
  listingUrl: string | null;
  address: string | null;
  style: string;
  pullJobId: string | null;
  paintJobId: string | null;
}

export async function claimNextCreation(): Promise<ClaimedCreation | null> {
  const leaseCutoff = new Date(Date.now() - CLAIM_LEASE_MS);
  for (let scan = 0; scan < 5; scan++) {
    const candidate = await db.closingFrameCreation.findFirst({
      where: {
        OR: [
          { status: "received" },
          { status: "claimed", claimedAt: { lt: leaseCutoff } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true, listingUrl: true, address: true, style: true,
        pullJobId: true, paintJobId: true, status: true, claimedAt: true,
      },
    });
    if (!candidate) return null;

    // Atomic flip: only the caller that still sees the row in the
    // state it read owns the lease.
    const flipped = await db.closingFrameCreation.updateMany({
      where: {
        id: candidate.id,
        status: candidate.status,
        claimedAt: candidate.claimedAt,
      },
      data: { status: "claimed", claimedAt: new Date() },
    });
    if (flipped.count !== 1) continue; // raced — rescan

    return {
      rowId: candidate.id,
      listingUrl: candidate.listingUrl,
      address: candidate.address,
      style: candidate.style,
      pullJobId: candidate.pullJobId,
      paintJobId: candidate.paintJobId,
    };
  }
  return null;
}

export type CompleteCreationOutcome =
  | { kind: "progress"; pullJobId?: string; paintJobId?: string; address?: string }
  | { kind: "painting"; paintingBase64: string; paintingBlobKey?: string; paintJobId?: string }
  | { kind: "error"; error: string; retryable?: boolean };

export type CompleteCreationResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" | "bad_painting" };

export async function completeCreation(
  rowId: string,
  outcome: CompleteCreationOutcome,
): Promise<CompleteCreationResult> {
  const row = await db.closingFrameCreation.findUnique({
    where: { id: rowId },
    select: { id: true, status: true, attempts: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "done") {
    // A finished creation never changes — duplicate completions and
    // late error reports alike return it as it stands.
    return { ok: true, alreadyDone: true, status: "done" };
  }

  if (outcome.kind === "progress") {
    await db.closingFrameCreation.update({
      where: { id: rowId },
      data: {
        status: "claimed",
        claimedAt: new Date(),
        ...(outcome.pullJobId ? { pullJobId: outcome.pullJobId } : {}),
        ...(outcome.paintJobId ? { paintJobId: outcome.paintJobId } : {}),
        ...(outcome.address ? { address: outcome.address } : {}),
      },
    });
    return { ok: true, alreadyDone: false, status: "claimed" };
  }

  if (outcome.kind === "painting") {
    const bytes = Buffer.from(outcome.paintingBase64, "base64");
    const mime = bytes.length > 0 ? sniffImageMime(bytes) : null;
    if (!mime || bytes.length > MAX_PAINTING_BYTES) {
      // Not a readable image (or absurdly large) — refuse to store
      // it as a finished painting; record it as a failure instead so
      // the row is never marked done with a broken file.
      const attempts = row.attempts + 1;
      await db.closingFrameCreation.update({
        where: { id: rowId },
        data: {
          attempts,
          status: attempts >= MAX_CREATION_ATTEMPTS ? "exhausted" : "failed",
          error: "The painting file that came back was not a readable image — nothing was saved.",
          claimedAt: null,
        },
      });
      return { ok: false, reason: "bad_painting" };
    }
    const updated = await db.closingFrameCreation.updateMany({
      where: { id: rowId, status: { not: "done" } },
      data: {
        status: "done",
        paintingData: bytes,
        paintingMime: mime,
        paintingSize: bytes.length,
        paintingBlobKey: outcome.paintingBlobKey ?? undefined,
        paintJobId: outcome.paintJobId ?? undefined,
        error: null,
        claimedAt: null,
      },
    });
    if (updated.count !== 1) return { ok: true, alreadyDone: true, status: "done" };
    return { ok: true, alreadyDone: false, status: "done" };
  }

  // outcome.kind === "error"
  const attempts = row.attempts + 1;
  const exhausted = attempts >= MAX_CREATION_ATTEMPTS;
  const status = exhausted ? "exhausted" : outcome.retryable ? "received" : "failed";
  await db.closingFrameCreation.update({
    where: { id: rowId },
    data: {
      attempts,
      status,
      error: outcome.error.slice(0, 1000),
      claimedAt: null,
    },
  });
  return { ok: true, alreadyDone: false, status };
}

import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import {
  CLAIM_LEASE_MS,
  EMAIL_CLAIM_LEASE_MS,
  MAX_CREATION_ATTEMPTS,
  MAX_EMAIL_ATTEMPTS,
  MAX_PAINTING_BYTES,
  creationDownloadUrl,
  saveClaimDecision,
  sniffImageMime,
  type NormalizedRenderInput,
  type SaveClaimAccess,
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

/**
 * Claim a creation for a signed-in user — the durable save
 * (Dave, 2026-12-04 see-first flow). Eligibility is the pure
 * saveClaimDecision: already theirs, access-token proof, or
 * verified-email match; a row owned by someone else is never
 * claimable. On a fresh claim the caller's userId is stamped on
 * the row; from then on the member list finds it by userId on
 * any browser. Returns the row, or null when not claimable.
 */
export async function claimCreationForUser(id: string, access: SaveClaimAccess) {
  if (!id || !access.userId) return null;
  const row = await db.closingFrameCreation.findUnique({
    where: { id },
    select: { ...ACCESS_SELECT, accessToken: true },
  });
  if (!row) return null;
  const decision = saveClaimDecision(row, access);
  if (!decision.ok) return null;
  if (decision.alreadySaved) return row;
  const updated = await db.closingFrameCreation.updateMany({
    where: { id, userId: null },
    data: { userId: access.userId },
  });
  if (updated.count !== 1) {
    // Raced with another claim — re-read and only hand back the
    // row if it ended up ours.
    const again = await db.closingFrameCreation.findUnique({
      where: { id },
      select: { ...ACCESS_SELECT, accessToken: true },
    });
    return again && again.userId === access.userId ? again : null;
  }
  return { ...row, userId: access.userId };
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

/**
 * ─── DELIVERY EMAIL — the painting goes to the visitor ───────────
 *
 * Dave, 2026-12-03: a visitor who submits an email with their
 * render gets the finished painting emailed to them when it's
 * done (Muse Mail sends it; the send itself lives on the Muse
 * side, in the drain — this half is only the bookkeeping that
 * makes it send-once, ever):
 *
 *   claimNextEmailDelivery() — atomically leases the oldest done
 *     row that carries an email and has never been emailed. The
 *     lease (renderEmailClaimedAt) keeps two drain runs from
 *     sending at once. A row whose earlier lease expired without a
 *     completion comes back with outcomeUnknown: true — the send
 *     may already have happened, so the drain must read the mail
 *     back and complete from what it finds, never re-send blind.
 *     An optional rowId targets one specific row (operator use:
 *     proofs and retries of a known creation).
 *
 *   completeEmailDelivery(rowId, { sent }) — sets renderEmailedAt,
 *     the one-way marker. Guarded so the marker can only ever be
 *     set once; completing an already-emailed row returns it as
 *     alreadyEmailed and changes nothing.
 *
 *   completeEmailDelivery(rowId, { error, final? }) — the send
 *     failed: the marker stays unset, the reason is recorded, the
 *     lease clears, and the attempt counts toward the cap — the
 *     drain retries on a later run. final: true (an operator's
 *     deliberate no-send, e.g. a pre-feature TEST row) counts the
 *     row straight to the cap so it is never claimed again, with
 *     the reason on the row saying exactly why.
 *
 * Rows without an email are never eligible — nothing is attempted
 * for them, ever. The waitlist is not a recipient source: only the
 * email saved on the creation itself is ever used.
 */

export interface ClaimedEmailDelivery {
  rowId: string;
  email: string;
  address: string | null;
  style: string;
  downloadUrl: string;
  paintingSize: number | null;
  outcomeUnknown: boolean;
}

export async function claimNextEmailDelivery(targetRowId?: string): Promise<ClaimedEmailDelivery | null> {
  const leaseCutoff = new Date(Date.now() - EMAIL_CLAIM_LEASE_MS);
  for (let scan = 0; scan < 5; scan++) {
    const candidate = await db.closingFrameCreation.findFirst({
      where: {
        status: "done",
        email: { not: null },
        renderEmailedAt: null,
        renderEmailAttempts: { lt: MAX_EMAIL_ATTEMPTS },
        OR: [{ renderEmailClaimedAt: null }, { renderEmailClaimedAt: { lt: leaseCutoff } }],
        ...(targetRowId ? { id: targetRowId } : {}),
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true, email: true, address: true, style: true,
        accessToken: true, paintingSize: true, renderEmailClaimedAt: true,
      },
    });
    if (!candidate) return null;

    // Atomic flip on the exact claim state read — only the caller
    // that still sees it owns the send lease.
    const flipped = await db.closingFrameCreation.updateMany({
      where: {
        id: candidate.id,
        renderEmailedAt: null,
        renderEmailClaimedAt: candidate.renderEmailClaimedAt,
      },
      data: { renderEmailClaimedAt: new Date() },
    });
    if (flipped.count !== 1) continue; // raced — rescan

    return {
      rowId: candidate.id,
      email: candidate.email as string,
      address: candidate.address,
      style: candidate.style,
      downloadUrl: creationDownloadUrl(candidate.id, candidate.accessToken),
      paintingSize: candidate.paintingSize,
      outcomeUnknown: candidate.renderEmailClaimedAt != null,
    };
  }
  return null;
}

export type CompleteEmailOutcome =
  | { kind: "sent" }
  | { kind: "error"; error: string; final?: boolean };

export type CompleteEmailResult =
  | { ok: true; alreadyEmailed: boolean; emailed: boolean }
  | { ok: false; reason: "not_found" };

export async function completeEmailDelivery(
  rowId: string,
  outcome: CompleteEmailOutcome,
): Promise<CompleteEmailResult> {
  const row = await db.closingFrameCreation.findUnique({
    where: { id: rowId },
    select: { id: true, renderEmailedAt: true, renderEmailAttempts: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.renderEmailedAt) {
    // The marker is one-way: an emailed creation never changes.
    return { ok: true, alreadyEmailed: true, emailed: true };
  }

  if (outcome.kind === "sent") {
    const updated = await db.closingFrameCreation.updateMany({
      where: { id: rowId, renderEmailedAt: null },
      data: { renderEmailedAt: new Date(), renderEmailClaimedAt: null, renderEmailError: null },
    });
    if (updated.count !== 1) return { ok: true, alreadyEmailed: true, emailed: true };
    return { ok: true, alreadyEmailed: false, emailed: true };
  }

  const attempts = outcome.final ? MAX_EMAIL_ATTEMPTS : row.renderEmailAttempts + 1;
  await db.closingFrameCreation.update({
    where: { id: rowId },
    data: {
      renderEmailAttempts: attempts,
      renderEmailError: outcome.error.slice(0, 1000),
      renderEmailClaimedAt: null,
    },
  });
  return { ok: true, alreadyEmailed: false, emailed: false };
}

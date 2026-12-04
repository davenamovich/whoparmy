import "server-only";
import { db } from "@/lib/db";
import { buildCreateRequestInput, MAX_HANDOFF_ATTEMPTS } from "@/lib/vendor-quote-handoff";

/**
 * ─── VENDOR QUOTE — handoff server half ─────────────────────────────
 *
 * The drain executor (Dave's pick A, 2026-12-03) works the queue
 * through the secret-gated routes in /api/vendor-quote/handoff:
 *
 *   claimNextVendorQuoteHandoff() — atomically claims the oldest
 *     claimable received row (attempts +1, handoffStatus "claimed")
 *     and returns it with the createRequest input already mapped.
 *     The claim also carries the row's homeownerName + phone (Dave's
 *     approval, 2026-12-03): the drain's step 4A queues a speed-to-
 *     lead welcome call from them. They travel ONLY on this secret-
 *     gated claim response — the Space request never sees them.
 *     A row with spaceRequestId set is never claimable again — one
 *     row → at most one Space request, ever. A row left "claimed" by
 *     a dead run is claimable again (the drain runs serially; a
 *     claimed row at claim time means its claimant never completed).
 *
 *   completeVendorQuoteHandoff(rowId, { spaceRequestId }) — writes
 *     the Space request id back. Guarded on spaceRequestId still
 *     being null: a duplicate completion returns the original id
 *     unchanged instead of overwriting it.
 *
 *   completeVendorQuoteHandoff(rowId, { error }) — records the
 *     failure on the row (handoffError), marks it "failed" (or
 *     "exhausted" once the attempt cap is reached) and leaves the
 *     homeowner-facing status "received" — the row is never lost and
 *     never falsely handed off.
 */

const CLAIMABLE_STATUSES = [null, "failed", "claimed"] as const;

export interface ClaimedHandoff {
  rowId: string;
  attempts: number;
  need: string;
  location: string;
  homeownerName: string;
  phone: string | null;
}

export async function claimNextVendorQuoteHandoff(): Promise<ClaimedHandoff | null> {
  for (let scan = 0; scan < 5; scan++) {
    const candidate = await db.vendorQuoteRequest.findFirst({
      where: {
        status: "received",
        spaceRequestId: null,
        handoffAttempts: { lt: MAX_HANDOFF_ATTEMPTS },
        OR: CLAIMABLE_STATUSES.map((s) => ({ handoffStatus: s })),
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, city: true, category: true, description: true, handoffAttempts: true, homeownerName: true, phone: true },
    });
    if (!candidate) return null;

    // Atomic flip: only the caller that still sees the row unhanded
    // with the attempts count it read owns the claim.
    const flipped = await db.vendorQuoteRequest.updateMany({
      where: { id: candidate.id, spaceRequestId: null, handoffAttempts: candidate.handoffAttempts },
      data: { handoffStatus: "claimed", handoffAttempts: { increment: 1 } },
    });
    if (flipped.count !== 1) continue; // raced — rescan for the next row

    const input = buildCreateRequestInput(candidate);
    return {
      rowId: candidate.id,
      attempts: candidate.handoffAttempts + 1,
      need: input.need,
      location: input.location,
      homeownerName: candidate.homeownerName,
      phone: candidate.phone ?? null,
    };
  }
  return null;
}

export type CompleteHandoffResult =
  | { ok: true; alreadyHandedOff: boolean; spaceRequestId: string; handoffStatus: string }
  | { ok: false; reason: "not_found" };

export async function completeVendorQuoteHandoff(
  rowId: string,
  outcome: { spaceRequestId: string } | { error: string },
): Promise<CompleteHandoffResult> {
  const row = await db.vendorQuoteRequest.findUnique({
    where: { id: rowId },
    select: { id: true, spaceRequestId: true, handoffAttempts: true },
  });
  if (!row) return { ok: false, reason: "not_found" };

  if ("spaceRequestId" in outcome) {
    if (row.spaceRequestId) {
      // Duplicate completion — the original id stands, never overwritten.
      return { ok: true, alreadyHandedOff: true, spaceRequestId: row.spaceRequestId, handoffStatus: "handed_off" };
    }
    const updated = await db.vendorQuoteRequest.updateMany({
      where: { id: rowId, spaceRequestId: null },
      data: { spaceRequestId: outcome.spaceRequestId, handoffStatus: "handed_off", handoffError: null },
    });
    if (updated.count !== 1) {
      const again = await db.vendorQuoteRequest.findUnique({ where: { id: rowId }, select: { spaceRequestId: true } });
      if (again?.spaceRequestId) {
        return { ok: true, alreadyHandedOff: true, spaceRequestId: again.spaceRequestId, handoffStatus: "handed_off" };
      }
      return { ok: false, reason: "not_found" };
    }
    return { ok: true, alreadyHandedOff: false, spaceRequestId: outcome.spaceRequestId, handoffStatus: "handed_off" };
  }

  if (row.spaceRequestId) {
    // Already handed off — a late error report changes nothing.
    return { ok: true, alreadyHandedOff: true, spaceRequestId: row.spaceRequestId, handoffStatus: "handed_off" };
  }

  const exhausted = row.handoffAttempts >= MAX_HANDOFF_ATTEMPTS;
  const handoffStatus = exhausted ? "exhausted" : "failed";
  await db.vendorQuoteRequest.update({
    where: { id: rowId },
    data: { handoffError: outcome.error.slice(0, 1000), handoffStatus },
  });
  return { ok: true, alreadyHandedOff: false, spaceRequestId: row.spaceRequestId ?? "", handoffStatus };
}

import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { claimNextVendorQuoteHandoff } from "@/lib/vendor-quote-handoff-server";

export const runtime = "nodejs";

/**
 * POST /api/vendor-quote/handoff/claim — the drain executor's claim
 * door (Dave's pick A, 2026-12-03). Atomically claims the oldest
 * claimable received VendorQuoteRequest row and returns it with the
 * Space's createRequest input already mapped ({ rowId, need,
 * location }). Returns { row: null } when the queue is empty.
 *
 * Guarded by VENDOR_QUOTE_HANDOFF_SECRET (header
 * x-vendor-quote-handoff), the same internal-route pattern as the
 * Support Desk. The executor reads the secret from this service's
 * own Railway environment — it is never in a row, a chat, or a file.
 * The response also carries the row's homeownerName + phone (Dave's
 * approval, 2026-12-03) so the drain's step 4A can queue a speed-to-
 * lead welcome call; phone is null when the row has none. Those two
 * fields leave this endpoint ONLY on this secret-gated response —
 * they are never written to the Space request.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.VENDOR_QUOTE_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-vendor-quote-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  try {
    const row = await claimNextVendorQuoteHandoff();
    return NextResponse.json({ row });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Claim failed" }, { status: 500 });
  }
}

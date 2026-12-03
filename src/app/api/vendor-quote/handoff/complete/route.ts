import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { completeVendorQuoteHandoff } from "@/lib/vendor-quote-handoff-server";

export const runtime = "nodejs";

/**
 * POST /api/vendor-quote/handoff/complete — the drain executor's
 * write-back door (Dave's pick A, 2026-12-03).
 *
 *   { rowId, spaceRequestId } → the row is handed off; the id is the
 *     audit link to the request created in the Homeowner Quotes
 *     Space. Idempotent: completing an already-handed-off row returns
 *     the original id, never a second one.
 *   { rowId, error } → the failure is recorded on the row
 *     (handoffError); the row stays "received" for a later attempt
 *     until the attempt cap marks it "exhausted". Never lost, never
 *     falsely handed off.
 *
 * Guarded by VENDOR_QUOTE_HANDOFF_SECRET (header
 * x-vendor-quote-handoff), the same internal-route pattern as the
 * Support Desk.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.VENDOR_QUOTE_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-vendor-quote-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = (await req.json().catch(() => null)) as { rowId?: unknown; spaceRequestId?: unknown; error?: unknown } | null;
  const rowId = typeof body?.rowId === "string" ? body.rowId : "";
  if (!rowId) return NextResponse.json({ error: "rowId is required" }, { status: 400 });

  // The Space's request ids are numeric — accept a number and store
  // its string form (the column is the audit link, compared as text).
  const spaceRequestId =
    typeof body?.spaceRequestId === "string" || typeof body?.spaceRequestId === "number"
      ? String(body.spaceRequestId).trim()
      : "";
  const error = typeof body?.error === "string" ? body.error.trim() : "";
  if (!spaceRequestId && !error) {
    return NextResponse.json({ error: "Pass spaceRequestId (success) or error (failure)." }, { status: 400 });
  }

  try {
    const result = await completeVendorQuoteHandoff(rowId, spaceRequestId ? { spaceRequestId } : { error });
    if (!result.ok) return NextResponse.json({ error: `No vendor quote row ${rowId}` }, { status: 404 });
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Complete failed" }, { status: 500 });
  }
}

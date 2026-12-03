import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { claimNextEmailDelivery } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/handoff/email-claim — the render drain's
 * delivery-email claim door (Dave, 2026-12-03: a visitor who
 * submits an email with their render gets the finished painting
 * emailed to them when it's done).
 *
 * Leases the oldest done ClosingFrameCreation row that carries the
 * visitor's own submitted email and has never been emailed, and
 * returns { delivery: { rowId, email, address, style, downloadUrl,
 * paintingSize, outcomeUnknown } } — the downloadUrl is the row's
 * token-gated download link, the one the email carries. Returns
 * { delivery: null } when nothing is eligible. An optional JSON
 * body { rowId } targets one specific row (operator proofs and
 * retries); the drain's normal call sends no body.
 *
 * outcomeUnknown: true means an earlier claim's send never
 * completed — the drain must read the mail back before sending,
 * never re-send on suspicion.
 *
 * Guarded by CLOSING_FRAME_HANDOFF_SECRET (header
 * x-closing-frame-handoff), same as the render claim/complete
 * doors. This is the only door that ever returns a visitor's
 * email, and only to the secret holder.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.CLOSING_FRAME_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-closing-frame-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const rowId = typeof body?.rowId === "string" && body.rowId.trim() ? body.rowId.trim() : undefined;
  try {
    const delivery = await claimNextEmailDelivery(rowId);
    return NextResponse.json({ delivery });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Email claim failed" }, { status: 500 });
  }
}

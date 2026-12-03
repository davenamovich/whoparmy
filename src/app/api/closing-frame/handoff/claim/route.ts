import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { claimNextCreation } from "@/lib/closing-frame-creation-server";
import { SPACE_STYLE_BY_SITE_STYLE, type CreationStyle } from "@/lib/closing-frame-creation";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/handoff/claim — the render drain's claim
 * door. Atomically leases the oldest actionable ClosingFrameCreation
 * row and returns it with everything the Closing Frame Space chain
 * needs ({ rowId, listingUrl, address, style, spaceStyle,
 * pullJobId, paintJobId }) — the job ids say which stage the row is
 * at, so the drain resumes mid-chain instead of restarting it.
 * Returns { row: null } when nothing is actionable.
 *
 * Guarded by CLOSING_FRAME_HANDOFF_SECRET (header
 * x-closing-frame-handoff), the same internal-route pattern as the
 * vendor-quote handoff. The drain reads the secret from this
 * service's own Railway environment — it is never in a row, a
 * chat, or a file. No visitor data beyond the listing/address the
 * visitor pasted leaves this endpoint.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.CLOSING_FRAME_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-closing-frame-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  try {
    const row = await claimNextCreation();
    if (!row) return NextResponse.json({ row: null });
    return NextResponse.json({
      row: {
        ...row,
        spaceStyle: SPACE_STYLE_BY_SITE_STYLE[row.style as CreationStyle] ?? "ink-wash",
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Claim failed" }, { status: 500 });
  }
}

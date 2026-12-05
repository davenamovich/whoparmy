import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { claimNextPackageRequest } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/handoff/claim — the factory-package executor's
 * claim door. Atomically leases the oldest pending
 * FactoryPackageRequest row and returns it with everything the
 * research run needs ({ rowId, website, googleBusinessProfile,
 * sourceKind, biggestChallenge }).
 * Returns { row: null } when the queue is empty.
 *
 * Guarded by CLOSING_FRAME_HANDOFF_SECRET (header
 * x-closing-frame-handoff) — the same secret and internal-route
 * pattern as the closing-frame and food-truck handoff doors, so
 * the one executor secret Dave's drains already hold opens this
 * lane too. The executor reads the secret from this service's own
 * Railway environment — it is never in a row, a chat, or a file.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.CLOSING_FRAME_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-closing-frame-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  try {
    const row = await claimNextPackageRequest();
    if (!row) return NextResponse.json({ row: null });
    return NextResponse.json({ row });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Claim failed" }, { status: 500 });
  }
}

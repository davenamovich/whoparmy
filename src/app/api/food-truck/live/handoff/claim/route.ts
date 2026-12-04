import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { DEMO_TRUCK } from "@/lib/food-truck-live-demo";
import { claimNextDemoMeme } from "@/lib/food-truck-live-demo-server";

export const runtime = "nodejs";

/**
 * POST /api/food-truck/live/handoff/claim — the Food Truck AI
 * Factory executor's claim door for LIVE demo memes. Atomically
 * leases the oldest pending FoodTruckDemoMeme row and returns it
 * with its session token and the demo truck's facts
 * ({ rowId, sessionToken, seq, truckName, city, menuText,
 * hashtag }) — everything a meme run needs. Returns { row: null }
 * when the queue is empty.
 *
 * Guarded by CLOSING_FRAME_HANDOFF_SECRET (header
 * x-closing-frame-handoff) — the same secret and internal-route
 * pattern as the closing-frame and form-demo handoff doors, so the
 * one executor secret Dave's drains already hold opens this lane
 * too. The secret is read from this service's own Railway
 * environment — it is never in a row, a chat, or a file.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.CLOSING_FRAME_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-closing-frame-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  try {
    const claimed = await claimNextDemoMeme();
    if (!claimed) return NextResponse.json({ row: null });
    return NextResponse.json({
      row: {
        rowId: claimed.rowId,
        sessionToken: claimed.sessionToken,
        seq: claimed.seq,
        truckName: DEMO_TRUCK.truckName,
        city: DEMO_TRUCK.city,
        menuText: DEMO_TRUCK.menuText,
        hashtag: DEMO_TRUCK.hashtag,
      },
    });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Claim failed" }, { status: 500 });
  }
}

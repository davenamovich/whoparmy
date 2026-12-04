import { NextRequest, NextResponse } from "next/server";
import { FOOD_TRUCK_FACTORY_CHECKOUT_URL } from "@/lib/food-truck-demo";
import { DEMO_MEME_LIMIT, DEMO_TRUCK } from "@/lib/food-truck-live-demo";
import { queueDemoMeme } from "@/lib/food-truck-live-demo-server";

export const runtime = "nodejs";

/**
 * POST /api/food-truck/live/meme { token } — queue ONE real
 * Plunder & Riffle meme for the demo truck, on the house account.
 * The Factory's executor drains the queue through the secret-gated
 * /api/food-truck/live/handoff doors and writes the finished
 * creative back; the page polls /api/food-truck/live/status.
 *
 * The 4-meme limit is enforced HERE, server-side, at queue time
 * (lib/food-truck-live-demo-server.ts queueDemoMeme takes the slot
 * with one conditional increment). A session past its limit gets a
 * 429 with the honest state and the full Factory's checkout —
 * never a silent no-op, never a 5th row.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const token =
      (typeof body?.token === "string" ? body.token.trim() : "") ||
      req.headers.get("x-demo-token") ||
      "";
    if (!token) return NextResponse.json({ error: "A demo session token is required." }, { status: 400 });

    const result = await queueDemoMeme(token);
    if (!result.ok) {
      if (result.reason === "no_session") {
        return NextResponse.json(
          { error: "That demo session is gone — enter the demo again for a fresh one." },
          { status: 404 },
        );
      }
      return NextResponse.json(
        {
          error: `Demo limit reached — ${DEMO_MEME_LIMIT} memes on the house. The full Factory makes them without the demo cap.`,
          limitReached: true,
          limit: DEMO_MEME_LIMIT,
          memesUsed: result.memesUsed ?? DEMO_MEME_LIMIT,
          memesRemaining: 0,
          checkoutUrl: FOOD_TRUCK_FACTORY_CHECKOUT_URL,
        },
        { status: 429 },
      );
    }

    return NextResponse.json(
      {
        meme: { id: result.memeId, seq: result.seq, status: "pending" },
        truckName: DEMO_TRUCK.truckName,
        city: DEMO_TRUCK.city,
        memesUsed: result.memesUsed,
        memesRemaining: result.memesRemaining,
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not queue that meme" },
      { status: 500 },
    );
  }
}

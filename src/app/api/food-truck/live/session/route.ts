import { NextResponse } from "next/server";
import { DEMO_MEME_LIMIT, memesRemaining } from "@/lib/food-truck-live-demo";
import { createDemoSession } from "@/lib/food-truck-live-demo-server";

export const runtime = "nodejs";

/**
 * POST /api/food-truck/live/session — a visitor on the public
 * /foodtruck page enters the live demo (Dave, 2026-12-04: "Just
 * let users in for a demo — with loaded demo credentials"). No
 * form, no login: entering mints a demo session preloaded with the
 * house demo truck (Wicked Kitchen, Galveston TX) and an allowance
 * of 4 memes on the house account, counted server-side.
 *
 * The response carries the session token exactly once — the page
 * stores it in the browser so the visitor keeps their session (and
 * their memes) across visits until it expires 24h later. The token
 * is never served again by any route; the status route keys on it
 * alone.
 */
export async function POST() {
  try {
    const session = await createDemoSession();
    return NextResponse.json(
      {
        session: {
          token: session.token,
          limit: DEMO_MEME_LIMIT,
          memesUsed: session.memesUsed,
          memesRemaining: memesRemaining(session.memesUsed),
          expiresAt: session.expiresAt.toISOString(),
        },
      },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not start the demo" },
      { status: 500 },
    );
  }
}

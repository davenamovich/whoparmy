import { NextRequest, NextResponse } from "next/server";
import { publicLiveDemoView } from "@/lib/food-truck-live-demo";
import { findLiveSessionByToken, listSessionMemes } from "@/lib/food-truck-live-demo-server";

export const runtime = "nodejs";

/**
 * GET /api/food-truck/live/status?token=… — one live demo
 * session's state for the /foodtruck page: the meme allowance and
 * every meme the session has queued, with finished creatives
 * parsed in. The session token issued at entry is the only key
 * (`?token=` or the x-demo-token header). Anyone without a live
 * token gets a 404 — the route does not confirm a session exists,
 * and an expired session reads exactly like a bogus one.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") ?? req.headers.get("x-demo-token") ?? "";
    const session = await findLiveSessionByToken(token);
    if (!session) return NextResponse.json({ error: "Demo session not found" }, { status: 404 });
    const memes = await listSessionMemes(session.id);
    return NextResponse.json({ demo: publicLiveDemoView(session, memes) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load that demo" },
      { status: 500 },
    );
  }
}

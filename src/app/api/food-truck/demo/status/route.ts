import { NextRequest, NextResponse } from "next/server";
import { publicDemoView } from "@/lib/food-truck-demo";
import { findDemoByToken } from "@/lib/food-truck-demo-server";

export const runtime = "nodejs";

/**
 * GET /api/food-truck/demo/status?token=… — one demo request's
 * status for the /foodtruck page's polling. The per-request token
 * issued at submit time is the only key (`?token=` or the
 * x-demo-token header). Anyone without it gets a 404 — the route
 * does not confirm a demo exists. The view never carries the
 * visitor's email or the token itself.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") ?? req.headers.get("x-demo-token") ?? "";
    const row = await findDemoByToken(token);
    if (!row) return NextResponse.json({ error: "Demo not found" }, { status: 404 });
    return NextResponse.json({ demo: publicDemoView(row) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load that demo" },
      { status: 500 },
    );
  }
}

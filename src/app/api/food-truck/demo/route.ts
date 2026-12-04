import { NextRequest, NextResponse } from "next/server";
import { validateDemoInput } from "@/lib/food-truck-demo";
import { createDemoRequest } from "@/lib/food-truck-demo-server";

export const runtime = "nodejs";

/**
 * POST /api/food-truck/demo — a visitor on the public /foodtruck
 * page asks for their free demo (Dave, 2026-12-04). Works
 * logged-out by design (same pattern as /api/closing-frame/render):
 * the row is the demo queue AND the result store, worked by the
 * Food Truck AI Factory's executor through the secret-gated
 * handoff doors.
 *
 * The response carries the request's token exactly once — the page
 * stores it in the browser so the anonymous visitor can poll their
 * demo's status without an account. The token is never served
 * again by any route; the status route keys on it alone.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const validated = validateDemoInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const demo = await createDemoRequest(validated.value);
    return NextResponse.json(
      { demo: { id: demo.id, token: demo.token, status: demo.status } },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Demo request failed" },
      { status: 500 },
    );
  }
}

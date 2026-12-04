import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { validateRenderInput } from "@/lib/closing-frame-creation";
import { createCreation } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/render — a visitor on the public
 * /closinggift page pastes a listing and asks for their free
 * painting (Dave, 2026-12-03: users can render and save their
 * creations). Works logged-out by design (same pattern as
 * /api/closing-gift/intake): a Whop session only stamps userId on
 * the row when one exists. The row is the render queue AND the
 * save — the render drain works it through the Closing Frame
 * Space's pull + paint chain and writes the finished painting back
 * onto it.
 *
 * The response carries the creation's accessToken exactly once —
 * the page stores it in the browser so the anonymous visitor can
 * poll status and download their painting without an account. The
 * token is never served again by any route.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const validated = validateRenderInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    let userId: string | null = null;
    try {
      const user = await getWhopUser();
      userId = user.id;
    } catch (err) {
      if (!(err instanceof UnauthorizedError)) throw err;
      // Anonymous render — the common case. The email on the row
      // (when given) plus the access token are the save identity.
    }

    const creation = await createCreation(validated.value, userId);
    return NextResponse.json(
      { creation: { id: creation.id, accessToken: creation.accessToken, status: creation.status } },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Render request failed" },
      { status: 500 },
    );
  }
}

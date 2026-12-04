import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, statusForAuthError } from "@/lib/auth";
import { createSaveCreationHandler } from "@/lib/closing-frame-creation";
import { claimCreationForUser } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/creations/<id>/save — save a painting
 * to the signed-in member's account (Dave, 2026-12-04 see-first
 * flow: "they can save it if they sign in for when waiting list
 * opens up").
 *
 * Anonymous callers get 401 — rendering and in-session viewing
 * work signed-out via the per-creation access token, but the
 * durable save is sign-in only, and the page answers a 401 by
 * prompting sign-in. A signed-in caller claims the row by
 * presenting its access token (`?token=`, the x-creation-token
 * header, or a JSON body { token }) or by verified-Whop-email
 * match with the email saved on the row; the claim stamps their
 * userId on the row. Anyone else gets a 404 — the route does
 * not confirm a creation exists.
 */
const handler = createSaveCreationHandler({
  getUser: async () => {
    const user = await getWhopUser();
    return { id: user.id, email: user.email };
  },
  claim: claimCreationForUser,
  authErrorStatus: (err) => statusForAuthError(err),
});

export async function POST(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const result = await handler(req, id);
    return NextResponse.json(result.body, { status: result.status });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not save that creation" },
      { status: 500 },
    );
  }
}

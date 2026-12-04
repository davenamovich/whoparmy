import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { publicCreationView } from "@/lib/closing-frame-creation";
import { findCreationForAccess, type CreationAccess } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * GET /api/closing-frame/creations/<id> — one creation's status for
 * the /closinggift page's polling and the saved-paintings panel.
 * Access is the row's own rule (findCreationForAccess): the
 * signed-in owner, a signed-in user whose verified Whop email
 * matches the saved email, or the access token issued at submit
 * time (`?token=` or the x-creation-token header). Anyone else
 * gets a 404 — the route does not confirm a creation exists.
 */
export async function GET(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const access: CreationAccess = {
      token: req.nextUrl.searchParams.get("token") ?? req.headers.get("x-creation-token"),
    };
    try {
      const user = await getWhopUser();
      access.userId = user.id;
      access.userEmail = user.email;
    } catch (err) {
      if (!(err instanceof UnauthorizedError)) throw err;
      // Anonymous — the token alone decides.
    }

    const row = await findCreationForAccess(id, access);
    if (!row) return NextResponse.json({ error: "Creation not found" }, { status: 404 });
    return NextResponse.json({ creation: publicCreationView(row) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load that creation" },
      { status: 500 },
    );
  }
}

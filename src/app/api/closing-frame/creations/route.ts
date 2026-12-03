import { NextResponse } from "next/server";
import { getWhopUser, statusForAuthError } from "@/lib/auth";
import { publicCreationView } from "@/lib/closing-frame-creation";
import { listCreationsForUser } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * GET /api/closing-frame/creations — "My Creations": the signed-in
 * member's saved paintings and in-flight renders, newest first.
 * A creation belongs to the member when its userId is theirs OR
 * its saved email matches their verified Whop email — the second
 * leg is how an anonymous save is claimed at sign-in. Anonymous
 * callers get a clean 401: without a session there is no "mine"
 * to list (an anonymous browser tracks its own creations by the
 * access tokens it holds, one by one).
 */
export async function GET() {
  try {
    const user = await getWhopUser();
    const rows = await listCreationsForUser(user.id, user.email);
    return NextResponse.json({ creations: rows.map(publicCreationView) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load your creations" },
      { status: statusForAuthError(err) },
    );
  }
}

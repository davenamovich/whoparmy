import { NextRequest, NextResponse } from "next/server";
import { promoCodeMatches } from "@/lib/factory-package";
import { findPackageByToken, setPackageUnlocked } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/package/unlock — the visitor promo-code door
 * (Addition D, Dave, 2026-12-04, so he can test the full flow
 * himself):
 *
 *   { token, code } → { unlocked: true }
 *
 * The check is SERVER-SIDE ONLY: the submitted code is compared in
 * constant time against process.env.FACTORY_UNLOCK_CODE. The code
 * never appears in git, the page, any payload, or any client code.
 * On a match the row unlocks with unlockSource "promo" (distinct
 * from the operator door's "purchase"), and the next status call
 * serves the full package.
 *
 * FAILS CLOSED: a missing env var disables the door (403 always).
 * A mismatch is a generic 403 — nothing about the code's shape or
 * length. An unknown token is a 404, same as the status route.
 */
export async function POST(req: NextRequest) {
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const token = typeof body?.token === "string" ? body.token : "";
  const code = typeof body?.code === "string" ? body.code : "";

  const row = await findPackageByToken(token);
  if (!row) return NextResponse.json({ error: "Package not found" }, { status: 404 });

  if (!promoCodeMatches(code, process.env.FACTORY_UNLOCK_CODE)) {
    return NextResponse.json({ error: "Invalid unlock code." }, { status: 403 });
  }

  try {
    const result = await setPackageUnlocked(row.id, true, "promo");
    if (!result.ok) {
      return NextResponse.json({ error: "Package not found" }, { status: 404 });
    }
    return NextResponse.json({ unlocked: true });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Unlock failed" },
      { status: 500 },
    );
  }
}

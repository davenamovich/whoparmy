import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { setPackageUnlocked } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/handoff/unlock — the operator-side unlock door
 * for a Factory package (Dave, 2026-12-04: "they can preview and
 * only buying unlocks it"):
 *
 *   { rowId, unlocked: boolean }
 *
 * After a purchase is verified, the executor/admin sets the row's
 * unlocked flag and the package status view starts serving the
 * full package (config values, configYaml, real takeover steps).
 * The toggle is idempotent both ways — setting the flag to the
 * value it already carries returns alreadyDone; unlocked=false
 * re-locks the row and clears unlockedAt. Unlocks through this
 * door record unlockSource "purchase". The one visitor-facing
 * path is the promo door (/api/factory/package/unlock, Addition
 * D), which records "promo" instead.
 *
 * Guarded by CLOSING_FRAME_HANDOFF_SECRET (header
 * x-closing-frame-handoff), same as the claim door.
 */

function authorized(req: NextRequest): boolean {
  const secret = Buffer.from(process.env.CLOSING_FRAME_HANDOFF_SECRET ?? "");
  const supplied = Buffer.from(req.headers.get("x-closing-frame-handoff") ?? "");
  return secret.length > 0 && supplied.length === secret.length && timingSafeEqual(supplied, secret);
}

function str(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export async function POST(req: NextRequest) {
  if (!authorized(req)) return NextResponse.json({ error: "Not authorized." }, { status: 403 });
  const body = (await req.json().catch(() => null)) as Record<string, unknown> | null;
  const rowId = str(body?.rowId);
  if (!rowId) return NextResponse.json({ error: "rowId is required" }, { status: 400 });
  if (typeof body?.unlocked !== "boolean") {
    return NextResponse.json({ error: "unlocked (boolean) is required" }, { status: 400 });
  }

  try {
    const result = await setPackageUnlocked(rowId, body.unlocked, "purchase");
    if (!result.ok) {
      return NextResponse.json({ error: `No package row ${rowId}` }, { status: 404 });
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Unlock failed" }, { status: 500 });
  }
}

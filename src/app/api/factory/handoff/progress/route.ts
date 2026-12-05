import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { isProgressPhase } from "@/lib/factory-package";
import { setPackageProgress } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/handoff/progress — the executor's progress
 * door (Addition F, Dave, 2026-12-04):
 *
 *   { rowId, phase }   phase ∈ researching | configuring |
 *                      reviewing | rendering
 *
 * The executor calls it as it crosses each phase; the row's status
 * carries the phase and the /factory waiting screen's bar runs on
 * the ACTUAL phase. Forward only — a repeated or backwards report
 * is an alreadyDone no-op; a finished row refuses (409). Same
 * handoff secret as every factory door.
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
  if (!isProgressPhase(body?.phase)) {
    return NextResponse.json(
      { error: "phase must be one of researching | configuring | reviewing | rendering" },
      { status: 400 },
    );
  }

  try {
    const result = await setPackageProgress(rowId, body.phase);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return NextResponse.json({ error: `No package row ${rowId}` }, { status: 404 });
      }
      return NextResponse.json({ error: "That package is already finished." }, { status: 409 });
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Progress failed" },
      { status: 500 },
    );
  }
}

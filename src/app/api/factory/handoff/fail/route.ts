import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { failPackageRequest } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/handoff/fail — the executor's failure door:
 *
 *   { rowId, error }
 *
 * A real failure (the site could not be fetched, the research came
 * back empty) marks the row "failed" with the reason stored, where
 * the page shows it honestly. A completed row is never
 * un-completed by a late failure report.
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
  const error = str(body?.error);
  if (!rowId) return NextResponse.json({ error: "rowId is required" }, { status: 400 });
  if (!error) return NextResponse.json({ error: "error is required" }, { status: 400 });

  try {
    const result = await failPackageRequest(rowId, error);
    if (!result.ok) {
      return NextResponse.json({ error: `No package row ${rowId}` }, { status: 404 });
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fail failed" }, { status: 500 });
  }
}

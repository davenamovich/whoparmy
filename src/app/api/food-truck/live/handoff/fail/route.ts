import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { failDemoMeme } from "@/lib/food-truck-live-demo-server";

export const runtime = "nodejs";

/**
 * POST /api/food-truck/live/handoff/fail — the executor's failure
 * door for a live-demo meme:
 *
 *   { rowId, error }
 *
 * A real failure (the creative engine errored) marks the row
 * "failed" with the reason stored, where the demo's Vault screen
 * shows it honestly. The session's meme count is NOT handed back —
 * a meme counts when its generation is queued. A completed row is
 * never un-completed by a late failure report.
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
    const result = await failDemoMeme(rowId, error);
    if (!result.ok) {
      return NextResponse.json({ error: `No demo meme row ${rowId}` }, { status: 404 });
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Fail failed" }, { status: 500 });
  }
}

import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { completeEmailDelivery, type CompleteEmailOutcome } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/handoff/email-complete — the render
 * drain's delivery-email write-back door. Two outcome shapes:
 *
 *   { rowId, sent: true }
 *     The delivery email is confirmed sent (the mail worker's
 *     result, or the drain's read-back of Muse Mail's sent state
 *     for an outcome-unknown claim). Sets renderEmailedAt — the
 *     one-way marker, set exactly once, ever. Completing an
 *     already-emailed row returns alreadyEmailed and changes
 *     nothing.
 *   { rowId, error, final? }
 *     The send failed: the marker stays unset, the reason is
 *     recorded on the row, the claim lease clears, and the attempt
 *     counts toward the cap — a later drain run retries. final:
 *     true is an operator's deliberate no-send (e.g. a pre-feature
 *     TEST row): the row counts straight to the cap so it is never
 *     claimed again, with the reason on the row saying why.
 *
 * Guarded by CLOSING_FRAME_HANDOFF_SECRET (header
 * x-closing-frame-handoff), same as the other handoff doors.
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

  let outcome: CompleteEmailOutcome;
  if (body?.sent === true) {
    outcome = { kind: "sent" };
  } else if (str(body?.error)) {
    outcome = { kind: "error", error: str(body?.error), final: body?.final === true };
  } else {
    return NextResponse.json(
      { error: "Pass sent: true (delivered) or error (failure)." },
      { status: 400 },
    );
  }

  try {
    const result = await completeEmailDelivery(rowId, outcome);
    if (!result.ok) {
      return NextResponse.json({ error: `No creation row ${rowId}` }, { status: 404 });
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Email complete failed" }, { status: 500 });
  }
}

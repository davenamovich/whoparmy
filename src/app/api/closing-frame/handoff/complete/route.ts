import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { completeCreation, type CompleteCreationOutcome } from "@/lib/closing-frame-creation-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/handoff/complete — the render drain's
 * write-back door. Three outcome shapes, one per stage result:
 *
 *   { rowId, progress: { pullJobId?, paintJobId?, address? } }
 *     A stage advanced (or a job is still running): the ids are
 *     recorded and the lease renewed. The row stays in the chain.
 *   { rowId, paintingBase64, paintingBlobKey?, paintJobId? }
 *     The finish: the painting bytes the drain fetched from the
 *     Closing Frame Space are stored on the row and it is marked
 *     done. The server sniffs the image mime itself and refuses
 *     anything that is not a readable image. Idempotent — a done
 *     row returns alreadyDone and its bytes are never overwritten.
 *   { rowId, error, retryable? }
 *     A failure: recorded on the row. retryable returns the row to
 *     "received" for a later attempt (attempt-capped, then
 *     "exhausted"); otherwise the row is "failed" with the reason
 *     showing. Never lost, never falsely done.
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

  let outcome: CompleteCreationOutcome;
  const progress = (body?.progress ?? null) as Record<string, unknown> | null;
  if (progress && typeof progress === "object") {
    outcome = {
      kind: "progress",
      pullJobId: str(progress.pullJobId) || undefined,
      paintJobId: str(progress.paintJobId) || undefined,
      address: str(progress.address) || undefined,
    };
  } else if (str(body?.paintingBase64)) {
    outcome = {
      kind: "painting",
      paintingBase64: str(body?.paintingBase64),
      paintingBlobKey: str(body?.paintingBlobKey) || undefined,
      paintJobId: str(body?.paintJobId) || undefined,
    };
  } else if (str(body?.error)) {
    outcome = { kind: "error", error: str(body?.error), retryable: body?.retryable === true };
  } else {
    return NextResponse.json(
      { error: "Pass progress, paintingBase64 (success), or error (failure)." },
      { status: 400 },
    );
  }

  try {
    const result = await completeCreation(rowId, outcome);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return NextResponse.json({ error: `No creation row ${rowId}` }, { status: 404 });
      }
      return NextResponse.json(
        { error: "The painting file was not a readable image — the row was marked failed, nothing saved." },
        { status: 422 },
      );
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Complete failed" }, { status: 500 });
  }
}

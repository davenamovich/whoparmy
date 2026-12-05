import { timingSafeEqual } from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { completePackageRequest } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/handoff/complete — the executor's write-back
 * door for a finished Factory package:
 *
 *   { rowId, result: {
 *       dossier: { businessName, website, city, trade, summary,
 *                  services[], hours, phone, rating|null,
 *                  reviewEvidence[], competitors[], photos[],
 *                  facts[], researchNotes },
 *       config: { profile (18 fields), profileSources, items[],
 *                 commands[10], crew[] },
 *       configYaml,
 *       spacePreview: { businessName, city, offeringLine,
 *                       brandColors, brandHashtag, items[],
 *                       commands[10 labels], crew[], localFacts[] },
 *       takeoverSteps[3..10],
 *       challenge: { stated, source, builtIn, commandLabels } } }
 *
 * The result is validated by the pure rules
 * (validateFactoryPackageResult) before it is stored — every
 * config profile field carries a source record (Fixture 3), the
 * replica preview mirrors the config, the challenge block is
 * required and checked against the row's stored biggestChallenge,
 * and the whole payload is size-capped. An invalid result is refused with 422 and the row
 * is left claimed, never marked completed with a broken package.
 * Idempotent — completing a completed row returns alreadyDone and
 * its stored package is never overwritten.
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
  if (!body?.result || typeof body.result !== "object") {
    return NextResponse.json({ error: "result is required" }, { status: 400 });
  }

  try {
    const result = await completePackageRequest(rowId, body.result);
    if (!result.ok) {
      if (result.reason === "not_found") {
        return NextResponse.json({ error: `No package row ${rowId}` }, { status: 404 });
      }
      return NextResponse.json(
        { error: `Result refused: ${result.error ?? "invalid result"} — the row was left uncompleted.` },
        { status: 422 },
      );
    }
    return NextResponse.json({ result });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Complete failed" }, { status: 500 });
  }
}

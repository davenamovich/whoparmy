import { createHash, timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import {
  resolveIdentityLink,
  type IdentityDb,
} from "@/lib/identity";

export const runtime = "nodejs";

/**
 * The bot half proves itself with TELEGRAM_PAIR_SECRET (the same
 * shared secret pair verify used; pair codes themselves were retired
 * in the 2026-11-30 lean reset — Telegram pairing moves to the
 * member's own Agent37 lane). Until the secret is set on both
 * services the spine is unarmed and this route answers 503.
 */
function pairSecretConfigured(): boolean {
  return Boolean(process.env.TELEGRAM_PAIR_SECRET);
}

function pairSecretOk(headerValue: string | null): boolean {
  const secret = process.env.TELEGRAM_PAIR_SECRET;
  if (!secret || !headerValue) return false;
  const a = Buffer.from(createHash("sha256").update(secret).digest("hex"));
  const b = Buffer.from(createHash("sha256").update(headerValue).digest("hex"));
  return timingSafeEqual(a, b);
}

/**
 * POST /api/attribution/resolve — INTERNAL server-to-server (Spine A,
 * 2026-11-21): answer "which Whop Army user owns this alias?" for
 * the bot half (Spine B will call this; no bot code ships here).
 * Gated by the shared pair secret (x-pair-secret vs
 * TELEGRAM_PAIR_SECRET) so no new secret exists.
 * Body { kind, value } → 200 { userId } | 404 { userId: null }.
 *
 * Resolution runs over IdentityLink rows. The Bankr wallet kinds
 * (wallet_evm / wallet_solana / bankr_ref) resolved through
 * AgentWallet, retired in the lean reset, so they now answer 404
 * like any unknown alias.
 */
export async function POST(req: NextRequest) {
  if (!pairSecretConfigured()) {
    return NextResponse.json({ error: "attribution not configured" }, { status: 503 });
  }
  if (!pairSecretOk(req.headers.get("x-pair-secret"))) {
    return NextResponse.json({ error: "unauthorized" }, { status: 401 });
  }
  const body = (await req.json().catch(() => ({}))) as { kind?: unknown; value?: unknown };
  if (
    typeof body.kind !== "string" ||
    !body.kind.trim() ||
    (typeof body.value !== "string" && typeof body.value !== "number") ||
    !String(body.value).trim()
  ) {
    return NextResponse.json({ error: "kind and value are required" }, { status: 400 });
  }
  const userId = await resolveIdentityLink(
    db as unknown as IdentityDb,
    body.kind,
    body.value,
  );
  if (!userId) {
    return NextResponse.json({ userId: null }, { status: 404 });
  }
  return NextResponse.json({ userId }, { headers: { "Cache-Control": "no-store" } });
}

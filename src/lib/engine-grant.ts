/**
 * Engine credit grants from Whop-side events (Dave, 2026-12-01: one
 * balance per member, consistent whether they buy on Whop or Telegram).
 *
 * Pure shaping for the bot's POST /api/bridge/whop/grant — the SAME
 * idempotent endpoint the BYOK reward sync already uses: the bot credits
 * the member's bridge key (their primary engine key) once per externalId,
 * so a Whop webhook redelivery can never double-pay. The runtime call
 * lives in muse-bridge.ts (grantEnginePackCredits); this module only
 * builds the request body and validates the reply, so it is testable
 * without a network or a database.
 */

export interface EngineGrantBody {
  whopUserId: string;
  amount: number;
  externalId: string;
}

/** The grant request body, or null when the inputs cannot name a grant. */
export function buildEngineGrantBody(whopUserId: string | null | undefined, amount: number, externalId: string): EngineGrantBody | null {
  const id = (whopUserId ?? "").trim();
  if (!id) return null;
  if (!Number.isInteger(amount) || amount < 1 || amount > 100_000) return null;
  const ext = (externalId ?? "").trim();
  if (!ext || ext.length > 128) return null;
  return { whopUserId: id, amount, externalId: ext };
}

export interface EngineGrantResult {
  granted: number;
  credits: number;
}

/**
 * Validate a grant reply the same way the reward sync does: ok, the
 * granted figure is either the full amount or 0 (already granted), and
 * credits is the member's live engine balance after the grant.
 */
export function parseEngineGrantReply(json: unknown, amount: number): EngineGrantResult | null {
  if (typeof json !== "object" || json === null) return null;
  const r = json as { ok?: unknown; granted?: unknown; credits?: unknown };
  if (r.ok !== true) return null;
  if (r.granted !== amount && r.granted !== 0) return null;
  if (typeof r.credits !== "number") return null;
  return { granted: r.granted, credits: r.credits };
}

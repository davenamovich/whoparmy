export type UpdateTokenStatus = { active: boolean; createdAt: Date | null; lastUsedAt: Date | null };
export type BridgeCredentialKind = "spend" | "update";

export function tokenKind(raw: string | null): BridgeCredentialKind | null {
  if (raw?.startsWith("pru_")) return "update";
  if (raw?.startsWith("prb_")) return "spend";
  return null;
}

export function canUseForMcp(kind: BridgeCredentialKind | null): boolean {
  return kind === "spend";
}

export function publicUpdateTokenStatus(row: { createdAt: Date; lastUsedAt: Date | null } | null): UpdateTokenStatus {
  return row ? { active: true, createdAt: row.createdAt, lastUsedAt: row.lastUsedAt } : { active: false, createdAt: null, lastUsedAt: null };
}

/**
 * Permanent connection retirement (Dave, 2026-11-30): the durable-key
 * lane is closed to new accounts — new members' agents connect through
 * the bridge with a pairing code, and no agent is handed a raw engine
 * key. A member who already holds an ACTIVE update token is
 * grandfathered: their issuance door keeps working and their claimed
 * keys stay live. Everyone else is refused at issuance with the
 * message below. Revocation and status reads are never gated.
 */
export const PERMANENT_RETIRED_MESSAGE =
  "The permanent connection is retired for new accounts. Your agent connects through the bridge with a pairing code from /bridge-code — that one connection carries everything, including support.";

export function permanentIssuanceAllowed(status: UpdateTokenStatus): boolean {
  return status.active;
}

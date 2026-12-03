import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { inviteQuota, quotaRemaining } from "@/lib/gift-invite-core";
import { getMemberByok, getMemberEngineKey } from "@/lib/muse-bridge";

/**
 * Member gift-invite eligibility + quota (Dave, 2026-12-03).
 *
 * ELIGIBILITY: a member can create invites only when Muse manages
 * their Starimg account — the signal is their engine record's unlock
 * state, read live server-side through the existing muse-bridge
 * check_my_unlock path (getMemberEngineKey → getMemberByok →
 * saved.llm: their LLM/Starimg key is saved on their record).
 *
 * FAIL CLOSED: any failure — no Whop id, bridge unconfigured, engine
 * unreachable, unrecognizable payload, no saved LLM key — means NOT
 * eligible, with an honest reason. Eligibility is never guessed.
 *
 * QUOTA: 10 invites per purchase. Purchases are the member's
 * CreditGrant rows with source "pack" or "bundle" (the two purchase
 * sources the Whop webhook writes via grantPack). Used = the member's
 * invites that are not revoked — revoking frees a slot, mirroring a
 * Starimg sub-key revocation freeing its slot. The quota is for
 * INVITES, never credits: member invites carry no tokens (Dave,
 * 2026-12-03 00:06 ET correction).
 */
export interface MemberInviteQuotaState {
  eligible: boolean;
  /** Honest reason when not eligible; null when eligible. */
  reason: string | null;
  purchases: number;
  quota: number;
  used: number;
  remaining: number;
}

export const PURCHASE_SOURCES = ["pack", "bundle"] as const;

export async function countMemberPurchases(userId: string): Promise<number> {
  return db.creditGrant.count({ where: { userId, source: { in: [...PURCHASE_SOURCES] } } });
}

export async function countMemberInvitesUsed(userId: string): Promise<number> {
  return db.giftInvite.count({ where: { createdById: userId, status: { not: "revoked" } } });
}

/** True only when the member's engine record shows a saved LLM/Starimg
 *  key. Any read failure returns false (fail closed). */
export async function memberManagesStarimgViaMuse(user: User): Promise<boolean> {
  try {
    const member = await getMemberEngineKey(user, { fresh: true });
    const byok = await getMemberByok(member.key);
    return byok?.saved.llm === true;
  } catch {
    return false;
  }
}

export async function getMemberInviteQuotaState(user: User): Promise<MemberInviteQuotaState> {
  const [purchases, used, byok] = await Promise.all([
    countMemberPurchases(user.id),
    countMemberInvitesUsed(user.id),
    memberManagesStarimgViaMuse(user),
  ]);
  // Eligibility (Dave, 2026-12-03 00:09 ET refinement): BYOK *and* a
  // token purchase on their Muse account — (a) their LLM/Starimg key
  // saved on their engine record AND (b) at least one recorded token/
  // credit purchase (CreditGrant pack/bundle row). The reason names
  // exactly which leg is missing.
  const hasPurchase = purchases > 0;
  const eligible = byok && hasPurchase;
  let reason: string | null = null;
  if (!eligible) {
    const missing: string[] = [];
    if (!byok) missing.push("no Starimg key saved yet — ask your Muse to save your Starimg (LLM) key on your engine record (BYOK)");
    if (!hasPurchase) missing.push("no token purchase yet — a token purchase Muse can see via Muse Mail is all it takes: that purchase is how Muse sees and manages your Starimg account, and each one adds 10 invites. No other proof or setup is needed");
    reason = `Invites aren't unlocked yet: ${missing.join("; ")}. If the engine can't be reached, we can't verify your key, so invites stay locked rather than guessed.`;
  }
  return {
    eligible,
    reason,
    purchases,
    quota: inviteQuota(purchases),
    used,
    remaining: quotaRemaining(purchases, used),
  };
}

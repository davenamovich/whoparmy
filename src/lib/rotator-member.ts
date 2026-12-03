import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { botBaseUrl, getMemberEngineKey } from "@/lib/muse-bridge";
import { validRefCode } from "@/lib/rotator-house";
import { parseMemberRotatorPick, type MemberRotatorPick } from "@/lib/rotator-member-core";

/**
 * ─── THE MEMBER'S OWN ROTATOR AT THE PUBLIC DOOR (Dave, 2026-12-03) ──
 *
 * "Each user has their own rotator — and it is the rotator that goes
 * in all the first comments. Managed through Affiliate Manager."
 *
 * A visitor arriving at the rotator door with ?ref=<a member's
 * refCode> is that member's traffic: the door resolves the member's
 * OWN rotator (kept on their engine record, managed by their Muse
 * through Affiliate Manager's get_my_rotator / set_my_rotator) and
 * sends the visitor to the rotator's next pick.
 *
 * The pick is resolved on the member's own derived engine key —
 * fetched server-to-server via lib/muse-bridge, cached in memory
 * there, never stored or exposed — by calling the engine's
 * GET /api/agent/rotator/next, which advances the member's rotation
 * and returns only { step, url }.
 *
 * FAIL-OPEN BY DESIGN: an unknown code, a member with no Whop id or
 * no engine key, an unreachable engine, a slow answer (>2.5s), or a
 * member whose rotator has nothing to serve all return null, and the
 * door serves its normal resolution (member placements / house
 * fallback) exactly as before. A member's rotator can never take the
 * public door down.
 */

export interface MemberRotatorDestination extends MemberRotatorPick {
  ownerUserId: string;
}

const ENGINE_PICK_TIMEOUT_MS = 2500;

export async function resolveMemberRotatorDestination(
  ref: string | null | undefined,
): Promise<MemberRotatorDestination | null> {
  const code = validRefCode(ref);
  if (!code) return null;
  try {
    const user = await db.user.findFirst({ where: { refCode: code } });
    if (!user) return null;
    return await fetchMemberPick(user);
  } catch {
    return null;
  }
}

async function fetchMemberPick(user: User): Promise<MemberRotatorDestination | null> {
  try {
    const { key } = await getMemberEngineKey(user);
    const res = await fetch(`${botBaseUrl()}/api/agent/rotator/next`, {
      headers: { "x-api-key": key },
      signal: AbortSignal.timeout(ENGINE_PICK_TIMEOUT_MS),
    });
    if (!res.ok) return null;
    const pick = parseMemberRotatorPick(await res.json().catch(() => null));
    return pick ? { ...pick, ownerUserId: user.id } : null;
  } catch {
    return null;
  }
}

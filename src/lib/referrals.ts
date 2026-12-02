import "server-only";
import { db } from "@/lib/db";
import { LINK_SAVE_FREE_GENS } from "@/lib/bridge";

function codeFrom(user: { id: string; whopUsername: string | null; name: string | null }): string {
  const slug = (user.whopUsername || user.name || "MEMBER")
    .toUpperCase()
    .replace(/[^A-Z0-9]/g, "")
    .slice(0, 10) || "MEMBER";
  const suffix = user.id.replace(/[^a-zA-Z0-9]/g, "").slice(-4).toUpperCase();
  return `${slug}-${suffix}`;
}

export async function ensureRefCode(userId: string): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { id: true, whopUsername: true, name: true, refCode: true } });
  if (!user) throw new Error("User not found");
  if (user.refCode) return user.refCode;
  const code = codeFrom(user);
  const updated = await db.user.update({ where: { id: userId }, data: { refCode: code } });
  return updated.refCode!;
}

export function referralLink(code: string): string {
  const base = (process.env.NEXT_PUBLIC_APP_URL?.trim() || "https://whop.plunderandriffle.com").replace(/\/$/, "");
  return `${base}/?ref=${code}`;
}

/**
 * The member's sale link — what they put on their own posts and pages.
 * Dave, 2026-12-02: attribution to a user's leads rides on `?a=<whop username>`
 * for anything sold on plunderandriffle.com. Falls back to the ref code when the
 * account has no Whop username yet, so the link is never empty.
 */
export function saleLink(user: { whopUsername: string | null; refCode: string | null }): string {
  const base = "https://www.plunderandriffle.com";
  const handle = user.whopUsername?.trim();
  return handle ? `${base}/?a=${encodeURIComponent(handle)}` : `${base}/?ref=${user.refCode ?? ""}`;
}

export async function getReferralState(userId: string) {
  const code = await ensureRefCode(userId);
  const [recruits, me] = await Promise.all([
    db.user.findMany({
      where: { referredById: userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, whopUsername: true, plan: true, createdAt: true },
    }),
    db.user.findUnique({ where: { id: userId }, select: { freeGenBalance: true, whopUsername: true, refCode: true } }),
  ]);
  return {
    code,
    link: referralLink(code),
    saleLink: saleLink({ whopUsername: me?.whopUsername ?? null, refCode: me?.refCode ?? code }),
    recruits,
    recruitsCount: recruits.length,
    freeGenBalance: me?.freeGenBalance ?? 0,
    freeGensPerLinkSave: LINK_SAVE_FREE_GENS,
  };
}

export type ReferralState = Awaited<ReturnType<typeof getReferralState>>;

/** Attribute the current user to a referrer by code. One-shot. */
export async function attributeReferral(userId: string, rawCode: string) {
  const code = rawCode.trim().toUpperCase();
  if (!code) return { ok: false as const, reason: "empty" };
  const me = await db.user.findUnique({ where: { id: userId }, select: { referredById: true } });
  if (!me) return { ok: false as const, reason: "no-user" };
  if (me.referredById) return { ok: false as const, reason: "already-attributed" };
  // Two link shapes reach us (Dave, 2026-12-02):
  //   ?ref=CODE      — our own referral code, used for app sign-ups
  //   ?a=<username>  — a member's Whop username, appended to any
  //                    plunderandriffle.com sale URL so their leads attribute
  //                    to them. Codes first, then usernames, never both.
  let referrer = await db.user.findUnique({ where: { refCode: code }, select: { id: true } });
  if (!referrer) {
    const raw = rawCode.trim().replace(/^@/, "");
    if (raw) {
      referrer = await db.user.findFirst({
        where: { whopUsername: { equals: raw, mode: "insensitive" } },
        select: { id: true },
      });
    }
  }
  if (!referrer) return { ok: false as const, reason: "unknown-code" };
  if (referrer.id === userId) return { ok: false as const, reason: "self" };
  // Conditional claim: two concurrent attributions with different
  // codes must not both win (the read above is only a pre-check).
  const claimed = await db.user.updateMany({
    where: { id: userId, referredById: null },
    data: { referredById: referrer.id },
  });
  if (claimed.count !== 1) return { ok: false as const, reason: "already-attributed" };
  return { ok: true as const, referrerId: referrer.id };
}


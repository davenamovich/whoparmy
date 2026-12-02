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
 * The member's sale link — a Whop CHECKOUT with their username as the affiliate code.
 * Dave, 2026-12-02: attribution rides on the Whop checkout (`?a=<username>`), not on a
 * page on our own site. So the link is built from the checkout URL for the plan being
 * sold, and the username is appended as `a`.
 *
 * Falls back to the ref-code link when the account has no Whop username yet, so the
 * member always has something shareable.
 */
const CHECKOUT_BY_PLAN: Record<string, string | undefined> = {
  CREATOR: process.env.WHOP_CHECKOUT_URL_CREATOR,
  PRO: process.env.WHOP_CHECKOUT_URL_PRO,
  AGENCY: process.env.WHOP_CHECKOUT_URL_AGENCY,
};

export function checkoutBase(plan?: string | null): string {
  const fromPlan = plan ? CHECKOUT_BY_PLAN[plan]?.trim() : undefined;
  const fallback =
    process.env.WHOP_CHECKOUT_URL_ARMY_CUSTOM?.trim() ||
    process.env.WHOP_ASSESSMENTS_CHECKOUT_URL?.trim() ||
    "https://whop.com/checkout/plan_s98ZsXPvBxNpO";
  return (fromPlan || fallback).replace(/\/+$/, "");
}

/**
 * Insert a member's referral identity into ANY Whop checkout URL.
 *
 * Dave, 2026-12-02: Whop checkouts need the referral link inserted, or the sale
 * attributes to nobody. The affiliate code on a Whop checkout is `a`, so this
 * appends `a=<username>` and leaves any existing query intact.
 *
 * Use this on every outbound checkout link we render — credit packs, plan
 * upgrades, product pages. If a link goes to whop.com/checkout and it did not
 * come through here, the member who referred that buyer earns nothing.
 */
export function checkoutWithReferral(url: string, username: string | null | undefined): string {
  const handle = username?.trim();
  if (!handle) return url;
  try {
    const u = new URL(url);
    if (!u.searchParams.get("a")) u.searchParams.set("a", handle);
    return u.toString();
  } catch {
    // Not a parseable URL — append defensively rather than drop attribution.
    return `${url}${url.includes("?") ? "&" : "?"}a=${encodeURIComponent(handle)}`;
  }
}

/**
 * The member's share link — THE ONLY LINK THEY NEED (Dave, 2026-12-02).
 *
 * One link: our own, carrying their username as `a`. Everything else happens behind
 * it — the P&R site inserts their referral into the Whop checkout when a visitor
 * follows it, and Muse captures and saves their Whop partner links on their behalf.
 * A member never has to understand `?code=`, checkout URLs, or which programme pays.
 */
export function saleLink(
  user: { whopUsername: string | null; refCode: string | null },
  _plan?: string | null,
): string {
  const handle = user.whopUsername?.trim();
  if (handle) return `https://www.plunderandriffle.com/?a=${encodeURIComponent(handle)}`;
  return referralLink(user.refCode ?? "");
}

export async function getReferralState(userId: string) {
  const code = await ensureRefCode(userId);
  const [recruits, me] = await Promise.all([
    db.user.findMany({
      where: { referredById: userId },
      orderBy: { createdAt: "desc" },
      select: { id: true, name: true, whopUsername: true, plan: true, createdAt: true },
    }),
    db.user.findUnique({ where: { id: userId }, select: { freeGenBalance: true, whopUsername: true, refCode: true, plan: true } }),
  ]);
  return {
    code,
    link: referralLink(code),
    saleLink: saleLink({ whopUsername: me?.whopUsername ?? null, refCode: me?.refCode ?? code }, me?.plan),
    checkoutLink: checkoutWithReferral(checkoutBase(me?.plan), me?.whopUsername ?? null),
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


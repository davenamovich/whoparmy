import { db } from "@/lib/db";
import { whopListMemberships } from "@/lib/whop";
import {
  KIT_PRODUCTS, SPACE_CATALOG, giftInviteGrantsKit, membershipGrantsKit, resolveFindLeadsAccess, resolveKitAccess,
  type FindLeadsAccessState, type KitAccessState, type KitProduct,
} from "@/lib/kit-gate";
import type { User } from "@prisma/client";

/**
 * Server-side kit access for a signed-in member. Entitlement sources are
 * the ones the house already trusts:
 *   - purchase: the member's live Whop memberships carry the Space's plan
 *     (the same list + plan-keying the webhook tier resolution uses);
 *   - invited: an accepted gift invite for this Space under the member's
 *     email (the gift lane's own record).
 * A failed Whop read degrades to "no purchase entitlement" — the purchase
 * door — never to open downloads.
 */
export async function resolveKitAccessForUser(
  user: User,
  slug: string,
): Promise<{ state: KitAccessState; product: KitProduct } | null> {
  const product = KIT_PRODUCTS[slug];
  if (!product) return null;

  // Key-required Spaces (Find Leads) are unlocks, not kit doors: the dual
  // gate decides, and an invite never substitutes for the purchase + key.
  if (SPACE_CATALOG[slug]?.requiresKey) {
    const dual = await resolveFindLeadsAccessForUser(user);
    return { state: dual.state === "open" ? "purchased" : "purchase", product };
  }

  const invites = await db.giftInvite.findMany({
    where: { spaceSlug: slug },
    select: { recipientEmail: true, spaceSlug: true, status: true },
  });
  const invited = invites.some((row) => giftInviteGrantsKit(row, user.email, slug));

  let hasPlan = false;
  if (!invited && user.whopId) {
    try {
      const memberships = await whopListMemberships();
      hasPlan = memberships.some((row) => membershipGrantsKit(row, user.whopId, product));
    } catch {
      hasPlan = false;
    }
  }

  return { state: resolveKitAccess({ signedIn: true, invited, hasPlan }), product };
}

/**
 * Find Leads dual gate for a signed-in member (Dave, 2026-12-02):
 *   - purchase leg: the member's live Whop memberships carry the Find
 *     Leads plan (same list + plan-keying as the kit gate);
 *   - key leg: a P&R bridge record exists on the member's whoparmy user —
 *     a BridgeConnection (their Muse connected and the bot derived their
 *     key) or a live (non-revoked) BridgeToken they minted.
 * This is the whoparmy-side entitlement read. The Thank You Engine Space
 * itself opens its Grow side only when this read says "open" for the
 * signed-in member (GET /api/kits/find-leads/access exposes it).
 */
export async function resolveFindLeadsAccessForUser(
  user: User,
): Promise<{ state: FindLeadsAccessState; hasPlan: boolean; hasBridgeRecord: boolean }> {
  const entry = SPACE_CATALOG["find-leads"];
  const product: KitProduct = {
    slug: entry.slug, name: entry.name, whopPlanId: entry.whopPlanId,
    priceUsd: entry.priceUsd, checkoutUrl: entry.checkoutUrl,
  };

  let hasPlan = false;
  if (user.whopId) {
    try {
      const memberships = await whopListMemberships();
      hasPlan = memberships.some((row) => membershipGrantsKit(row, user.whopId, product));
    } catch {
      hasPlan = false;
    }
  }

  const [connection, liveToken] = await Promise.all([
    db.bridgeConnection.findUnique({ where: { userId: user.id }, select: { id: true } }),
    db.bridgeToken.findFirst({ where: { userId: user.id, revokedAt: null }, select: { id: true } }),
  ]);
  const hasBridgeRecord = Boolean(connection || liveToken);

  return { state: resolveFindLeadsAccess({ hasPlan, hasBridgeRecord }), hasPlan, hasBridgeRecord };
}

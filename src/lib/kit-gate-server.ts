import { db } from "@/lib/db";
import { whopListMemberships } from "@/lib/whop";
import {
  KIT_PRODUCTS, giftInviteGrantsKit, membershipGrantsKit, resolveKitAccess,
  type KitAccessState, type KitProduct,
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

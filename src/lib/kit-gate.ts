/**
 * Kit download gate (Dave, 2026-12-02): every premium Space's kit page has
 * two doors — invited (a gift entitlement on the member's record downloads
 * free) and purchase (everyone else sees the Whop purchase button).
 * Purchases bundle API credits at 50% equivalent: half the price returns
 * as credits at the standing rate 1 credit = $0.01, so credits = price × 50
 * ($20 → 1,000, $19 → 950). This settles the bundle ratio.
 *
 * The gate is the storefront + entitlement surface. The real gated goods
 * are Space access (Whop entitlement, server-side) and the credit grant
 * (engine record) — the kit files also live in public repos by Dave's
 * ruling (inert without a bridge key); this module never pretends the
 * page cryptographically locks them.
 */

export interface KitProduct {
  slug: string;
  name: string;
  /** Whop plan id — entitlement keys on the plan, because the webhook
   *  records plan ids (house rule, proven with the Spaces gateway).
   *  Null until the Space's Whop product exists — never invent one. */
  whopPlanId: string | null;
  priceUsd: number;
  checkoutUrl: string | null;
}

/** API credits bundled with a purchase: 50% of the price, at $0.01/credit. */
export function bundleCreditsForPrice(priceUsd: number): number {
  return Math.floor(priceUsd * 50);
}

/**
 * The Space catalog — the ONE data source for price / free-vs-paid /
 * key-required that kit pages (and the coming storefront) read. Dave,
 * 2026-12-02: every paid Space is $19 one-time, uniform. Free shelf:
 * Super Muse, Mission Control, Thank You Engine (Send side). Find Leads
 * (the Thank You Engine Grow side) is its own $19 item and requires a
 * P&R key / bridge record. A paid Space gets a checkoutUrl + whopPlanId
 * only when its Whop product verifiably exists.
 */
export interface SpaceCatalogEntry {
  slug: string;
  name: string;
  paid: boolean;
  priceUsd: number; // 0 when free; uniform 19 when paid (Dave, 2026-12-02)
  requiresKey: boolean; // a P&R key / bridge record is required to use it
  whopPlanId: string | null;
  checkoutUrl: string | null;
}

export const SPACE_CATALOG: Readonly<Record<string, SpaceCatalogEntry>> = {
  "super-muse": { slug: "super-muse", name: "Super Muse", paid: false, priceUsd: 0, requiresKey: false, whopPlanId: null, checkoutUrl: null },
  "mission-control-2": { slug: "mission-control-2", name: "Mission Control 2", paid: false, priceUsd: 0, requiresKey: false, whopPlanId: null, checkoutUrl: null },
  "thank-you-engine": { slug: "thank-you-engine", name: "Thank You Engine (Send)", paid: false, priceUsd: 0, requiresKey: false, whopPlanId: null, checkoutUrl: null },
  "find-leads": { slug: "find-leads", name: "Find Leads (Thank You Engine — Grow)", paid: true, priceUsd: 19, requiresKey: true, whopPlanId: null, checkoutUrl: null },
  "super-muse-studios": {
    slug: "super-muse-studios", name: "Super Muse Studios", paid: true, priceUsd: 19, requiresKey: false,
    whopPlanId: "plan_NZNN9RLN19puf", checkoutUrl: "https://whop.com/checkout/plan_NZNN9RLN19puf",
  },
};

/** Kit-gated Spaces: the paid catalog entries whose Whop product exists. */
export const KIT_PRODUCTS: Readonly<Record<string, KitProduct>> = Object.fromEntries(
  Object.values(SPACE_CATALOG)
    .filter((s) => s.paid && s.whopPlanId && s.checkoutUrl)
    .map((s) => [s.slug, { slug: s.slug, name: s.name, whopPlanId: s.whopPlanId, priceUsd: s.priceUsd, checkoutUrl: s.checkoutUrl }]),
);

/** planId → bundled credits, for the Whop webhook's purchase grant. */
export const SPACE_BUNDLE_PLANS: Readonly<Record<string, number>> = Object.fromEntries(
  Object.values(KIT_PRODUCTS).map((p) => [p.whopPlanId, bundleCreditsForPrice(p.priceUsd)]),
);

export type KitAccessState = "signed-out" | "invited" | "purchased" | "purchase";

export interface KitAccessInput {
  signedIn: boolean;
  /** The member holds this Space's Whop plan (active membership). */
  hasPlan: boolean;
  /** A gift invite for this Space was accepted under the member's email. */
  invited: boolean;
}

/** Door resolution: an entitlement of either kind opens the downloads;
 *  invited wins the label when both hold (no purchase button either way). */
export function resolveKitAccess(input: KitAccessInput): KitAccessState {
  if (!input.signedIn) return "signed-out";
  if (input.invited) return "invited";
  if (input.hasPlan) return "purchased";
  return "purchase";
}

const ENTITLED_STATUSES = new Set(["active", "trialing", "past_due", "completed", "canceling"]);

/** Does this membership row prove the member holds the kit's plan? */
export function membershipGrantsKit(
  membership: { userId: string | null; planId: string | null; status: string },
  whopUserId: string | null,
  product: KitProduct,
): boolean {
  if (!whopUserId) return false;
  return (
    membership.userId === whopUserId &&
    membership.planId === product.whopPlanId &&
    ENTITLED_STATUSES.has(membership.status)
  );
}

const INVITED_STATUSES = new Set(["accepted", "handed_over"]);

/** Does this gift invite row prove the member was invited to this Space? */
export function giftInviteGrantsKit(
  invite: { recipientEmail: string | null; spaceSlug: string | null; status: string },
  userEmail: string | null,
  slug: string,
): boolean {
  if (!userEmail || !invite.recipientEmail) return false;
  return (
    invite.recipientEmail.toLowerCase() === userEmail.toLowerCase() &&
    invite.spaceSlug === slug &&
    INVITED_STATUSES.has(invite.status)
  );
}

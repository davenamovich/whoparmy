/**
 * Kit download gate (Dave, 2026-12-02): every premium Space's kit page has
 * two doors — invited (a gift entitlement on the member's record downloads
 * free) and purchase (everyone else sees the Whop purchase button).
 * Purchases grant ACCESS ONLY — no credits are bundled with a purchase
 * (the 50%-back purchase bundle was retired by Dave, 2026-12-04).
 * Members get 100 free API credits every month, and can buy credit
 * packs or earn credits via referrals and the ladder — none of that is
 * derived from a Space's purchase price.
 *
 * The gate is the storefront + entitlement surface. The real gated good
 * is Space access (Whop entitlement, server-side) — the kit files also
 * live in public repos by Dave's ruling (inert without a bridge key);
 * this module never pretends the page cryptographically locks them.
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
  /** Storefront (/kits/) card facts — one-line pitch, Lucide icon key, and
   *  the free shelf's Get route (null when the Space travels by invite —
   *  the card explains that honestly instead of showing a dead button). */
  pitch: string;
  icon: string;
  getHref: string | null;
  detailHref: string | null;
  /** Invite-ready v2 gate (Dave, 2026-12-03): the Space's approved
   *  invite film — the Sitdown-presentation explainer with Joe's
   *  performed bridge segments (intro / TV hand-off / close) baked
   *  into the same file — hosted on this site. The /gift page takes
   *  its hero video from this URL. Absent/null = the record carries
   *  no approved film yet; the invite page is complete without one. */
  inviteVideoUrl?: string | null;
  /** The Space's webinar film, hosted on this site (Dave, 2026-12-03
   *  17:21 ET): when a record carries one, its /gift page shows a
   *  "Watch the webinar" row + a "Learn more" button below the
   *  what-you-get section. Thank You Engine only today — the
   *  Gratitude Webinar is TYE-specific; a record without one renders
   *  its invite page exactly as before. */
  webinarUrl?: string | null;
}

export const SPACE_CATALOG: Readonly<Record<string, SpaceCatalogEntry>> = {
  "super-muse": {
    slug: "super-muse", name: "Super Muse", paid: false, priceUsd: 0, requiresKey: false, whopPlanId: null, checkoutUrl: null,
    pitch: "Your own Muse, upgraded to Super Muse — the free shell every Space plugs into. Your Muse does the work; you approve.",
    icon: "sparkles", getHref: "/build", detailHref: null,
  },
  "mission-control-2": {
    slug: "mission-control-2", name: "Mission Control 2", paid: false, priceUsd: 0, requiresKey: false, whopPlanId: null, checkoutUrl: null,
    pitch: "The home-base panel inside your Muse: your agent army, approvals, production, links and unlocks — all read live from your own record.",
    icon: "layout-dashboard", getHref: "/kits/mission-control-2/", detailHref: null,
  },
  "thank-you-engine": {
    slug: "thank-you-engine", name: "Thank You Engine (Send)", paid: false, priceUsd: 0, requiresKey: false, whopPlanId: null, checkoutUrl: null,
    pitch: "Your Muse sends real thank-you cards to your own customers through your own Thanks.io account — it drafts, you approve, nothing mails without your tap. $10 tries it.",
    icon: "mail", getHref: null, detailHref: null,
    // Approved invite film (Sitdown presentation, house-free v3 —
    // Dave, 2026-12-03): explainer + Joe bridge in one file, hosted
    // in public/gift/ so www serves it from this service.
    inviteVideoUrl: "/gift/thank-you-engine-invite.mp4",
    // The Gratitude Webinar (Dave, 2026-12-03): the TYE walkthrough
    // film, hosted in public/gift/ so www serves it durably from
    // this service (never a temp-page link — those expire).
    webinarUrl: "/gift/gratitude-webinar.mp4",
  },
  "find-leads": {
    slug: "find-leads", name: "Find Leads (Thank You Engine — Grow)", paid: true, priceUsd: 19, requiresKey: true,
    whopPlanId: "plan_d3hZGpI3ypT1I", checkoutUrl: "https://whop.com/checkout/plan_d3hZGpI3ypT1I",
    pitch: "The Grow side of the Thank You Engine: your Muse finds new customers for your business and drafts the outreach — DM-only, always for your approval.",
    icon: "user-search", getHref: null, detailHref: null,
  },
  "super-muse-studios": {
    slug: "super-muse-studios", name: "Super Muse Studios", paid: true, priceUsd: 19, requiresKey: false,
    whopPlanId: "plan_NZNN9RLN19puf", checkoutUrl: "https://whop.com/checkout/plan_NZNN9RLN19puf",
    pitch: "The home of the Super Muse animated series — watch the episodes, get your first personalized commercial free, then unlock the Studio and rebuild it as your own with the included kit.",
    icon: "clapperboard", getHref: null, detailHref: "/kits/super-muse-studios/",
  },
  "seo-audit-stage": {
    slug: "seo-audit-stage", name: "SEO Audit Stage", paid: true, priceUsd: 19, requiresKey: false,
    whopPlanId: "plan_amsnK1bWhl2He", checkoutUrl: "https://whop.com/checkout/plan_amsnK1bWhl2He",
    pitch: "One input — a business name + city, or a URL — and the Stage runs a full SEO audit: findings staged, plus the fix prompt your Muse can run.",
    icon: "search", getHref: null, detailHref: null,
  },
  "google-review-engine": {
    slug: "google-review-engine", name: "Google Review Engine", paid: true, priceUsd: 19, requiresKey: false,
    whopPlanId: "plan_ZwRp4NZOe2j6n", checkoutUrl: "https://whop.com/checkout/plan_ZwRp4NZOe2j6n",
    pitch: "Turn past customers into fresh Google reviews: your Muse drafts the outreach from one real fact about each customer, and you approve every send.",
    icon: "star", getHref: null, detailHref: null,
  },
  "live-chat-pack": {
    slug: "live-chat-pack", name: "Connect Your Muse — Live Chat Pack", paid: true, priceUsd: 19, requiresKey: false,
    whopPlanId: "plan_7g59u606fcJQZ", checkoutUrl: "https://whop.com/checkout/plan_7g59u606fcJQZ",
    pitch: "Your website answers customers while you work: your Muse as live chat on your own site, answering from your real FAQs, capturing leads, booking from your calendar — widget, chatbot pack, and replication kit included.",
    icon: "messages-square", getHref: null, detailHref: null,
  },
  "git-search": {
    slug: "git-search", name: "Git Search", paid: true, priceUsd: 19, requiresKey: false,
    whopPlanId: "plan_yFPL1KLg4pfxZ", checkoutUrl: "https://whop.com/checkout/plan_yFPL1KLg4pfxZ",
    pitch: "Your Muse scouts GitHub and X for projects worth stealing ideas from: paste any repo link for a measured verdict — stars, license, a real read of the README and docs — then a stack-fit ruling, with the winning ideas banked as written standards. Ideas adopted; code never blindly installed.",
    icon: "git-fork", getHref: null, detailHref: "/kits/git-search/",
  },
  "call-desk": {
    slug: "call-desk", name: "Call Desk", paid: true, priceUsd: 19, requiresKey: true,
    whopPlanId: "plan_s0nqjk9MKAXjg", checkoutUrl: "https://whop.com/checkout/plan_s0nqjk9MKAXjg",
    pitch: "Joe, the AI caller, welcomes every fresh lead by phone — on your own Fish number, with your own keys: thanks them, confirms what they need, and asks what time suits for your callback. Your Muse maps your lead sources free, then three secure saves (Fish, LLM, your Joe on Agent37) open the dialling gate.",
    icon: "phone-call", getHref: null, detailHref: "/calldesk/",
  },
  // Space-to-git-to-whop run 2026-12-05: catalog slug "song-studio"
  // for the Space named Truth Bomb Studio (kit repo:
  // truth-bomb-studio-kit, pinned at the S2 commit). whopPlanId /
  // checkoutUrl filled from the S5 Whop read-back (product
  // prod_NOZ3a6H1AFw7m, production, 2026-12-05); the Space sits in
  // COMING_SOON_SLUGS until its kit is pinned + manifest-verified +
  // cold-build proven (clearing is a later step).
  "song-studio": {
    slug: "song-studio", name: "Song Studio", paid: true, priceUsd: 19, requiresKey: true,
    whopPlanId: "plan_lMvZtbhYyFswu", checkoutUrl: "https://whop.com/checkout/plan_lMvZtbhYyFswu",
    pitch: "Your own song studio inside Muse: give Ralph a topic, shape the lyrics together in chat, tap Generate, and hear a real song. Your first song is free on the public studio page — the Space is where your library, your styles, and your own GPU lane live.",
    icon: "music", getHref: null, detailHref: "/kits/song-studio/",
  },
};

/** Storefront display order — free shelf first, then the $19 Spaces. */
export const STOREFRONT_ORDER: readonly string[] = [
  "super-muse", "mission-control-2", "thank-you-engine",
  "super-muse-studios", "seo-audit-stage", "google-review-engine", "live-chat-pack", "git-search", "call-desk", "find-leads", "song-studio",
];

/**
 * ─── SPACES CLEARING (Dave, 2026-12-03) ─────────────────────────
 * Only a CLEARED Space — one whose kit a new member's Muse can
 * build from alone, pinned + manifest-verified + cold-build proven —
 * shows as live on the storefronts. Everything else is locked
 * "Coming Soon": the card stays visible, with no buy / Get /
 * checkout / demo action. Clearing a Space later = add its slug
 * here (and, when it is Whop-gated, set its referral threshold in
 * the same change — see REFERRAL_UNLOCK_REFERRALS below).
 *
 * Cleared at launch: Thank You Engine (kit v1.1.3, build proven),
 * Super Muse (the free shell / access layer itself), Find Leads
 * (inside the Thank You Engine kit; its dual gate below is
 * unchanged). Closing Frame + Homeowner Quotes are /spaces-page
 * cards with no catalog entry yet — they sit in COMING_SOON_SLUGS
 * so every surface resolves them the same way.
 *
 * Cleared 2026-12-04: Call Desk (kit v1.0.0 @ e293931, cold proof
 * PASSED — fresh clone, MANIFEST recomputed 31/31, fixtures all
 * passed, kit-only build clean, invention log 0; proof run in the
 * main chat with Dave present after the subagent route was blocked
 * by the execution-risk gate four times). Call Desk is key-required
 * (the member's own three saves), not Whop-gated for referrals, so
 * no gateway referral threshold attaches to its clearing.
 */
export const CLEARED_SLUGS: readonly string[] = ["thank-you-engine", "super-muse", "find-leads", "call-desk"];

export const COMING_SOON_SLUGS: readonly string[] = [
  "mission-control-2", "super-muse-studios", "seo-audit-stage", "google-review-engine",
  "live-chat-pack", "git-search", "closing-frame", "homeowner-quotes", "song-studio",
];

export function isClearedSpace(slug: string): boolean {
  return CLEARED_SLUGS.includes(slug);
}

export function isComingSoonSpace(slug: string): boolean {
  return COMING_SOON_SLUGS.includes(slug);
}

/**
 * Referral unlock (Dave, 2026-12-03): 3 verified referrals
 * permanently unlock a Space, through the Spaces gateway's referral
 * mechanism (thresholds admin-set via `set_space_referral_threshold`).
 * POLICY CONSTANT — no threshold is set by this module. When a
 * Whop-gated Space joins CLEARED_SLUGS, set its gateway threshold
 * to REFERRAL_UNLOCK_REFERRALS in the same change. Never set a
 * threshold for a Space that is not cleared.
 */
export const REFERRAL_UNLOCK_REFERRALS = 3;

/** Kit-gated Spaces: the paid catalog entries whose Whop product exists. */
export const KIT_PRODUCTS: Readonly<Record<string, KitProduct>> = Object.fromEntries(
  Object.values(SPACE_CATALOG)
    .filter((s) => s.paid && s.whopPlanId && s.checkoutUrl)
    .map((s) => [s.slug, { slug: s.slug, name: s.name, whopPlanId: s.whopPlanId, priceUsd: s.priceUsd, checkoutUrl: s.checkoutUrl }]),
);

export type KitAccessState = "signed-out" | "invited" | "purchased" | "purchase";

export interface KitAccessInput {
  signedIn: boolean;
  /** The member holds this Space's Whop plan (active membership). */
  hasPlan: boolean;
  /** A gift invite for this Space was accepted under the member's email. */
  invited: boolean;
}

/** Door resolution: an entitlement of any kind opens the downloads;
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

/**
 * Find Leads dual gate (Dave, 2026-12-02, key-first): the Grow unlock opens
 * only with BOTH the Find Leads purchase entitlement (its Whop plan on the
 * member's memberships) AND a P&R record (a bridge record — the member has
 * connected, so a BridgeConnection or a live BridgeToken exists on their
 * whoparmy user). Either one alone stays locked:
 *   - purchase without a key → "needs-key" (route them to connect first);
 *   - a key without the purchase → "needs-purchase";
 *   - neither → "needs-both".
 * Unlike the kit downloads, an invite does NOT open Find Leads — it is an
 * unlock on the member's own record, not a kit door.
 */
export type FindLeadsAccessState = "open" | "needs-key" | "needs-purchase" | "needs-both";

export interface FindLeadsAccessInput {
  /** The member holds the Find Leads Whop plan (active membership). */
  hasPlan: boolean;
  /** A P&R bridge record exists for the member (connected at least once). */
  hasBridgeRecord: boolean;
}

export function resolveFindLeadsAccess(input: FindLeadsAccessInput): FindLeadsAccessState {
  if (input.hasPlan && input.hasBridgeRecord) return "open";
  if (input.hasPlan) return "needs-key";
  if (input.hasBridgeRecord) return "needs-purchase";
  return "needs-both";
}

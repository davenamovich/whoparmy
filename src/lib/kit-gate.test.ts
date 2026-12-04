import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLEARED_SLUGS, COMING_SOON_SLUGS, KIT_PRODUCTS, MONTH_PASS_CHECKOUT_URL, MONTH_PASS_PLAN_ID, MONTH_PASS_PRODUCT_ID,
  REFERRAL_UNLOCK_REFERRALS, SPACE_BUNDLE_PLANS, SPACE_CATALOG, STOREFRONT_ORDER, bundleCreditsForPrice,
  giftInviteGrantsKit, isClearedSpace, isComingSoonSpace, membershipGrantsKit, membershipGrantsMonthPass,
  monthPassEntitlesSlug, resolveFindLeadsAccess, resolveKitAccess,
} from "./kit-gate.ts";

test("space catalog: uniform $19 paid, named free shelf, find-leads key-required", () => {
  for (const entry of Object.values(SPACE_CATALOG)) {
    if (entry.paid) assert.equal(entry.priceUsd, 19, `${entry.slug} must be $19`);
    else assert.equal(entry.priceUsd, 0, `${entry.slug} must be free`);
  }
  // Free shelf at launch is exactly these three (Dave, 2026-12-02).
  assert.deepEqual(
    Object.values(SPACE_CATALOG).filter((e) => !e.paid).map((e) => e.slug).sort(),
    ["mission-control-2", "super-muse", "thank-you-engine"],
  );
  assert.equal(SPACE_CATALOG["find-leads"].paid, true);
  assert.equal(SPACE_CATALOG["find-leads"].requiresKey, true);
});

test("catalog completeness: every paid Space carries its verified Whop plan + checkout", () => {
  // Plan ids + checkout URLs were read back from the Whop production API
  // on 2026-12-02 (products' default plans; Find Leads created that day).
  // Git Search's product + plan were created and read back 2026-12-03.
  const expected: Record<string, string> = {
    "super-muse-studios": "plan_NZNN9RLN19puf",
    "seo-audit-stage": "plan_amsnK1bWhl2He",
    "google-review-engine": "plan_ZwRp4NZOe2j6n",
    "live-chat-pack": "plan_7g59u606fcJQZ",
    "find-leads": "plan_d3hZGpI3ypT1I",
    "git-search": "plan_yFPL1KLg4pfxZ",
  };
  assert.deepEqual(
    Object.fromEntries(Object.values(SPACE_CATALOG).filter((e) => e.paid).map((e) => [e.slug, e.whopPlanId])),
    expected,
  );
  for (const entry of Object.values(SPACE_CATALOG)) {
    if (!entry.paid) continue;
    assert.ok(entry.whopPlanId, `${entry.slug} must name its plan`);
    // The checkout URL is the plan's own Whop checkout — never invented.
    assert.equal(entry.checkoutUrl, `https://whop.com/checkout/${entry.whopPlanId}`, entry.slug);
  }
  assert.deepEqual(
    Object.keys(KIT_PRODUCTS).sort(),
    ["find-leads", "git-search", "google-review-engine", "live-chat-pack", "seo-audit-stage", "super-muse-studios"],
  );
  // The storefront renders exactly the catalog, in order.
  assert.deepEqual([...STOREFRONT_ORDER].sort(), Object.keys(SPACE_CATALOG).sort());
  for (const entry of Object.values(SPACE_CATALOG)) {
    assert.ok(entry.pitch.length > 0, `${entry.slug} needs a storefront pitch`);
    if (!entry.paid && entry.slug !== "thank-you-engine") {
      assert.ok(entry.getHref, `${entry.slug} free card needs a Get route`);
    }
  }
});

test("bundle credit math: 50% equivalent at $0.01 per credit", () => {
  assert.equal(bundleCreditsForPrice(20), 1000);
  assert.equal(bundleCreditsForPrice(19), 950);
  assert.equal(bundleCreditsForPrice(0), 0);
});

test("bundle generalizes: every $19 Space plan grants 950, idempotent rails unchanged", () => {
  // SPACE_BUNDLE_PLANS is what the Whop webhook reads — every catalog
  // product's plan must be there at price × 50, and nothing else.
  assert.deepEqual(SPACE_BUNDLE_PLANS, {
    plan_NZNN9RLN19puf: 950,
    plan_amsnK1bWhl2He: 950,
    plan_ZwRp4NZOe2j6n: 950,
    plan_7g59u606fcJQZ: 950,
    plan_d3hZGpI3ypT1I: 950,
    plan_yFPL1KLg4pfxZ: 950,
  });
  assert.equal(KIT_PRODUCTS["super-muse-studios"].priceUsd, 19);
});

test("find leads dual gate: purchase AND key — either alone stays locked", () => {
  assert.equal(resolveFindLeadsAccess({ hasPlan: true, hasBridgeRecord: true }), "open");
  assert.equal(resolveFindLeadsAccess({ hasPlan: true, hasBridgeRecord: false }), "needs-key");
  assert.equal(resolveFindLeadsAccess({ hasPlan: false, hasBridgeRecord: true }), "needs-purchase");
  assert.equal(resolveFindLeadsAccess({ hasPlan: false, hasBridgeRecord: false }), "needs-both");
});

test("gate states: signed-out, purchase, purchased, invited", () => {
  assert.equal(resolveKitAccess({ signedIn: false, hasPlan: false, invited: false }), "signed-out");
  assert.equal(resolveKitAccess({ signedIn: true, hasPlan: false, invited: false }), "purchase");
  assert.equal(resolveKitAccess({ signedIn: true, hasPlan: true, invited: false }), "purchased");
  assert.equal(resolveKitAccess({ signedIn: true, hasPlan: false, invited: true }), "invited");
  // Both doors open → invited label, still no purchase button.
  assert.equal(resolveKitAccess({ signedIn: true, hasPlan: true, invited: true }), "invited");
});

test("membership grants only on the member's own active plan row", () => {
  const product = KIT_PRODUCTS["super-muse-studios"];
  const row = { userId: "user_1", planId: "plan_NZNN9RLN19puf", status: "active" };
  assert.equal(membershipGrantsKit(row, "user_1", product), true);
  assert.equal(membershipGrantsKit(row, "user_2", product), false);
  assert.equal(membershipGrantsKit({ ...row, status: "canceled" }, "user_1", product), false);
  assert.equal(membershipGrantsKit({ ...row, planId: "plan_other" }, "user_1", product), false);
  assert.equal(membershipGrantsKit(row, null, product), false);
});

test("spaces clearing: cleared list is exact, every catalog Space is cleared or coming soon", () => {
  assert.deepEqual([...CLEARED_SLUGS], ["thank-you-engine", "super-muse", "find-leads"]);
  for (const slug of Object.keys(SPACE_CATALOG)) {
    assert.ok(isClearedSpace(slug) !== isComingSoonSpace(slug), `${slug} must be exactly one of cleared / coming soon`);
  }
  // The two /spaces-page cards with no catalog entry yet are locked too.
  for (const slug of ["closing-frame", "homeowner-quotes"]) {
    assert.equal(isComingSoonSpace(slug), true, slug);
    assert.equal(isClearedSpace(slug), false, slug);
  }
  // No overlap between the two lists, ever.
  for (const slug of CLEARED_SLUGS) assert.equal(isComingSoonSpace(slug), false, slug);
});

test("referral unlock policy: 3 verified referrals, recorded as a constant only", () => {
  assert.equal(REFERRAL_UNLOCK_REFERRALS, 3);
});

test("month pass: Whop ids are the read-back production product + plan", () => {
  assert.equal(MONTH_PASS_PRODUCT_ID, "prod_ymoAUCdkxOYFO");
  assert.equal(MONTH_PASS_PLAN_ID, "plan_hpjHXFz1HSpfL");
  assert.equal(MONTH_PASS_CHECKOUT_URL, "https://whop.com/checkout/plan_hpjHXFz1HSpfL");
});

test("month pass covers cleared Spaces only — never Find Leads, never Coming Soon", () => {
  assert.equal(monthPassEntitlesSlug("thank-you-engine"), true);
  assert.equal(monthPassEntitlesSlug("super-muse"), true);
  // Find Leads is cleared but its $19 + bridge dual gate is unchanged.
  assert.equal(monthPassEntitlesSlug("find-leads"), false);
  for (const slug of COMING_SOON_SLUGS) assert.equal(monthPassEntitlesSlug(slug), false, slug);
});

test("month pass membership: own row, pass plan or product, live status only", () => {
  const byPlan = { userId: "user_1", planId: "plan_hpjHXFz1HSpfL", productId: "prod_ymoAUCdkxOYFO", status: "active" };
  assert.equal(membershipGrantsMonthPass(byPlan, "user_1"), true);
  // The membership list's product keying proves the pass on its own.
  assert.equal(membershipGrantsMonthPass({ ...byPlan, planId: "plan_other" }, "user_1"), true);
  assert.equal(membershipGrantsMonthPass({ ...byPlan, productId: "prod_other" }, "user_1"), true);
  assert.equal(membershipGrantsMonthPass({ ...byPlan, planId: "plan_other", productId: "prod_other" }, "user_1"), false);
  assert.equal(membershipGrantsMonthPass(byPlan, "user_2"), false);
  assert.equal(membershipGrantsMonthPass(byPlan, null), false);
  // Expired / canceled = the day-31 lock: no access.
  assert.equal(membershipGrantsMonthPass({ ...byPlan, status: "expired" }, "user_1"), false);
  assert.equal(membershipGrantsMonthPass({ ...byPlan, status: "canceled" }, "user_1"), false);
});

test("month pass opens the kit door for cleared Spaces only", () => {
  const base = { signedIn: true, hasPlan: false, invited: false, hasMonthPass: true };
  assert.equal(resolveKitAccess({ ...base, slug: "thank-you-engine" }), "purchased");
  assert.equal(resolveKitAccess({ ...base, slug: "super-muse" }), "purchased");
  // Never Find Leads (dual gate), never a Coming Soon Space, never slug-less.
  assert.equal(resolveKitAccess({ ...base, slug: "find-leads" }), "purchase");
  assert.equal(resolveKitAccess({ ...base, slug: "git-search" }), "purchase");
  assert.equal(resolveKitAccess({ ...base }), "purchase");
  assert.equal(resolveKitAccess({ signedIn: false, hasPlan: false, invited: false, hasMonthPass: true, slug: "thank-you-engine" }), "signed-out");
  // No pass → the old doors behave exactly as before.
  assert.equal(resolveKitAccess({ signedIn: true, hasPlan: false, invited: false, hasMonthPass: false, slug: "thank-you-engine" }), "purchase");
});

test("gift invite grants only when accepted for this member + space", () => {
  const invite = { recipientEmail: "Member@Example.com", spaceSlug: "super-muse-studios", status: "accepted" };
  assert.equal(giftInviteGrantsKit(invite, "member@example.com", "super-muse-studios"), true);
  assert.equal(giftInviteGrantsKit({ ...invite, status: "draft" }, "member@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit({ ...invite, spaceSlug: "other" }, "member@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit(invite, "other@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit(invite, null, "super-muse-studios"), false);
});

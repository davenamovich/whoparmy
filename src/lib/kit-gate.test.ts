import { test } from "node:test";
import assert from "node:assert/strict";
import {
  CLEARED_SLUGS, COMING_SOON_SLUGS, KIT_PRODUCTS,
  REFERRAL_UNLOCK_REFERRALS, SPACE_CATALOG, STOREFRONT_ORDER,
  giftInviteGrantsKit, isClearedSpace, isComingSoonSpace, membershipGrantsKit,
  resolveFindLeadsAccess, resolveKitAccess,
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
  // Call Desk's product + plan were created and read back 2026-12-04.
  // Song Studio's product + plan were created and read back 2026-12-05.
  const expected: Record<string, string> = {
    "super-muse-studios": "plan_NZNN9RLN19puf",
    "seo-audit-stage": "plan_amsnK1bWhl2He",
    "google-review-engine": "plan_ZwRp4NZOe2j6n",
    "live-chat-pack": "plan_7g59u606fcJQZ",
    "find-leads": "plan_d3hZGpI3ypT1I",
    "git-search": "plan_yFPL1KLg4pfxZ",
    "call-desk": "plan_s0nqjk9MKAXjg",
    "song-studio": "plan_lMvZtbhYyFswu",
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
    ["call-desk", "find-leads", "git-search", "google-review-engine", "live-chat-pack", "seo-audit-stage", "song-studio", "super-muse-studios"],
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

test("access only: a purchase grants no credits — the product record carries no credit field", () => {
  // Purchase-bundle credits retired (Dave, 2026-12-04): buying a Space
  // grants access only. The catalog's product record is the shape every
  // purchase surface reads — it must stay exactly the access-only field
  // set, so no price-derived credit amount can creep back in here.
  for (const product of Object.values(KIT_PRODUCTS)) {
    assert.deepEqual(
      Object.keys(product).sort(),
      ["checkoutUrl", "name", "priceUsd", "slug", "whopPlanId"],
      `${product.slug} product record must carry no credit/bundle field`,
    );
  }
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
  assert.deepEqual([...CLEARED_SLUGS], ["thank-you-engine", "super-muse", "find-leads", "call-desk"]);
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

test("gift invite grants only when accepted for this member + space", () => {
  const invite = { recipientEmail: "Member@Example.com", spaceSlug: "super-muse-studios", status: "accepted" };
  assert.equal(giftInviteGrantsKit(invite, "member@example.com", "super-muse-studios"), true);
  assert.equal(giftInviteGrantsKit({ ...invite, status: "draft" }, "member@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit({ ...invite, spaceSlug: "other" }, "member@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit(invite, "other@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit(invite, null, "super-muse-studios"), false);
});

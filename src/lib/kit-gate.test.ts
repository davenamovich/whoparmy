import { test } from "node:test";
import assert from "node:assert/strict";
import {
  KIT_PRODUCTS, SPACE_BUNDLE_PLANS, SPACE_CATALOG, bundleCreditsForPrice,
  giftInviteGrantsKit, membershipGrantsKit, resolveKitAccess,
} from "./kit-gate.ts";

test("space catalog: uniform $19 paid, named free shelf, find-leads key-required", () => {
  for (const entry of Object.values(SPACE_CATALOG)) {
    if (entry.paid) assert.equal(entry.priceUsd, 19, `${entry.slug} must be $19`);
    else assert.equal(entry.priceUsd, 0, `${entry.slug} must be free`);
  }
  assert.equal(SPACE_CATALOG["super-muse"].paid, false);
  assert.equal(SPACE_CATALOG["mission-control-2"].paid, false);
  assert.equal(SPACE_CATALOG["thank-you-engine"].paid, false);
  assert.equal(SPACE_CATALOG["find-leads"].paid, true);
  assert.equal(SPACE_CATALOG["find-leads"].requiresKey, true);
  // No invented checkout links: only Studios has a verified Whop product.
  assert.equal(SPACE_CATALOG["find-leads"].checkoutUrl, null);
  assert.deepEqual(Object.keys(KIT_PRODUCTS), ["super-muse-studios"]);
});

test("bundle credit math: 50% equivalent at $0.01 per credit", () => {
  assert.equal(bundleCreditsForPrice(20), 1000);
  assert.equal(bundleCreditsForPrice(19), 950);
  assert.equal(bundleCreditsForPrice(0), 0);
});

test("studios bundle plan is pinned at 950 credits", () => {
  assert.equal(SPACE_BUNDLE_PLANS["plan_NZNN9RLN19puf"], 950);
  assert.equal(KIT_PRODUCTS["super-muse-studios"].priceUsd, 19);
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

test("gift invite grants only when accepted for this member + space", () => {
  const invite = { recipientEmail: "Member@Example.com", spaceSlug: "super-muse-studios", status: "accepted" };
  assert.equal(giftInviteGrantsKit(invite, "member@example.com", "super-muse-studios"), true);
  assert.equal(giftInviteGrantsKit({ ...invite, status: "draft" }, "member@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit({ ...invite, spaceSlug: "other" }, "member@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit(invite, "other@example.com", "super-muse-studios"), false);
  assert.equal(giftInviteGrantsKit(invite, null, "super-muse-studios"), false);
});

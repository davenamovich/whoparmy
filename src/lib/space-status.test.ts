import { test } from "node:test";
import assert from "node:assert/strict";
import { SPACE_CATALOG } from "./kit-gate.ts";
import {
  ALL_SPACE_SLUGS, defaultSpaceStatus, isKnownSpaceSlug, isReferralThresholdEligible,
  parseSpaceStatusOverride, resolveSpaceStatus, spaceStatusKey, summarizeSpaceTraffic,
} from "./space-status.ts";

test("status key follows the AppSetting override pattern", () => {
  assert.equal(spaceStatusKey("git-search"), "space:status:git-search");
});

test("override parsing: JSON audit record, bare string, junk", () => {
  assert.deepEqual(
    parseSpaceStatusOverride(JSON.stringify({ status: "cleared", by: "dave", at: "2026-12-04T00:00:00Z" })),
    { status: "cleared", by: "dave", at: "2026-12-04T00:00:00Z" },
  );
  assert.equal(parseSpaceStatusOverride("coming-soon")?.status, "coming-soon");
  assert.equal(parseSpaceStatusOverride("nonsense"), null);
  assert.equal(parseSpaceStatusOverride(null), null);
  assert.equal(parseSpaceStatusOverride('{"status":"banana"}'), null);
});

test("defaults come from the kit-gate lists; overrides win", () => {
  assert.equal(defaultSpaceStatus("thank-you-engine"), "cleared");
  assert.equal(defaultSpaceStatus("git-search"), "coming-soon");
  assert.equal(defaultSpaceStatus("closing-frame"), "coming-soon");
  assert.equal(defaultSpaceStatus("no-such-space"), null);
  assert.deepEqual(resolveSpaceStatus("git-search", null), { status: "coming-soon", source: "default" });
  assert.deepEqual(
    resolveSpaceStatus("git-search", { status: "cleared", by: "dave", at: "" }),
    { status: "cleared", source: "override" },
  );
  assert.deepEqual(resolveSpaceStatus("no-such-space", null), { status: null, source: "none" });
});

test("every catalog slug is known, plus the two page-only cards", () => {
  for (const slug of Object.keys(SPACE_CATALOG)) assert.ok(isKnownSpaceSlug(slug), slug);
  assert.ok(isKnownSpaceSlug("closing-frame"));
  assert.ok(isKnownSpaceSlug("homeowner-quotes"));
  assert.equal(ALL_SPACE_SLUGS.length, Object.keys(SPACE_CATALOG).length + 2);
});

test("referral threshold eligibility: Whop-gated only, never Find Leads, never free", () => {
  assert.equal(isReferralThresholdEligible(SPACE_CATALOG["git-search"]), true);
  assert.equal(isReferralThresholdEligible(SPACE_CATALOG["super-muse-studios"]), true);
  assert.equal(isReferralThresholdEligible(SPACE_CATALOG["find-leads"]), false, "dual gate is never referral-eligible");
  assert.equal(isReferralThresholdEligible(SPACE_CATALOG["thank-you-engine"]), false, "free shelf");
  assert.equal(isReferralThresholdEligible(SPACE_CATALOG["super-muse"]), false, "free shell");
  assert.equal(isReferralThresholdEligible(undefined), false, "no catalog entry (closing-frame / homeowner-quotes)");
});

test("traffic rollup: longest prefix wins, storefront + referrers counted", () => {
  const summary = summarizeSpaceTraffic([
    { path: "/spaces", referrerHost: "google.com" },
    { path: "/spaces", referrerHost: null },
    { path: "/kits", referrerHost: null },
    { path: "/kits/git-search", referrerHost: "x.com" },
    { path: "/gitsearch", referrerHost: "x.com" },
    { path: "/thankyouengine", referrerHost: null },
    { path: "/build", referrerHost: null },
    { path: "/unrelated", referrerHost: "spam.example" },
  ]);
  assert.equal(summary.storefrontViews, 2);
  assert.equal(summary.kitsIndexViews, 1);
  assert.equal(summary.perSpace["git-search"], 2);
  assert.equal(summary.perSpace["thank-you-engine"], 1);
  assert.equal(summary.perSpace["super-muse"], 1);
  assert.equal(summary.perSpace["find-leads"], 0);
  assert.equal(summary.totalViews, 8);
  // spam.example only referred an unrelated page — not a storefront referrer.
  assert.deepEqual(summary.topReferrers, [
    { name: "x.com", count: 2 },
    { name: "google.com", count: 1 },
  ]);
});

test("traffic rollup: empty rows give an honest zero summary", () => {
  const summary = summarizeSpaceTraffic([]);
  assert.equal(summary.totalViews, 0);
  assert.equal(summary.storefrontViews, 0);
  assert.deepEqual(summary.topReferrers, []);
});

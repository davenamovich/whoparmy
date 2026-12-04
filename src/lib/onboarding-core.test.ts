import assert from "node:assert/strict";
import { test } from "node:test";
import {
  ONBOARDING_STEPS,
  assembleGrant,
  assembleHelp,
  findLeadsEntitlement,
  firstOpenStep,
  goalProgress,
  inviteLiveness,
  resolveVendorLink,
  unmetPrereqs,
  type OnboardingStepView,
} from "./onboarding-core.ts";

test("template: 11 steps, Day-0 first, goal steps never gate the win", () => {
  assert.equal(ONBOARDING_STEPS.length, 11);
  assert.deepEqual(
    ONBOARDING_STEPS.slice(0, 6).map((s) => s.phase),
    ["day0", "day0", "day0", "day0", "day0", "day0"],
  );
  // No goal step is a prerequisite of any Day-0 step.
  for (const step of ONBOARDING_STEPS.filter((s) => s.phase === "day0")) {
    for (const pre of step.prereqs) {
      assert.equal(ONBOARDING_STEPS.find((s) => s.key === pre)?.phase, "day0", `${step.key} gated by goal step ${pre}`);
    }
  }
  // BYOK legs hang off the first win, not off each other.
  assert.deepEqual(ONBOARDING_STEPS.find((s) => s.key === "byok_giphy")?.prereqs, ["first_batch_approved"]);
});

test("prereqs: linear Day-0 chain refuses out-of-order completion", () => {
  const done = new Set(["connected"]);
  assert.deepEqual(unmetPrereqs("attribution_readback", done), []);
  assert.deepEqual(unmetPrereqs("vendor_signup", done), ["muse_mail"]);
  assert.deepEqual(unmetPrereqs("free_gens_granted", new Set(["links_saved"])), []);
  assert.deepEqual(unmetPrereqs("free_gens_granted", new Set()), ["links_saved"]);
});

test("vendor link ladder: referrer's link wins, admin default only with no referrer, honest gap otherwise", () => {
  assert.deepEqual(
    resolveVendorLink({ hasReferrer: true, referrerSavedUrl: "https://thanks.example/ref", houseUrl: "https://thanks.example/house" }),
    { state: "resolved", signupUrl: "https://thanks.example/ref", source: "referrer" },
  );
  const gap = resolveVendorLink({ hasReferrer: true, referrerSavedUrl: null, houseUrl: "https://thanks.example/house" });
  assert.equal(gap.state, "referrer_missing");
  assert.equal("signupUrl" in gap, false, "honest gap must carry no URL to improvise with");
  assert.deepEqual(
    resolveVendorLink({ hasReferrer: false, referrerSavedUrl: null, houseUrl: "https://thanks.example/house" }),
    { state: "resolved", signupUrl: "https://thanks.example/house", source: "house" },
  );
  assert.deepEqual(resolveVendorLink({ hasReferrer: false, referrerSavedUrl: null, houseUrl: null }), { state: "no_referrer" });
});

test("find leads entitlement: neither leg alone opens the gate", () => {
  assert.equal(findLeadsEntitlement(false, false).state, "locked");
  assert.equal(findLeadsEntitlement(true, false).state, "locked");
  assert.equal(findLeadsEntitlement(false, true).state, "locked");
  assert.equal(findLeadsEntitlement(true, true).state, "open");
});

test("invite liveness: revoked / exhausted / handed_over / expired all refuse with a reason", () => {
  const now = new Date("2026-12-03T12:00:00Z");
  assert.deepEqual(inviteLiveness({ status: "accepted", expiresAt: new Date("2026-12-04T12:00:00Z") }, now), { live: true });
  for (const [status, expiresAt] of [
    ["revoked", null],
    ["exhausted", null],
    ["handed_over", null],
    ["accepted", new Date("2026-12-03T11:00:00Z")],
  ] as const) {
    const out = inviteLiveness({ status, expiresAt }, now);
    assert.equal(out.live, false, status);
    if (!out.live) assert.ok(out.reason.length > 10);
  }
});

function stepView(key: OnboardingStepView["key"], state: OnboardingStepView["state"]): OnboardingStepView {
  const def = ONBOARDING_STEPS.find((s) => s.key === key)!;
  return { key, title: def.title, phase: def.phase, state, evidence: null, blockedReason: null, completedAt: null };
}

test("grant: attribution snapshot + resolved entitlements + help pointer ride together", () => {
  const grant = assembleGrant({
    sessionId: "sess_1",
    spaceSlug: "thank-you-engine",
    spaceName: "Thank You Engine",
    destinationPath: "/thankyouengine",
    attributionOutcome: "bound",
    attributionAt: "2026-12-03T12:00:00.000Z",
    whopSurfaceState: "none",
    vendorLink: { state: "referrer_missing" },
    findLeads: findLeadsEntitlement(true, false),
    nextStep: "muse_mail",
    steps: ONBOARDING_STEPS.map((s) => ({ key: s.key, state: s.key === "connected" ? ("done" as const) : ("pending" as const) })),
  });
  assert.equal(grant.grantId, "sess_1");
  assert.equal(grant.attribution.prReferrer.bound, true);
  assert.equal(grant.attribution.prReferrer.outcome, "bound");
  assert.equal(grant.attribution.vendorLink.state, "referrer_missing");
  assert.equal("signupUrl" in grant.attribution.vendorLink, false);
  assert.equal(grant.entitlements.send, "free");
  assert.equal(grant.entitlements.findLeads.state, "locked");
  assert.equal(grant.entitlements.findLeads.purchaseLeg, true);
  assert.equal(grant.entitlements.findLeads.bridgeRecordLeg, false);
  assert.equal(grant.help.tool, "get_onboarding_help");
});

test("help: goal progress first, current step + next action computed from state, not static text", () => {
  const steps = ONBOARDING_STEPS.map((s) =>
    stepView(s.key, s.key === "connected" || s.key === "attribution_readback" ? "done" : "pending"),
  );
  const progress = goalProgress({ doneKeys: new Set(["connected", "attribution_readback"]), linksSavedAt: null, freeGensPerLinkSave: 25 });
  const help = assembleHelp({ steps, progress, sessionStatus: "active" });
  assert.equal(help.currentStep?.key, "muse_mail");
  assert.equal(help.nextAction?.who, "human");
  assert.equal(help.goalState.progress.freeGensEarned, 0);
  assert.equal(help.goalState.progress.done, false);
  assert.equal(help.doneSteps.length, 2);
  assert.equal(firstOpenStep(steps)?.key, "muse_mail");
});

test("goal progress: done only when BYOK 3/3 + links saved + free gens received", () => {
  const all = new Set(ONBOARDING_STEPS.map((s) => s.key));
  const progress = goalProgress({ doneKeys: all, linksSavedAt: "2026-12-03T12:00:00Z", freeGensPerLinkSave: 25 });
  assert.equal(progress.done, true);
  assert.equal(progress.freeGensEarned, 25);
  assert.equal(progress.byok.done, 3);
});

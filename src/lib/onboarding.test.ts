import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test, type TestContext } from "node:test";
import { PrismaClient } from "@prisma/client";

const folder = mkdtempSync(join(tmpdir(), "whop-onboarding-"));
const file = join(folder, "test.db");
process.env.DATABASE_URL = `file:${file}`;
process.env.WHOP_BRIDGE_KEY = "engine-fixture";
(globalThis as typeof globalThis & { prisma: PrismaClient }).prisma = new PrismaClient();

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) return nextResolve(new URL(`../${specifier.slice(2)}.ts`, import.meta.url).href, context);
    if (specifier.startsWith(".") && !/\.[cm]?[jt]sx?$/.test(specifier) && context.parentURL?.startsWith(new URL("../", import.meta.url).href)) return nextResolve(`${specifier}.ts`, context);
    if (specifier === "next/headers") return nextResolve("next/headers.js", context);
    return nextResolve(specifier, specifier === "server-only" ? { ...context, conditions: [...context.conditions, "react-server"] } : context);
  },
});

const { db } = await import("./db.ts");
const { BridgeError, exchangeBridgeCode, mintBridgeCode, mintBridgeToken, proxyToolCall, verifyBridgeToken } = await import("./muse-bridge.ts");
const { noteEngineLinkSave } = await import("./bridge.ts");
const {
  activateOnboardingAtExchange,
  completeOnboardingStep,
  getOnboardingHelp,
  getOnboardingState,
  prepareGiftHandoff,
  prestageOnboardingSession,
  recordFindLeadsEntitlement,
} = await import("./onboarding.ts");

/**
 * Engine/Whop fetch mock. The bot MCP answers per tool name; the key
 * endpoint hands back a fixture key; anything else (Whop API, the
 * catalog fetch) fails closed, exactly like an unconfigured house.
 */
function mockEngine(
  context: TestContext,
  opts: { offers?: unknown; unlocks?: unknown } = {},
) {
  context.mock.method(globalThis, "fetch", async (url: string, init?: { body?: string }) => {
    const u = String(url);
    if (u.endsWith("/api/bridge/whop/key")) {
      return Response.json({ ok: true, key: "engine-key", credits: 100, plan: "free" });
    }
    if (u.endsWith("/api/mcp")) {
      const body = JSON.parse(init?.body ?? "{}") as { params?: { name?: string } };
      const name = body.params?.name;
      if (name === "list_my_offers") {
        return Response.json({
          result: { content: [{ type: "text", text: JSON.stringify(opts.offers ?? { offers: [] }) }] },
        });
      }
      if (name === "check_my_unlock") {
        return Response.json({
          result: { content: [{ type: "text", text: JSON.stringify(opts.unlocks ?? {}) }] },
        });
      }
      // Any other engine tool (save_affiliate_link included): success.
      return Response.json({ result: { content: [{ type: "text", text: "{\"ok\":true}" }] } });
    }
    throw new Error(`unmocked fetch: ${u}`);
  });
}

const FULL_UNLOCKS = {
  unlocks: {
    links: { saved: true, count: 3 },
    llm: { saved: true },
    giphy: { saved: true },
    fish: { saved: false },
    herenow: { saved: false },
    renderer: { saved: true },
  },
  mp4: { creditsIfRenderedNow: 1 },
};

async function makeInvite(overrides: Record<string, unknown> = {}) {
  return db.giftInvite.create({
    data: {
      code: `gift_${Math.random().toString(36).slice(2, 10)}`,
      recipientName: "New Person",
      recipientEmail: "new@test.invalid",
      tier: "member",
      tokenCap: 0,
      keyName: "member-invite",
      accountLabel: "member",
      status: "accepted",
      spaceSlug: "thank-you-engine",
      destinationPath: "/thankyouengine",
      expiresAt: new Date(Date.now() + 60 * 60_000),
      createdById: "giver",
      ...overrides,
    },
  });
}

before(async () => {
  const sqlite = new DatabaseSync(file);
  sqlite.exec(readFileSync(new URL("../../prisma/schema.sql", import.meta.url), "utf8"));
  sqlite.close();
  await db.user.createMany({
    data: [
      { id: "giver", email: "giver@test.invalid", whopId: "user_giver", refCode: "GIVER1" },
      { id: "other", email: "other@test.invalid", whopId: "user_other", refCode: "OTHER1" },
      { id: "recipient", email: "new@test.invalid", whopId: "user_newmember" },
      { id: "recipient2", email: "two@test.invalid", whopId: "user_twomember", referredById: "other" },
      { id: "saver", email: "saver@test.invalid", whopId: "user_saver", referredById: "giver" },
    ],
  });
  // The live catalog snapshot with a thanks.io partner + the giver's
  // saved link for it — the vendor-link ladder's raw materials.
  await db.appSetting.create({
    data: {
      key: "offer-catalog:v1",
      value: JSON.stringify({
        fetchedAt: new Date().toISOString(),
        partners: [
          { key: "thanksio", name: "Thanks.io", blurb: "", example: "https://thanks.example/house", source: "mcp", missing: false, pageSlug: null },
        ],
      }),
    },
  });
  await db.engineLink.create({
    data: { userId: "giver", partner: "thanksio", url: "https://thanks.example/giver", source: "manual" },
  });
});

after(async () => {
  await db.$disconnect();
  hooks.deregister();
  rmSync(folder, { recursive: true, force: true });
});

test("pre-stage: invite creation stages a session with 11 pending steps and the expected referrer", async () => {
  const invite = await makeInvite();
  const session = await prestageOnboardingSession(invite);
  assert.equal(session.status, "staged");
  assert.equal(session.inviterId, "giver");
  assert.equal(session.userId, null);
  const steps = await db.onboardingStep.findMany({ where: { sessionId: session.id } });
  assert.equal(steps.length, 11);
  assert.ok(steps.every((s) => s.state === "pending"));
  // Idempotent: a second pre-stage returns the same session.
  const again = await prestageOnboardingSession(invite);
  assert.equal(again.id, session.id);
});

test("prepare_gift_handoff: the giver sees their saved link state; another member's invite refuses", async (context) => {
  mockEngine(context);
  const giver = await db.user.findUniqueOrThrow({ where: { id: "giver" } });
  const invite = await makeInvite();
  const out = await prepareGiftHandoff(giver, invite.code);
  assert.equal(out.ok, true);
  if (out.ok) {
    assert.equal(out.referrerLinkState, "saved");
    assert.equal(out.spaceSlug, "thank-you-engine");
  }
  const stranger = await db.user.findUniqueOrThrow({ where: { id: "other" } });
  const refused = await prepareGiftHandoff(stranger, invite.code);
  assert.equal(refused.ok, false);
});

test("F1: invite-bound exchange issues a grant — attribution claimed by the server, vendor link resolved, Find Leads legs separate", async (context) => {
  mockEngine(context);
  const invite = await makeInvite();
  await prestageOnboardingSession(invite);
  const minted = await mintBridgeCode("recipient", 100, "week", invite.id);
  const out = await exchangeBridgeCode(minted.code);
  assert.equal(out.inviteId, invite.id);
  const tokenRow = await db.bridgeToken.findFirst({ where: { userId: "recipient", inviteId: invite.id } });
  assert.ok(tokenRow, "the token carries the invite id");

  const recipient = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  const activated = await activateOnboardingAtExchange({ user: recipient, inviteId: invite.id });
  assert.ok(activated.grant, "grant must be issued");
  const grant = activated.grant!;
  // Attribution: claimed at exchange, names the giver, first-arrival.
  assert.equal(grant.attribution.prReferrer.bound, true);
  assert.equal(grant.attribution.prReferrer.outcome, "bound");
  const me = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  assert.equal(me.referredById, "giver");
  // Vendor link: the GIVER's saved link, resolved server-side.
  assert.equal(grant.attribution.vendorLink.state, "resolved");
  if (grant.attribution.vendorLink.state === "resolved") {
    assert.equal(grant.attribution.vendorLink.signupUrl, "https://thanks.example/giver");
    assert.equal(grant.attribution.vendorLink.source, "referrer");
  }
  // Entitlements: Send free; Find Leads legs read separately (no Whop
  // purchase leg in this fixture; the just-exchanged token IS the
  // bridge record leg) — locked overall, honestly.
  assert.equal(grant.entitlements.send, "free");
  assert.equal(grant.entitlements.findLeads.purchaseLeg, false);
  assert.equal(grant.entitlements.findLeads.bridgeRecordLeg, true);
  assert.equal(grant.entitlements.findLeads.state, "locked");
  assert.equal(grant.help.tool, "get_onboarding_help");

  // State re-read matches the grant; reading state flips the
  // attribution_readback step (the read IS the evidence).
  const state = await getOnboardingState(recipient);
  assert.ok(state);
  assert.equal(state!.attribution.outcome, "bound");
  assert.equal(state!.steps.find((s) => s.key === "connected")?.state, "done");
  assert.equal(state!.steps.find((s) => s.key === "attribution_readback")?.state, "done");
  assert.equal(state!.nextStep, "muse_mail");

  // A cold session recovers its whole position from help alone.
  const help = await getOnboardingHelp(recipient);
  assert.equal(help.currentStep?.key, "muse_mail");
  assert.equal(help.nextAction?.who, "human");
  assert.ok(help.doneSteps.some((s) => s.key === "connected"));
  assert.equal(help.goalState.progress.freeGensEarned, 0);
});

test("F1 negative: exchange against a revoked invite refuses with the named reason and does NOT consume the code", async () => {
  const invite = await makeInvite();
  const minted = await mintBridgeCode("recipient", 100, "week", invite.id);
  await db.giftInvite.update({ where: { id: invite.id }, data: { status: "revoked" } });
  await assert.rejects(
    exchangeBridgeCode(minted.code),
    (err: unknown) => err instanceof BridgeError && err.code === "INVITE_DEAD",
  );
  const row = await db.bridgeCode.findFirst({ where: { userId: "recipient", inviteId: invite.id, usedAt: null } });
  assert.ok(row, "the code survives a dead-invite refusal — the giver can re-issue");
});

test("F1 negative: an expired invite presented at exchange (gift code) refuses; a mismatched recipient refuses", async () => {
  const expired = await makeInvite({ expiresAt: new Date(Date.now() - 60_000) });
  const minted = await mintBridgeCode("recipient", 100);
  await assert.rejects(
    exchangeBridgeCode(minted.code, expired.code),
    (err: unknown) => err instanceof BridgeError && err.code === "INVITE_DEAD",
  );
  const alien = await makeInvite({ recipientEmail: "someone-else@test.invalid" });
  const minted2 = await mintBridgeCode("recipient", 100);
  await assert.rejects(
    exchangeBridgeCode(minted2.code, alien.code),
    (err: unknown) => err instanceof BridgeError && err.code === "INVITE_MISMATCH",
  );
});

test("F1: second attribution attempt — a prior arrival keeps the referrer; the grant reports it honestly", async (context) => {
  mockEngine(context);
  const invite = await makeInvite({ recipientEmail: "two@test.invalid" });
  const minted = await mintBridgeCode("recipient2", 100, "week", invite.id);
  await exchangeBridgeCode(minted.code);
  const recipient2 = await db.user.findUniqueOrThrow({ where: { id: "recipient2" } });
  const activated = await activateOnboardingAtExchange({ user: recipient2, inviteId: invite.id });
  assert.ok(activated.grant);
  assert.equal(activated.grant!.attribution.prReferrer.outcome, "already_bound_other");
  const me = await db.user.findUniqueOrThrow({ where: { id: "recipient2" } });
  assert.equal(me.referredById, "other", "first arrival wins — never overwritten");
});

test("steps: out-of-order and unverifiable completions refuse with the named gap; verified ones flip", async (context) => {
  const recipient = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  // vendor_signup before muse_mail → prereq refusal.
  const early = await completeOnboardingStep(recipient, "vendor_signup", { affiliateCode: "THANKS-ABC" });
  assert.equal(early.ok, false);
  if (!early.ok) assert.match(early.error, /muse_mail/);

  const mail = await completeOnboardingStep(recipient, "muse_mail", { address: "new@musemail.example" });
  assert.equal(mail.ok, true);
  const badMail = await completeOnboardingStep(recipient, "muse_mail", { address: "not-an-address" });
  assert.equal(badMail.ok, true, "an already-done step reads back done (idempotent)");

  const noCode = await completeOnboardingStep(recipient, "vendor_signup", {});
  assert.equal(noCode.ok, false);
  const signup = await completeOnboardingStep(recipient, "vendor_signup", { affiliateCode: "THANKS-ABC" });
  assert.equal(signup.ok, true);

  // own_code_saved: the server re-reads list_my_offers. First with the
  // code ABSENT → refused; then present → done.
  mockEngine(context, { offers: { offers: [{ step: "custom_other", link: "https://example.com/x" }] } });
  const absent = await completeOnboardingStep(recipient, "own_code_saved", {});
  assert.equal(absent.ok, false);
  if (!absent.ok) assert.match(absent.error, /not found in the list_my_offers read-back/);
});

test("steps: own_code_saved verifies against the engine read-back when the code is really there", async (context) => {
  mockEngine(context, { offers: { offers: [{ step: "custom_thanksio", link: "https://thanks.example/?ref=THANKS-ABC", code: "THANKS-ABC" }] } });
  const recipient = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  const saved = await completeOnboardingStep(recipient, "own_code_saved", {});
  assert.equal(saved.ok, true);

  const noTotal = await completeOnboardingStep(recipient, "first_batch_approved", {});
  assert.equal(noTotal.ok, false);
  const batch = await completeOnboardingStep(recipient, "first_batch_approved", { total: "$10.00", batchRef: "batch-1" });
  assert.equal(batch.ok, true);
});

test("goal legs: links_saved refuses before any save; the engine-save flip pays saver + referrer exactly once", async () => {
  const saver = await db.user.findUniqueOrThrow({ where: { id: "saver" } });
  // The saver needs a session for step completion; stage one directly.
  const invite = await makeInvite({ recipientEmail: "saver@test.invalid" });
  const session = await prestageOnboardingSession(invite);
  await db.onboardingSession.update({ where: { id: session.id }, data: { userId: "saver", status: "active" } });

  const before = await completeOnboardingStep(saver, "links_saved", {});
  assert.equal(before.ok, false);

  const giverBefore = await db.user.findUniqueOrThrow({ where: { id: "giver" } });
  const paid = await noteEngineLinkSave("saver");
  assert.equal(paid.firstSave, true);
  assert.equal(paid.saverPaid, true);
  assert.equal(paid.referrerPaid, true);
  const saverAfter = await db.user.findUniqueOrThrow({ where: { id: "saver" } });
  const giverAfter = await db.user.findUniqueOrThrow({ where: { id: "giver" } });
  assert.ok(saverAfter.linksSavedAt);
  assert.equal(saverAfter.freeGenBalance, 25);
  assert.equal(giverAfter.freeGenBalance, giverBefore.freeGenBalance + 25);

  // Once ever: a second save pays nobody again.
  const again = await noteEngineLinkSave("saver");
  assert.equal(again.firstSave, false);
  const giverFinal = await db.user.findUniqueOrThrow({ where: { id: "giver" } });
  assert.equal(giverFinal.freeGenBalance, giverAfter.freeGenBalance);

  const links = await completeOnboardingStep(saver, "links_saved", {});
  assert.equal(links.ok, true);
  const gens = await completeOnboardingStep(saver, "free_gens_granted", {});
  assert.equal(gens.ok, true);
  if (gens.ok) assert.equal(gens.evidence.freeGens, 25);
});

test("goal legs: a proxied save_affiliate_link flips the same anchor (the §6 fix, end to end)", async (context) => {
  mockEngine(context);
  await db.user.create({ data: { id: "saver2", email: "saver2@test.invalid", whopId: "user_saver2", referredById: "giver" } });
  const minted = await mintBridgeToken("saver2", 100);
  const session = await verifyBridgeToken(minted.token);
  assert.ok(session);
  const { reply } = await proxyToolCall(session!, "save_affiliate_link", { name: "My shop", link: "https://example.com/shop" });
  assert.notEqual(reply.result?.isError, true);
  const saver2 = await db.user.findUniqueOrThrow({ where: { id: "saver2" } });
  assert.ok(saver2.linksSavedAt, "the MCP save flipped linksSavedAt");
  assert.equal(saver2.freeGenBalance, 25);
});

test("goal legs: BYOK steps verify via check_my_unlock — missing legs refuse, full set flips goal_reached", async (context) => {
  const recipient = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  mockEngine(context, { unlocks: { unlocks: { llm: { saved: true }, giphy: { saved: false }, renderer: { saved: false } }, mp4: { creditsIfRenderedNow: 25 } } });
  const giphy = await completeOnboardingStep(recipient, "byok_giphy", {});
  assert.equal(giphy.ok, false);
  if (!giphy.ok) assert.match(giphy.error, /no Giphy key saved/);
  const agent37 = await completeOnboardingStep(recipient, "byok_agent37", {});
  assert.equal(agent37.ok, false);
});

test("goal legs: with the full BYOK set read back, steps flip and help reports the goal honestly", async (context) => {
  mockEngine(context, { unlocks: FULL_UNLOCKS });
  const recipient = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  // Recipient still needs links_saved + free_gens for goal_reached.
  await noteEngineLinkSave("recipient");
  for (const key of ["links_saved", "free_gens_granted", "byok_giphy", "byok_agent37", "byok_starimg"] as const) {
    const out = await completeOnboardingStep(recipient, key, {});
    assert.equal(out.ok, true, `${key} should complete: ${out.ok ? "" : out.error}`);
  }
  const state = await getOnboardingState(recipient);
  assert.equal(state!.status, "goal_reached");
  assert.equal(state!.goal.done, true);
  assert.equal(state!.goal.freeGensEarned, 25);
  assert.equal(state!.goal.byok.done, 3);
});

test("record_find_leads_entitlement: legs returned separately and the read-back is recorded on the session", async (context) => {
  mockEngine(context);
  const recipient = await db.user.findUniqueOrThrow({ where: { id: "recipient" } });
  const out = await recordFindLeadsEntitlement(recipient);
  assert.equal(out.purchaseLeg, false);
  assert.equal(out.bridgeRecordLeg, true, "the recipient holds a live bridge token from the F1 exchange");
  assert.equal(out.state, "locked");
  assert.equal(out.recorded, true);
  const session = await db.onboardingSession.findFirst({ where: { userId: "recipient" } });
  assert.ok(session?.findLeadsReadback?.includes('"purchaseLeg":false'));
});

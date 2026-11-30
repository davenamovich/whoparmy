import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";

const folder = mkdtempSync(join(tmpdir(), "whop-free-day-"));
const file = join(folder, "test.db");
process.env.DATABASE_URL = `file:${file}`;
process.env.HOUSE_BIND_USER_ID = "house";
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
const { HOUSE_SPACE } = await import("./application.ts");
const { claimFreeDay, getFreeDay, getHandoutAccess } = await import("./free-day-server.ts");
const { getBridgeAccountView, proxyToolCall, proxyToolsList } = await import("./muse-bridge.ts");

const beforeFlip = new Date("2026-10-31T03:59:59Z");
const afterFlip = new Date("2026-10-31T04:00:00Z");
// Amended Free Day semantics (2026-11-30 lean reset): the claim IS
// the entitlement. A KIT claim carries the kit payload in kitJson —
// built from the listing's own buildPrompt — and no MarketplaceSale
// or PaidRotatorSlot is ever written.
const kitText = "# Fixture kit";
const kitPayload = { kit: { files: [{ path: "BUILD.md", text: kitText }] }, manifest: null, skillsyncUrl: null };

before(async () => {
  const sqlite = new DatabaseSync(file);
  sqlite.exec(readFileSync(new URL("../../prisma/schema.sql", import.meta.url), "utf8"));
  sqlite.close();
  await db.user.createMany({ data: ["house", "buyer", "prior-owner", "seller"].map((id) => ({ id, email: `${id}@test.invalid` })) });
  await db.hiredAgent.createMany({ data: [
    { id: "house-agent", userId: "house", templateKey: "custom", name: "House Agent", tokenBudget: 0 },
    { id: "seller-agent", userId: "seller", templateKey: "custom", name: "Seller Agent", slug: "seller-agent", category: "MARKETING", capabilitiesJson: '["seo_gaps"]', publicProfile: true, tokenBudget: 0 },
  ] });
  await db.application.createMany({ data: [
    { id: "house-space", userId: "house", agentId: "house-agent", slug: "alpha-house", name: "Alpha House", priceCents: 2000, public: true, listingStatus: "PUBLISHED", buildPrompt: kitText },
    { id: "member-space", userId: "seller", agentId: "seller-agent", slug: "zulu-member", name: "Zulu Member", priceCents: 4000, public: true, handoutOptIn: true, listingStatus: "PUBLISHED" },
    { id: "excluded", userId: "house", agentId: "house-agent", slug: "gated", name: "Senior Move Planner", public: true },
    { id: "not-public", userId: "house", agentId: "house-agent", slug: "private-space", name: "Private Space" },
    { id: "not-opted-in", userId: "seller", agentId: "seller-agent", slug: "not-opted-in", name: "Not opted in", public: true },
    { id: "catalog-collision", userId: "seller", agentId: "seller-agent", slug: "plunder-riffle-content-engine", name: "Catalog Shadow", public: true },
  ] });
});

after(async () => {
  await db.$disconnect();
  hooks.deregister();
  rmSync(folder, { recursive: true, force: true });
});

test("ET flip rotates the featured Space from the house pick to the Handout pick", async () => {
  assert.deepEqual(await getFreeDay(beforeFlip), {
    date: "2026-10-30", slug: "alpha-house", name: "Alpha House", mode: "HOUSE",
    endsAt: afterFlip.toISOString(), spaceUrl: "/spaces/alpha-house",
  });
  const flipped = await getFreeDay(afterFlip);
  assert.equal(flipped?.date, "2026-10-31");
  assert.equal(flipped?.slug, "zulu-member");
  assert.equal(flipped?.mode, "HANDOUT");
  assert.equal(await db.freeDay.count(), 2);
});

test("two simultaneous house claims return the same permanent KIT claim, kit on the claim itself", async () => {
  const [first, second] = await Promise.all([claimFreeDay("buyer", "2026-10-30", beforeFlip), claimFreeDay("buyer", "2026-10-30", beforeFlip)]);
  assert.deepEqual(first, second);
  assert.equal(first.kind, "KIT");
  assert.equal(first.expiresAt, null);
  assert.ok(!("grantId" in first), "the claim is the grant now — no sale/slot id rides along");
  assert.deepEqual(first.kit, kitPayload);
  assert.equal(await db.freeDayClaim.count({ where: { userId: "buyer" } }), 1);
  const stored = await db.freeDayClaim.findUniqueOrThrow({ where: { id: first.id } });
  assert.deepEqual(JSON.parse(stored.kitJson!), kitPayload);
});

test("an already-owned claim is a bare CREDIT marker: no kit, no expiry, no slot", async () => {
  // The house user claiming the house Space already owns it.
  const first = await claimFreeDay("house", "2026-10-30", beforeFlip);
  assert.deepEqual(await claimFreeDay("house", "2026-10-30", beforeFlip), first);
  assert.equal(first.kind, "CREDIT");
  assert.equal(first.expiresAt, null);
  assert.ok(!("kit" in first));
  const stored = await db.freeDayClaim.findUniqueOrThrow({ where: { id: first.id } });
  assert.equal(stored.kitJson, null);
  assert.equal(await db.freeDayClaim.count({ where: { userId: "house" } }), 1);
});

test("a Whop kit owner without a local claim gets a CREDIT marker and no other record", async (context) => {
  const previousKey = process.env.WHOP_API_KEY;
  const previousCompany = process.env.WHOP_COMPANY_ID;
  process.env.WHOP_API_KEY = "fake-key";
  process.env.WHOP_COMPANY_ID = "fake-company";
  context.after(async () => {
    if (previousKey === undefined) delete process.env.WHOP_API_KEY; else process.env.WHOP_API_KEY = previousKey;
    if (previousCompany === undefined) delete process.env.WHOP_COMPANY_ID; else process.env.WHOP_COMPANY_ID = previousCompany;
    await db.application.update({ where: { id: "house-space" }, data: { whopPlanId: null } });
  });
  context.mock.method(globalThis, "fetch", async () => Response.json({ data: [{ id: "membership-fixture", status: "active", user_id: "whop-kit-owner", variant_id: "kit-plan" }], page_info: { has_next_page: false } }));
  const owner = await db.user.create({ data: { id: "whop-kit-owner", whopId: "whop-kit-owner", email: "whop-kit-owner@test.invalid" } });
  await db.application.update({ where: { id: "house-space" }, data: { whopPlanId: "kit-plan" } });
  context.mock.timers.enable({ apis: ["Date"], now: beforeFlip });
  assert.equal((await getBridgeAccountView(owner)).freeDay?.owned, true);
  const claim = await claimFreeDay(owner.id, "2026-10-30", beforeFlip);
  assert.equal(claim.kind, "CREDIT");
  assert.equal(claim.expiresAt, null);
  assert.deepEqual((await getBridgeAccountView(owner)).freeDay, {
    date: "2026-10-30", name: "Alpha House", slug: "alpha-house", ownerKind: "house", mode: "HOUSE",
    endsAt: afterFlip.toISOString(), claimed: true, owned: true,
  });
  assert.equal(await db.freeDayClaim.count({ where: { userId: "whop-kit-owner" } }), 1);
});

test("Handout is a visit only; it doesn't change price, carry the kit, or continue past ET midnight", async () => {
  const space = await db.application.findUniqueOrThrow({ where: { id: "member-space" }, include: { agent: true } });
  assert.equal((await getHandoutAccess(space, "buyer", afterFlip))?.canUse, false);
  const visit = await claimFreeDay("buyer", "2026-10-31", afterFlip);
  assert.equal(visit.kind, "VISIT");
  assert.equal(visit.expiresAt?.toISOString(), "2026-11-01T04:00:00.000Z");
  const storedVisit = await db.freeDayClaim.findUniqueOrThrow({ where: { id: visit.id } });
  assert.equal(storedVisit.kitJson, null);
  assert.equal((await getHandoutAccess(space, "buyer", afterFlip))?.canUse, true);
  const nextDay = new Date("2026-11-01T04:00:00Z");
  assert.equal(await getHandoutAccess(space, "buyer", nextDay), null);
  assert.equal((await db.application.findUniqueOrThrow({ where: { id: space.id } })).priceCents, 4000);
  // The rotation moves on: the next day features the house Space again.
  assert.equal((await claimFreeDay("buyer", "2026-11-01", nextDay)).kind, "KIT");
});

test("the built-in house catalog Space grants its public replication kit through the claim", async () => {
  await db.application.update({ where: { id: "catalog-collision" }, data: { public: false } });
  const now = new Date("2026-11-02T05:00:00Z");
  const day = await getFreeDay(now);
  assert.equal(day?.slug, "plunder-riffle-content-engine");
  const claim = await claimFreeDay("buyer", day?.date, now);
  assert.equal(claim.kind, "KIT");
  const stored = await db.freeDayClaim.findUniqueOrThrow({ where: { id: claim.id } });
  assert.ok(stored.kitJson);
  const payload = JSON.parse(stored.kitJson);
  assert.equal(payload.kit.files[0].path, "BUILD.md");
  assert.equal(payload.kit.files[0].text, HOUSE_SPACE.buildPrompt);
  assert.equal(payload.skillsyncUrl, HOUSE_SPACE.skillsyncUrl);
});

test("a first Content Engine KIT claim keeps public fulfillment when a house listing shadows the catalog", async () => {
  const now = new Date("2026-11-03T05:00:00Z");
  const listing = await db.application.update({ where: { id: "catalog-collision" }, data: {
    userId: "house", agentId: "house-agent", name: HOUSE_SPACE.name, public: true, listingStatus: "PUBLISHED",
  } });
  const day = await getFreeDay(now);
  assert.equal(day?.slug, HOUSE_SPACE.slug);
  assert.equal((await db.freeDay.findUniqueOrThrow({ where: { date: day!.date } })).spaceId, listing.id);
  const claim = await claimFreeDay("seller", day?.date, now);
  assert.equal(claim.kind, "KIT");
  const stored = await db.freeDayClaim.findUniqueOrThrow({ where: { id: claim.id } });
  assert.ok(stored.kitJson);
  const payload = JSON.parse(stored.kitJson);
  assert.deepEqual(payload.kit, { files: [{ path: "BUILD.md", text: HOUSE_SPACE.buildPrompt }] });
  assert.deepEqual(payload.manifest, HOUSE_SPACE.replicationManifest);
  assert.equal(payload.skillsyncUrl, HOUSE_SPACE.skillsyncUrl);
  assert.deepEqual(claim.kit, payload);
});

async function bridgeSession(userId: string) {
  const user = await db.user.findUniqueOrThrow({ where: { id: userId } });
  return { tokenId: "free-day-token", user, scope: "week" as const, budgetCredits: 0, spentCredits: 0, expiresAt: new Date("2026-12-01T00:00:00Z") };
}

test("the bridge lists both native Free Day tools with or without the engine tools list", async (context) => {
  const previous = process.env.WHOP_BRIDGE_KEY;
  process.env.WHOP_BRIDGE_KEY = "engine-fixture";
  context.after(() => { if (previous === undefined) delete process.env.WHOP_BRIDGE_KEY; else process.env.WHOP_BRIDGE_KEY = previous; });
  const session = await bridgeSession("buyer");
  session.user.whopId = "user_fixture123";
  let unavailable = false;
  const methods: string[] = [];
  const fetchMock = context.mock.method(globalThis, "fetch", async (url: string, request: RequestInit) => {
    if (url.endsWith("/api/bridge/whop/key")) return Response.json({ ok: true, key: "engine-key" });
    assert.ok(url.endsWith("/api/mcp"));
    methods.push(JSON.parse(String(request.body)).method);
    if (unavailable) return new Response(null, { status: 503 });
    return Response.json({ result: { tools: [{ name: "get_account" }, { name: "claim_free_day", description: "upstream duplicate" }] } });
  });
  const online = await proxyToolsList(session);
  unavailable = true;
  const fallback = await proxyToolsList(session);
  for (const list of [online, fallback]) {
    const { tools } = list as { tools: Array<{ name: string; description?: string; inputSchema?: unknown }> };
    assert.ok(tools.some(({ name }) => name === "get_account"));
    const native = tools.filter(({ name }) => name === "get_free_day" || name === "claim_free_day");
    assert.deepEqual(native.map(({ name }) => name), ["get_free_day", "claim_free_day"]);
    assert.deepEqual(native[0].inputSchema, { type: "object", properties: {}, additionalProperties: false });
    assert.ok(native[1].description?.includes("Pass the date"));
  }
  assert.deepEqual(methods, ["tools/list", "tools/list"]);
  assert.equal(fetchMock.mock.callCount(), 3);
});

function bridgePayload({ reply, charged }: Awaited<ReturnType<typeof proxyToolCall>>) {
  assert.equal(charged, 0);
  assert.ok(!reply.result?.isError, reply.result?.content?.[0]?.text);
  assert.ok(reply.result?.content?.[0]?.text);
  return JSON.parse(reply.result.content[0].text);
}

test("native bridge calls read Free Day and dispatch KIT, CREDIT and VISIT without touching the engine", async (context) => {
  const previous = process.env.WHOP_BRIDGE_KEY;
  process.env.WHOP_BRIDGE_KEY = "engine-fixture";
  context.after(() => { if (previous === undefined) delete process.env.WHOP_BRIDGE_KEY; else process.env.WHOP_BRIDGE_KEY = previous; });
  const fetchMock = context.mock.method(globalThis, "fetch", async () => { throw new Error("Unexpected network request"); });
  context.mock.timers.enable({ apis: ["Date"], now: beforeFlip });
  const newcomer = await db.user.create({ data: { email: "bridge-kit@test.invalid", whopId: "user_freeDayKit" } });
  const session = await bridgeSession(newcomer.id);
  const date = "2026-10-30";
  const preview = bridgePayload(await proxyToolCall(session, "get_free_day", {}));
  assert.deepEqual(preview.freeDay, { date, name: "Alpha House", slug: "alpha-house", mode: "HOUSE", endsAt: afterFlip.toISOString(), spaceUrl: "/spaces/alpha-house" });
  const { claim: granted } = bridgePayload(await proxyToolCall(session, "claim_free_day", { date }));
  assert.equal(granted.kind, "KIT");
  assert.equal(granted.expiresAt, null);
  assert.deepEqual(granted.kit, kitPayload);
  assert.deepEqual(bridgePayload(await proxyToolCall(session, "claim_free_day", {})).claim, granted);
  const { claim: credit } = bridgePayload(await proxyToolCall(await bridgeSession("house"), "claim_free_day", { date }));
  assert.equal(credit.kind, "CREDIT");
  assert.equal(credit.expiresAt, null);
  assert.equal((await db.freeDayClaim.findUniqueOrThrow({ where: { id: credit.id } })).kitJson, null);
  context.mock.timers.setTime(afterFlip.getTime());
  const stale = await proxyToolCall(session, "claim_free_day", { date });
  assert.equal(stale.charged, 0);
  assert.equal(stale.reply.result?.isError, true);
  assert.match(stale.reply.result?.content?.[0]?.text ?? "", /Free Day has flipped/);
  assert.equal(await db.freeDayClaim.count({ where: { userId: newcomer.id, date: "2026-10-31" } }), 0);
  const { claim: visit } = bridgePayload(await proxyToolCall(session, "claim_free_day", { date: "2026-10-31" }));
  assert.equal(visit.kind, "VISIT");
  assert.equal(visit.expiresAt, "2026-11-01T04:00:00.000Z");
  assert.equal((await db.freeDayClaim.findUniqueOrThrow({ where: { id: visit.id } })).kitJson, null);
  assert.equal(fetchMock.mock.callCount(), 0);
  context.mock.timers.setTime(beforeFlip.getTime());
  const account = await getBridgeAccountView(await db.user.findUniqueOrThrow({ where: { id: "house" } }));
  assert.deepEqual(account.freeDay, { date, name: "Alpha House", slug: "alpha-house", ownerKind: "house", mode: "HOUSE", endsAt: afterFlip.toISOString(), claimed: true, owned: true });
  context.mock.timers.setTime(Date.parse("2026-11-01T04:00:00Z"));
  assert.deepEqual((await getBridgeAccountView(newcomer)).freeDay, { date: "2026-11-01", name: "Alpha House", slug: "alpha-house", ownerKind: "house", mode: "HOUSE", endsAt: "2026-11-02T05:00:00.000Z", claimed: true, owned: true });
});

test("the bridge account shows unclaimed and claimed Handout state, and null with no rotation", async (context) => {
  context.mock.timers.enable({ apis: ["Date"], now: afterFlip });
  const user = await db.user.create({ data: { email: "bridge-handout@test.invalid" } });
  const day = { date: "2026-10-31", name: "Zulu Member", slug: "zulu-member", ownerKind: "member", mode: "HANDOUT", endsAt: "2026-11-01T04:00:00.000Z", claimed: false, owned: false };
  assert.deepEqual((await getBridgeAccountView(user)).freeDay, day);
  await claimFreeDay(user.id, day.date);
  assert.deepEqual((await getBridgeAccountView(user)).freeDay, { ...day, claimed: true });
  process.env.HOUSE_BIND_USER_ID = "nonexistent-house";
  context.after(() => { process.env.HOUSE_BIND_USER_ID = "house"; });
  await db.application.updateMany({ data: { handoutOptIn: false } });
  context.mock.timers.setTime(Date.parse("2026-11-25T17:00:00Z"));
  assert.equal((await getBridgeAccountView(user)).freeDay, null);
  assert.deepEqual(bridgePayload(await proxyToolCall(await bridgeSession(user.id), "get_free_day", {})), { freeDay: null });
});

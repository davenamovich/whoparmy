import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, mock, test } from "node:test";
import { PrismaClient } from "@prisma/client";
import type { MemberLookupResult } from "./member-lookup.ts";
import { mapMemberLookup } from "./member-lookup.ts";

const createdAt = new Date("2026-11-01T12:00:00Z");
const user = {
  id: "member-redacted",
  whopId: "user_redacted",
  whopUsername: "member",
  email: "member@example.invalid",
  name: "Sample Member",
  plan: "PRO",
  planSource: "manual",
  planUpdatedAt: null,
  createdAt,
  refCode: "fixture-referral",
  referredBy: { name: null, whopUsername: "referrer" },
  freeGenBalance: 13,
  brands: [{ name: "Sample Brand", website: "https://example.invalid" }],
  hiredAgents: [{ slug: "sample-agent", name: "Sample Agent", templateKey: "scout", status: "ACTIVE" }],
};
const links = [{ partner: "offer-step", url: "https://example.invalid/offer" }];
const bridgeView = {
  connected: true,
  botPlan: "pro" as const,
  credits: 47,
  granted: 100,
  period: "2026-11",
  byok: {
    anySaved: true,
    saved: { links: true, llm: false, giphy: false, fish: false, herenow: false, renderer: true },
    ownWorker: true,
    mp4QuoteCredits: 1,
  },
  rewards: { enabled: true, total: 500, earned: 83, steps: [] },
  error: null,
  errorCode: null,
  tokens: [{ id: "token-id", budgetCredits: 80, spentCredits: 5, expiresAt: new Date("2099-12-01T00:00:00Z"), active: true, scope: "week" as const }],
};

test("member lookup keeps the free-gen pool separate from engine credits", () => {
  const detail = mapMemberLookup(user, bridgeView, links);
  assert.equal(detail.whop.freeGenBalance, 13);
  assert.equal(detail.engine.status, "account");
  assert.equal(detail.engine.credits, 47);
});

test("member lookup preserves engine errors verbatim and does not present a balance", () => {
  const detail = mapMemberLookup(user, {
    ...bridgeView, credits: 0, error: "The engine answered HTTP 502.", errorCode: "BOT_UNREACHABLE",
  }, links);
  assert.equal(detail.engine.status, "account");
  assert.equal(detail.engine.error, "The engine answered HTTP 502.");
  assert.equal(detail.engine.errorCode, "BOT_UNREACHABLE");
  assert.equal(detail.engine.credits, null);
});

const folder = mkdtempSync(join(tmpdir(), "whop-member-lookup-"));
const file = join(folder, "test.db");
const db = new PrismaClient({ datasourceUrl: `file:${file}` });
let operator: { id: string } | null = null;
const getBridgeAccountView = mock.fn(async (_member: { id: string }) => ({
  ...bridgeView,
  apiKey: "secret-fixture",
  claimCode: "secret-fixture",
  updateToken: "secret-fixture",
  byok: { ...bridgeView.byok, saved: { ...bridgeView.byok.saved, llm: "secret-fixture" }, keys: { llm: "secret-fixture" } },
  tokens: [
    { ...bridgeView.tokens[0], token: "secret-fixture", tokenHash: "secret-fixture", value: "secret-fixture" },
    { ...bridgeView.tokens[0], active: false, scope: "clips" },
  ],
}));
const boundaries = { getSessionOperator: async () => operator, getBridgeAccountView, db };
Object.assign(globalThis, { memberLookupTestBoundaries: boundaries });
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    const boundary = { "@/lib/site-gate": "getSessionOperator", "@/lib/muse-bridge": "getBridgeAccountView", "@/lib/db": "db" }[specifier];
    if (boundary) return nextResolve(`data:text/javascript,export const ${boundary} = globalThis.memberLookupTestBoundaries.${boundary}`, context);
    if (specifier === "@/lib/member-lookup") return nextResolve(new URL("./member-lookup.ts", import.meta.url).href, context);
    if (specifier === "next/server") return nextResolve("next/server.js", context);
    return nextResolve(specifier, context);
  },
});

before(async () => {
  const sqlite = new DatabaseSync(file);
  sqlite.exec(readFileSync(new URL("../../prisma/schema.sql", import.meta.url), "utf8"));
  sqlite.close();
  await db.user.create({ data: { id: "referrer-redacted", email: "referrer@example.invalid", whopUsername: "referrer" } });
  await db.user.create({ data: {
    id: "member-redacted", whopId: "user_redacted", whopUsername: "member", email: "member@example.invalid",
    name: "Sample Member", plan: "PRO", planSource: "manual", createdAt, refCode: "fixture-referral",
    referredById: "referrer-redacted", freeGenBalance: 13,
    brands: { create: [
      { name: "Later Brand", createdAt: new Date("2026-11-02T12:00:00Z") },
      { name: "Sample Brand", website: "https://example.invalid", createdAt },
    ] },
    hiredAgents: { create: { slug: "sample-agent", name: "Sample Agent", templateKey: "scout", status: "ACTIVE", tokenBudget: 0 } },
    engineLinks: { create: { partner: "offer-step", url: "https://example.invalid/offer" } },
  } });
  await db.user.create({ data: { id: "local-redacted", email: "local@example.invalid", name: "Sample Member Local", createdAt } });
});

after(async () => {
  hooks.deregister();
  await db.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});

async function lookup(query: string) {
  const { GET } = await import("../app/api/admin/member-lookup/route.ts");
  return GET(new Request(`http://localhost/api/admin/member-lookup?q=${encodeURIComponent(query)}`));
}

test("signed-out member lookup responds with a non-cacheable 404", async () => {
  const response = await lookup("member");
  assert.equal(response.status, 404);
  assert.equal(response.headers.get("cache-control"), "no-store");
  assert.deepEqual(await response.json(), { error: "Not found" });
  assert.equal(getBridgeAccountView.mock.callCount(), 0);
});

test("an email-only account never calls the bridge", async () => {
  operator = { id: "operator-fixture" };
  getBridgeAccountView.mock.resetCalls();
  const response = await lookup("LOCAL@EXAMPLE.INVALID");
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("cache-control"), "no-store");
  const result: MemberLookupResult = await response.json();
  assert.deepEqual(result, { member: {
    whop: {
      id: "local-redacted", whopId: null, whopUsername: null, email: "local@example.invalid", name: "Sample Member Local",
      plan: "FREE", planSource: "default", planUpdatedAt: null, createdAt: "2026-11-01T12:00:00.000Z", refCode: null,
      referredBy: null, freeGenBalance: 0, brand: null, agents: [], engineLinks: [],
    },
    engine: { status: "no_whop_id" },
  } });
  assert.equal(getBridgeAccountView.mock.callCount(), 0);
  if (process.env.MEMBER_LOOKUP_PROOF) process.stdout.write(`MEMBER_LOOKUP_PROOF ${JSON.stringify(result)}\n`);
});

test("agent slug lookup returns the owner detail and redacts secrets", async () => {
  operator = { id: "operator-fixture" };
  getBridgeAccountView.mock.resetCalls();
  const response = await lookup("SAMPLE-AGENT");
  assert.equal(response.status, 200);
  const result: MemberLookupResult = await response.json();
  assert.deepEqual(result, { member: {
    whop: {
      id: "member-redacted", whopId: "user_redacted", whopUsername: "member", email: "member@example.invalid", name: "Sample Member",
      plan: "PRO", planSource: "manual", planUpdatedAt: null, createdAt: "2026-11-01T12:00:00.000Z", refCode: "fixture-referral",
      referredBy: { name: null, whopUsername: "referrer" }, freeGenBalance: 13,
      brand: { name: "Sample Brand", website: "https://example.invalid" },
      agents: [{ slug: "sample-agent", name: "Sample Agent", kind: "scout", status: "ACTIVE" }],
      engineLinks: [{ step: "offer-step", url: "https://example.invalid/offer" }],
    },
    engine: {
      status: "account", connected: true, botPlan: "pro", credits: 47, granted: 100, period: "2026-11",
      byok: { anySaved: true, saved: { links: true, llm: false, giphy: false, fish: false, herenow: false, renderer: true }, ownWorker: true, mp4QuoteCredits: 1 },
      rewards: { enabled: true, total: 500, earned: 83 },
      activeTokens: [{ scope: "week", budgetCredits: 80, spentCredits: 5, expiresAt: "2099-12-01T00:00:00.000Z" }],
      error: null, errorCode: null,
    },
  } });
  const serialized = JSON.stringify(result);
  for (const field of ["apiKey", "claimCode", "updateToken", "token", "tokenHash", "tokenValue", "value", "keys", "byokKey"]) {
    assert.equal(serialized.includes(`"${field}"`), false, field);
  }
  assert.equal(serialized.includes("secret-fixture"), false);
  assert.equal(getBridgeAccountView.mock.callCount(), 1);
  if (process.env.MEMBER_LOOKUP_PROOF) process.stdout.write(`MEMBER_LOOKUP_PROOF ${JSON.stringify(result)}\n`);
});

test("ambiguous names return summaries, but an exact id wins over a partial name", async () => {
  operator = { id: "operator-fixture" };
  await db.user.update({ where: { id: "local-redacted" }, data: { name: "Sample Member Local (member-redacted)" } });
  getBridgeAccountView.mock.resetCalls();
  assert.deepEqual(await (await lookup("sAmPlE mEm")).json(), { candidates: [
    { id: "local-redacted", name: "Sample Member Local (member-redacted)", whopUsername: null, email: "local@example.invalid", plan: "FREE", createdAt: "2026-11-01T12:00:00.000Z" },
    { id: "member-redacted", name: "Sample Member", whopUsername: "member", email: "member@example.invalid", plan: "PRO", createdAt: "2026-11-01T12:00:00.000Z" },
  ] });
  assert.equal(getBridgeAccountView.mock.callCount(), 0);
  const result: MemberLookupResult = await (await lookup("MeMbEr-ReDaCtEd")).json();
  assert.ok("member" in result);
  assert.equal(result.member.whop.id, "member-redacted");
});

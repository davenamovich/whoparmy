import assert from "node:assert/strict";
import { createHash } from "node:crypto";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";

const folder = mkdtempSync(join(tmpdir(), "whop-bridge-"));
const file = join(folder, "test.db");
process.env.DATABASE_URL = `file:${file}`;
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
const {
  BRIDGE_PERMANENT_EXPIRES_AT,
  BridgeError,
  MAX_BUDGET_CREDITS,
  exchangeBridgeCode,
  getBridgeAccountView,
  mintBridgeCode,
  mintBridgeToken,
  proxyToolCall,
  revokeBridgeToken,
  verifyBridgeToken,
} = await import("./muse-bridge.ts");

const sha256 = (s: string) => createHash("sha256").update(s).digest("hex");
const DAY_MS = 24 * 60 * 60_000;

before(async () => {
  const sqlite = new DatabaseSync(file);
  sqlite.exec(readFileSync(new URL("../../prisma/schema.sql", import.meta.url), "utf8"));
  sqlite.close();
  await db.user.createMany({
    data: [
      { id: "member", email: "member@test.invalid", whopId: "user_fixture123" },
      { id: "spender", email: "spender@test.invalid", whopId: "user_spender123" },
    ],
  });
});

after(async () => {
  await db.$disconnect();
  hooks.deregister();
  rmSync(folder, { recursive: true, force: true });
});

test("minted codes and exchanged tokens carry the permanent sentinel, never a near expiry", async () => {
  const minted = await mintBridgeCode("member", 500);
  assert.equal(minted.expiresAt.getTime(), BRIDGE_PERMANENT_EXPIRES_AT.getTime());
  const out = await exchangeBridgeCode(minted.code);
  assert.equal(out.expiresAt.getTime(), BRIDGE_PERMANENT_EXPIRES_AT.getTime());
  assert.ok(out.token.startsWith("prb_"));
});

test("a legacy code whose stored expiry is long past still exchanges (codes never die by time)", async () => {
  // A pre-permanence row: minted under the old 24-hour rule, never used.
  await db.bridgeCode.create({
    data: {
      userId: "member",
      codeHash: sha256("LEGACY-CODE-0001"),
      budgetCredits: 250,
      scope: "week",
      expiresAt: new Date(Date.now() - 30 * DAY_MS),
    },
  });
  const out = await exchangeBridgeCode("LEGACY-CODE-0001");
  assert.equal(out.budgetCredits, 250);
  assert.ok(out.token.startsWith("prb_"));
});

test("a code exchanges once and only once", async () => {
  const minted = await mintBridgeCode("member", 100);
  await exchangeBridgeCode(minted.code);
  await assert.rejects(
    exchangeBridgeCode(minted.code),
    (err: unknown) => err instanceof BridgeError && err.code === "BAD_CODE",
  );
});

test("minting a second code invalidates the first unused one", async () => {
  const first = await mintBridgeCode("member", 100);
  const second = await mintBridgeCode("member", 100);
  await assert.rejects(
    exchangeBridgeCode(first.code),
    (err: unknown) => err instanceof BridgeError && err.code === "BAD_CODE",
  );
  const out = await exchangeBridgeCode(second.code);
  assert.ok(out.token.startsWith("prb_"));
});

test("a token older than the old 7-day TTL still verifies; a revoked token refuses", async () => {
  const minted = await mintBridgeCode("member", 100);
  const out = await exchangeBridgeCode(minted.code);
  // Simulate a token issued under the old regime, past its 7 days.
  await db.bridgeToken.updateMany({
    where: { userId: "member", revokedAt: null },
    data: { expiresAt: new Date(Date.now() - 30 * DAY_MS) },
  });
  const session = await verifyBridgeToken(out.token);
  assert.ok(session, "old token must still verify — tokens never die by time");
  assert.equal(session.user.id, "member");

  assert.equal(await revokeBridgeToken(session.tokenId, "member"), true);
  assert.equal(await verifyBridgeToken(out.token), null, "revoked token must refuse");
});

test("the budget cap still refuses a generating call past budget at the proxy seam", async (context) => {
  const previous = process.env.WHOP_BRIDGE_KEY;
  process.env.WHOP_BRIDGE_KEY = "engine-fixture";
  context.after(() => {
    if (previous === undefined) delete process.env.WHOP_BRIDGE_KEY;
    else process.env.WHOP_BRIDGE_KEY = previous;
  });

  // A demo-style capped token, already spent to its cap.
  const rawToken = "prb_" + "ab".repeat(32);
  await db.bridgeToken.create({
    data: {
      userId: "spender",
      tokenHash: sha256(rawToken),
      budgetCredits: 100,
      spentCredits: 100,
      scope: "week",
      expiresAt: new Date(Date.now() - 30 * DAY_MS), // legacy expiry: must not matter either way
    },
  });
  const session = await verifyBridgeToken(rawToken);
  assert.ok(session);

  let mcpCalls = 0;
  context.mock.method(globalThis, "fetch", async (url: string) => {
    if (url.endsWith("/api/bridge/whop/key")) return Response.json({ ok: true, key: "engine-key" });
    mcpCalls += 1;
    return Response.json({ result: { content: [{ type: "text", text: "{}" }] } });
  });

  const { reply, charged } = await proxyToolCall(session, "create_demo_pack", {});
  assert.equal(charged, 0);
  assert.equal(reply.result?.isError, true);
  assert.match(reply.result?.content?.[0]?.text ?? "", /exceed the week's approved budget \(100 credits/);
  assert.equal(mcpCalls, 0, "a refused call must never reach the engine");
});

test("a directly minted token (Save-in-Muse lane) verifies with week scope, clamped budget, permanent sentinel — stored hash-only", async () => {
  const minted = await mintBridgeToken("member", 999_999);
  assert.ok(minted.token.startsWith("prb_"));
  assert.equal(minted.scope, "week");
  assert.equal(minted.budgetCredits, MAX_BUDGET_CREDITS, "budget clamps exactly like the code lane");
  assert.equal(minted.expiresAt.getTime(), BRIDGE_PERMANENT_EXPIRES_AT.getTime());

  // Hash-only storage: the row holds sha256(token) and the plaintext
  // token appears in NO stored field — so it can never be re-displayed.
  const row = await db.bridgeToken.findUnique({ where: { tokenHash: sha256(minted.token) } });
  assert.ok(row, "the token row is stored under its hash");
  assert.equal(row.userId, "member");
  assert.equal(row.scope, "week");
  assert.equal(row.budgetCredits, MAX_BUDGET_CREDITS);
  assert.ok(!JSON.stringify(row).includes(minted.token), "plaintext token must appear nowhere in the stored row");

  // The verify path the bridge MCP auth uses accepts it.
  const session = await verifyBridgeToken(minted.token);
  assert.ok(session, "a directly minted token must verify like an exchanged one");
  assert.equal(session.user.id, "member");
  assert.equal(session.scope, "week");
  assert.equal(session.budgetCredits, MAX_BUDGET_CREDITS);
});

test("minting a second Save-in-Muse token never re-shows the first, and revoke kills a directly minted token", async () => {
  const first = await mintBridgeToken("member", 100);
  const second = await mintBridgeToken("member", 100);
  assert.notEqual(second.token, first.token, "every mint is a fresh token — there is no re-display path");
  assert.ok(await verifyBridgeToken(first.token), "the first token stays live alongside the second");

  const session = await verifyBridgeToken(first.token);
  assert.ok(session);
  assert.equal(await revokeBridgeToken(session.tokenId, "member"), true);
  assert.equal(await verifyBridgeToken(first.token), null, "revoked directly minted token must refuse");
  assert.ok(await verifyBridgeToken(second.token), "revoking one token leaves the member's others live");
});

test("one tally: a BYOK reward granted during the account view lands in the snapshot too (view, snapshot and engine read agree)", async () => {
  // Stateful bot stub: one derived key whose balance the whop/key read
  // reports and the whop/grant grant moves — the same two endpoints the
  // production account view uses. The member has only the LLM unlock
  // saved, so exactly one reward slice (500 / 6 slots = 83) is pending.
  let botCredits = 100;
  const realFetch = globalThis.fetch;
  process.env.WHOP_BRIDGE_KEY = "fixture-shared-key";
  process.env.BOT_BRIDGE_BASE_URL = "https://bot.invalid";
  globalThis.fetch = (async (input: unknown, init?: { body?: string }) => {
    const url = String(input);
    const json = (body: unknown) => new Response(JSON.stringify(body), { status: 200, headers: { "Content-Type": "application/json" } });
    if (url.endsWith("/api/bridge/whop/key")) {
      return json({ ok: true, key: "fixture-derived-key", plan: "free", credits: botCredits, granted: 0, period: "2026-12" });
    }
    if (url.endsWith("/api/bridge/whop/grant")) {
      const amount = (JSON.parse(init?.body ?? "{}") as { amount?: number }).amount ?? 0;
      botCredits += amount;
      return json({ ok: true, granted: amount, credits: botCredits });
    }
    if (url.endsWith("/api/mcp")) {
      const payload = {
        unlocks: {
          links: { saved: false, count: 0 },
          llm: { saved: true },
          giphy: { saved: false },
          fish: { saved: false },
          herenow: { saved: false },
          renderer: { saved: false },
        },
        mp4: { creditsIfRenderedNow: 25, basis: "house servers" },
      };
      return json({ result: { content: [{ type: "text", text: JSON.stringify(payload) }] } });
    }
    throw new Error(`unexpected fetch in tally test: ${url}`);
  }) as typeof fetch;
  try {
    const user = await db.user.findUniqueOrThrow({ where: { id: "spender" } });
    const view = await getBridgeAccountView(user);
    assert.equal(view.credits, 183, "the view shows the post-grant engine balance (100 + the 83 LLM reward slice)");
    const snapshot = await db.bridgeConnection.findUnique({ where: { userId: "spender" } });
    assert.equal(snapshot?.credits, 183, "the stored snapshot carries the same number — key-status GET must not lag a grant behind");
    const again = await getBridgeAccountView(user);
    assert.equal(again.credits, 183, "a second view grants nothing twice and still reads the same tally");
    assert.equal(botCredits, 183, "the engine balance itself moved exactly once");
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.WHOP_BRIDGE_KEY;
    delete process.env.BOT_BRIDGE_BASE_URL;
  }
});

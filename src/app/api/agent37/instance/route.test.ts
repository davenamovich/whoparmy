import assert from "node:assert/strict";
import { registerHooks } from "node:module";
import { pathToFileURL } from "node:url";
import { test } from "node:test";

const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier.startsWith("@/")) return nextResolve(pathToFileURL(`${process.cwd()}/src/${specifier.slice(2)}.ts`).href, context);
    if ((specifier.startsWith("./") || specifier.startsWith("../")) && !/\.(ts|js|mjs|json)$/.test(specifier) && context.parentURL?.includes("/src/")) {
      return nextResolve(new URL(`${specifier}.ts`, context.parentURL).href, context);
    }
    if (specifier === "next/server") return nextResolve("next/server.js", context);
    if (specifier === "next/headers") return nextResolve("next/headers.js", context);
    if (specifier === "next/cache") return nextResolve("next/cache.js", context);
    return nextResolve(specifier, specifier === "server-only"
      ? { ...context, conditions: [...context.conditions, "react-server"] }
      : context);
  },
});
const [{ handleAgent37Get, handleAgent37Post, handleAgent37Delete }, { UnauthorizedError }, { BridgeError }] = await Promise.all([
  import("./route.ts"),
  import("@/lib/auth"),
  import("@/lib/muse-bridge"),
]).finally(() => hooks.deregister());

/**
 * The Agent37 proxy's gate + forwarding, with injected deps (no
 * session, no engine): no session is a 404 that touches nothing, the
 * derived key is what reaches the bot (never the browser), bot
 * replies — success and error alike — pass through verbatim, and the
 * BotFather token is forwarded once and echoed nowhere.
 */

const DERIVED_KEY = "DERIVEDKEY_do_not_echo_1";
const BOT_TOKEN = "123456789:AAFakeBotFatherTokenForTests";

const STATUS_BODY = JSON.stringify({
  success: true,
  enabled: true,
  platformPaid: true,
  credits: 476,
  ownKey: { saved: false },
  instance: null,
});

type Call = { key: string; method: string; body?: unknown };

function deps(overrides: Partial<Parameters<typeof handleAgent37Get>[0]> = {}, calls: Call[] = []) {
  return {
    getUser: async () => ({ id: "member-1" }) as never,
    getKey: async () => ({ key: DERIVED_KEY, plan: "pro" as const, credits: 900, granted: 0, period: "2026-11" }),
    callBot: async (key: string, method: "GET" | "POST" | "DELETE", body?: unknown) => {
      calls.push({ key, method, body });
      return { status: 200, text: STATUS_BODY };
    },
    ...overrides,
  };
}

test("GET without a session answers 404 and never touches key or bot", async () => {
  let keyCalls = 0;
  const calls: Call[] = [];
  const res = await handleAgent37Get(deps({
    getUser: async () => { throw new UnauthorizedError(); },
    getKey: async () => { keyCalls += 1; throw new Error("must not be called"); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(keyCalls, 0);
  assert.equal(calls.length, 0);
});

test("POST without a session answers 404 and the BotFather token goes nowhere", async () => {
  const calls: Call[] = [];
  const res = await handleAgent37Post({ botToken: BOT_TOKEN }, deps({
    getUser: async () => { throw new UnauthorizedError(); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(calls.length, 0);
  assert.equal((await res.text()).includes(BOT_TOKEN), false);
});

test("DELETE without a session answers 404", async () => {
  const calls: Call[] = [];
  const res = await handleAgent37Delete({ confirm: true }, deps({
    getUser: async () => { throw new UnauthorizedError(); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(calls.length, 0);
});

test("GET forwards with the member's derived key and passes the bot payload through verbatim", async () => {
  const calls: Call[] = [];
  const res = await handleAgent37Get(deps({}, calls));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].key, DERIVED_KEY);
  assert.equal(calls[0].method, "GET");
  const text = await res.text();
  assert.equal(text, STATUS_BODY, "the bot body is passed through byte for byte");
  assert.equal(text.includes(DERIVED_KEY), false, "the derived key must never reach the browser");
  const body = JSON.parse(text) as { credits: number };
  assert.equal(body.credits, 476);
});

test("POST forwards the BotFather token to the bot exactly once and echoes it nowhere", async () => {
  const calls: Call[] = [];
  const created = JSON.stringify({
    success: true,
    healthy: true,
    chargedCredits: 476,
    instance: { instanceId: "inst-1", url: "https://inst.example", status: "running", payer: "platform" },
  });
  const res = await handleAgent37Post({ botToken: BOT_TOKEN, llmProvider: "groq", llmKey: "llm-key-1" }, deps({
    callBot: async (key: string, method: "GET" | "POST" | "DELETE", body?: unknown) => {
      calls.push({ key, method, body });
      return { status: 201, text: created };
    },
  }, calls));
  assert.equal(res.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].method, "POST");
  assert.equal(calls[0].key, DERIVED_KEY);
  const sent = JSON.stringify(calls[0].body);
  assert.equal(sent.split(BOT_TOKEN).length - 1, 1, "the token is forwarded once, in the bot body only");
  const text = await res.text();
  assert.equal(text, created);
  assert.equal(text.includes(BOT_TOKEN), false, "the token must never appear in the proxy's response");
  assert.equal(text.includes(DERIVED_KEY), false, "the derived key must never appear in the proxy's response");
});

test("a bot refusal passes through verbatim — status and error text unchanged", async () => {
  const refusal = JSON.stringify({
    success: false,
    error: "You already have an instance. Delete it first to start a new one.",
    instance: { instanceId: "inst-1", url: "https://inst.example", status: "running", payer: "member" },
  });
  const res = await handleAgent37Post({ botToken: BOT_TOKEN }, deps({
    callBot: async () => ({ status: 409, text: refusal }),
  }));
  assert.equal(res.status, 409);
  assert.equal(await res.text(), refusal);
});

test("a bot 503 (self-serve switched off) passes through verbatim, not converted to an empty state", async () => {
  const off = JSON.stringify({
    success: false,
    error: "Self-serve instances are switched off right now. You can still connect your own Agent37 key to run one on your own account.",
  });
  const res = await handleAgent37Get(deps({
    callBot: async () => ({ status: 503, text: off }),
  }));
  assert.equal(res.status, 503);
  assert.equal(await res.text(), off);
});

test("DELETE forwards the confirm; a body-less delete is supplied the confirm bot-side", async () => {
  const calls: Call[] = [];
  const gone = JSON.stringify({ success: true, deleted: true });
  const d = deps({
    callBot: async (key: string, method: "GET" | "POST" | "DELETE", body?: unknown) => {
      calls.push({ key, method, body });
      return { status: 200, text: gone };
    },
  }, calls);
  const res = await handleAgent37Delete(null, d);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), gone);
  assert.deepEqual(calls[0].body, { confirm: true });

  const res2 = await handleAgent37Delete({ confirm: true }, d);
  assert.equal(res2.status, 200);
  assert.deepEqual(calls[1].body, { confirm: true });
});

test("when the bridge cannot produce a key, its honest error surfaces and the bot is never called", async () => {
  const calls: Call[] = [];
  const res = await handleAgent37Get(deps({
    getKey: async () => { throw new BridgeError(503, "NOT_CONFIGURED", "The Muse bridge is not configured on the engine side yet."); },
  }, calls));
  assert.equal(res.status, 503);
  const body = JSON.parse(await res.text()) as { error: string; code: string };
  assert.equal(body.code, "NOT_CONFIGURED");
  assert.match(body.error, /not configured on the engine side/);
  assert.equal(calls.length, 0);
});

test("an unreachable engine surfaces as 502, never as an empty instance state", async () => {
  const res = await handleAgent37Get(deps({
    callBot: async () => { throw new BridgeError(502, "BOT_UNREACHABLE", "The Plunder & Riffle engine did not answer. Nothing was charged; try again in a moment."); },
  }));
  assert.equal(res.status, 502);
  const body = JSON.parse(await res.text()) as { error: string };
  assert.match(body.error, /did not answer/);
});

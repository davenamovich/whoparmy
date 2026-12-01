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
const [{ handleRenderGet, handleRenderPost, handleRenderDelete }, { UnauthorizedError }, { BridgeError }] = await Promise.all([
  import("./route.ts"),
  import("@/lib/auth"),
  import("@/lib/muse-bridge"),
]).finally(() => hooks.deregister());

/**
 * The Agent37 render proxy's gate + forwarding, with injected deps
 * (no session, no engine): no session is a 404 that touches nothing,
 * an unknown action is a 404 before anything is touched, the derived
 * key is what reaches the bot (never the browser), each action lands
 * on its own bot path, bot replies — success and error alike — pass
 * through verbatim, and the member's Agent37 key is forwarded once
 * and echoed nowhere.
 */

const DERIVED_KEY = "DERIVEDKEY_do_not_echo_2";
const AGENT37_KEY = "sk_live_FakeAgent37KeyForTests";

const STATUS_BODY = JSON.stringify({
  success: true,
  enabled: true,
  emailSignup: false,
  step: "account",
  minTopUpUsd: 5,
  ownKey: { saved: false },
  claimUrl: null,
  balanceUsd: null,
  otherWorker: false,
  worker: null,
  routing: "none",
});

type Call = { key: string; method: string; path: string; body?: unknown };

function deps(overrides: Partial<Parameters<typeof handleRenderGet>[0]> = {}, calls: Call[] = []) {
  return {
    getUser: async () => ({ id: "member-1" }) as never,
    getKey: async () => ({ key: DERIVED_KEY, plan: "pro" as const, credits: 900, granted: 0, period: "2026-11" }),
    callBot: async (key: string, method: "GET" | "POST" | "DELETE", path: string, body?: unknown) => {
      calls.push({ key, method, path, body });
      return { status: 200, text: STATUS_BODY };
    },
    ...overrides,
  };
}

test("GET without a session answers 404 and never touches key or bot", async () => {
  let keyCalls = 0;
  const calls: Call[] = [];
  const res = await handleRenderGet(deps({
    getUser: async () => { throw new UnauthorizedError(); },
    getKey: async () => { keyCalls += 1; throw new Error("must not be called"); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(keyCalls, 0);
  assert.equal(calls.length, 0);
});

test("POST without a session answers 404 and the Agent37 key goes nowhere", async () => {
  const calls: Call[] = [];
  const res = await handleRenderPost("account", { agent37Key: AGENT37_KEY, acceptTerms: true }, deps({
    getUser: async () => { throw new UnauthorizedError(); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(calls.length, 0);
  assert.equal((await res.text()).includes(AGENT37_KEY), false);
});

test("DELETE without a session answers 404", async () => {
  const calls: Call[] = [];
  const res = await handleRenderDelete({ confirm: true }, deps({
    getUser: async () => { throw new UnauthorizedError(); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(calls.length, 0);
});

test("an unknown action answers 404 before key or bot are touched", async () => {
  let keyCalls = 0;
  const calls: Call[] = [];
  const res = await handleRenderPost("explode", {}, deps({
    getKey: async () => { keyCalls += 1; throw new Error("must not be called"); },
  }, calls));
  assert.equal(res.status, 404);
  assert.equal(keyCalls, 0);
  assert.equal(calls.length, 0);
});

test("GET forwards with the member's derived key to the render root and passes the bot payload through verbatim", async () => {
  const calls: Call[] = [];
  const res = await handleRenderGet(deps({}, calls));
  assert.equal(res.status, 200);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].key, DERIVED_KEY);
  assert.equal(calls[0].method, "GET");
  assert.equal(calls[0].path, "");
  const text = await res.text();
  assert.equal(text, STATUS_BODY, "the bot body is passed through byte for byte");
  assert.equal(text.includes(DERIVED_KEY), false, "the derived key must never reach the browser");
  const body = JSON.parse(text) as { minTopUpUsd: number };
  assert.equal(body.minTopUpUsd, 5);
});

test("each POST action lands on its own bot path with the derived key", async () => {
  const calls: Call[] = [];
  const d = deps({}, calls);
  for (const action of ["account", "top-up", "start", "test"]) {
    const res = await handleRenderPost(action, {}, d);
    assert.equal(res.status, 200);
  }
  assert.deepEqual(calls.map((c) => c.path), ["/account", "/top-up", "/start", "/test"]);
  assert.ok(calls.every((c) => c.method === "POST" && c.key === DERIVED_KEY));
});

test("POST account forwards the member's Agent37 key to the bot exactly once and echoes it nowhere", async () => {
  const calls: Call[] = [];
  const connected = JSON.stringify({ success: true, created: false, balanceUsd: 7.5 });
  const res = await handleRenderPost("account", { agent37Key: AGENT37_KEY, acceptTerms: true }, deps({
    callBot: async (key: string, method: "GET" | "POST" | "DELETE", path: string, body?: unknown) => {
      calls.push({ key, method, path, body });
      return { status: 201, text: connected };
    },
  }, calls));
  assert.equal(res.status, 201);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, "/account");
  const sent = JSON.stringify(calls[0].body);
  assert.equal(sent.split(AGENT37_KEY).length - 1, 1, "the key is forwarded once, in the bot body only");
  const text = await res.text();
  assert.equal(text, connected);
  assert.equal(text.includes(AGENT37_KEY), false, "the member's key must never appear in the proxy's response");
  assert.equal(text.includes(DERIVED_KEY), false, "the derived key must never appear in the proxy's response");
});

test("a start refusal (409 has_worker) passes through verbatim — status, code and error text unchanged", async () => {
  const refusal = JSON.stringify({
    success: false,
    code: "has_worker",
    error: "You already have a render worker saved. Starting this one replaces it.",
  });
  const res = await handleRenderPost("start", {}, deps({
    callBot: async () => ({ status: 409, text: refusal }),
  }));
  assert.equal(res.status, 409);
  assert.equal(await res.text(), refusal);
});

test("a start 402 (wallet short, with its top-up link) passes through verbatim", async () => {
  const short = JSON.stringify({
    success: false,
    code: "insufficient_balance",
    error: "Your Agent37 wallet is empty. Add $5 and try again.",
    topUpUrl: "https://agent37.example/topup/abc",
  });
  const res = await handleRenderPost("start", {}, deps({
    callBot: async () => ({ status: 402, text: short }),
  }));
  assert.equal(res.status, 402);
  assert.equal(await res.text(), short);
});

test("a bot 503 (render lane switched off) passes through verbatim, not converted to an empty state", async () => {
  const off = JSON.stringify({
    success: false,
    error: "One-click renderers are switched off right now.",
  });
  const res = await handleRenderGet(deps({
    callBot: async () => ({ status: 503, text: off }),
  }));
  assert.equal(res.status, 503);
  assert.equal(await res.text(), off);
});

test("DELETE forwards the confirm; a body-less delete is supplied the confirm bot-side", async () => {
  const calls: Call[] = [];
  const gone = JSON.stringify({ success: true, deleted: true });
  const d = deps({
    callBot: async (key: string, method: "GET" | "POST" | "DELETE", path: string, body?: unknown) => {
      calls.push({ key, method, path, body });
      return { status: 200, text: gone };
    },
  }, calls);
  const res = await handleRenderDelete(null, d);
  assert.equal(res.status, 200);
  assert.equal(await res.text(), gone);
  assert.equal(calls[0].method, "DELETE");
  assert.equal(calls[0].path, "");
  assert.deepEqual(calls[0].body, { confirm: true });

  const res2 = await handleRenderDelete({ confirm: true }, d);
  assert.equal(res2.status, 200);
  assert.deepEqual(calls[1].body, { confirm: true });
});

test("when the bridge cannot produce a key, its honest error surfaces and the bot is never called", async () => {
  const calls: Call[] = [];
  const res = await handleRenderGet(deps({
    getKey: async () => { throw new BridgeError(503, "NOT_CONFIGURED", "The Muse bridge is not configured on the engine side yet."); },
  }, calls));
  assert.equal(res.status, 503);
  const body = JSON.parse(await res.text()) as { error: string; code: string };
  assert.equal(body.code, "NOT_CONFIGURED");
  assert.match(body.error, /not configured on the engine side/);
  assert.equal(calls.length, 0);
});

test("an unreachable engine surfaces as 502, never as an empty render state", async () => {
  const res = await handleRenderPost("start", {}, deps({
    callBot: async () => { throw new BridgeError(502, "BOT_UNREACHABLE", "The Plunder & Riffle engine did not answer. Nothing was changed; try again in a moment."); },
  }));
  assert.equal(res.status, 502);
  const body = JSON.parse(await res.text()) as { error: string };
  assert.match(body.error, /did not answer/);
});

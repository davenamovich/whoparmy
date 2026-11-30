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
const [{ handleKeysGet, handleKeysPost }, { UnauthorizedError }] = await Promise.all([
  import("./route.ts"),
  import("@/lib/auth"),
]).finally(() => hooks.deregister());

/**
 * The keys route's floor + validation, with injected deps (no session,
 * no engine): validation runs before auth/engine, auth runs before the
 * engine, and no response ever carries a submitted value.
 */

const SAVED_VIEW = {
  anySaved: true,
  saved: { links: false, llm: false, giphy: true, fish: false, herenow: false, renderer: false },
  ownWorker: false,
  mp4QuoteCredits: 25,
};

function deps(overrides: Partial<Parameters<typeof handleKeysPost>[1]> = {}) {
  return {
    getUser: async () => ({ id: "member-1" }) as never,
    getState: async () => SAVED_VIEW,
    save: async () => ({ byok: SAVED_VIEW, verified: "ok" as const }),
    getSignups: async () => ({}),
    ...overrides,
  };
}

test("an empty value is refused 400 before auth or any engine call", async () => {
  let userCalls = 0;
  const res = await handleKeysPost({ provider: "giphy", value: "   " }, deps({
    getUser: async () => { userCalls += 1; throw new Error("must not be called"); },
  }));
  assert.equal(res.status, 400);
  assert.match(await res.text(), /Paste the key first/);
  assert.equal(userCalls, 0);
});

test("a renderer save without the worker address is refused 400 before the engine", async () => {
  let saveCalls = 0;
  const res = await handleKeysPost({ provider: "renderer", value: "record-token-123" }, deps({
    save: async () => { saveCalls += 1; return { byok: SAVED_VIEW, verified: "unchecked" as const }; },
  }));
  assert.equal(res.status, 400);
  assert.match(await res.text(), /worker's address too/);
  assert.equal(saveCalls, 0);
});

test("a renderer save carries address + token to the engine leg and never echoes the token", async () => {
  const secret = "TESTTOKEN_do_not_echo_789";
  const landed = { ...SAVED_VIEW, saved: { ...SAVED_VIEW.saved, renderer: true }, ownWorker: true, mp4QuoteCredits: 1 };
  let seen: { provider?: string; value?: string; baseUrl?: string } = {};
  const res = await handleKeysPost({ provider: "renderer", value: secret, baseUrl: "https://worker.example.com" }, deps({
    save: async (_user: never, provider: string, value: string, baseUrl?: string) => { seen = { provider, value, baseUrl }; return { byok: landed, verified: "unchecked" as const }; },
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(seen, { provider: "renderer", value: secret, baseUrl: "https://worker.example.com" });
  const body = JSON.parse(await res.text()) as Record<string, unknown>;
  assert.equal(body.justSaved, true);
  assert.equal(body.mp4QuoteCredits, 1);
  assert.equal(JSON.stringify(body).includes(secret), false, "the worker token must never appear in a response");
});

test("without a session the auth floor answers 401 and the engine is never called", async () => {
  let saveCalls = 0;
  const secret = "TESTVALUE_do_not_echo_123";
  const res = await handleKeysPost({ provider: "giphy", value: secret }, deps({
    getUser: async () => { throw new UnauthorizedError(); },
    save: async () => { saveCalls += 1; return { byok: SAVED_VIEW, verified: "ok" as const }; },
  }));
  assert.equal(res.status, 401);
  assert.equal(saveCalls, 0);
  assert.equal((await res.text()).includes(secret), false, "the submitted value must never appear in a response");
});

test("a landed save returns state only — provider mapped, value never echoed", async () => {
  const secret = "TESTVALUE_do_not_echo_456";
  let seen: { provider?: string; value?: string } = {};
  const res = await handleKeysPost({ provider: "giphy", value: secret }, deps({
    save: async (_user: never, provider: string, value: string) => { seen = { provider, value }; return { byok: SAVED_VIEW, verified: "ok" as const }; },
  }));
  assert.equal(res.status, 200);
  assert.deepEqual(seen, { provider: "giphy", value: secret });
  const body = JSON.parse(await res.text()) as Record<string, unknown>;
  assert.equal(body.justSaved, true);
  assert.equal(body.verified, "ok");
  assert.equal(body.mp4QuoteCredits, 25);
  assert.equal(JSON.stringify(body).includes(secret), false);
});

test("a saved-but-dead key comes back saved WITH the didn't-answer warning", async () => {
  const res = await handleKeysPost({ provider: "giphy", value: "abc123" }, deps({
    save: async () => ({ byok: SAVED_VIEW, verified: "rejected" as const }),
  }));
  assert.equal(res.status, 200);
  const body = JSON.parse(await res.text()) as Record<string, unknown>;
  assert.equal(body.justSaved, true);
  assert.equal(body.verified, "rejected");
  assert.match(String(body.warning), /didn't answer/);
});

test("a save whose read-back flag did not land is reported honestly, not as success", async () => {
  const notLanded = { ...SAVED_VIEW, saved: { ...SAVED_VIEW.saved, giphy: false } };
  const res = await handleKeysPost({ provider: "giphy", value: "abc123" }, deps({ save: async () => ({ byok: notLanded, verified: "unchecked" as const }) }));
  assert.equal(res.status, 502);
  assert.match(await res.text(), /read-back does not show it/);
});

test("GET without a session hits the auth floor (401)", async () => {
  const res = await handleKeysGet(deps({ getUser: async () => { throw new UnauthorizedError(); } }));
  assert.equal(res.status, 401);
});

test("GET with a session returns the member's saved state", async () => {
  const res = await handleKeysGet(deps());
  assert.equal(res.status, 200);
  const body = JSON.parse(await res.text()) as { saved: { giphy: boolean }; mp4QuoteCredits: number };
  assert.equal(body.saved.giphy, true);
  assert.equal(body.mp4QuoteCredits, 25);
});

test("GET carries the resolved signup links the deps supply (referrer-first resolution upstream)", async () => {
  const res = await handleKeysGet(deps({
    getSignups: async () => ({ fishaudio: { url: "https://fish.audio/?aff=REFERRER", source: "referrer" } }),
  }));
  assert.equal(res.status, 200);
  const body = JSON.parse(await res.text()) as { signups: { fishaudio?: { url: string; source: string } } };
  assert.equal(body.signups.fishaudio?.url, "https://fish.audio/?aff=REFERRER");
  assert.equal(body.signups.fishaudio?.source, "referrer");
});

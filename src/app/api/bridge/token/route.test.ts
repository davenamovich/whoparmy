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
const [{ handleTokenPost }, { UnauthorizedError }] = await Promise.all([
  import("./route.ts"),
  import("@/lib/auth"),
]).finally(() => hooks.deregister());

/**
 * The Save-in-Muse mint route, with injected deps (no session, no
 * engine): auth runs before any mint, the token is returned exactly
 * once with no-store, and a second mint is a NEW token — the first
 * token's value is never re-shown (the server stores only its hash).
 */

const PERMANENT = new Date(Date.UTC(9999, 11, 31, 23, 59, 59));

function deps(overrides: Partial<Parameters<typeof handleTokenPost>[0]> = {}) {
  let seq = 0;
  return {
    getUser: async () => ({ id: "member-1", plan: "FREE", whopId: "user_fixture123", whopUsername: null }) as never,
    getBudget: async () => 805,
    mint: async (_userId: string, budgetCredits: number, scope: "week") => {
      seq += 1;
      return { token: `prb_testtoken_${seq}`, expiresAt: PERMANENT, budgetCredits, scope };
    },
    ...overrides,
  };
}

test("an unauthenticated mint is refused 401 before any budget read or mint", async () => {
  let budgetCalls = 0;
  let mintCalls = 0;
  const res = await handleTokenPost(deps({
    getUser: async () => { throw new UnauthorizedError("no session"); },
    getBudget: async () => { budgetCalls += 1; return 0; },
    mint: async () => { mintCalls += 1; throw new Error("must not be called"); },
  }));
  assert.equal(res.status, 401);
  assert.equal(budgetCalls, 0);
  assert.equal(mintCalls, 0);
  assert.ok(!(await res.text()).includes("prb_"), "no token value in a refused response");
});

test("a signed-in mint returns the token once, no-store, with the exchange lane's terms (week scope, member-balance budget)", async () => {
  const seen: { userId?: string; budget?: number; scope?: string } = {};
  const res = await handleTokenPost(deps({
    mint: async (userId: string, budgetCredits: number, scope: "week") => {
      seen.userId = userId; seen.budget = budgetCredits; seen.scope = scope;
      return { token: "prb_testtoken_1", expiresAt: PERMANENT, budgetCredits, scope };
    },
  }));
  assert.equal(res.status, 200);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.deepEqual(seen, { userId: "member-1", budget: 805, scope: "week" });
  const body = JSON.parse(await res.text()) as Record<string, unknown>;
  assert.equal(body.token, "prb_testtoken_1");
  assert.equal(body.budgetCredits, 805);
  assert.equal(body.scope, "week");
  assert.equal(body.mcpUrl, "https://whop.plunderandriffle.com/api/bridge/mcp");
});

test("shown-once: a second mint returns a NEW token and never re-shows the first", async () => {
  const d = deps();
  const first = JSON.parse(await (await handleTokenPost(d)).text()) as Record<string, unknown>;
  const secondRes = await handleTokenPost(d);
  const secondText = await secondRes.text();
  const second = JSON.parse(secondText) as Record<string, unknown>;
  assert.equal(first.token, "prb_testtoken_1");
  assert.equal(second.token, "prb_testtoken_2");
  assert.ok(!secondText.replace(String(second.token), "").includes(String(first.token)),
    "the first token's value must not appear anywhere in a later response");
});

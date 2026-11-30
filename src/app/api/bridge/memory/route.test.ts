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
const [{ handleMemoryGet, handleMemoryPost }] = await Promise.all([
  import("./route.ts"),
]).finally(() => hooks.deregister());
type MemoryRouteDeps = import("./route.ts").MemoryRouteDeps;

const deps = (over: Partial<MemoryRouteDeps> = {}): MemoryRouteDeps => ({
  facts: async () => ({ status: "ok", facts: [{ id: "engram_1", text: "Sells candles." }] }),
  correct: async () => true,
  ...over,
});

test("GET serves the member's own scope facts", async () => {
  let person = "";
  const res = await handleMemoryGet("u-123", deps({
    facts: async (p) => {
      person = p;
      return { status: "ok", facts: [{ id: "engram_1", text: "Sells candles." }] };
    },
  }));
  assert.equal(person, "member-u-123");
  assert.equal(res.status, 200);
  assert.deepEqual(await res.json(), { status: "ok", facts: [{ id: "engram_1", text: "Sells candles." }] });
});

test("GET keeps empty and unavailable distinct", async () => {
  const empty = await handleMemoryGet("u-1", deps({ facts: async () => ({ status: "empty" }) }));
  assert.deepEqual(await empty.json(), { status: "empty", facts: [] });
  const down = await handleMemoryGet("u-1", deps({ facts: async () => ({ status: "unavailable", reason: "network" }) }));
  assert.deepEqual(await down.json(), { status: "unavailable" });
});

test("POST correct validates the id and the words, then calls through", async () => {
  const bad = await handleMemoryPost("u-1", { action: "correct", id: "not-an-id", text: "x" }, deps());
  assert.equal(bad.status, 400);
  const blank = await handleMemoryPost("u-1", { action: "correct", id: "engram_1", text: "  " }, deps());
  assert.equal(blank.status, 400);
  let call: unknown[] = [];
  const ok = await handleMemoryPost("u-1", { action: "correct", id: "engram_1", text: "Sells soy candles." }, deps({
    correct: async (...args) => {
      call = args;
      return true;
    },
  }));
  assert.equal(ok.status, 200);
  assert.deepEqual(call, ["member-u-1", "engram_1", "Sells soy candles.", "update"]);
});

test("POST forget rides the same door with the forget action; a bridge failure is a 502", async () => {
  let action = "";
  const ok = await handleMemoryPost("u-1", { action: "forget", id: "engram_1" }, deps({
    correct: async (_p, _id, _c, a) => {
      action = a;
      return true;
    },
  }));
  assert.equal(ok.status, 200);
  assert.equal(action, "forget");
  const failed = await handleMemoryPost("u-1", { action: "forget", id: "engram_1" }, deps({ correct: async () => false }));
  assert.equal(failed.status, 502);
});

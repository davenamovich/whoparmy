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
    return nextResolve(specifier, context);
  },
});
const [{ fetchBridgeMemoryGraph, MemoryGraphError }] = await Promise.all([
  import("./memory-graph-server.ts"),
]).finally(() => hooks.deregister());

const BRIDGE_PAYLOAD = {
  ok: true,
  memories: [
    { id: "engram_1", words: "Sells candles.", state: "active", alive: 0.8, kept: "2026-12-01T00:00:00Z", author: "agent" },
  ],
  connections: [],
  counts: { active: 1, dormant: 0, archived: 0 },
  total: 1,
  truncated: false,
};

test("fetchBridgeMemoryGraph asks the bridge for exactly the scope it was given", async () => {
  const prevUrl = process.env.MNEMOS_BRIDGE_URL;
  const prevToken = process.env.MNEMOS_BRIDGE_TOKEN;
  const prevFetch = globalThis.fetch;
  process.env.MNEMOS_BRIDGE_URL = "https://bridge.example";
  process.env.MNEMOS_BRIDGE_TOKEN = "house-token-for-test";
  let seenUrl = "";
  let seenAuth = "";
  globalThis.fetch = (async (url: unknown, init?: { headers?: Record<string, string> }) => {
    seenUrl = String(url);
    seenAuth = init?.headers?.Authorization ?? "";
    return new Response(JSON.stringify(BRIDGE_PAYLOAD), { status: 200 });
  }) as typeof fetch;
  try {
    const graph = await fetchBridgeMemoryGraph("member-cm123abc", "global");
    assert.equal(seenUrl, "https://bridge.example/admin/memory-graph?person=member-cm123abc&project=global");
    assert.equal(seenAuth, "Bearer house-token-for-test");
    assert.equal(graph.nodes.length, 1);
    assert.equal(graph.nodes[0]?.text, "Sells candles.");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) delete process.env.MNEMOS_BRIDGE_URL;
    else process.env.MNEMOS_BRIDGE_URL = prevUrl;
    if (prevToken === undefined) delete process.env.MNEMOS_BRIDGE_TOKEN;
    else process.env.MNEMOS_BRIDGE_TOKEN = prevToken;
  }
});

test("fetchBridgeMemoryGraph defaults to the operator house scope", async () => {
  const prevUrl = process.env.MNEMOS_BRIDGE_URL;
  const prevToken = process.env.MNEMOS_BRIDGE_TOKEN;
  const prevFetch = globalThis.fetch;
  process.env.MNEMOS_BRIDGE_URL = "https://bridge.example";
  process.env.MNEMOS_BRIDGE_TOKEN = "house-token-for-test";
  let seenUrl = "";
  globalThis.fetch = (async (url: unknown) => {
    seenUrl = String(url);
    return new Response(JSON.stringify(BRIDGE_PAYLOAD), { status: 200 });
  }) as typeof fetch;
  try {
    await fetchBridgeMemoryGraph();
    assert.equal(seenUrl, "https://bridge.example/admin/memory-graph?person=user&project=global");
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) delete process.env.MNEMOS_BRIDGE_URL;
    else process.env.MNEMOS_BRIDGE_URL = prevUrl;
    if (prevToken === undefined) delete process.env.MNEMOS_BRIDGE_TOKEN;
    else process.env.MNEMOS_BRIDGE_TOKEN = prevToken;
  }
});

test("an unconfigured bridge is a 503 MemoryGraphError, not an empty graph", async () => {
  const prevUrl = process.env.MNEMOS_BRIDGE_URL;
  const prevToken = process.env.MNEMOS_BRIDGE_TOKEN;
  delete process.env.MNEMOS_BRIDGE_URL;
  delete process.env.MNEMOS_BRIDGE_TOKEN;
  try {
    await assert.rejects(
      () => fetchBridgeMemoryGraph("member-cm123abc"),
      (err: unknown) => err instanceof MemoryGraphError && err.status === 503,
    );
  } finally {
    if (prevUrl !== undefined) process.env.MNEMOS_BRIDGE_URL = prevUrl;
    if (prevToken !== undefined) process.env.MNEMOS_BRIDGE_TOKEN = prevToken;
  }
});

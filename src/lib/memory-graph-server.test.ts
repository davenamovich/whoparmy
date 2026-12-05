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
const [{ fetchBridgeMemoryGraph, fetchBridgeMemoryHealth, searchBridgeMemory, correctBridgeMemory, MemoryGraphError }] = await Promise.all([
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

// ─── Slice 1/2 wrappers: MCP tools through lib/mnemos-bridge ────────

function rpcResponse(text: string, isError = false) {
  return new Response(
    JSON.stringify({ jsonrpc: "2.0", id: 1, result: { content: [{ type: "text", text }], isError } }),
    { status: 200, headers: { "Content-Type": "application/json" } },
  );
}

/** Run fn with the MCP bridge env pointed at a fake fetch; restores all state. */
async function withMcpBridge(
  fetchImpl: (url: unknown, init?: { body?: string; headers?: Record<string, string> }) => Promise<Response>,
  fn: () => Promise<void>,
) {
  const prevUrl = process.env.MNEMOS_BRIDGE_URL;
  const prevToken = process.env.MNEMOS_BRIDGE_TOKEN;
  const prevFetch = globalThis.fetch;
  process.env.MNEMOS_BRIDGE_URL = "https://bridge.example/mcp";
  process.env.MNEMOS_BRIDGE_TOKEN = "house-token-for-test";
  globalThis.fetch = fetchImpl as typeof fetch;
  try {
    await fn();
  } finally {
    globalThis.fetch = prevFetch;
    if (prevUrl === undefined) delete process.env.MNEMOS_BRIDGE_URL;
    else process.env.MNEMOS_BRIDGE_URL = prevUrl;
    if (prevToken === undefined) delete process.env.MNEMOS_BRIDGE_TOKEN;
    else process.env.MNEMOS_BRIDGE_TOKEN = prevToken;
  }
}

const HEALTH_CARD = [
  "Memories:      6 active, 1 dormant, 0 archived",
  "Connections:   23",
  "Semantic:      on — local model all-MiniLM-L6-v2",
  "Continuity check: carrying continuity (last capture 65 session(s) ago), 0 empty packet(s) in a row.",
].join("\n");

test("fetchBridgeMemoryHealth: mnemos_health for the scope, parsed defensively", async () => {
  let seenName = "";
  let seenPerson = "";
  await withMcpBridge(
    async (_url, init) => {
      const body = JSON.parse(init?.body ?? "{}") as { params: { name: string } };
      seenName = body.params.name;
      seenPerson = (init?.headers as unknown as Record<string, string>)?.["X-Mnemos-Person"] ?? "";
      return rpcResponse(HEALTH_CARD);
    },
    async () => {
      const health = await fetchBridgeMemoryHealth("member-cm123abc", "global");
      assert.deepEqual(health, { active: 6, fading: 1, connections: 23, semantic: true, lastCapture: "65 session(s) ago" });
    },
  );
  assert.equal(seenName, "mnemos_health");
  assert.equal(seenPerson, "member-cm123abc");
});

test("fetchBridgeMemoryHealth: a rejected bridge is null (unavailable), never invented numbers", async () => {
  await withMcpBridge(
    async () => new Response("nope", { status: 401 }),
    async () => {
      assert.equal(await fetchBridgeMemoryHealth("user", "global"), null);
    },
  );
});

test("searchBridgeMemory: recall hits parsed and ranked by meaning score; failure is null", async () => {
  const recall =
    "Durable memories:\n- [words: shop] Sells handmade candles. id=engram_B kind=semantic confidence=0.8\n- [meaning 0.55] Pricing is $19 one-time.\n  id=engram_A kind=semantic confidence=0.9";
  await withMcpBridge(
    async () => rpcResponse(recall),
    async () => {
      const hits = await searchBridgeMemory("user", "what does access cost", "global");
      assert.deepEqual(hits?.map((h) => h.id), ["engram_A", "engram_B"]);
      assert.equal(hits?.[0]?.score, 0.55);
    },
  );
  await withMcpBridge(
    async () => new Response("nope", { status: 401 }),
    async () => {
      assert.equal(await searchBridgeMemory("user", "anything", "global"), null);
    },
  );
  await withMcpBridge(
    async () => rpcResponse("No relevant continuity found."),
    async () => {
      assert.deepEqual(await searchBridgeMemory("user", "anything", "global"), []);
    },
  );
});

test("correctBridgeMemory: mnemos_correct with the graph signature; forget archives via action=forget", async () => {
  const seen: { name?: string; arguments?: Record<string, unknown> }[] = [];
  await withMcpBridge(
    async (_url, init) => {
      seen.push((JSON.parse(init?.body ?? "{}") as { params: (typeof seen)[number] }).params);
      return rpcResponse("Archived memory engram_1 and captured correction engram_2.");
    },
    async () => {
      assert.equal(await correctBridgeMemory("member-cm123abc", "engram_1", "Sells soy candles.", "update"), true);
      assert.equal(await correctBridgeMemory("member-cm123abc", "engram_1", "Forgotten.", "forget"), true);
    },
  );
  assert.equal(seen[0]?.name, "mnemos_correct");
  assert.deepEqual(seen[0]?.arguments, {
    target_id: "engram_1",
    correction: "Sells soy candles.",
    action: "update",
    signed_as: "plunderandriffle.com memory graph",
  });
  assert.equal(seen[1]?.arguments?.action, "forget");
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

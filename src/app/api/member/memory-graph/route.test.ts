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
const [{ handleMemberMemoryGraphGet, handleMemberMemoryGraphSearch, handleMemberMemoryGraphPost, memberMemoryGraphScope }, { MemoryGraphError }] = await Promise.all([
  import("./route.ts"),
  import("@/lib/memory-graph-server"),
]).finally(() => hooks.deregister());
type MemberMemoryGraphDeps = import("./route.ts").MemberMemoryGraphDeps;
type MemGraph = import("@/lib/memory-graph").MemGraph;

const emptyGraph: MemGraph = { nodes: [], edges: [], total: 0, truncated: false };
const oneGraph: MemGraph = {
  nodes: [{ id: "engram_1", text: "Sells candles.", state: "active", strength: 0.8, createdAt: null, author: "agent", source: null, project: null, updatedAt: null }],
  edges: [],
  total: 1,
  truncated: false,
};

const member = { id: "cm123abc", whopId: "user_whop1", whopUsername: "member" };

function recordingDeps(graph: MemGraph = oneGraph) {
  const calls: { person: string; project: string }[] = [];
  const deps: MemberMemoryGraphDeps = {
    fetchGraph: async (person, project) => {
      calls.push({ person, project });
      return graph;
    },
  };
  return { calls, deps };
}

test("scope resolution: a member maps to member-<whoparmy User.id>", () => {
  assert.deepEqual(memberMemoryGraphScope(member), { person: "member-cm123abc", project: "global" });
});

test("GET serves the member's OWN scope, resolved from the session user", async () => {
  const { calls, deps } = recordingDeps();
  const res = await handleMemberMemoryGraphGet(member, undefined, deps);
  assert.equal(res.status, 200);
  assert.deepEqual(calls, [{ person: "member-cm123abc", project: "global" }]);
  const body = await res.json();
  assert.deepEqual(body.scope, { person: "member-cm123abc", project: "global" });
  assert.equal(body.graph.total, 1);
  assert.equal(res.headers.get("Cache-Control"), "no-store");
});

test("cross-scope refusal: client-named scopes are ignored, never served", async () => {
  const { calls, deps } = recordingDeps();
  // A member asking — by query param — for the house scope and for
  // another member's scope still gets exactly their own scope, twice.
  for (const asked of [
    { person: "user", project: "global" },
    { person: "member-someone-else", project: "global" },
    { person: "user", project: "other-project" },
  ]) {
    const res = await handleMemberMemoryGraphGet(member, asked, deps);
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(body.scope.person, "member-cm123abc");
    assert.equal(body.scope.project, "global");
  }
  assert.deepEqual(calls, [
    { person: "member-cm123abc", project: "global" },
    { person: "member-cm123abc", project: "global" },
    { person: "member-cm123abc", project: "global" },
  ]);
});

test("two members resolve to disjoint scopes", async () => {
  const a = recordingDeps();
  const b = recordingDeps();
  await handleMemberMemoryGraphGet({ ...member, id: "aaa" }, undefined, a.deps);
  await handleMemberMemoryGraphGet({ ...member, id: "bbb" }, undefined, b.deps);
  assert.equal(a.calls[0]?.person, "member-aaa");
  assert.equal(b.calls[0]?.person, "member-bbb");
});

test("a designated operator's member view is the house scope", async () => {
  const prev = process.env.OPERATOR_WHOP_IDS;
  process.env.OPERATOR_WHOP_IDS = "user_whop1";
  try {
    assert.deepEqual(memberMemoryGraphScope(member), { person: "user", project: "global" });
    const { calls, deps } = recordingDeps();
    const res = await handleMemberMemoryGraphGet(member, { person: "member-cm123abc" }, deps);
    assert.equal(res.status, 200);
    assert.deepEqual(calls, [{ person: "user", project: "global" }]);
  } finally {
    if (prev === undefined) delete process.env.OPERATOR_WHOP_IDS;
    else process.env.OPERATOR_WHOP_IDS = prev;
  }
});

test("an empty scope is a 200 with the empty graph shape, not an error", async () => {
  const { deps } = recordingDeps(emptyGraph);
  const res = await handleMemberMemoryGraphGet(member, undefined, deps);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(body.graph, { nodes: [], edges: [], total: 0, truncated: false });
  assert.equal(body.scope.person, "member-cm123abc");
});

test("a bridge failure surfaces its status, never another scope's data", async () => {
  const deps: MemberMemoryGraphDeps = {
    fetchGraph: async () => {
      throw new MemoryGraphError("The memory bridge did not answer.", 502);
    },
  };
  const res = await handleMemberMemoryGraphGet(member, undefined, deps);
  assert.equal(res.status, 502);
  assert.deepEqual(await res.json(), { error: "The memory bridge did not answer." });
});

// ─── Slice 1/2: health, semantic search, correct/forget ─────────────

test("GET rides the scope's health along; a failed health call degrades to null, not an error", async () => {
  const health = { active: 3, fading: 1, connections: 5, semantic: true, lastCapture: "2 session(s) ago" };
  const withHealth: MemberMemoryGraphDeps = {
    fetchGraph: async () => oneGraph,
    fetchHealth: async (person) => {
      assert.equal(person, "member-cm123abc");
      return health;
    },
  };
  const res = await handleMemberMemoryGraphGet(member, undefined, withHealth);
  assert.equal(res.status, 200);
  assert.deepEqual((await res.json()).health, health);

  const failingHealth: MemberMemoryGraphDeps = {
    fetchGraph: async () => oneGraph,
    fetchHealth: async () => {
      throw new Error("bridge down");
    },
  };
  const res2 = await handleMemberMemoryGraphGet(member, undefined, failingHealth);
  assert.equal(res2.status, 200);
  assert.equal((await res2.json()).health, null);
});

test("search: runs recall in the member's OWN scope; a failed recall is degraded, not empty-by-lie", async () => {
  const seen: { person: string; query: string }[] = [];
  const deps: MemberMemoryGraphDeps = {
    fetchGraph: async () => oneGraph,
    search: async (person, query) => {
      seen.push({ person, query });
      return [{ id: "engram_1", text: "Sells candles.", score: 0.42 }];
    },
  };
  const res = await handleMemberMemoryGraphSearch(member, "candles", deps);
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.deepEqual(seen, [{ person: "member-cm123abc", query: "candles" }]);
  assert.deepEqual(body.search, { query: "candles", hits: [{ id: "engram_1", text: "Sells candles.", score: 0.42 }], degraded: false });
  assert.equal(body.scope.person, "member-cm123abc");

  const down: MemberMemoryGraphDeps = { fetchGraph: async () => oneGraph, search: async () => null };
  const res2 = await handleMemberMemoryGraphSearch(member, "candles", down);
  assert.deepEqual((await res2.json()).search, { query: "candles", hits: [], degraded: true });
});

test("POST correct: validates, then writes through mnemos_correct in the member's own scope", async () => {
  const seen: { person: string; id: string; text: string; action: string }[] = [];
  const deps: MemberMemoryGraphDeps = {
    fetchGraph: async () => oneGraph,
    correct: async (person, id, text, action) => {
      seen.push({ person, id, text, action });
      return true;
    },
  };
  const ok = await handleMemberMemoryGraphPost(member, { action: "correct", id: "engram_1", text: "Sells soy candles." }, deps);
  assert.equal(ok.status, 200);
  assert.deepEqual(seen, [{ person: "member-cm123abc", id: "engram_1", text: "Sells soy candles.", action: "update" }]);

  // Bad id, empty text, unknown action — all refused before any write.
  for (const bad of [
    { action: "correct", id: "not-an-engram", text: "x" },
    { action: "correct", id: "engram_1", text: "  " },
    { action: "delete", id: "engram_1" },
  ]) {
    const res = await handleMemberMemoryGraphPost(member, bad, deps);
    assert.equal(res.status, 400);
  }
  assert.equal(seen.length, 1);
});

test("POST forget: archives via action=forget in the member's own scope; a failed write is a 502", async () => {
  const seen: string[] = [];
  const deps: MemberMemoryGraphDeps = {
    fetchGraph: async () => oneGraph,
    correct: async (person, _id, _text, action) => {
      seen.push(`${person}:${action}`);
      return true;
    },
  };
  const ok = await handleMemberMemoryGraphPost(member, { action: "forget", id: "engram_1" }, deps);
  assert.equal(ok.status, 200);
  assert.deepEqual(seen, ["member-cm123abc:forget"]);

  const failing: MemberMemoryGraphDeps = { fetchGraph: async () => oneGraph, correct: async () => false };
  const res = await handleMemberMemoryGraphPost(member, { action: "forget", id: "engram_1" }, failing);
  assert.equal(res.status, 502);
});

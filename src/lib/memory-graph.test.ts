import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeBridgeGraph,
  buildMemoryGraphExport,
  exportFileName,
  edgeKind,
} from "./memory-graph.ts";

/**
 * The bridge payload shape is the one GET /admin/memory-graph returns
 * (verified live 2026-12-03 against the production bridge store:
 * 5 active memories, 20 co_activated connections). These fixtures
 * mirror that shape with synthetic words.
 */
const PAYLOAD = {
  ok: true,
  person: "user",
  project: "global",
  memories: [
    { id: "engram_A", words: "The bridge went live", kept: "2026-11-18T00:00:00Z", state: "active", alive: 0.8, author: "agent" },
    { id: "engram_B", words: "A decision was made", kept: "2026-11-24T00:00:00Z", state: "active", alive: 0.62, author: "agent" },
    { id: "engram_C", words: "An old fading note", kept: "2026-11-20T00:00:00Z", state: "dormant", alive: 0.04, author: "person" },
  ],
  connections: [
    { source: "engram_A", target: "engram_B", relation: "co_activated", strength: 0.5 },
    { source: "engram_B", target: "engram_A", relation: "co_activated", strength: 0.7 },
    { source: "engram_B", target: "engram_C", relation: "supports", strength: 0.9 },
    { source: "engram_A", target: "engram_GONE", relation: "co_activated", strength: 0.5 },
    { source: "engram_A", target: "engram_A", relation: "co_activated", strength: 0.5 },
  ],
  counts: { active: 2, dormant: 1, archived: 4 },
  total: 3,
  truncated: false,
};

test("normalize: nodes carry id/text/state/strength/createdAt/author", () => {
  const g = normalizeBridgeGraph(PAYLOAD);
  assert.equal(g.nodes.length, 3);
  const a = g.nodes.find((n) => n.id === "engram_A")!;
  assert.equal(a.text, "The bridge went live");
  assert.equal(a.state, "active");
  assert.equal(a.strength, 0.8);
  assert.equal(a.createdAt, "2026-11-18T00:00:00Z");
  assert.equal(a.author, "agent");
  const c = g.nodes.find((n) => n.id === "engram_C")!;
  assert.equal(c.state, "dormant");
  assert.equal(c.strength, 0.04);
  assert.equal(g.total, 3);
  assert.equal(g.truncated, false);
});

test("normalize: edges dedupe by unordered pair+kind, drop dangling and self edges", () => {
  const g = normalizeBridgeGraph(PAYLOAD);
  // A–B co_activated appears twice (both directions) → one link edge.
  // B–C supports → one supports edge. A–GONE dropped, A–A dropped.
  assert.equal(g.edges.length, 2);
  const link = g.edges.find((e) => e.kind === "link")!;
  assert.deepEqual([link.source, link.target].sort(), ["engram_A", "engram_B"]);
  const sup = g.edges.find((e) => e.kind === "supports")!;
  assert.equal(sup.source, "engram_B");
  assert.equal(sup.target, "engram_C");
});

test("edgeKind: relation mapping matches the /agents graph", () => {
  assert.equal(edgeKind("co_activated"), "link");
  assert.equal(edgeKind("supports"), "supports");
  assert.equal(edgeKind("bar"), "supports");
  assert.equal(edgeKind("contradicts"), "contradicts");
  assert.equal(edgeKind("barbed"), "contradicts");
  assert.equal(edgeKind("distilled_into"), "distilled");
  assert.equal(edgeKind("lesson"), "distilled");
  assert.equal(edgeKind(""), "link");
  assert.equal(edgeKind(undefined), "link");
});

test("normalize: strength clamps to 0..1 and tolerates percent values", () => {
  const g = normalizeBridgeGraph({
    memories: [
      { id: "m1", words: "x", state: "active", alive: 82 },
      { id: "m2", words: "y", state: "active", alive: 7 },
    ],
    connections: [],
  });
  assert.equal(g.nodes[0]!.strength, 0.82);
  assert.equal(g.nodes[1]!.strength, 0.07);
});

test("normalize: empty and malformed payloads yield an empty graph", () => {
  assert.deepEqual(normalizeBridgeGraph(null), { nodes: [], edges: [], total: 0, truncated: false });
  assert.deepEqual(normalizeBridgeGraph({}), { nodes: [], edges: [], total: 0, truncated: false });
  const g = normalizeBridgeGraph({ memories: [{ words: "no id" }, { id: "m1" }], connections: [] });
  assert.equal(g.nodes.length, 0);
});

test("normalize: truncated flag follows the payload and the total", () => {
  const g = normalizeBridgeGraph({ ...PAYLOAD, truncated: true });
  assert.equal(g.truncated, true);
  const g2 = normalizeBridgeGraph({ memories: PAYLOAD.memories.slice(0, 1), connections: [], counts: { active: 9, dormant: 0 } });
  assert.equal(g2.total, 9);
  assert.equal(g2.truncated, true);
});

test("export: exactly the rendered graph plus timestamp and scope — nothing else", () => {
  const g = normalizeBridgeGraph(PAYLOAD);
  const out = buildMemoryGraphExport(g, { person: "user", project: "global" }, "2026-12-03T07:52:00.000Z");
  assert.deepEqual(Object.keys(out).sort(), ["edges", "exportedAt", "nodes", "scope", "total", "truncated"]);
  assert.deepEqual(out.nodes, g.nodes);
  assert.deepEqual(out.edges, g.edges);
  assert.equal(out.total, g.total);
  assert.equal(out.exportedAt, "2026-12-03T07:52:00.000Z");
  assert.deepEqual(out.scope, { person: "user", project: "global" });
  const serialized = JSON.stringify(out);
  assert.ok(!/token|bearer|authorization/i.test(serialized), "export must never carry credentials");
});

test("exportFileName: memory-graph-<date>.json", () => {
  assert.equal(exportFileName(new Date(2026, 11, 3)), "memory-graph-2026-12-03.json");
  assert.equal(exportFileName(new Date(2026, 0, 5)), "memory-graph-2026-01-05.json");
});

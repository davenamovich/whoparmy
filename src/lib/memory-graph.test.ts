import { test } from "node:test";
import assert from "node:assert/strict";
import {
  normalizeBridgeGraph,
  buildMemoryGraphExport,
  buildMemoryGraphMarkdown,
  exportFileName,
  exportMarkdownFileName,
  edgeKind,
  parseMnemosHealth,
  needsAttention,
  assignClusters,
  recentChanges,
  parseRecallHits,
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
  assert.equal(exportMarkdownFileName(new Date(2026, 11, 3)), "memory-graph-2026-12-03.md");
});

test("markdown export: frontmatter per memory, body text, wikilink connections, no credentials", () => {
  const g = normalizeBridgeGraph(PAYLOAD);
  const md = buildMemoryGraphMarkdown(g, { person: "user", project: "global" }, "2026-12-05T12:00:00.000Z");
  assert.ok(md.includes("# Memory graph — user / global"));
  // One frontmatter block per memory, carrying id/strength/state/created.
  assert.equal(md.match(/^id: engram_/gm)?.length, 3);
  assert.ok(md.includes("id: engram_A"));
  assert.ok(md.includes("strength: 0.80"));
  assert.ok(md.includes("state: dormant"));
  assert.ok(md.includes("created: 2026-11-18T00:00:00Z"));
  // Body is the memory text, headed by its short label.
  assert.ok(md.includes("## The bridge went live"));
  assert.ok(md.includes("\nThe bridge went live\n"));
  // Connections render as wikilinks by short label, with their kind.
  assert.ok(md.includes("[[A decision was made]] (link)"));
  assert.ok(md.includes("[[An old fading note]] (supports)"));
  assert.ok(!/token|bearer|authorization/i.test(md), "markdown export must never carry credentials");
});

test("normalize: source/project/updatedAt only when the payload carries them", () => {
  const bare = normalizeBridgeGraph(PAYLOAD);
  assert.equal(bare.nodes[0]!.source, null);
  assert.equal(bare.nodes[0]!.project, null);
  assert.equal(bare.nodes[0]!.updatedAt, null);
  const rich = normalizeBridgeGraph({
    memories: [
      { id: "m1", words: "x", state: "active", source_label: "MEMORY.md", source_url: "https://example.com/m", project: "whoparmy", corrected_at: "2026-12-01T00:00:00Z" },
      { id: "m2", words: "y", state: "active", source: { label: "Pat's page", url: "/people/pat" } },
    ],
    connections: [],
  });
  assert.deepEqual(rich.nodes[0]!.source, { label: "MEMORY.md", url: "https://example.com/m" });
  assert.equal(rich.nodes[0]!.project, "whoparmy");
  assert.equal(rich.nodes[0]!.updatedAt, "2026-12-01T00:00:00Z");
  assert.deepEqual(rich.nodes[1]!.source, { label: "Pat's page", url: "/people/pat" });
});

// The health card shape below mirrors the live bridge card
// (mnemos_health, verified 2026-12-05).
const HEALTH_CARD = [
  "Mnemos health card",
  "Scope:         agent=mnemos-agent person=user project=global",
  "Memories:      6 active, 0 dormant, 0 archived",
  "Connections:   23",
  "Semantic:      on — local model all-MiniLM-L6-v2, 6 of 6 active memories searchable by meaning",
  "Continuity check: carrying continuity (last capture 65 session(s) ago), 0 empty packet(s) in a row.",
].join("\n");

test("health: parses the live card shape", () => {
  assert.deepEqual(parseMnemosHealth(HEALTH_CARD), {
    active: 6,
    fading: 0,
    connections: 23,
    semantic: true,
    lastCapture: "65 session(s) ago",
  });
});

test("health: partial cards keep what they state; garbage and absence yield null", () => {
  assert.deepEqual(parseMnemosHealth("Memories: 2 active"), {
    active: 2,
    fading: null,
    connections: null,
    semantic: null,
    lastCapture: null,
  });
  assert.equal(parseMnemosHealth("Semantic: off")?.semantic, false);
  assert.equal(parseMnemosHealth("nothing recognizable here"), null);
  assert.equal(parseMnemosHealth(""), null);
  assert.equal(parseMnemosHealth(null), null);
});

test("needsAttention: contradictions first, then strong-but-fading at/above the active median", () => {
  const g = normalizeBridgeGraph({
    memories: [
      { id: "a1", words: "Price is $19", state: "active", alive: 0.9 },
      { id: "a2", words: "Price is $29", state: "active", alive: 0.5 },
      { id: "a3", words: "A plain fact", state: "active", alive: 0.7 },
      { id: "d1", words: "Strong but fading", state: "dormant", alive: 0.8 },
      { id: "d2", words: "Weak and fading", state: "dormant", alive: 0.2 },
    ],
    connections: [{ source: "a1", target: "a2", relation: "contradicts" }],
  });
  const items = needsAttention(g);
  // Median active strength = 0.7 → d1 (0.8) qualifies, d2 (0.2) does not.
  assert.equal(items.length, 2);
  assert.equal(items[0]!.kind, "contradiction");
  assert.deepEqual(items[0]!.nodes.map((n) => n.id), ["a1", "a2"]);
  assert.equal(items[1]!.kind, "fading-strong");
  assert.deepEqual(items[1]!.nodes.map((n) => n.id), ["d1"]);
});

test("needsAttention: a quiet graph honestly needs nothing", () => {
  const g = normalizeBridgeGraph({
    memories: [{ id: "a1", words: "One calm fact", state: "active", alive: 0.5 }],
    connections: [],
  });
  assert.deepEqual(needsAttention(g), []);
});

test("clusters: project wins, linked memories share a component, order is deterministic", () => {
  const payload = {
    memories: [
      { id: "m1", words: "Alpha fact one", state: "active", alive: 0.9 },
      { id: "m2", words: "Alpha fact two", state: "active", alive: 0.5 },
      { id: "m3", words: "Lonely fact", state: "active", alive: 0.4 },
      { id: "m4", words: "Project fact", state: "active", alive: 0.6, project: "whoparmy" },
    ],
    connections: [{ source: "m2", target: "m1", relation: "co_activated" }],
  };
  const { clusters, clusterOf } = assignClusters(normalizeBridgeGraph(payload));
  assert.equal(clusterOf["m1"], clusterOf["m2"]);
  assert.notEqual(clusterOf["m1"], clusterOf["m3"]);
  assert.equal(clusterOf["m4"], "project:whoparmy");
  assert.equal(clusters.length, 3);
  // Deterministic across runs and labelled by the strongest member.
  assert.deepEqual(assignClusters(normalizeBridgeGraph(payload)).clusters, clusters);
  const alpha = clusters.find((c) => c.key === clusterOf["m1"])!;
  assert.equal(alpha.label, "Alpha fact one");
  assert.deepEqual(alpha.nodeIds, ["m1", "m2"]);
});

test("recentChanges: 30-day window, newest first, undated nodes never appear", () => {
  const now = Date.parse("2026-12-05T12:00:00Z");
  const g = normalizeBridgeGraph({
    memories: [
      { id: "old", words: "Old", state: "active", kept: "2026-10-01T00:00:00Z" },
      { id: "new1", words: "Newer", state: "active", kept: "2026-12-04T00:00:00Z" },
      { id: "new2", words: "New", state: "active", kept: "2026-11-20T00:00:00Z" },
      { id: "fixed", words: "Corrected", state: "active", kept: "2026-09-01T00:00:00Z", corrected_at: "2026-12-05T00:00:00Z" },
      { id: "nodate", words: "No date", state: "active" },
    ],
    connections: [],
  });
  assert.deepEqual(recentChanges(g, now).map((n) => n.id), ["fixed", "new1", "new2"]);
  assert.deepEqual(recentChanges(g, now, 30, 2).map((n) => n.id), ["fixed", "new1"]);
});

test("parseRecallHits: ids, cleaned text and meaning scores from the recall shapes", () => {
  const raw =
    "Mnemos recall for: pricing\n\nDurable memories:\n- [meaning 0.55] Pricing is $19 one-time.\n  id=engram_P1 kind=semantic confidence=0.9; kept 2026-12-05\n- [words: candles] Sells handmade candles. id=engram_P2 kind=semantic confidence=0.8";
  const hits = parseRecallHits(raw);
  assert.deepEqual(hits, [
    { id: "engram_P1", text: "Pricing is $19 one-time.", score: 0.55 },
    { id: "engram_P2", text: "Sells handmade candles.", score: null },
  ]);
  assert.deepEqual(parseRecallHits("No relevant continuity found."), []);
});

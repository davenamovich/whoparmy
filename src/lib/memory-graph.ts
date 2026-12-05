/**
 * Memory graph for /admin/memory-graph — Dave's Mnemos Bridge memories
 * and the typed connections between them, normalized into
 * { nodes, edges } for the dashboard.
 *
 * Mirrors the data model of the /agents memory graph in
 * meme-loop-engine (bot/src/lib/super-agents/memory-graph.ts): the
 * bridge's GET /admin/memory-graph returns the same shape
 * `mnemos memories --json` gives that dashboard ({id, words, kept,
 * state, alive, author}) PLUS a connections list, because the
 * memories payload alone carries no edges. This module is the pure
 * transform (bridge payload → graph, and graph → export file); the
 * fetch lives in memory-graph-server.ts so this stays unit-testable
 * with relative imports, per the house pattern for testable cores.
 */

export interface MemSource {
  label: string;
  /** A link/path for the label, only when the payload carried one. */
  url: string | null;
}

export interface MemNode {
  id: string;
  text: string;
  state: "active" | "dormant";
  /** 0..1 — how alive the memory is (Mnemos accessibility). */
  strength: number;
  createdAt: string | null;
  /** Who kept it: "agent" | "person" | "tool" | "unknown" (bridge author). */
  author: string | null;
  /** Where this memory came from, ONLY when the bridge payload named
   *  one — never derived or guessed. Null for the payloads the bridge
   *  returns today (they carry no source), so the UI shows nothing. */
  source: MemSource | null;
  /** The node's own project when the payload carries one (the graph
   *  payload's project is scope-level today, so this is usually
   *  null); used as the first cluster key when present. */
  project: string | null;
  /** Last corrected/updated timestamp when the payload carries one. */
  updatedAt: string | null;
}

export interface MemEdge {
  source: string;
  target: string;
  kind: "link" | "supports" | "contradicts" | "distilled";
}

export interface MemGraph {
  nodes: MemNode[];
  edges: MemEdge[];
  total: number;
  truncated: boolean;
}

export const MAX_GRAPH_NODES = 400;

const str = (v: unknown): string | null =>
  typeof v === "string" && v.trim() ? v.trim() : typeof v === "number" ? String(v) : null;

function firstStr(o: Record<string, unknown>, keys: string[]): string | null {
  for (const k of keys) {
    const s = str(o[k]);
    if (s) return s;
  }
  return null;
}

function unit(v: unknown, fallback: number): number {
  const n = typeof v === "number" ? v : Number(v);
  if (!Number.isFinite(n)) return fallback;
  return Math.max(0, Math.min(1, n > 1 ? n / 100 : n));
}

/** Same relation→kind mapping as the /agents graph in meme-loop-engine. */
export function edgeKind(raw: unknown): MemEdge["kind"] {
  const k = String(raw ?? "").toLowerCase();
  if (/contradict|barb/.test(k)) return "contradicts";
  if (/support|bar(red)?$/.test(k)) return "supports";
  if (/distill|lesson/.test(k)) return "distilled";
  return "link";
}

/**
 * A node's origin, only when the payload actually carries one: a
 * `source`/`origin`/`citation` string, a {label, url} object, or a
 * label field paired with a url/path field. Anything else → null;
 * the UI renders nothing rather than an invented provenance.
 */
function nodeSource(r: Record<string, unknown>): MemSource | null {
  const raw = r["source"] ?? r["origin"] ?? r["citation"];
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    const label = firstStr(o, ["label", "name", "title", "text"]);
    if (!label) return null;
    return { label, url: firstStr(o, ["url", "href", "path", "link"]) };
  }
  const label = firstStr(r, ["source_label", "sourceLabel", "origin_label"]) ?? (typeof raw === "string" ? str(raw) : null);
  if (!label) return null;
  const url = firstStr(r, ["source_url", "sourceUrl", "source_path", "origin_url"]);
  return { label, url: url ?? (/^https?:\/\//.test(label) ? label : null) };
}

function listOf(raw: unknown, keys: string[]): Record<string, unknown>[] {
  if (Array.isArray(raw)) return raw.filter((x) => x && typeof x === "object") as Record<string, unknown>[];
  if (raw && typeof raw === "object") {
    const o = raw as Record<string, unknown>;
    for (const k of keys) if (Array.isArray(o[k])) return listOf(o[k], keys);
  }
  return [];
}

/**
 * Bridge payload → graph. Tolerant of spelling drift (the bridge is
 * ours, but the /agents normalizer's tolerance is the house pattern):
 * edges pointing at memories we didn't get back are dropped, exact
 * duplicates (same unordered pair + kind) collapse, self-edges drop.
 */
export function normalizeBridgeGraph(raw: unknown): MemGraph {
  const rows = listOf(raw, ["memories", "items", "engrams"]);
  const root = raw && typeof raw === "object" ? (raw as Record<string, unknown>) : {};
  const counts = root["counts"] && typeof root["counts"] === "object"
    ? (root["counts"] as Record<string, unknown>)
    : null;
  const fromCounts = counts ? Number(counts["active"] ?? 0) + Number(counts["dormant"] ?? 0) : NaN;
  const totalRaw = Number(root["total"] ?? fromCounts);
  const total = Number.isFinite(totalRaw) && totalRaw >= rows.length ? totalRaw : rows.length;

  const nodes: MemNode[] = [];
  for (const r of rows.slice(0, MAX_GRAPH_NODES)) {
    const id = firstStr(r, ["id", "engram_id", "memory_id"]);
    const text = firstStr(r, ["words", "text", "content", "summary"]);
    if (!id || !text) continue;
    const dormant = /dormant|archiv|forgot/i.test(String(r["state"] ?? r["status"] ?? ""));
    nodes.push({
      id,
      text: text.slice(0, 600),
      state: dormant ? "dormant" : "active",
      strength: unit(r["alive"] ?? r["strength"] ?? r["accessibility"], dormant ? 0.15 : 0.6),
      createdAt: firstStr(r, ["kept", "created_at", "createdAt", "timestamp"]),
      author: firstStr(r, ["author"]),
      source: nodeSource(r),
      project: firstStr(r, ["project"]),
      updatedAt: firstStr(r, ["corrected_at", "correctedAt", "updated_at", "updatedAt", "modified_at"]),
    });
  }

  const ids = new Set(nodes.map((n) => n.id));
  const seen = new Set<string>();
  const edges: MemEdge[] = [];
  for (const c of listOf(raw, ["connections", "edges", "links"])) {
    const source = firstStr(c, ["source", "source_id", "from"]);
    const target = firstStr(c, ["target", "target_id", "to"]);
    if (!source || !target || source === target || !ids.has(source) || !ids.has(target)) continue;
    const kind = edgeKind(c["relation"] ?? c["kind"] ?? c["type"]);
    const [a, b] = source < target ? [source, target] : [target, source];
    const key = `${a}|${b}|${kind}`;
    if (seen.has(key)) continue;
    seen.add(key);
    edges.push({ source, target, kind });
  }

  return {
    nodes,
    edges,
    total,
    truncated: Boolean(root["truncated"]) || total > nodes.length,
  };
}

export interface MemoryGraphExport {
  exportedAt: string;
  scope: { person: string; project: string };
  total: number;
  truncated: boolean;
  nodes: MemNode[];
  edges: MemEdge[];
}

/**
 * The export file: exactly the graph the page renders (same node and
 * edge objects, same order) plus when it was exported and which scope
 * it came from. Nothing else — no credentials, no raw bridge payload.
 */
export function buildMemoryGraphExport(
  graph: MemGraph,
  scope: { person: string; project: string },
  exportedAt: string,
): MemoryGraphExport {
  return {
    exportedAt,
    scope,
    total: graph.total,
    truncated: graph.truncated,
    nodes: graph.nodes,
    edges: graph.edges,
  };
}

/** memory-graph-2026-12-03.json — the export's download name for a date. */
export function exportFileName(date: Date): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `memory-graph-${y}-${m}-${d}.json`;
}

/** memory-graph-2026-12-03.md — the markdown export's download name. */
export function exportMarkdownFileName(date: Date): string {
  return exportFileName(date).replace(/\.json$/, ".md");
}

/** A short, wikilink-safe label for a memory: its first words. */
export function shortLabel(text: string, max = 48): string {
  const clean = text.replace(/[\[\]|#]/g, " ").replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1).trimEnd()}…` : clean;
}

/**
 * The Obsidian export: the same graph as the JSON export, as one
 * markdown file — a section per memory with its frontmatter (id,
 * strength, state, created), the memory text as the body, and its
 * connections as [[wikilinks]] by short label, so the file drops
 * straight into a vault and the links resolve between sections
 * (each section heading IS the short label). Same honesty rule as
 * the JSON export: graph data only, no credentials, no raw payload.
 */
export function buildMemoryGraphMarkdown(
  graph: MemGraph,
  scope: { person: string; project: string },
  exportedAt: string,
): string {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const lines: string[] = [
    `# Memory graph — ${scope.person} / ${scope.project}`,
    "",
    `Exported ${exportedAt} · ${graph.nodes.length} memories · ${graph.edges.length} connections${graph.truncated ? ` · showing ${graph.nodes.length} of ${graph.total}` : ""}`,
    "",
  ];
  for (const n of graph.nodes) {
    const links: string[] = [];
    for (const e of graph.edges) {
      const other = e.source === n.id ? byId.get(e.target) : e.target === n.id ? byId.get(e.source) : undefined;
      if (other) links.push(`[[${shortLabel(other.text)}]] (${e.kind})`);
    }
    lines.push(
      "---",
      `id: ${n.id}`,
      `strength: ${n.strength.toFixed(2)}`,
      `state: ${n.state}`,
      `created: ${n.createdAt ?? "unknown"}`,
      "---",
      "",
      `## ${shortLabel(n.text)}`,
      "",
      n.text,
      "",
    );
    if (n.source) lines.push(`Source: ${n.source.url ? `[${n.source.label}](${n.source.url})` : n.source.label}`, "");
    if (links.length) lines.push(`Connections: ${links.join(" · ")}`, "");
  }
  return lines.join("\n");
}

// ─── Health (mnemos_health card → strip numbers) ────────────────────

export interface MemHealth {
  active: number | null;
  /** Dormant memories — shown to the user as "fading". */
  fading: number | null;
  connections: number | null;
  semantic: boolean | null;
  /** The card's own words for when memory last grew, e.g.
   *  "65 session(s) ago" — relayed, never reformatted into a date
   *  the card did not give. */
  lastCapture: string | null;
}

const num = (s: string | undefined): number | null => {
  if (s === undefined) return null;
  const n = Number(s.replace(/,/g, ""));
  return Number.isFinite(n) ? n : null;
};

/**
 * Parse the mnemos_health text card defensively: every field is
 * optional, an unrecognized card yields null (the UI then says
 * "health unavailable" instead of inventing numbers), and a partial
 * card yields the fields it did state.
 */
export function parseMnemosHealth(raw: string | null | undefined): MemHealth | null {
  if (!raw || typeof raw !== "string") return null;
  const mem = raw.match(/memories:\s*(\d[\d,]*)\s+active(?:\s*,\s*(\d[\d,]*)\s+dormant)?/i);
  const conn = raw.match(/connections:\s*(\d[\d,]*)/i);
  const sem = raw.match(/semantic:\s*(on|off|unavailable|disabled)/i);
  // The card's phrase itself contains parentheses ("65 session(s)
  // ago"), so the capture runs to the closing paren that is followed
  // by a comma or the line's end — not the first paren it meets.
  const capture =
    raw.match(/last capture[:\s]+(.+?)\)\s*(?:,|$)/im) ?? raw.match(/last capture[:\s]+([^\n]+)/i);
  if (!mem && !conn && !sem) return null;
  return {
    active: mem ? num(mem[1]) : null,
    fading: mem ? num(mem[2]) : null,
    connections: conn ? num(conn[1]) : null,
    semantic: sem ? sem[1]!.toLowerCase() === "on" : null,
    lastCapture: capture ? capture[1]!.trim().replace(/\.*$/, "") || null : null,
  };
}

// ─── Slice 2: needs-attention, clusters, what changed ───────────────

export interface AttentionItem {
  kind: "contradiction" | "fading-strong";
  /** The memories involved — a pair for a contradiction, one node
   *  for a fading-strong memory. */
  nodes: MemNode[];
  reason: string;
}

function median(values: number[]): number {
  if (!values.length) return 0;
  const sorted = [...values].sort((a, b) => a - b);
  const mid = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[mid]! : (sorted[mid - 1]! + sorted[mid]!) / 2;
}

/**
 * What deserves a look, in the order it deserves it: contradictions
 * first (two memories cannot both be right), then strong-but-fading
 * memories (dormant, yet at or above the median active strength —
 * worth reviving or deliberately letting go). Only categories the
 * graph payload supports; an empty result is the honest
 * "nothing needs attention", never a padded list.
 */
export function needsAttention(graph: MemGraph): AttentionItem[] {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const items: AttentionItem[] = [];
  for (const e of graph.edges) {
    if (e.kind !== "contradicts") continue;
    const a = byId.get(e.source);
    const b = byId.get(e.target);
    if (a && b) items.push({ kind: "contradiction", nodes: [a, b], reason: "These two memories contradict each other." });
  }
  const bar = median(graph.nodes.filter((n) => n.state === "active").map((n) => n.strength));
  const fading = graph.nodes
    .filter((n) => n.state === "dormant" && n.strength >= bar && bar > 0)
    .sort((a, b) => b.strength - a.strength);
  for (const n of fading) {
    items.push({ kind: "fading-strong", nodes: [n], reason: "Strong memory, but fading from disuse." });
  }
  return items;
}

export interface MemCluster {
  key: string;
  label: string;
  nodeIds: string[];
}

/**
 * Deterministic clusters: a node's own project when the payload
 * carries one, otherwise its connected component (memories linked
 * by any edge share a cluster; an unlinked memory is its own).
 * A component is labelled by its strongest member's short label.
 * Ordering is stable — by each cluster's smallest node id — so the
 * colors and the filter list do not reshuffle between loads.
 */
export function assignClusters(graph: MemGraph): { clusters: MemCluster[]; clusterOf: Record<string, string> } {
  const parent = new Map<string, string>();
  const find = (x: string): string => {
    let root = x;
    while (parent.get(root) !== root) root = parent.get(root)!;
    return root;
  };
  for (const n of graph.nodes) if (!n.project) parent.set(n.id, n.id);
  for (const e of graph.edges) {
    if (!parent.has(e.source) || !parent.has(e.target)) continue;
    const ra = find(e.source);
    const rb = find(e.target);
    if (ra !== rb) parent.set(ra < rb ? rb : ra, ra < rb ? ra : rb);
  }
  const groups = new Map<string, MemNode[]>();
  for (const n of graph.nodes) {
    const key = n.project ? `project:${n.project}` : `cluster:${find(n.id)}`;
    const list = groups.get(key) ?? [];
    list.push(n);
    groups.set(key, list);
  }
  const clusters = [...groups.entries()]
    .map(([key, nodes]) => {
      const strongest = [...nodes].sort((a, b) => b.strength - a.strength)[0]!;
      return {
        key,
        label: key.startsWith("project:") ? key.slice("project:".length) : shortLabel(strongest.text, 36),
        nodeIds: nodes.map((n) => n.id).sort(),
        minId: nodes.map((n) => n.id).sort()[0]!,
      };
    })
    .sort((a, b) => (a.minId < b.minId ? -1 : 1))
    .map(({ key, label, nodeIds }) => ({ key, label, nodeIds }));
  const clusterOf: Record<string, string> = {};
  for (const c of clusters) for (const id of c.nodeIds) clusterOf[id] = c.key;
  return { clusters, clusterOf };
}

/**
 * What changed: memories created (or corrected, when the payload
 * carries a correction date) in the last `days`, newest first.
 * Payload dates only — a node with no usable date never appears.
 */
export function recentChanges(graph: MemGraph, now = Date.now(), days = 30, cap = 10): MemNode[] {
  const when = (n: MemNode) => {
    const t = Date.parse(n.updatedAt ?? n.createdAt ?? "");
    return Number.isFinite(t) ? t : NaN;
  };
  return graph.nodes
    .filter((n) => {
      const t = when(n);
      return Number.isFinite(t) && t <= now && now - t <= days * 24 * 60 * 60 * 1000;
    })
    .sort((a, b) => when(b) - when(a))
    .slice(0, cap);
}

// ─── Recall hits (semantic search / ask-my-memory) ──────────────────

export interface RecallHit {
  id: string;
  text: string;
  /** Meaning-match score 0..1 when recall reported one, else null. */
  score: number | null;
}

/**
 * Parse a mnemos_recall payload into hits with ids and meaning
 * scores. Same line shapes as parseRecallFactsWithIds in
 * mnemos-bridge.ts (the "Durable memories:" list, ids on the same
 * line or the continuation line), plus the `[meaning 0.45]` tag a
 * semantic hit carries. Text cleaning matches the bridge parser so
 * a hit reads exactly like the memory card's fact.
 */
export function parseRecallHits(raw: string): RecallHit[] {
  const marker = "Durable memories:";
  const idx = raw.indexOf(marker);
  if (idx < 0) return [];
  let list = raw.slice(idx + marker.length).trim();
  const nextSection = list.indexOf("\n## ");
  if (nextSection > 0) list = list.slice(0, nextSection).trim();
  const hits: RecallHit[] = [];
  let current: RecallHit | null = null;
  const scoreOf = (line: string): number | null => {
    const m = line.match(/meaning[:\s]+([0-9]*\.?[0-9]+)/i) ?? line.match(/score[:=\s]+([0-9]*\.?[0-9]+)/i);
    if (!m) return null;
    const n = Number(m[1]);
    return Number.isFinite(n) ? Math.max(0, Math.min(1, n > 1 ? n / 100 : n)) : null;
  };
  for (const line of list.split("\n")) {
    const idMatch = line.match(/id=(engram_[A-Za-z0-9]+)/);
    if (line.trimStart().startsWith("- ")) {
      const text = line
        .replace(/^\s*-\s*\[(?:words:[^\]]*|linked|meaning[^\]]*)\]\s*:?\s*/, "")
        .replace(/^\s*-\s*/, "")
        .replace(/\s+id=\S+\s+kind=\S+.*$/, "")
        .trim();
      current = { id: idMatch?.[1] ?? "", text, score: scoreOf(line) };
      if (text.length > 3) hits.push(current);
      else current = null;
    } else if (current) {
      if (idMatch && !current.id) current.id = idMatch[1]!;
      if (current.score === null) current.score = scoreOf(line);
    }
  }
  return hits.filter((h) => h.id);
}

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

export interface MemNode {
  id: string;
  text: string;
  state: "active" | "dormant";
  /** 0..1 — how alive the memory is (Mnemos accessibility). */
  strength: number;
  createdAt: string | null;
  /** Who kept it: "agent" | "person" | "tool" | "unknown" (bridge author). */
  author: string | null;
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

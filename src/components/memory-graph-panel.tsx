"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  assignClusters,
  buildMemoryGraphExport,
  buildMemoryGraphMarkdown,
  exportFileName,
  exportMarkdownFileName,
  needsAttention,
  recentChanges,
  type MemEdge,
  type MemGraph,
  type MemHealth,
  type MemNode,
  type RecallHit,
} from "@/lib/memory-graph";

/**
 * The memory graph panel — a port of the /agents memory graph view
 * (meme-loop-engine, MemorySection.tsx). Same model: node
 * size/brightness = strength, dashed red = memory pairs that
 * contradict, and the short lists above the graph.
 *
 * ONE implementation, two mounts: the operator page
 * (/admin/memory-graph, default props) and the member page
 * (/memory-graph, which passes its own endpoint, empty-state wording
 * and a signed-out fallback). The exports are built from the exact
 * graph on screen plus the scope the API said it came from — the
 * panel never names a scope itself.
 *
 * Slice 1+2 (2026-12-05): the panel is no longer read-only. The
 * detail pane can CORRECT a memory or FORGET it (Mnemos archives,
 * never hard-deletes) through the same endpoint that serves the
 * graph — scope is resolved server-side from the session, the panel
 * only names the engram id. Search also runs semantic recall
 * server-side (meaning matches with scores, degrading honestly to
 * substring-only), a health strip shows the store's own numbers,
 * nodes are colored by cluster with a filter, and the lists gain
 * a needs-attention queue, a what-changed list, and ask-my-memory.
 */

const W = 720;
const H = 440;
const PAD = { x: 90, top: 34, bottom: 70 };

interface Placed extends MemNode {
  x: number;
  y: number;
}

/** Small deterministic force layout (repulsion + edge springs + centering), run once to rest. */
function layout(nodes: MemNode[], edges: MemEdge[]): Placed[] {
  const n = nodes.length;
  const idx = new Map(nodes.map((m, i) => [m.id, i]));
  const px = new Float64Array(n), py = new Float64Array(n), vx = new Float64Array(n), vy = new Float64Array(n);
  for (let i = 0; i < n; i++) {
    const a = (i / Math.max(1, n)) * Math.PI * 2, r = 40 + (i % 7) * 22;
    px[i] = W / 2 + Math.cos(a) * r;
    py[i] = H / 2 + Math.sin(a) * r;
  }
  const links = edges
    .map((e) => [idx.get(e.source)!, idx.get(e.target)!] as const)
    .filter(([a, b]) => a != null && b != null);
  const iters = n > 250 ? 90 : n > 120 ? 140 : 220;
  const k = Math.min(Math.sqrt((W * H) / Math.max(1, n)) * 0.55, 85);
  for (let t = 0; t < iters; t++) {
    const cool = 1 - t / iters;
    for (let i = 0; i < n; i++) {
      for (let j = i + 1; j < n; j++) {
        let dx = px[i]! - px[j]!, dy = py[i]! - py[j]!;
        let d2 = dx * dx + dy * dy;
        if (d2 > k * k * 9) continue;
        if (d2 < 0.01) { dx = i % 2 ? 0.1 : -0.1; dy = 0.1; d2 = 0.02; }
        const f = (k * k) / d2;
        vx[i]! += dx * f * 0.02; vy[i]! += dy * f * 0.02;
        vx[j]! -= dx * f * 0.02; vy[j]! -= dy * f * 0.02;
      }
    }
    for (const [a, b] of links) {
      const dx = px[b]! - px[a]!, dy = py[b]! - py[a]!, d = Math.sqrt(dx * dx + dy * dy) || 1;
      const f = (d - k) * 0.04;
      vx[a]! += (dx / d) * f; vy[a]! += (dy / d) * f;
      vx[b]! -= (dx / d) * f; vy[b]! -= (dy / d) * f;
    }
    for (let i = 0; i < n; i++) {
      vx[i]! += (W / 2 - px[i]!) * 0.004; vy[i]! += (H / 2 - py[i]!) * 0.004;
      px[i]! += Math.max(-12, Math.min(12, vx[i]! * cool));
      py[i]! += Math.max(-12, Math.min(12, vy[i]! * cool));
      vx[i]! *= 0.55; vy[i]! *= 0.55;
      px[i] = Math.max(16, Math.min(W - 16, px[i]!));
      py[i] = Math.max(16, Math.min(H - 16, py[i]!));
    }
  }
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (let i = 0; i < n; i++) {
    x0 = Math.min(x0, px[i]!); x1 = Math.max(x1, px[i]!);
    y0 = Math.min(y0, py[i]!); y1 = Math.max(y1, py[i]!);
  }
  const bx0 = PAD.x, bx1 = W - PAD.x, by0 = PAD.top, by1 = H - PAD.bottom;
  const s = Math.min(1.5, (bx1 - bx0) / Math.max(1, x1 - x0), (by1 - by0) / Math.max(1, y1 - y0));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, tx = (bx0 + bx1) / 2, ty = (by0 + by1) / 2;
  return nodes.map((m, i) => ({
    ...m,
    x: n > 1 ? tx + (px[i]! - cx) * s : tx,
    y: n > 1 ? ty + (py[i]! - cy) * s : ty,
  }));
}

/** A memory as a label: at most two lines of ~22 characters, broken on words. */
function wrap(t: string, max = 22): string[] {
  const words = t.replace(/\s+/g, " ").trim().split(" ");
  const lines: string[] = [""];
  for (const w of words) {
    const cur = lines[lines.length - 1]!;
    if (!cur) lines[lines.length - 1] = w;
    else if (cur.length + 1 + w.length <= max) lines[lines.length - 1] = `${cur} ${w}`;
    else if (lines.length < 2) lines.push(w);
    else { lines[1] = `${lines[1]!.slice(0, max - 1)}…`; return lines.map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l)); }
  }
  return lines.map((l) => (l.length > max ? `${l.slice(0, max - 1)}…` : l));
}

const WEEK = 7 * 24 * 60 * 60 * 1000;
const LIST_MAX = 5;

function memoryLists(graph: MemGraph, now = Date.now()) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const strongest = graph.nodes.filter((n) => n.state === "active").sort((a, b) => b.strength - a.strength).slice(0, LIST_MAX);
  const clashes = graph.edges
    .filter((e) => e.kind === "contradicts")
    .map((e) => [byId.get(e.source), byId.get(e.target)] as const)
    .filter((p): p is readonly [MemNode, MemNode] => !!p[0] && !!p[1])
    .slice(0, LIST_MAX);
  const at = (n: MemNode) => (n.createdAt ? Date.parse(n.createdAt) : NaN);
  const fresh = graph.nodes
    .filter((n) => { const t = at(n); return Number.isFinite(t) && t <= now && now - t <= WEEK; })
    .sort((a, b) => at(b) - at(a))
    .slice(0, LIST_MAX);
  return { strongest, clashes, fresh };
}

const EDGE_STYLE: Record<MemEdge["kind"], { stroke: string; dash?: string }> = {
  link: { stroke: "#38bdf8" },
  supports: { stroke: "#34d399" },
  contradicts: { stroke: "#f87171", dash: "5 4" },
  distilled: { stroke: "#fbbf24" },
};

/** Cluster palette — node fill color by cluster, in the stable
 *  cluster order assignClusters returns. */
const CLUSTER_COLORS = [
  "#00d4ff", "#34d399", "#fbbf24", "#f472b6", "#a78bfa",
  "#fb923c", "#4ade80", "#f87171", "#38bdf8", "#e879f9",
];

export interface MemoryGraphPanelProps {
  /** JSON endpoint returning { graph, scope }. Defaults to the operator API. */
  endpoint?: string;
  /** Shown when the scope has no memories yet. */
  emptyMessage?: string;
  /** Rendered instead of an error card when the endpoint answers
   *  404/401 — no usable session (the member page passes its sign-in
   *  card: a signed-out probe learns nothing, not even that the
   *  graph exists). */
  notFoundFallback?: ReactNode;
}

export function MemoryGraphPanel({
  endpoint = "/api/admin/memory-graph",
  emptyMessage = "The bridge store has no memories in this scope yet.",
  notFoundFallback = null,
}: MemoryGraphPanelProps) {
  const [graph, setGraph] = useState<MemGraph | null>(null);
  const [health, setHealth] = useState<MemHealth | null>(null);
  const [healthKnown, setHealthKnown] = useState(false);
  const [scope, setScope] = useState<{ person: string; project: string }>({ person: "user", project: "global" });
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [q, setQ] = useState("");
  const [showDormant, setShowDormant] = useState(true);
  const [clusterFilter, setClusterFilter] = useState<string>("all");
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [moved, setMoved] = useState<Record<string, { x: number; y: number }>>({});
  const drag = useRef<{ id: string | null; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

  // Semantic search (Slice 1) + ask-my-memory (Slice 2) state.
  const [semHits, setSemHits] = useState<RecallHit[] | null>(null);
  const [semDegraded, setSemDegraded] = useState(false);
  const [askQ, setAskQ] = useState("");
  const [askHits, setAskHits] = useState<RecallHit[] | null>(null);
  const [askDegraded, setAskDegraded] = useState(false);
  const [askBusy, setAskBusy] = useState(false);

  // Correct / forget (Slice 1) state.
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState("");
  const [confirmForget, setConfirmForget] = useState(false);
  const [actionBusy, setActionBusy] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setNotFound(false);
    try {
      const res = await fetch(endpoint);
      if ((res.status === 404 || res.status === 401) && notFoundFallback) {
        // No usable session: the member API 404s a stale session in
        // the handler and the middleware floor 401s a cookie-less
        // call before the handler runs. Both mean the same thing to
        // a signed-out visitor — show the fallback, learn nothing.
        setNotFound(true);
        return;
      }
      if (!res.ok) {
        const data = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(data?.error || `Request failed (${res.status})`);
      }
      const data = (await res.json()) as {
        graph: MemGraph;
        scope?: { person: string; project: string };
        health?: MemHealth | null;
      };
      setGraph(data.graph);
      setHealth(data.health ?? null);
      setHealthKnown(true);
      if (data.scope?.person) setScope(data.scope);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load the memory graph.");
    }
  }, [endpoint, notFoundFallback]);

  useEffect(() => {
    void load();
  }, [load]);

  // Semantic recall for the search box, debounced. Any failure —
  // network, bridge, route — degrades to substring-only, and the UI
  // says so under the box instead of silently matching less.
  useEffect(() => {
    const query = q.trim();
    if (query.length < 2) {
      setSemHits(null);
      setSemDegraded(false);
      return;
    }
    let live = true;
    const t = setTimeout(() => {
      void (async () => {
        try {
          const res = await fetch(`${endpoint}?q=${encodeURIComponent(query)}`);
          if (!res.ok) throw new Error("search failed");
          const data = (await res.json()) as { search?: { hits: RecallHit[]; degraded: boolean } };
          if (!live) return;
          setSemHits(data.search?.hits ?? []);
          setSemDegraded(Boolean(data.search?.degraded));
        } catch {
          if (!live) return;
          setSemHits(null);
          setSemDegraded(true);
        }
      })();
    }, 450);
    return () => {
      live = false;
      clearTimeout(t);
    };
  }, [q, endpoint]);

  const clusterData = useMemo(() => (graph ? assignClusters(graph) : null), [graph]);
  const visible = useMemo(
    () =>
      graph
        ? graph.nodes.filter(
            (n) =>
              (showDormant || n.state === "active") &&
              (clusterFilter === "all" || !clusterData || clusterData.clusterOf[n.id] === clusterFilter),
          )
        : [],
    [graph, showDormant, clusterFilter, clusterData],
  );
  const edges = useMemo(() => {
    if (!graph) return [];
    const ids = new Set(visible.map((n) => n.id));
    return graph.edges.filter((e) => ids.has(e.source) && ids.has(e.target));
  }, [graph, visible]);
  const placed = useMemo(() => layout(visible, edges), [visible, edges]);
  const pos = useCallback((id: string) => moved[id] ?? placed.find((p) => p.id === id), [moved, placed]);
  const byId = useMemo(() => new Map((graph?.nodes ?? []).map((n) => [n.id, n])), [graph]);
  const needle = q.trim().toLowerCase();
  const semIds = useMemo(() => new Set((semHits ?? []).map((h) => h.id)), [semHits]);
  const match = (n: MemNode) => !needle || n.text.toLowerCase().includes(needle) || semIds.has(n.id);
  const selNode = sel ? byId.get(sel) ?? null : null;
  const lists = useMemo(() => (graph ? memoryLists(graph) : null), [graph]);
  const attention = useMemo(() => (graph ? needsAttention(graph) : []), [graph]);
  const changed = useMemo(() => (graph ? recentChanges(graph) : []), [graph]);
  const neighbors = useMemo(() => {
    const s = new Set<string>();
    if (sel) for (const e of edges) { if (e.source === sel) s.add(e.target); if (e.target === sel) s.add(e.source); }
    return s;
  }, [sel, edges]);

  const labeled = useMemo(() => {
    const s = new Set<string>();
    if (view.k >= 1.8) for (const n of placed) s.add(n.id);
    else if (!sel && !needle) for (const n of placed.filter((m) => m.state === "active").sort((a, b) => b.strength - a.strength).slice(0, 6)) s.add(n.id);
    if (sel) { s.add(sel); for (const id of neighbors) s.add(id); }
    if (hover) s.add(hover);
    if (needle) for (const n of placed) if (match(n)) s.add(n.id);
    return s;
  }, [placed, view.k, sel, needle, neighbors, hover, semIds]);

  const zoom = (f: number) =>
    setView((v) => {
      const k = Math.max(0.4, Math.min(4, v.k * f));
      const c = { x: W / 2, y: H / 2 };
      return { k, x: c.x - ((c.x - v.x) / v.k) * k, y: c.y - ((c.y - v.y) / v.k) * k };
    });

  const onDown = (e: React.PointerEvent, id: string | null) => {
    e.stopPropagation();
    (e.currentTarget as Element).setPointerCapture?.(e.pointerId);
    const p = id ? pos(id) : null;
    drag.current = { id, sx: e.clientX, sy: e.clientY, ox: id ? p!.x : view.x, oy: id ? p!.y : view.y };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (!d) return;
    const r = svg.current!.getBoundingClientRect();
    const dx = ((e.clientX - d.sx) / r.width) * W, dy = ((e.clientY - d.sy) / r.height) * H;
    if (d.id) setMoved((m) => ({ ...m, [d.id!]: { x: d.ox + dx / view.k, y: d.oy + dy / view.k } }));
    else setView((v) => ({ ...v, x: d.ox + dx, y: d.oy + dy }));
  };
  const onUp = (e: React.PointerEvent, id: string | null) => {
    const d = drag.current;
    drag.current = null;
    if (d && Math.abs(e.clientX - d.sx) < 4 && Math.abs(e.clientY - d.sy) < 4) selectNode(id);
  };

  const selectNode = (id: string | null) => {
    setSel(id);
    setEditing(false);
    setConfirmForget(false);
    setActionError(null);
  };

  function download(name: string, content: string, type: string) {
    const blob = new Blob([content], { type });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = name;
    a.click();
    URL.revokeObjectURL(url);
  }

  function exportJson() {
    if (!graph) return;
    const out = buildMemoryGraphExport(graph, scope, new Date().toISOString());
    download(exportFileName(new Date()), JSON.stringify(out, null, 2), "application/json");
  }

  function exportMarkdown() {
    if (!graph) return;
    download(
      exportMarkdownFileName(new Date()),
      buildMemoryGraphMarkdown(graph, scope, new Date().toISOString()),
      "text/markdown",
    );
  }

  async function runAsk() {
    const query = askQ.trim();
    if (query.length < 2 || askBusy) return;
    setAskBusy(true);
    setAskDegraded(false);
    try {
      const res = await fetch(`${endpoint}?q=${encodeURIComponent(query)}`);
      if (!res.ok) throw new Error("ask failed");
      const data = (await res.json()) as { search?: { hits: RecallHit[]; degraded: boolean } };
      setAskHits(data.search?.hits ?? []);
      setAskDegraded(Boolean(data.search?.degraded));
    } catch {
      setAskHits([]);
      setAskDegraded(true);
    } finally {
      setAskBusy(false);
    }
  }

  async function runAction(action: "correct" | "forget") {
    if (!selNode || actionBusy) return;
    if (action === "correct" && !draft.trim()) {
      setActionError("Write the corrected memory first.");
      return;
    }
    setActionBusy(true);
    setActionError(null);
    try {
      const res = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(
          action === "correct" ? { action, id: selNode.id, text: draft.trim() } : { action, id: selNode.id },
        ),
      });
      const data = (await res.json().catch(() => null)) as { error?: string } | null;
      if (!res.ok) throw new Error(data?.error || "That didn't save. Try again.");
      setNotice(
        action === "correct"
          ? "Correction saved — the corrected memory replaces the old one."
          : "Forgotten — that memory is archived, not deleted.",
      );
      selectNode(null);
      await load();
    } catch (err) {
      setActionError(err instanceof Error ? err.message : "That didn't save. Try again.");
    } finally {
      setActionBusy(false);
    }
  }

  const pick = (n: MemNode) => (
    <button
      className="block w-full truncate text-left text-sm text-foreground/90 underline-offset-2 hover:underline"
      onClick={() => selectNode(n.id)}
      aria-pressed={n.id === sel}
    >
      {n.text}
    </button>
  );

  const hitButton = (h: RecallHit) => {
    const inGraph = byId.has(h.id);
    return (
      <button
        key={h.id}
        className="block w-full truncate text-left text-sm text-foreground/90 underline-offset-2 hover:underline disabled:no-underline disabled:opacity-60"
        onClick={() => selectNode(h.id)}
        disabled={!inGraph}
        title={inGraph ? undefined : "Not in the graph currently shown"}
      >
        {h.score !== null ? <span className="text-xs text-muted-foreground">{Math.round(h.score * 100)}% · </span> : null}
        {h.text}
      </button>
    );
  };

  if (notFound && notFoundFallback) return <>{notFoundFallback}</>;

  const scopeWords = scope.person === "user" ? "the house memory" : "your memory";

  return (
    <Card>
      <CardHeader className="flex flex-row items-center justify-between gap-4">
        <CardTitle>
          {graph
            ? `${graph.nodes.length} memories · ${graph.edges.length} connections${graph.truncated ? ` · showing ${graph.nodes.length} of ${graph.total}` : ""}`
            : "Memory graph"}
        </CardTitle>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()}>
            Refresh
          </Button>
          <Button variant="outline" size="sm" onClick={exportMarkdown} disabled={!graph || graph.nodes.length === 0}>
            Export Markdown
          </Button>
          <Button size="sm" onClick={exportJson} disabled={!graph || graph.nodes.length === 0}>
            Export JSON
          </Button>
        </div>
      </CardHeader>
      <CardContent>
        {error ? (
          <p className="text-sm text-muted-foreground">{error}</p>
        ) : !graph ? (
          <p className="text-sm text-muted-foreground">Reading memory…</p>
        ) : graph.nodes.length === 0 ? (
          <p className="text-sm text-muted-foreground">
            {emptyMessage}
          </p>
        ) : (
          <>
            {/* Health strip — the store's own numbers, or an honest unavailable. */}
            <div className="flex flex-wrap gap-x-4 gap-y-1 border-b border-border pb-3 text-xs text-muted-foreground" aria-label="Memory health">
              {healthKnown && health ? (
                <>
                  {health.active !== null && <span>{health.active} active</span>}
                  {health.fading !== null && <span>{health.fading} fading</span>}
                  {health.connections !== null && <span>{health.connections} connections</span>}
                  {health.semantic !== null && <span>meaning search {health.semantic ? "on" : "off"}</span>}
                  {health.lastCapture && <span>last capture {health.lastCapture}</span>}
                </>
              ) : (
                <span>Memory health unavailable.</span>
              )}
            </div>

            {notice && (
              <p className="mt-3 text-sm text-emerald-500" role="status">
                {notice}
              </p>
            )}

            {/* Needs attention — contradictions first, then strong-but-fading. */}
            <section aria-label="Needs attention" className="mt-4">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                Needs attention{attention.length ? ` · ${attention.length}` : ""}
              </h3>
              {attention.length ? (
                <ul className="mt-2 space-y-2">
                  {attention.map((item, i) => (
                    <li key={i} className="text-sm">
                      <span className={item.kind === "contradiction" ? "text-red-400" : "text-amber-400"}>
                        {item.kind === "contradiction" ? "Contradiction" : "Fading strong memory"}
                      </span>
                      <span className="text-muted-foreground"> — {item.reason}</span>
                      {item.nodes.map((n) => (
                        <span key={n.id} className="block pl-3">{pick(n)}</span>
                      ))}
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-sm text-muted-foreground">Nothing needs attention.</p>
              )}
            </section>

            {lists && (
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <section aria-label="Strongest memories">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Strongest</h3>
                  {lists.strongest.length ? (
                    <ol className="mt-2 space-y-1">{lists.strongest.map((n) => <li key={n.id}>{pick(n)}</li>)}</ol>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Nothing active yet.</p>
                  )}
                </section>
                <section aria-label="Memories that disagree">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                    Disagree{lists.clashes.length ? ` · ${lists.clashes.length}` : ""}
                  </h3>
                  {lists.clashes.length ? (
                    <ol className="mt-2 space-y-1">
                      {lists.clashes.map(([a, b]) => (
                        <li key={`${a.id}|${b.id}`} className="text-sm">
                          {pick(a)}
                          <span className="text-xs text-muted-foreground"> vs </span>
                          {pick(b)}
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Nothing disagrees.</p>
                  )}
                </section>
                <section aria-label="New this week">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">New this week</h3>
                  {lists.fresh.length ? (
                    <ol className="mt-2 space-y-1">{lists.fresh.map((n) => <li key={n.id}>{pick(n)}</li>)}</ol>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Nothing new in the last 7 days.</p>
                  )}
                </section>
                <section aria-label="What changed in the last 30 days">
                  <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">What changed · 30 days</h3>
                  {changed.length ? (
                    <ol className="mt-2 space-y-1">{changed.slice(0, LIST_MAX).map((n) => <li key={n.id}>{pick(n)}</li>)}</ol>
                  ) : (
                    <p className="mt-2 text-sm text-muted-foreground">Nothing changed in the last 30 days.</p>
                  )}
                </section>
              </div>
            )}

            {/* Ask my memory — recall over this panel's own scope. */}
            <section aria-label="Ask my memory" className="mt-6">
              <h3 className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">Ask {scopeWords}</h3>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <input
                  className="w-64 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                  placeholder="Ask about a memory…"
                  value={askQ}
                  onChange={(e) => setAskQ(e.target.value)}
                  onKeyDown={(e) => { if (e.key === "Enter") void runAsk(); }}
                  aria-label="Ask my memory"
                />
                <Button size="sm" onClick={() => void runAsk()} disabled={askBusy || askQ.trim().length < 2}>
                  {askBusy ? "Asking…" : "Ask"}
                </Button>
              </div>
              {askDegraded && (
                <p className="mt-2 text-xs text-muted-foreground">
                  Meaning search is unavailable right now — no results to show.
                </p>
              )}
              {askHits !== null && !askDegraded && (
                askHits.length ? (
                  <ol className="mt-2 space-y-1">{askHits.slice(0, LIST_MAX).map((h) => <li key={h.id}>{hitButton(h)}</li>)}</ol>
                ) : (
                  <p className="mt-2 text-sm text-muted-foreground">Nothing in {scopeWords} matches that.</p>
                )
              )}
            </section>

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <input
                className="w-64 rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                placeholder="Search memories"
                value={q}
                onChange={(e) => setQ(e.target.value)}
                aria-label="Search memories"
              />
              <label className="flex items-center gap-2 text-sm text-muted-foreground">
                <input type="checkbox" checked={showDormant} onChange={(e) => setShowDormant(e.target.checked)} />
                Fading memories
              </label>
              {clusterData && clusterData.clusters.length > 1 && (
                <label className="flex items-center gap-2 text-sm text-muted-foreground">
                  Cluster
                  <select
                    className="rounded-md border border-input bg-background px-2 py-1.5 text-sm"
                    value={clusterFilter}
                    onChange={(e) => setClusterFilter(e.target.value)}
                    aria-label="Filter by cluster"
                  >
                    <option value="all">All clusters</option>
                    {clusterData.clusters.map((c) => (
                      <option key={c.key} value={c.key}>
                        {c.label} ({c.nodeIds.length})
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <span className="text-sm text-muted-foreground">
                {visible.length} shown · {edges.length} links
              </span>
              <span className="flex-1" />
              <Button variant="outline" size="sm" onClick={() => zoom(1.3)} aria-label="Zoom in">+</Button>
              <Button variant="outline" size="sm" onClick={() => zoom(1 / 1.3)} aria-label="Zoom out">−</Button>
              <Button
                variant="outline"
                size="sm"
                onClick={() => { setView({ x: 0, y: 0, k: 1 }); setMoved({}); }}
              >
                Reset
              </Button>
            </div>
            {needle && (
              <p className="mt-2 text-xs text-muted-foreground" aria-live="polite">
                {semDegraded
                  ? "Meaning search unavailable — showing text matches only."
                  : semHits
                    ? semHits.length
                      ? `Meaning matches from recall: ${semHits.slice(0, LIST_MAX).map((h) => (h.score !== null ? `${Math.round(h.score * 100)}%` : "—")).join(" · ")}`
                      : "No meaning matches — showing text matches only."
                    : "Searching by meaning…"}
              </p>
            )}

            <div className="mt-4 grid gap-4 lg:grid-cols-[1fr_300px]">
              <div>
                <svg
                  ref={svg}
                  viewBox={`0 0 ${W} ${H}`}
                  className="w-full rounded-lg border border-border bg-[#04121f]"
                  role="img"
                  aria-label="Memory graph"
                  onPointerMove={onMove}
                  onPointerUp={(e) => onUp(e, null)}
                  onPointerDown={(e) => onDown(e, null)}
                  onWheel={(e) => { e.preventDefault(); zoom(e.deltaY < 0 ? 1.12 : 1 / 1.12); }}
                >
                  <defs>
                    {(clusterData?.clusters ?? []).map((c, i) => (
                      <radialGradient key={c.key} id={`mg-g-cluster-${i}`} cx="40%" cy="35%" r="70%">
                        <stop offset="0%" stopColor="#ffffff" />
                        <stop offset="35%" stopColor={CLUSTER_COLORS[i % CLUSTER_COLORS.length]} />
                        <stop offset="100%" stopColor={CLUSTER_COLORS[i % CLUSTER_COLORS.length]} stopOpacity={0.45} />
                      </radialGradient>
                    ))}
                    <radialGradient id="mg-g-dormant" cx="40%" cy="35%" r="70%">
                      <stop offset="0%" stopColor="#9fb6c4" />
                      <stop offset="100%" stopColor="#24394a" />
                    </radialGradient>
                  </defs>
                  <g transform={`translate(${view.x} ${view.y}) scale(${view.k})`}>
                    {edges.map((e, i) => {
                      const a = pos(e.source), b = pos(e.target);
                      if (!a || !b) return null;
                      const on = sel && (e.source === sel || e.target === sel);
                      const st = EDGE_STYLE[e.kind];
                      return (
                        <path
                          key={i}
                          d={`M${a.x} ${a.y}Q${(a.x + b.x) / 2 - (b.y - a.y) * 0.12} ${(a.y + b.y) / 2 + (b.x - a.x) * 0.12} ${b.x} ${b.y}`}
                          fill="none"
                          stroke={st.stroke}
                          strokeWidth={on ? 2 : 1.2}
                          strokeDasharray={st.dash}
                          strokeOpacity={on ? 0.95 : sel ? 0.15 : 0.5}
                        />
                      );
                    })}
                    {placed.map((n) => {
                      const p = pos(n.id)!;
                      const r = 4 + n.strength * 9;
                      const dim = (needle && !match(n)) || (sel && n.id !== sel && !neighbors.has(n.id));
                      const ci = clusterData ? clusterData.clusters.findIndex((c) => c.key === clusterData.clusterOf[n.id]) : 0;
                      return (
                        <circle
                          key={n.id}
                          cx={p.x}
                          cy={p.y}
                          r={n.id === hover ? r + 2 : r}
                          tabIndex={0}
                          fill={n.state === "dormant" ? "url(#mg-g-dormant)" : `url(#mg-g-cluster-${Math.max(0, ci)})`}
                          stroke={n.id === sel ? "#ffffff" : "none"}
                          strokeWidth={n.id === sel ? 1.5 : 0}
                          opacity={dim ? 0.25 : 1}
                          style={{ cursor: "pointer" }}
                          onPointerEnter={() => setHover(n.id)}
                          onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
                          onPointerDown={(e) => onDown(e, n.id)}
                          onPointerUp={(e) => { e.stopPropagation(); onUp(e, n.id); }}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") selectNode(n.id); }}
                          aria-label={n.text.slice(0, 80)}
                        >
                          <title>{n.text.slice(0, 120)}</title>
                        </circle>
                      );
                    })}
                    {placed.filter((n) => labeled.has(n.id)).map((n) => {
                      const p = pos(n.id)!;
                      const r = 4 + n.strength * 9;
                      const lines = wrap(n.text);
                      return (
                        <text
                          key={`t${n.id}`}
                          x={p.x}
                          y={p.y + r + 4}
                          fontSize={11}
                          fill="#dbeafe"
                          dominantBaseline="hanging"
                          textAnchor="middle"
                          pointerEvents="none"
                        >
                          {lines.map((l, i) => (
                            <tspan key={i} x={p.x} dy={i === 0 ? 0 : 13}>{l}</tspan>
                          ))}
                        </text>
                      );
                    })}
                  </g>
                </svg>
                <div className="mt-2 flex flex-wrap gap-4 text-xs text-muted-foreground" aria-hidden>
                  <span>● Strong</span>
                  <span>● Fading (grey)</span>
                  {clusterData && clusterData.clusters.length > 1 && <span>Dot color = cluster</span>}
                  <span style={{ color: EDGE_STYLE.supports.stroke }}>— Supports</span>
                  <span style={{ color: EDGE_STYLE.contradicts.stroke }}>— Contradicts</span>
                  <span style={{ color: EDGE_STYLE.distilled.stroke }}>— Distilled</span>
                  <span style={{ color: EDGE_STYLE.link.stroke }}>— Linked</span>
                </div>
              </div>
              <aside aria-live="polite" className="rounded-lg border border-border p-4">
                {selNode ? (
                  <>
                    <p className="text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                      {selNode.state === "dormant" ? "Fading" : "Active"} · strength {Math.round(selNode.strength * 100)}%
                      {selNode.createdAt ? ` · ${new Date(selNode.createdAt).toLocaleDateString()}` : ""}
                      {selNode.author ? ` · kept by ${selNode.author}` : ""}
                    </p>
                    <div className="mt-2 h-1.5 w-full rounded bg-muted" aria-hidden>
                      <div
                        className="h-full rounded bg-cyan-400"
                        style={{ width: `${Math.round(selNode.strength * 100)}%` }}
                      />
                    </div>
                    <p className="mt-3 text-sm leading-relaxed">{selNode.text}</p>
                    {selNode.source && (
                      <p className="mt-3 text-xs text-muted-foreground">
                        Source:{" "}
                        {selNode.source.url ? (
                          <a className="underline underline-offset-2" href={selNode.source.url} target="_blank" rel="noreferrer">
                            {selNode.source.label}
                          </a>
                        ) : (
                          selNode.source.label
                        )}
                      </p>
                    )}
                    {neighbors.size > 0 && (
                      <>
                        <p className="mt-4 text-xs font-semibold uppercase tracking-widest text-muted-foreground">
                          Connected to
                        </p>
                        <ul className="mt-2 space-y-1">
                          {[...neighbors].map((id) => {
                            const m = byId.get(id);
                            const e = edges.find((x) => (x.source === sel && x.target === id) || (x.target === sel && x.source === id));
                            return m ? (
                              <li key={id}>
                                <button className="text-left text-sm text-foreground/90 underline-offset-2 hover:underline" onClick={() => selectNode(id)}>
                                  {e && e.kind !== "link" ? `${e.kind} · ` : ""}{m.text.slice(0, 90)}
                                </button>
                              </li>
                            ) : null;
                          })}
                        </ul>
                      </>
                    )}

                    {/* Correct / forget — writes go through the serving
                        endpoint; the scope is resolved server-side. */}
                    <div className="mt-4 border-t border-border pt-3">
                      {editing ? (
                        <>
                          <label className="text-xs font-semibold uppercase tracking-widest text-muted-foreground" htmlFor="mg-correct-text">
                            Correct this memory
                          </label>
                          <textarea
                            id="mg-correct-text"
                            className="mt-2 w-full rounded-md border border-input bg-background px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-ring"
                            rows={4}
                            maxLength={2000}
                            value={draft}
                            onChange={(e) => setDraft(e.target.value)}
                          />
                          <div className="mt-2 flex gap-2">
                            <Button size="sm" onClick={() => void runAction("correct")} disabled={actionBusy}>
                              {actionBusy ? "Saving…" : "Save correction"}
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setEditing(false)} disabled={actionBusy}>
                              Cancel
                            </Button>
                          </div>
                        </>
                      ) : confirmForget ? (
                        <>
                          <p className="text-sm text-muted-foreground">
                            Forget this memory? It will be archived — not deleted — and stops shaping recall.
                          </p>
                          <div className="mt-2 flex gap-2">
                            <Button size="sm" variant="destructive" onClick={() => void runAction("forget")} disabled={actionBusy}>
                              {actionBusy ? "Forgetting…" : "Forget it"}
                            </Button>
                            <Button variant="outline" size="sm" onClick={() => setConfirmForget(false)} disabled={actionBusy}>
                              Keep it
                            </Button>
                          </div>
                        </>
                      ) : (
                        <div className="flex gap-2">
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => { setDraft(selNode.text); setEditing(true); setActionError(null); }}
                          >
                            Correct
                          </Button>
                          <Button variant="outline" size="sm" onClick={() => setConfirmForget(true)}>
                            Forget
                          </Button>
                        </div>
                      )}
                      {actionError && (
                        <p className="mt-2 text-sm text-red-400" role="alert">
                          {actionError}
                        </p>
                      )}
                    </div>
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Pick a memory from the lists or click a dot to read it — and to correct or
                    forget it. Bigger and brighter means stronger; grey dots are fading from
                    disuse, and dot color groups memories into clusters. Drag to move things,
                    scroll to zoom.
                  </p>
                )}
              </aside>
            </div>
          </>
        )}
      </CardContent>
    </Card>
  );
}

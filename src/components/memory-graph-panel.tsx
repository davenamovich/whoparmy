"use client";

import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import {
  buildMemoryGraphExport,
  exportFileName,
  type MemEdge,
  type MemGraph,
  type MemNode,
} from "@/lib/memory-graph";

/**
 * The memory graph panel — a port of the /agents memory graph view
 * (meme-loop-engine, MemorySection.tsx), simplified to a read-only
 * job: search, pan, zoom, drag, click to read, and export. Same
 * model: node size/brightness = strength, dashed red = memory pairs
 * that contradict, and the three short lists (strongest /
 * disagreements / new this week) above the graph.
 *
 * ONE implementation, two mounts: the operator page
 * (/admin/memory-graph, default props) and the member page
 * (/memory-graph, which passes its own endpoint, empty-state wording
 * and a signed-out fallback). The export is built from the exact
 * graph on screen plus the scope the API said it came from — the
 * panel never names a scope itself.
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
  const [scope, setScope] = useState<{ person: string; project: string }>({ person: "user", project: "global" });
  const [error, setError] = useState<string | null>(null);
  const [notFound, setNotFound] = useState(false);
  const [q, setQ] = useState("");
  const [showDormant, setShowDormant] = useState(true);
  const [sel, setSel] = useState<string | null>(null);
  const [hover, setHover] = useState<string | null>(null);
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [moved, setMoved] = useState<Record<string, { x: number; y: number }>>({});
  const drag = useRef<{ id: string | null; sx: number; sy: number; ox: number; oy: number } | null>(null);
  const svg = useRef<SVGSVGElement>(null);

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
      const data = (await res.json()) as { graph: MemGraph; scope?: { person: string; project: string } };
      setGraph(data.graph);
      if (data.scope?.person) setScope(data.scope);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Couldn't load the memory graph.");
    }
  }, [endpoint, notFoundFallback]);

  useEffect(() => {
    void load();
  }, [load]);

  const visible = useMemo(
    () => (graph ? graph.nodes.filter((n) => showDormant || n.state === "active") : []),
    [graph, showDormant],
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
  const match = (n: MemNode) => !needle || n.text.toLowerCase().includes(needle);
  const selNode = sel ? byId.get(sel) ?? null : null;
  const lists = useMemo(() => (graph ? memoryLists(graph) : null), [graph]);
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
    if (needle) for (const n of placed) if (n.text.toLowerCase().includes(needle)) s.add(n.id);
    return s;
  }, [placed, view.k, sel, needle, neighbors, hover]);

  const zoom = (f: number) =>
    setView((v) => {
      const k = Math.max(0.4, Math.min(4, v.k * f));
      const c = { x: W / 2, y: H / 2 };
      return { k, x: c.x - ((c.x - v.x) / v.k) * k, y: c.y - ((c.y - v.y) / v.k) * k };
    });

  const toSvg = (cx: number, cy: number) => {
    const r = svg.current!.getBoundingClientRect();
    return { x: ((cx - r.left) / r.width) * W, y: ((cy - r.top) / r.height) * H };
  };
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
    if (d && Math.abs(e.clientX - d.sx) < 4 && Math.abs(e.clientY - d.sy) < 4) setSel(id);
  };

  function exportJson() {
    if (!graph) return;
    const out = buildMemoryGraphExport(graph, scope, new Date().toISOString());
    const blob = new Blob([JSON.stringify(out, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = exportFileName(new Date());
    a.click();
    URL.revokeObjectURL(url);
  }

  const pick = (n: MemNode) => (
    <button
      className="block w-full truncate text-left text-sm text-foreground/90 underline-offset-2 hover:underline"
      onClick={() => setSel(n.id)}
      aria-pressed={n.id === sel}
    >
      {n.text}
    </button>
  );

  if (notFound && notFoundFallback) return <>{notFoundFallback}</>;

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
            {lists && (
              <div className="grid gap-4 sm:grid-cols-3">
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
              </div>
            )}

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
                    <radialGradient id="mg-g-active" cx="40%" cy="35%" r="70%">
                      <stop offset="0%" stopColor="#ffffff" />
                      <stop offset="28%" stopColor="#b8fbff" />
                      <stop offset="62%" stopColor="#00d4ff" />
                      <stop offset="100%" stopColor="#0369a1" />
                    </radialGradient>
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
                      return (
                        <circle
                          key={n.id}
                          cx={p.x}
                          cy={p.y}
                          r={n.id === hover ? r + 2 : r}
                          tabIndex={0}
                          fill={`url(#mg-g-${n.state === "dormant" ? "dormant" : "active"})`}
                          stroke={n.id === sel ? "#ffffff" : "none"}
                          strokeWidth={n.id === sel ? 1.5 : 0}
                          opacity={dim ? 0.25 : 1}
                          style={{ cursor: "pointer" }}
                          onPointerEnter={() => setHover(n.id)}
                          onPointerLeave={() => setHover((h) => (h === n.id ? null : h))}
                          onPointerDown={(e) => onDown(e, n.id)}
                          onPointerUp={(e) => { e.stopPropagation(); onUp(e, n.id); }}
                          onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") setSel(n.id); }}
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
                  <span>● Fading</span>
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
                                <button className="text-left text-sm text-foreground/90 underline-offset-2 hover:underline" onClick={() => setSel(id)}>
                                  {e && e.kind !== "link" ? `${e.kind} · ` : ""}{m.text.slice(0, 90)}
                                </button>
                              </li>
                            ) : null;
                          })}
                        </ul>
                      </>
                    )}
                  </>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    Pick a memory from the lists or click a dot to read it. Bigger and brighter
                    means stronger; dim dots are fading from disuse. Drag to move things, scroll to zoom.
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

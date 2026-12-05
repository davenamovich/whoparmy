import { NextResponse } from "next/server";
import { getSessionOperator } from "@/lib/site-gate";
import {
  correctBridgeMemory,
  fetchBridgeMemoryGraph,
  fetchBridgeMemoryHealth,
  searchBridgeMemory,
  MemoryGraphError,
  MEMORY_GRAPH_SCOPE,
} from "@/lib/memory-graph-server";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The operator memory graph (Mnemos Bridge), as JSON.
 *
 * Designated-operator session only; everyone else gets a 404,
 * matching the other /api/admin routes. The bridge read happens
 * server-side (lib/memory-graph-server): the bridge token is a
 * server env var and never reaches the browser — this route returns
 * only the normalized graph (nodes + edges), the same payload the
 * page renders and the export downloads.
 *
 * Slice 1/2 additions (2026-12-05) ride the same gate and the same
 * house scope (MEMORY_GRAPH_SCOPE): GET also returns the parsed
 * mnemos_health card (null when unavailable — the panel says so),
 * GET ?q= runs semantic recall, and POST corrects/forgets one
 * memory via mnemos_correct (forget = archive, never hard delete),
 * mirroring the member route's validation.
 */
export async function GET(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const q = new URL(request.url).searchParams.get("q");
  if (q !== null) {
    const query = q.trim().slice(0, 500);
    if (query.length < 2) {
      return NextResponse.json(
        { search: { query, hits: [], degraded: false }, scope: MEMORY_GRAPH_SCOPE },
        { headers: { "Cache-Control": "no-store" } },
      );
    }
    const hits = await searchBridgeMemory(MEMORY_GRAPH_SCOPE.person, query, MEMORY_GRAPH_SCOPE.project).catch(() => null);
    return NextResponse.json(
      { search: { query, hits: hits ?? [], degraded: hits === null }, scope: MEMORY_GRAPH_SCOPE },
      { headers: { "Cache-Control": "no-store" } },
    );
  }
  try {
    const graph = await fetchBridgeMemoryGraph();
    const health = await fetchBridgeMemoryHealth().catch(() => null);
    return NextResponse.json(
      { graph, scope: MEMORY_GRAPH_SCOPE, health },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const status = err instanceof MemoryGraphError ? err.status : 502;
    const message = err instanceof MemoryGraphError ? err.message : "The memory bridge did not answer.";
    return NextResponse.json({ error: message }, { status });
  }
}

const ENGRAM_ID = /^engram_[A-Za-z0-9]+$/;
const MAX_CORRECTION = 2000;

export async function POST(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const body = (await request.json().catch(() => null)) as { action?: unknown; id?: unknown; text?: unknown } | null;
  const id = typeof body?.id === "string" ? body.id : "";
  if (!ENGRAM_ID.test(id)) {
    return NextResponse.json({ error: "That memory id is not valid." }, { status: 400 });
  }
  if (body?.action === "forget") {
    const ok = await correctBridgeMemory(MEMORY_GRAPH_SCOPE.person, id, "Forgotten at the operator's request from the memory graph.", "forget");
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Memory could not be reached to forget that. Try again." }, { status: 502 });
  }
  if (body?.action === "correct") {
    const text = typeof body.text === "string" ? body.text.trim() : "";
    if (!text || text.length > MAX_CORRECTION) {
      return NextResponse.json({ error: "Write the corrected memory in your own words (up to 2000 characters)." }, { status: 400 });
    }
    const ok = await correctBridgeMemory(MEMORY_GRAPH_SCOPE.person, id, text, "update");
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Memory could not be reached to save that. Try again." }, { status: 502 });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

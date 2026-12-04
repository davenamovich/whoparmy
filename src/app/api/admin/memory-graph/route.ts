import { NextResponse } from "next/server";
import { getSessionOperator } from "@/lib/site-gate";
import { fetchBridgeMemoryGraph, MemoryGraphError, MEMORY_GRAPH_SCOPE } from "@/lib/memory-graph-server";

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
 */
export async function GET() {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404 });
  try {
    const graph = await fetchBridgeMemoryGraph();
    return NextResponse.json(
      { graph, scope: MEMORY_GRAPH_SCOPE },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const status = err instanceof MemoryGraphError ? err.status : 502;
    const message = err instanceof MemoryGraphError ? err.message : "The memory bridge did not answer.";
    return NextResponse.json({ error: message }, { status });
  }
}

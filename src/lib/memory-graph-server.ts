import { normalizeBridgeGraph, type MemGraph } from "@/lib/memory-graph";

/**
 * Server-side read of the Mnemos Bridge memory graph.
 *
 * The bridge token lives ONLY in the whoparmy server's environment
 * (MNEMOS_BRIDGE_TOKEN, set on the Railway service) and is sent
 * server→server to the bridge's house-token-only
 * GET /admin/memory-graph. It is never rendered, never sent to the
 * browser, and never logged — errors below carry the failure shape
 * (status / error class), never the credential or the payload.
 */

export const MEMORY_GRAPH_SCOPE = { person: "user", project: "global" } as const;

export class MemoryGraphError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function fetchBridgeMemoryGraph(): Promise<MemGraph> {
  const base = process.env.MNEMOS_BRIDGE_URL?.trim().replace(/\/+$/, "");
  const token = process.env.MNEMOS_BRIDGE_TOKEN?.trim();
  if (!base || !token) {
    throw new MemoryGraphError("Memory graph is not configured on this server.", 503);
  }
  const url = `${base}/admin/memory-graph?person=${encodeURIComponent(MEMORY_GRAPH_SCOPE.person)}&project=${encodeURIComponent(MEMORY_GRAPH_SCOPE.project)}`;
  let res: Response;
  try {
    res = await fetch(url, {
      headers: { Authorization: `Bearer ${token}` },
      signal: AbortSignal.timeout(20_000),
      cache: "no-store",
    });
  } catch {
    throw new MemoryGraphError("The memory bridge did not answer.", 502);
  }
  if (!res.ok) {
    throw new MemoryGraphError(`The memory bridge answered ${res.status}.`, 502);
  }
  const payload: unknown = await res.json().catch(() => null);
  if (!payload || typeof payload !== "object") {
    throw new MemoryGraphError("The memory bridge answered something unexpected.", 502);
  }
  return normalizeBridgeGraph(payload);
}

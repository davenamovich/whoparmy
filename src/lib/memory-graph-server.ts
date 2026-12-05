import {
  normalizeBridgeGraph,
  parseMnemosHealth,
  parseRecallHits,
  type MemGraph,
  type MemHealth,
  type RecallHit,
} from "@/lib/memory-graph";
import { bridgeCallResult, mnemosCorrect } from "@/lib/mnemos-bridge";

/**
 * Server-side read of the Mnemos Bridge memory graph.
 *
 * The bridge token lives ONLY in the whoparmy server's environment
 * (MNEMOS_BRIDGE_TOKEN, set on the Railway service) and is sent
 * server→server to the bridge's house-token-only
 * GET /admin/memory-graph. It is never rendered, never sent to the
 * browser, and never logged — errors below carry the failure shape
 * (status / error class), never the credential or the payload.
 *
 * The scope is a parameter because two gates read through here: the
 * operator page (Dave's house scope, MEMORY_GRAPH_SCOPE) and the
 * member page (/memory-graph), whose route passes the SIGNED-IN
 * member's own scope — derived from their session server-side, never
 * from anything the browser sent. The bridge endpoint stays
 * house-token-only either way; a member token is rejected there.
 */

export const MEMORY_GRAPH_SCOPE = { person: "user", project: "global" } as const;

export class MemoryGraphError extends Error {
  readonly status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

export async function fetchBridgeMemoryGraph(
  person: string = MEMORY_GRAPH_SCOPE.person,
  project: string = MEMORY_GRAPH_SCOPE.project,
): Promise<MemGraph> {
  const base = process.env.MNEMOS_BRIDGE_URL?.trim().replace(/\/+$/, "");
  const token = process.env.MNEMOS_BRIDGE_TOKEN?.trim();
  if (!base || !token) {
    throw new MemoryGraphError("Memory graph is not configured on this server.", 503);
  }
  const url = `${base}/admin/memory-graph?person=${encodeURIComponent(person)}&project=${encodeURIComponent(project)}`;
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

// ─── Slice 1/2 server calls (MCP bridge tools, via mnemos-bridge) ───
//
// The graph payload above rides the bridge's REST endpoint; health,
// recall and correct ride its MCP tools through lib/mnemos-bridge —
// the one established client, which scopes every call by the person
// header and keeps the token server-side. Each wrapper here returns
// null / false on any bridge failure so the routes can degrade
// honestly (health unavailable, substring-only search) instead of
// failing the whole graph read.

/** The scope's health card, parsed — null when the bridge did not
 *  answer or the card carried nothing recognizable. */
export async function fetchBridgeMemoryHealth(
  person: string = MEMORY_GRAPH_SCOPE.person,
  project: string = MEMORY_GRAPH_SCOPE.project,
): Promise<MemHealth | null> {
  const r = await bridgeCallResult(person, "mnemos_health", {}, { project });
  if (!r.ok) return null;
  return parseMnemosHealth(r.text);
}

/** Semantic recall for one query in one scope — hits ranked as the
 *  bridge returned them, best first. Null = recall unavailable (the
 *  caller degrades to substring and says so); [] = recall answered
 *  and matched nothing. */
export async function searchBridgeMemory(
  person: string,
  query: string,
  project: string = MEMORY_GRAPH_SCOPE.project,
): Promise<RecallHit[] | null> {
  const r = await bridgeCallResult(person, "mnemos_recall", { query }, { project });
  if (!r.ok) return null;
  const hits = parseRecallHits(r.text);
  return [...hits].sort((a, b) => (b.score ?? -1) - (a.score ?? -1));
}

/** Correct (update) or forget (archive — Mnemos never hard-deletes)
 *  one memory in the caller's scope. True only when the bridge
 *  confirmed the change. Same mnemos_correct call the /bridge-code
 *  Memory card uses, signed as the memory graph. */
export async function correctBridgeMemory(
  person: string,
  targetId: string,
  correction: string,
  action: "update" | "forget",
): Promise<boolean> {
  return mnemosCorrect(person, targetId, correction, action, {
    signedAs: "plunderandriffle.com memory graph",
  });
}

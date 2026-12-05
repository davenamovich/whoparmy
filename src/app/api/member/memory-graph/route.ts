import { NextResponse } from "next/server";
import { getWhopUser, isDesignatedOperator, UnauthorizedError } from "@/lib/auth";
import { HOUSE_PERSON, mnemosPersonFor } from "@/lib/mnemos-bridge";
import {
  correctBridgeMemory,
  fetchBridgeMemoryGraph,
  fetchBridgeMemoryHealth,
  searchBridgeMemory,
  MemoryGraphError,
} from "@/lib/memory-graph-server";
import type { MemGraph, MemHealth, RecallHit } from "@/lib/memory-graph";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * The member memory graph (Mnemos Bridge), as JSON — the data behind
 * /memory-graph, where each signed-in member sees THEIR OWN agent's
 * memory graph (the placement the meme-loop /agents original always
 * had; Dave, 2026-12-03).
 *
 * Scope comes from the session, NEVER from the request: the handler
 * receives whatever person/project the client asked for only to make
 * the disregard explicit and testable — the scope it reads is always
 * resolved here, from the signed-in user:
 *
 *   - a regular member → `member-<whoparmy User.id>` — the User
 *     record's cuid primary key, via mnemosPersonFor (the same scope
 *     the member-token mint in the mnemos-agent37-setup skill targets
 *     and /api/bridge/memory reads). User.id is the one identifier
 *     that is always present, unique and stable; whopId is nullable
 *     and the bot-engine id belongs to a different system.
 *   - a designated operator → the house scope (HOUSE_PERSON), the
 *     standing rule (2026-11-18) that Dave's own member view shows
 *     his house memory.
 *
 * The bridge read itself is server-side (lib/memory-graph-server)
 * with the house token; the bridge endpoint stays house-token-only
 * and a member token is rejected there. The browser receives only the
 * normalized graph (nodes + edges) — never the token, never the
 * mnemos_context digest.
 *
 * No session → 404, the member-API convention (/api/bridge/memory):
 * a signed-out probe learns nothing, not even that this exists.
 */

export interface MemberGraphUser {
  id: string;
  whopId: string | null;
  whopUsername: string | null;
}

export interface MemberMemoryGraphDeps {
  fetchGraph: (person: string, project: string) => Promise<MemGraph>;
  fetchHealth?: (person: string, project: string) => Promise<MemHealth | null>;
  search?: (person: string, query: string, project: string) => Promise<RecallHit[] | null>;
  correct?: (person: string, targetId: string, correction: string, action: "update" | "forget") => Promise<boolean>;
}

const defaultDeps: Required<MemberMemoryGraphDeps> = {
  fetchGraph: (person, project) => fetchBridgeMemoryGraph(person, project),
  fetchHealth: (person, project) => fetchBridgeMemoryHealth(person, project),
  search: (person, query, project) => searchBridgeMemory(person, query, project),
  correct: (person, targetId, correction, action) => correctBridgeMemory(person, targetId, correction, action),
};

function withDefaults(deps: MemberMemoryGraphDeps): Required<MemberMemoryGraphDeps> {
  return { ...defaultDeps, ...deps };
}

/** The ONLY scope resolution for the member graph. One line to change
 *  if the id scheme ever moves — and it must move together with
 *  mnemosPersonFor and the member-token mint, or the page and the
 *  member's agent would read different memories. */
export function memberMemoryGraphScope(user: MemberGraphUser): { person: string; project: string } {
  if (isDesignatedOperator(user)) return { person: HOUSE_PERSON, project: "global" };
  return { person: mnemosPersonFor(user.id), project: "global" };
}

export async function handleMemberMemoryGraphGet(
  user: MemberGraphUser,
  // Whatever scope the client TRIED to name. Accepted so the refusal
  // is visible in one place and covered by tests: it is never used.
  _clientParams?: { person?: string | null; project?: string | null },
  deps: MemberMemoryGraphDeps = defaultDeps,
) {
  const scope = memberMemoryGraphScope(user);
  const d = withDefaults(deps);
  try {
    const graph = await d.fetchGraph(scope.person, scope.project);
    // Health rides along, best-effort: a failed health call must
    // never fail the graph — the panel shows "health unavailable".
    const health = await d.fetchHealth(scope.person, scope.project).catch(() => null);
    return NextResponse.json(
      { graph, scope, health },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const status = err instanceof MemoryGraphError ? err.status : 502;
    const message = err instanceof MemoryGraphError ? err.message : "The memory bridge did not answer.";
    return NextResponse.json({ error: message }, { status });
  }
}

/**
 * Semantic search / ask-my-memory over the member's OWN scope (the
 * same server-side resolution as the graph read). `degraded: true`
 * means recall did not answer — the panel falls back to substring
 * matching and says so, rather than pretending no match exists.
 */
export async function handleMemberMemoryGraphSearch(
  user: MemberGraphUser,
  query: string,
  deps: MemberMemoryGraphDeps = defaultDeps,
) {
  const scope = memberMemoryGraphScope(user);
  const d = withDefaults(deps);
  const q = query.trim().slice(0, 500);
  if (q.length < 2) {
    return NextResponse.json({ search: { query: q, hits: [], degraded: false }, scope }, { headers: { "Cache-Control": "no-store" } });
  }
  const hits = await d.search(scope.person, q, scope.project).catch(() => null);
  return NextResponse.json(
    { search: { query: q, hits: hits ?? [], degraded: hits === null }, scope },
    { headers: { "Cache-Control": "no-store" } },
  );
}

const ENGRAM_ID = /^engram_[A-Za-z0-9]+$/;
const MAX_CORRECTION = 2000;

/**
 * Correct / forget one memory in the member's OWN scope — the same
 * validation and mnemos_correct semantics as the /bridge-code
 * Memory card (route.ts there), with the scope resolved here from
 * the session. Forget = Mnemos archive, never a hard delete.
 */
export async function handleMemberMemoryGraphPost(
  user: MemberGraphUser,
  body: unknown,
  deps: MemberMemoryGraphDeps = defaultDeps,
) {
  const scope = memberMemoryGraphScope(user);
  const d = withDefaults(deps);
  const b = (body ?? {}) as { action?: unknown; id?: unknown; text?: unknown };
  const id = typeof b.id === "string" ? b.id : "";
  if (!ENGRAM_ID.test(id)) {
    return NextResponse.json({ error: "That memory id is not valid." }, { status: 400 });
  }
  if (b.action === "forget") {
    const ok = await d.correct(scope.person, id, "Forgotten at the member's request from their memory graph.", "forget");
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Memory could not be reached to forget that. Try again." }, { status: 502 });
  }
  if (b.action === "correct") {
    const text = typeof b.text === "string" ? b.text.trim() : "";
    if (!text || text.length > MAX_CORRECTION) {
      return NextResponse.json({ error: "Write the corrected memory in your own words (up to 2000 characters)." }, { status: 400 });
    }
    const ok = await d.correct(scope.person, id, text, "update");
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Memory could not be reached to save that. Try again." }, { status: 502 });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

export async function GET(request: Request) {
  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
  const params = new URL(request.url).searchParams;
  const q = params.get("q");
  if (q !== null) return handleMemberMemoryGraphSearch(user, q);
  return handleMemberMemoryGraphGet(user, {
    person: params.get("person"),
    project: params.get("project"),
  });
}

export async function POST(request: Request) {
  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ error: "Not found" }, { status: 404 });
    }
    throw err;
  }
  const body = await request.json().catch(() => null);
  return handleMemberMemoryGraphPost(user, body);
}

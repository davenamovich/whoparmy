import { NextResponse } from "next/server";
import { getWhopUser, isDesignatedOperator, UnauthorizedError } from "@/lib/auth";
import { HOUSE_PERSON, mnemosPersonFor } from "@/lib/mnemos-bridge";
import { fetchBridgeMemoryGraph, MemoryGraphError } from "@/lib/memory-graph-server";
import type { MemGraph } from "@/lib/memory-graph";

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
}

const defaultDeps: MemberMemoryGraphDeps = {
  fetchGraph: (person, project) => fetchBridgeMemoryGraph(person, project),
};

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
  try {
    const graph = await deps.fetchGraph(scope.person, scope.project);
    return NextResponse.json(
      { graph, scope },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    const status = err instanceof MemoryGraphError ? err.status : 502;
    const message = err instanceof MemoryGraphError ? err.message : "The memory bridge did not answer.";
    return NextResponse.json({ error: message }, { status });
  }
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
  return handleMemberMemoryGraphGet(user, {
    person: params.get("person"),
    project: params.get("project"),
  });
}

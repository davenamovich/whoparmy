import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { botBaseUrl, BridgeError, getMemberEngineKey, type MemberKeyResult } from "@/lib/muse-bridge";
import type { User } from "@prisma/client";

export const runtime = "nodejs";

/**
 * The /keys Agent37 render panel's API (Dave, 2026-11-30): a thin
 * proxy to the bot's own /api/agent37/render routes — the SAME routes
 * the hub render panel calls, with ONE implementation bot-side. This
 * is the one-click replacement for the old paste-a-worker field: the
 * bot creates the member's Agent37 account (or takes their key),
 * stands the render worker up on it, generates its token itself and
 * saves it — the member never pastes a worker address or a
 * RECORD_API_TOKEN again.
 *
 * Identity works exactly like the /api/agent37/instance proxy: the
 * signed-in member's derived bridge agent key, fetched server-side
 * the way getBridgeAccountView obtains it (getMemberEngineKey: per
 * request, memory-cached, never stored here, never sent to the
 * browser). The bot resolves that key to the member's own engine
 * record, so a member can only ever reach their own renderer.
 *
 * Pass-through rule: the bot's status and body go back to the browser
 * verbatim — its errors are the member-facing truth (terms not
 * accepted, wallet short, a different worker already saved) and are
 * never converted to zeros, empties or a guessed success. The
 * member's Agent37 key rides the account POST body to the bot once;
 * it is never logged here and never appears in any response.
 *
 * No session → 404, the member-API convention (cf. /api/admin/*):
 * a signed-out probe learns nothing, not even that this exists.
 *
 * The handler cores are exported with injectable deps so the route
 * tests exercise the gate + forwarding without a session or engine
 * (same pattern as /api/agent37/instance).
 */

export interface Agent37RenderBotReply {
  status: number;
  text: string;
}

export interface Agent37RenderDeps {
  getUser: () => Promise<User>;
  getKey: (user: User) => Promise<MemberKeyResult>;
  callBot: (key: string, method: "GET" | "POST" | "DELETE", path: string, body?: unknown) => Promise<Agent37RenderBotReply>;
}

/** The bot's POST actions under /api/agent37/render — the only
 *  segments the [action] route will forward. Anything else is a 404
 *  before a key is fetched or the bot is called. */
export const RENDER_ACTIONS = ["account", "top-up", "start", "test"] as const;
export type RenderAction = (typeof RENDER_ACTIONS)[number];

/** Per-method ceilings, mirroring the instance proxy: a start waits
 *  on the new worker's health checks bot-side, so POST gets the long
 *  budget. */
const BOT_TIMEOUT_MS = { GET: 30_000, DELETE: 120_000, POST: 240_000 } as const;

export const realRenderDeps: Agent37RenderDeps = {
  getUser: () => getWhopUser(),
  getKey: (user) => getMemberEngineKey(user),
  callBot: async (key, method, path, body) => {
    let res: Response;
    try {
      res = await fetch(`${botBaseUrl()}/api/agent37/render${path}`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: ["Bearer", key].join(" ") },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(BOT_TIMEOUT_MS[method]),
      });
    } catch {
      throw new BridgeError(502, "BOT_UNREACHABLE", "The Plunder & Riffle engine did not answer. Nothing was changed; try again in a moment.");
    }
    return { status: res.status, text: await res.text() };
  },
};

function json(body: Record<string, unknown>, status: number): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function passthrough(reply: Agent37RenderBotReply): Response {
  return new Response(reply.text, {
    status: reply.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function forward(method: "GET" | "POST" | "DELETE", path: string, body: unknown, deps: Agent37RenderDeps): Promise<Response> {
  try {
    const user = await deps.getUser();
    const member = await deps.getKey(user);
    const reply = await deps.callBot(member.key, method, path, body);
    return passthrough(reply);
  } catch (err) {
    if (err instanceof UnauthorizedError) return json({ error: "Not found" }, 404);
    if (err instanceof BridgeError) return json({ error: err.message, code: err.code }, err.status);
    return json({ error: "Could not reach the engine. Try again in a moment." }, 500);
  }
}

export async function handleRenderGet(deps: Agent37RenderDeps): Promise<Response> {
  return forward("GET", "", undefined, deps);
}

export async function handleRenderPost(action: string, body: unknown, deps: Agent37RenderDeps): Promise<Response> {
  if (!(RENDER_ACTIONS as readonly string[]).includes(action)) return json({ error: "Not found" }, 404);
  return forward("POST", `/${action}`, body, deps);
}

export async function handleRenderDelete(body: unknown, deps: Agent37RenderDeps): Promise<Response> {
  // The bot's delete is confirm-gated; a body-less call from our own
  // panel still means exactly one thing, so the confirm is supplied
  // here rather than failing the member on a technicality.
  return forward("DELETE", "", body ?? { confirm: true }, deps);
}

export async function GET() {
  const res = await handleRenderGet(realRenderDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

async function readBody(req: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await req.json() };
  } catch {
    return { ok: false };
  }
}

export async function DELETE(req: Request) {
  const parsed = await readBody(req);
  const res = await handleRenderDelete(parsed.ok ? parsed.body : null, realRenderDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

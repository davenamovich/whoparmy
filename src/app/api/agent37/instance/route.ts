import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { botBaseUrl, BridgeError, getMemberEngineKey, type MemberKeyResult } from "@/lib/muse-bridge";
import type { User } from "@prisma/client";

export const runtime = "nodejs";

/**
 * The /keys Agent37 panel's API (Dave, 2026-11-30): a thin proxy to
 * the bot's own /api/agent37/instance — the SAME routes the hub panel
 * calls, with ONE implementation bot-side. This app only supplies the
 * identity: the signed-in member's derived bridge agent key, fetched
 * server-side exactly the way getBridgeAccountView obtains it
 * (getMemberEngineKey: per request, memory-cached, never stored here,
 * never sent to the browser). The bot resolves that key to the
 * member's own engine record, so a member can only ever reach their
 * own instance.
 *
 * Pass-through rule: the bot's status and body go back to the browser
 * verbatim — its errors are the member-facing truth (already refused,
 * switched off, bad token) and are never converted to zeros, empties
 * or a guessed success. The BotFather token rides the POST body to
 * the bot once; it is never logged here and never appears in any
 * response (the bot's own replies carry instance state only).
 *
 * No session → 404, the member-API convention (cf. /api/admin/*):
 * a signed-out probe learns nothing, not even that this exists.
 *
 * The handler cores are exported with injectable deps so the route
 * tests exercise the gate + forwarding without a session or engine
 * (same pattern as /api/bridge/keys).
 */

export interface Agent37BotReply {
  status: number;
  text: string;
}

export interface Agent37Deps {
  getUser: () => Promise<User>;
  getKey: (user: User) => Promise<MemberKeyResult>;
  callBot: (key: string, method: "GET" | "POST" | "DELETE", body?: unknown) => Promise<Agent37BotReply>;
}

/** Per-method ceilings: a create waits on the new instance's health
 *  check bot-side (~2 minutes), so POST gets the MCP call's budget. */
const BOT_TIMEOUT_MS = { GET: 30_000, DELETE: 120_000, POST: 240_000 } as const;

const realDeps: Agent37Deps = {
  getUser: () => getWhopUser(),
  getKey: (user) => getMemberEngineKey(user),
  callBot: async (key, method, body) => {
    let res: Response;
    try {
      res = await fetch(`${botBaseUrl()}/api/agent37/instance`, {
        method,
        headers: { "Content-Type": "application/json", Authorization: ["Bearer", key].join(" ") },
        ...(body !== undefined ? { body: JSON.stringify(body) } : {}),
        signal: AbortSignal.timeout(BOT_TIMEOUT_MS[method]),
      });
    } catch {
      throw new BridgeError(502, "BOT_UNREACHABLE", "The Plunder & Riffle engine did not answer. Nothing was charged; try again in a moment.");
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

function passthrough(reply: Agent37BotReply): Response {
  return new Response(reply.text, {
    status: reply.status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

async function forward(method: "GET" | "POST" | "DELETE", body: unknown, deps: Agent37Deps): Promise<Response> {
  try {
    const user = await deps.getUser();
    const member = await deps.getKey(user);
    const reply = await deps.callBot(member.key, method, body);
    return passthrough(reply);
  } catch (err) {
    if (err instanceof UnauthorizedError) return json({ error: "Not found" }, 404);
    if (err instanceof BridgeError) return json({ error: err.message, code: err.code }, err.status);
    return json({ error: "Could not reach the engine. Try again in a moment." }, 500);
  }
}

export async function handleAgent37Get(deps: Agent37Deps): Promise<Response> {
  return forward("GET", undefined, deps);
}

export async function handleAgent37Post(body: unknown, deps: Agent37Deps): Promise<Response> {
  return forward("POST", body, deps);
}

export async function handleAgent37Delete(body: unknown, deps: Agent37Deps): Promise<Response> {
  // The bot's delete is confirm-gated; a body-less call from our own
  // panel still means exactly one thing, so the confirm is supplied
  // here rather than failing the member on a technicality.
  return forward("DELETE", body ?? { confirm: true }, deps);
}

export async function GET() {
  const res = await handleAgent37Get(realDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

async function readBody(req: Request): Promise<{ ok: true; body: unknown } | { ok: false }> {
  try {
    return { ok: true, body: await req.json() };
  } catch {
    return { ok: false };
  }
}

export async function POST(req: Request) {
  const parsed = await readBody(req);
  if (!parsed.ok) {
    return NextResponse.json({ error: "That request was not readable. Nothing was created." }, { status: 400 });
  }
  const res = await handleAgent37Post(parsed.body, realDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

export async function DELETE(req: Request) {
  const parsed = await readBody(req);
  const res = await handleAgent37Delete(parsed.ok ? parsed.body : null, realDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

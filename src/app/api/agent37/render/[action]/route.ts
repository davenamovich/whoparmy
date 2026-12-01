import { NextResponse } from "next/server";
import { handleRenderPost, realRenderDeps } from "../route";

export const runtime = "nodejs";

/**
 * The render proxy's POST actions (account / top-up / start / test):
 * a thin wrapper over the handler core in ../route, which owns the
 * session gate, the derived-key forwarding and the action allowlist
 * (an unknown action is a 404 there, before anything is touched).
 */

export async function POST(req: Request, { params }: { params: Promise<{ action: string }> }) {
  const { action } = await params;
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "That request was not readable. Nothing was changed." }, { status: 400 });
  }
  const res = await handleRenderPost(action, body, realRenderDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

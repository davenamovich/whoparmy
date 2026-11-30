import { NextRequest, NextResponse } from "next/server";
import { canUseForMcp, tokenKind } from "@/lib/update-token-core";
import { verifyBridgeToken } from "@/lib/muse-bridge";
import { SUPPORT_TOOLS, callSupportTool, isSupportTool } from "@/lib/support/tools";

export const runtime = "nodejs";
export const maxDuration = 120;

/**
 * POST /api/support/mcp — the P&R Support Desk as a formal MCP
 * connection (Dave, 2026-11-30).
 *
 * A member's agent adds this server once — URL
 * https://whop.plunderandriffle.com/api/support/mcp, header
 * Authorization: Bearer <the member's bridge token> — and the three
 * support tools (support_diagnose, support_report, support_reply_check)
 * sit in its tool list permanently, separate from the content bridge.
 * Same handlers as the bridge's built-in support family, same ticket
 * queue. Auth is the member's existing bridge token: no new key, and
 * never a raw P&R API key — new accounts go through the bridge.
 */

interface RpcRequest {
  jsonrpc?: string;
  id?: string | number | null;
  method?: string;
  params?: Record<string, unknown>;
}

function rpcResult(id: RpcRequest["id"], result: unknown) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, result },
    { headers: { "Cache-Control": "no-store" } },
  );
}

function rpcError(id: RpcRequest["id"], code: number, message: string, status = 200) {
  return NextResponse.json(
    { jsonrpc: "2.0", id: id ?? null, error: { code, message } },
    { status, headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  const auth = req.headers.get("authorization") ?? "";
  const token = /^Bearer\s+(\S+)$/i.exec(auth.trim())?.[1] ?? null;

  let body: RpcRequest;
  try {
    body = (await req.json()) as RpcRequest;
  } catch {
    return rpcError(null, -32700, "Parse error", 400);
  }
  const { id, method } = body;
  if (id === undefined || id === null) return new NextResponse(null, { status: 202 });

  if (method === "ping") return rpcResult(id, {});
  if (method === "initialize") {
    const params = (body.params ?? {}) as { protocolVersion?: string };
    return rpcResult(id, {
      protocolVersion: typeof params.protocolVersion === "string" ? params.protocolVersion : "2025-03-26",
      capabilities: { tools: {} },
      serverInfo: { name: "plunder-riffle-support", version: "1.0.0" },
    });
  }

  if (tokenKind(token) === "update" && !canUseForMcp("update")) {
    return rpcError(id, -32001, "The update token can't use the support desk. Connect with the member's bridge token.", 403);
  }
  const session = await verifyBridgeToken(token);
  if (!session) {
    return rpcError(id, -32001, "Bridge token missing, expired or revoked. The member generates a fresh pairing code on /bridge-code and the agent exchanges it again.", 401);
  }

  if (method === "tools/list") return rpcResult(id, { tools: SUPPORT_TOOLS });
  if (method === "tools/call") {
    const params = (body.params ?? {}) as { name?: unknown; arguments?: unknown };
    const name = typeof params.name === "string" ? params.name : "";
    if (!name) return rpcError(id, -32602, "Missing tool name");
    if (!isSupportTool(name)) {
      return rpcResult(id, {
        isError: true,
        content: [{ type: "text", text: `${name} is not a support tool. This connection is the P&R Support Desk only: support_diagnose, support_report, support_reply_check. Content generation lives on the bridge connection.` }],
      });
    }
    const args = (params.arguments && typeof params.arguments === "object" ? params.arguments : {}) as Record<string, unknown>;
    return rpcResult(id, await callSupportTool(session.user, name, args, session.scope, session.tokenId));
  }
  return rpcError(id, -32601, `Method not supported by the support desk: ${method ?? ""}`);
}

export async function GET() {
  return NextResponse.json(
    { error: "This MCP endpoint is POST-only. Connect with a bridge token; see https://whop.plunderandriffle.com/bridge-code" },
    { status: 405 },
  );
}

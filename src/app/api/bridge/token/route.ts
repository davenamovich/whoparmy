import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import {
  BridgeError,
  MAX_BUDGET_CREDITS,
  assertBridgeEligible,
  getMemberEngineKey,
  mintBridgeToken,
  type BridgeScope,
} from "@/lib/muse-bridge";
import type { User } from "@prisma/client";

export const runtime = "nodejs";

/**
 * POST /api/bridge/token — the "Save this connection in my Muse" mint
 * (Dave, 2026-12-02, Option 2).
 *
 * Bridge tokens are stored ONLY as SHA-256 hashes, so a token an agent
 * received from /api/bridge/exchange can never be shown again — not to
 * the member, not to Muse. This route is the member-facing fix: a
 * signed-in member mints a NEW permanent token for themselves, sees it
 * ONCE in this response, and saves it in their Muse's secure card
 * (Plunder & Riffle bridge connector, host whop.plunderandriffle.com,
 * Bearer). From then on their Muse connects with the stored token —
 * no fresh bridge code per run.
 *
 * Terms are the exchange lane's terms: scope "week", budget = the
 * member's current engine balance snapshot (the same snapshot the
 * /api/bridge/code lane takes; an unlimited key gets the standing max
 * clamp). The token row is the same BridgeToken shape exchange mints,
 * so the /bridge-code connections list and /api/bridge/revoke treat it
 * exactly like an exchanged token.
 *
 * Safety: POST-only on the member's own session (the session cookie is
 * httpOnly + SameSite=Lax, and the JSON content-type requirement below
 * forces a CORS preflight on any cross-origin attempt — a cross-site
 * form cannot mint). The token value appears ONLY in this response,
 * which is Cache-Control: no-store; it is never logged, never put in a
 * URL, never emailed, and never stored anywhere in plaintext.
 *
 * The handler core is exported with injectable deps so the route tests
 * exercise auth + shown-once semantics without a session or engine
 * (same pattern as /api/bridge/keys).
 */

export interface TokenMintDeps {
  getUser: () => Promise<User>;
  /** The member's budget snapshot: their engine balance, resolved the
   *  same way the bridge-code lane resolves it. */
  getBudget: (user: User) => Promise<number>;
  mint: (userId: string, budgetCredits: number, scope: BridgeScope) => Promise<{
    token: string;
    expiresAt: Date;
    budgetCredits: number;
    scope: BridgeScope;
  }>;
}

const realDeps: TokenMintDeps = {
  getUser: () => getWhopUser(),
  getBudget: async (user) => {
    const member = await getMemberEngineKey(user);
    return member.credits < 0 ? MAX_BUDGET_CREDITS : member.credits;
  },
  mint: (userId, budgetCredits, scope) => mintBridgeToken(userId, budgetCredits, scope),
};

export async function handleTokenPost(deps: TokenMintDeps): Promise<Response> {
  try {
    const user = await deps.getUser();
    assertBridgeEligible(user);
    const budget = await deps.getBudget(user);
    const minted = await deps.mint(user.id, budget, "week");
    return NextResponse.json(
      {
        token: minted.token,
        expiresAt: minted.expiresAt,
        budgetCredits: minted.budgetCredits,
        scope: minted.scope,
        mcpUrl: "https://whop.plunderandriffle.com/api/bridge/mcp",
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof BridgeError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not create a token" },
      { status: err instanceof UnauthorizedError ? 401 : 500 },
    );
  }
}

export async function POST(req: Request) {
  // A cross-site form post cannot set a JSON content type without a
  // CORS preflight, and the session cookie does not ride cross-site
  // POSTs — together they keep this mint CSRF-safe on the member's own
  // session, the same posture as /api/bridge/code and /api/bridge/revoke.
  const contentType = req.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) {
    return NextResponse.json({ error: "Send a JSON request." }, { status: 415 });
  }
  return handleTokenPost(realDeps);
}

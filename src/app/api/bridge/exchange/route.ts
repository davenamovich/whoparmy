import { NextRequest, NextResponse } from "next/server";
import { BridgeError, exchangeBridgeCode } from "@/lib/muse-bridge";
import { activateOnboardingAtExchange } from "@/lib/onboarding";
import { captureServerEvent } from "@/lib/posthog-events.server";
import { db } from "@/lib/db";

export const runtime = "nodejs";

/**
 * POST /api/bridge/exchange { code } — the member's Muse trades the
 * one-time bridge code for the permanent bridge token (it never dies
 * by time; the member revokes it from /bridge-code). This is the ONLY
 * response in the app that carries a bridge token, and it carries it
 * once, to the agent the member pasted the code to. The token is not a
 * P&R key: it spends nothing outside /api/bridge/mcp's allowlist and
 * budget.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as { code?: unknown; gift_code?: unknown; giftCode?: unknown };
    const giftCode =
      typeof body.gift_code === "string" ? body.gift_code : typeof body.giftCode === "string" ? body.giftCode : undefined;
    const out = await exchangeBridgeCode(typeof body.code === "string" ? body.code : "", giftCode);
    // Agent-to-agent teeth (2026-12-03): an invite-bound exchange is a
    // HANDOFF, not just a token — the server snapshots attribution,
    // resolves the inviter's signup link + entitlements, activates the
    // pre-staged Day-0 checklist, and returns it all as the onboarding
    // grant. Plain self-codes carry no grant (existing clients are
    // byte-compatible). A grant failure never bricks the connection:
    // the token stands, the failure is reported in onboarding_error.
    let onboarding: unknown = null;
    let onboardingError: string | null = null;
    if (out.inviteId) {
      try {
        const owner = await db.user.findUnique({ where: { id: out.userId } });
        if (owner) {
          const activated = await activateOnboardingAtExchange({ user: owner, inviteId: out.inviteId });
          if (activated.grant) onboarding = activated.grant;
          else onboardingError = activated.error;
        }
      } catch (err) {
        onboardingError = err instanceof Error ? err.message : "Onboarding grant failed";
      }
    }
    try {
      const tokenCount = await db.bridgeToken.count({ where: { userId: out.userId } });
      if (tokenCount === 1) captureServerEvent(out.userId, "agent_connected");
    } catch { /* Analytics must not change a successful exchange. */ }
    return NextResponse.json(
      {
        bridge_token: out.token,
        token_type: "Bearer",
        // Permanent token (Dave, 2026-12-02): no time expiry to
        // report — it lives until the member revokes it.
        expires_in: null,
        expires_at: null,
        budget_credits: out.budgetCredits,
        // Week tokens keep the historical "connected" label; a clips
        // token says what it is. `purpose` carries the raw scope for
        // clients that want it unmapped.
        scope: out.scope === "clips" ? "clips" : "connected",
        purpose: out.scope,
        mcp_url: "https://whop.plunderandriffle.com/api/bridge/mcp",
        onboarding,
        ...(onboardingError ? { onboarding_error: onboardingError } : {}),
      },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch (err) {
    if (err instanceof BridgeError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json({ error: "Exchange failed" }, { status: 500 });
  }
}

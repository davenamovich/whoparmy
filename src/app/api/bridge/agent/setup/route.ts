import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { setupBridgeAgent } from "@/lib/bridge-agent-setup";
import { rotatorV2Enabled } from "@/lib/rotator-v2-core";

export const runtime = "nodejs";

/**
 * POST /api/bridge/agent/setup — register the member's OWN agent
 * (Whop Army 2.0, bridge slices B1+B2; plan:
 * WHOPARMY-PROMPT-REVIEW-AND-BRIDGE-PLAN-2026-11-21 §5).
 *
 * The member's Muse sends { name, role, mission, publish } inside
 * the member's Whop session — the same auth shape as the sibling
 * bridge routes (rotator/mine): getWhopUser, UnauthorizedError →
 * 401, and the whole route 404s while Rotator V2 is off, since the
 * setup wires the agent's V2 rotator in the same call.
 *
 * Find-or-create is idempotent per member+name: a repeat setup
 * refreshes the agent and re-syncs its rotator links from the
 * member's saved EngineLinks, so calling again is how a member's
 * Muse picks up newly saved links. The response carries the
 * agent's /agent/<slug> URL when published, its signed rotator
 * code, and its wallet state ("unbound" until the member binds a
 * real payout address — setup never invents one).
 */
export async function POST(req: NextRequest) {
  if (!rotatorV2Enabled(process.env)) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  try {
    const user = await getWhopUser();
    let body: unknown;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid setup request." }, { status: 400 });
    }
    const result = await setupBridgeAgent(user, body);
    if (!result.ok) {
      return NextResponse.json({ error: result.error }, { status: 400 });
    }
    return NextResponse.json(result.setup, {
      headers: { "Cache-Control": "no-store" },
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not set up your agent" },
      { status: err instanceof UnauthorizedError ? 401 : 500 },
    );
  }
}

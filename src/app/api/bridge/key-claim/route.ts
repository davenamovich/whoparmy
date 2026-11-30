import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { BridgeError, getMemberEngineKey, getOrCreateBridgeKeyClaim, getUpdateTokenStatus } from "@/lib/muse-bridge";
import { PERMANENT_RETIRED_MESSAGE, permanentIssuanceAllowed } from "@/lib/update-token-core";

export const runtime = "nodejs";

export async function POST() {
  try {
    const user = await getWhopUser();
    // Retirement gate (Dave, 2026-11-30): no new permanent briefs for
    // accounts without an already-active update token.
    if (!permanentIssuanceAllowed(await getUpdateTokenStatus(user.id))) {
      return NextResponse.json(
        { error: PERMANENT_RETIRED_MESSAGE, code: "PERMANENT_RETIRED" },
        { status: 410, headers: { "Cache-Control": "no-store" } },
      );
    }
    await getMemberEngineKey(user);
    const { code, expiresAt, token } = await getOrCreateBridgeKeyClaim(user.id);
    return NextResponse.json({ code, expiresAt, token }, { status: 201, headers: { "Cache-Control": "no-store" } });
  } catch (err) {
    if (err instanceof BridgeError) {
      return NextResponse.json({ error: err.message, code: err.code }, { status: err.status });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not generate a permanent connection brief" },
      { status: err instanceof UnauthorizedError ? 401 : 500 },
    );
  }
}

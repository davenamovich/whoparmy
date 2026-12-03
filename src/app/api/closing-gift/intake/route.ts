import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { validateClosingGiftInput } from "@/lib/closing-gift";
import { createClosingGiftOrder } from "@/lib/closing-gift-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-gift/intake — an order from the public
 * /closinggift retail page, recorded before the buyer is sent to
 * Whop checkout. Works logged-out by design (same pattern as
 * /api/intake): a Whop session only stamps userId on the record
 * when one exists. Validation lives in lib/closing-gift.ts —
 * including the planId↔style check, so the plan the buyer pays on
 * is never taken on the client's word. There is deliberately no
 * GET — orders are not a public listing.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const validated = validateClosingGiftInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    let userId: string | null = null;
    try {
      const user = await getWhopUser();
      userId = user.id;
    } catch (err) {
      if (!(err instanceof UnauthorizedError)) throw err;
      // Anonymous order — the common case. The buyer checks out on
      // Whop next; the order row stands on its own until then.
    }

    const order = await createClosingGiftOrder(validated.value, userId);
    return NextResponse.json({ order }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Closing gift order failed" }, { status: 500 });
  }
}

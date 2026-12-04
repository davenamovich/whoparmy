import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { validateVendorQuoteInput } from "@/lib/vendor-quote";
import { createVendorQuoteRequest } from "@/lib/vendor-quote-server";

export const runtime = "nodejs";

/**
 * POST /api/vendor-quote/intake — a homeowner's quote request from
 * the public /vendorquotesaver retail page. Works logged-out by
 * design (same pattern as /api/closing-gift/intake): a Whop session
 * only stamps userId on the record when one exists. Validation lives
 * in lib/vendor-quote.ts. The row is the handoff to the Homeowner
 * Quotes flow — the drain executor claims received rows and creates
 * the request in the Space (lib/vendor-quote-handoff-server.ts);
 * this endpoint never fires outreach itself. There is deliberately
 * no GET — requests are not a public listing.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const validated = validateVendorQuoteInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    let userId: string | null = null;
    try {
      const user = await getWhopUser();
      userId = user.id;
    } catch (err) {
      if (!(err instanceof UnauthorizedError)) throw err;
      // Anonymous request — the common case. The row stands on its
      // own until the operator works it in the Space.
    }

    const request = await createVendorQuoteRequest(validated.value, userId);
    return NextResponse.json({ request }, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: err instanceof Error ? err.message : "Quote request failed" }, { status: 500 });
  }
}

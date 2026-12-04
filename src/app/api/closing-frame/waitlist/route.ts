import { NextRequest, NextResponse } from "next/server";
import { validateClosingFrameWaitlistInput } from "@/lib/closing-frame-waitlist";
import { joinClosingFrameWaitlist } from "@/lib/closing-frame-waitlist-server";

export const runtime = "nodejs";

/**
 * POST /api/closing-frame/waitlist — a realtor joins the Closing
 * Frame waiting list from the public /closinggift page. Works
 * logged-out by design (same pattern as /api/closing-gift/intake
 * and /api/vendor-quote/intake). Validation lives in
 * lib/closing-frame-waitlist.ts; the write in
 * lib/closing-frame-waitlist-server.ts.
 *
 * A first join returns 201 with alreadyOnList=false. A repeat join
 * with the same email returns 200 with alreadyOnList=true and the
 * ORIGINAL row — success, not an error, and never a second row.
 * There is deliberately no GET — the list is not a public listing.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    // The form ships inside a minified bundle, so attribution arrives as a cookie
    // set by the landing page rather than as a form field. Body wins if both exist.
    if (!body.refCode) {
      const cookie = req.cookies.get("pr_ref")?.value;
      if (cookie) body.refCode = decodeURIComponent(cookie);
    }
    const validated = validateClosingFrameWaitlistInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const result = await joinClosingFrameWaitlist(validated.value);
    return NextResponse.json(
      { entry: result.entry, alreadyOnList: result.alreadyOnList },
      { status: result.alreadyOnList ? 200 : 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Waitlist signup failed" },
      { status: 500 },
    );
  }
}

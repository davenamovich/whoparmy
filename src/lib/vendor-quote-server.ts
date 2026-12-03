import "server-only";
import { db } from "@/lib/db";
import type { NormalizedVendorQuote } from "@/lib/vendor-quote";

/**
 * ─── VENDOR QUOTE — server write ────────────────────────────────────
 *
 * Creates the VendorQuoteRequest row from validated input
 * (lib/vendor-quote.ts). The request is recorded with status
 * "received" and source "retail-page" (the public /vendorquotesaver
 * page). This row is the handoff point: the drain executor (Dave's
 * pick A, 2026-12-03 — the one scheduled lane for this Space) claims
 * received rows through /api/vendor-quote/handoff and creates the
 * request in the Homeowner Quotes Space, whose createRequest action
 * runs the pro search and drafts the outreach — nothing is ever sent
 * from this row directly. userId is stamped only when the submitter
 * already has a Whop session; the common case is an anonymous request
 * from the public page.
 */
export async function createVendorQuoteRequest(input: NormalizedVendorQuote, userId: string | null) {
  const row = await db.vendorQuoteRequest.create({
    data: {
      homeownerName: input.homeownerName,
      email: input.email,
      phone: input.phone,
      address: input.address,
      city: input.city,
      category: input.category,
      description: input.description,
      giftRef: input.giftRef,
      refCode: input.refCode,
      source: "retail-page",
      userId,
      status: "received",
    },
    select: { id: true },
  });

  return row;
}

import "server-only";
import { db } from "@/lib/db";
import type { NormalizedVendorQuote } from "@/lib/vendor-quote";

/**
 * ─── VENDOR QUOTE — server write ────────────────────────────────────
 *
 * Creates the VendorQuoteRequest row from validated input
 * (lib/vendor-quote.ts). The request is recorded with status
 * "received" and source "retail-page" (the public /vendorquotesaver
 * page). This is the handoff point: the operator reads received rows
 * and creates the request in the Homeowner Quotes Space, whose
 * createRequest action runs the pro search and drafts the outreach —
 * nothing is ever sent from this row directly. userId is stamped
 * only when the submitter already has a Whop session; the common
 * case is an anonymous request from the public page.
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

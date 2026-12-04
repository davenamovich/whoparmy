import "server-only";
import { db } from "@/lib/db";
import type { NormalizedClosingGift } from "@/lib/closing-gift";

/**
 * ─── CLOSING GIFT — server write ─────────────────────────────────────
 *
 * Creates the ClosingGiftOrder row from validated input
 * (lib/closing-gift.ts). The order is recorded BEFORE the buyer is
 * sent to Whop checkout, with status "received"; payment happens on
 * Whop and this app does not confirm it here. userId is stamped only
 * when the submitter already has a Whop session — the common case is
 * an anonymous order from the public /closinggift page.
 */
export async function createClosingGiftOrder(input: NormalizedClosingGift, userId: string | null) {
  const row = await db.closingGiftOrder.create({
    data: {
      listingUrl: input.listingUrl,
      address: input.address,
      style: input.style,
      planId: input.planId,
      familyName: input.familyName,
      agentName: input.agentName,
      brokerage: input.brokerage,
      email: input.email,
      note: input.note,
      refCode: input.refCode,
      userId,
      status: "received",
    },
    select: { id: true },
  });

  return row;
}

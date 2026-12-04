import "server-only";
import { db } from "@/lib/db";
import type { NormalizedClosingFrameWaitlist } from "@/lib/closing-frame-waitlist";

/**
 * ─── CLOSING FRAME WAITLIST — server write ──────────────────────────
 *
 * Joins a realtor to the ClosingFrameWaitlist from validated input
 * (lib/closing-frame-waitlist.ts). The email is the identity: a
 * repeat join returns the EXISTING row with alreadyOnList=true —
 * never a duplicate row, never an error. The unique index on email
 * is the backstop; if two joins race, the loser's create fails and
 * it re-reads the winner's row instead of surfacing a 500.
 *
 * The list only collects. Nothing here sends mail or fires any
 * outreach — when a spot opens, a human/Muse works the list.
 */
export interface ClosingFrameWaitlistJoin {
  entry: { id: string; createdAt: Date };
  alreadyOnList: boolean;
}

export async function joinClosingFrameWaitlist(
  input: NormalizedClosingFrameWaitlist,
): Promise<ClosingFrameWaitlistJoin> {
  const existing = await db.closingFrameWaitlist.findUnique({
    where: { email: input.email },
    select: { id: true, createdAt: true },
  });
  if (existing) return { entry: existing, alreadyOnList: true };

  try {
    const row = await db.closingFrameWaitlist.create({
      data: {
        name: input.name,
        email: input.email,
        brokerage: input.brokerage,
        source: "closinggift-page",
        refCode: input.refCode,
      },
      select: { id: true, createdAt: true },
    });
    return { entry: row, alreadyOnList: false };
  } catch (err) {
    const winner = await db.closingFrameWaitlist.findUnique({
      where: { email: input.email },
      select: { id: true, createdAt: true },
    });
    if (winner) return { entry: winner, alreadyOnList: true };
    throw err;
  }
}

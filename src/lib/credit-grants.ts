import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";

/**
 * Record a credit-pack purchase. Returns true only when this call newly
 * granted (the CreditGrant row is unique per externalId, so a webhook
 * redelivery returns false) — callers route the ENGINE grant (Dave,
 * 2026-12-01: one balance per member) off that signal, so a pack is
 * credited to the member's engine pool exactly once, by the same
 * externalId the bot's grant endpoint dedupes on.
 *
 * The freeGenBalance increment stays: it is whoparmy's free-generation
 * job pool (plan gating), NOT a credit balance — the member's credit
 * balance lives engine-side and the bridge page reads it there.
 */
export async function grantPack(userId: string, externalId: string, amount: number, source = "pack"): Promise<boolean> {
  try {
    await db.$transaction(async (tx) => {
      await tx.creditGrant.create({ data: { userId, source, externalId, amount } });
      await tx.user.update({ where: { id: userId }, data: { freeGenBalance: { increment: amount } } });
    });
    return true;
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") return false;
    throw err;
  }
}

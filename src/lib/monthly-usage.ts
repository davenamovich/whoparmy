import "server-only";
import { db } from "@/lib/db";

/**
 * ─── Monthly usage meter (lean replacement for usage-server) ───────
 *
 * The old meter counted UsageRecord rows — a web copy of accounting
 * the engine already owns, retired with the model in the 2026-11-30
 * lean reset. The kept flows meter from their OWN records instead:
 * a finished AgentJob's pieces are the generations the member got.
 *
 *   - countMonthlyUsage: pieces of this month's DONE metered jobs
 *     (MEME / CAMPAIGN / VIDEO) — the number the plan cap checks.
 *   - countJobPiecesSince: pieces of DONE jobs of any kind since a
 *     point in time (dashboard/briefing activity counts).
 *   - getFreeGenBalance: the member's free-generation pool, granted
 *     by kept flows (admin grants, link-save reward, credit grants)
 *     and read from the User row. In the lean model the pool stacks
 *     on the monthly limit; the old per-generation draw-down ledger
 *     (freeGenApplied) was a UsageRecord side effect and is retired.
 */

export function usageMonthStart(): Date {
  const monthStart = new Date();
  monthStart.setDate(1);
  monthStart.setHours(0, 0, 0, 0);
  return monthStart;
}

const METERED_KINDS = ["MEME", "CAMPAIGN", "VIDEO"];

export async function countJobPiecesSince(userId: string, since: Date, kinds?: string[]): Promise<number> {
  const agg = await db.agentJob.aggregate({
    where: {
      userId,
      status: "DONE",
      createdAt: { gte: since },
      ...(kinds ? { kind: { in: kinds } } : {}),
    },
    _sum: { pieces: true },
  });
  return agg._sum.pieces ?? 0;
}

export async function countMonthlyUsage(userId: string): Promise<number> {
  return countJobPiecesSince(userId, usageMonthStart(), METERED_KINDS);
}

export async function getFreeGenBalance(userId: string): Promise<number> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { freeGenBalance: true } });
  return user?.freeGenBalance ?? 0;
}

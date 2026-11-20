export const RESERVATION_STALE_MS = 15 * 60_000;

export function sweepStaleReservation(
  pending: number,
  pendingSince: Date | null,
  now: number,
): { pending: number; pendingSince: Date | null } {
  if (pending > 0 && pendingSince && now - pendingSince.getTime() > RESERVATION_STALE_MS) {
    return { pending: 0, pendingSince: null };
  }
  return { pending, pendingSince };
}

export function canReserve({ spent, pending, reserve, budget }: { spent: number; pending: number; reserve: number; budget: number }): boolean {
  return spent + pending + reserve <= budget;
}

export function applySettlement(
  { pendingCredits, spentCredits }: { pendingCredits: number; spentCredits: number },
  reserve: number,
  amount: number,
): { pendingCredits: number; spentCredits: number; clearPendingSince: boolean } {
  const nextPending = Math.max(0, pendingCredits - reserve);
  return {
    pendingCredits: nextPending,
    spentCredits: spentCredits + amount,
    clearPendingSince: nextPending === 0,
  };
}

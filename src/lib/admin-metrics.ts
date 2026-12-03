/**
 * ─── Admin visibility metrics (pure aggregation) ────────────────────
 *
 * There is NO single spend ledger in the lean schema (UsageRecord was
 * retired in the 2026-11-30 lean reset). Spend and usage live in
 * three separate records, and every number the admin panel shows is
 * labelled with the record it came from:
 *
 *   - BridgeToken.spentCredits — SETTLED engine credits per bridge
 *     token. The counter is cumulative for the life of the token:
 *     there are no per-settlement rows, so credits cannot honestly be
 *     bucketed by day. Window figures below are "settled credits on
 *     tokens whose last use falls in the window" — lifetime-to-date
 *     counters of the tokens active then, NOT credits spent that day.
 *   - AgentJob pieces — generation activity. DONE jobs only (failed
 *     generations are never metered). Pieces are counts of work, not
 *     credits; the plan-cap meter counts MEME/CAMPAIGN/VIDEO pieces
 *     (lib/monthly-usage.ts METERED_KINDS).
 *   - CreditGrant rows — credits ISSUED (grants), shown beside spend
 *     so free-credit burn never masquerades as paid usage.
 *
 * Credits are engine credits, never dollars. Nothing here converts
 * them to money: confirmed revenue is $0 and referral earnings are
 * SIMULATED. Dave's Starimg tranche/cabinet accounting is a different
 * account and is never an input to these functions.
 *
 * Pure functions over plain row shapes — unit-tested directly
 * (admin-metrics.test.ts), same pattern as lib/host-redirect.ts.
 */

export interface TokenSpendRow {
  userId: string;
  spentCredits: number;
  lastUsedAt: Date | null;
}

export interface JobPieceRow {
  userId: string;
  kind: string;
  pieces: number;
  status: string;
  createdAt: Date;
}

export interface GrantRow {
  userId: string;
  amount: number;
  createdAt: Date;
}

/** Kinds the plan-cap meter counts (mirrors lib/monthly-usage.ts). */
export const METERED_KINDS = ["MEME", "CAMPAIGN", "VIDEO"];

export function startOfDay(d: Date): Date {
  const c = new Date(d);
  c.setHours(0, 0, 0, 0);
  return c;
}

export function daysAgo(d: Date, days: number): Date {
  return new Date(startOfDay(d).getTime() - (days - 1) * 24 * 60 * 60_000);
}

export function monthStart(d: Date): Date {
  const c = startOfDay(d);
  c.setDate(1);
  return c;
}

export interface SettledCreditsSummary {
  lifetime: number;
  /** Settled (lifetime-to-date) credits on tokens last used in the window. */
  activeToday: number;
  active7d: number;
  active30d: number;
}

export function settledCreditsSummary(tokens: TokenSpendRow[], now: Date): SettledCreditsSummary {
  const today = startOfDay(now);
  const d7 = daysAgo(now, 7);
  const d30 = daysAgo(now, 30);
  const inWindow = (from: Date) =>
    tokens
      .filter((t) => t.lastUsedAt !== null && t.lastUsedAt >= from)
      .reduce((sum, t) => sum + t.spentCredits, 0);
  return {
    lifetime: tokens.reduce((sum, t) => sum + t.spentCredits, 0),
    activeToday: inWindow(today),
    active7d: inWindow(d7),
    active30d: inWindow(d30),
  };
}

export interface PiecesSummary {
  today: number;
  d7: number;
  d30: number;
  month: number;
  lifetime: number;
}

export function piecesSummary(jobs: JobPieceRow[], now: Date): PiecesSummary {
  const done = jobs.filter((j) => j.status === "DONE");
  const sum = (from: Date | null) =>
    done
      .filter((j) => from === null || j.createdAt >= from)
      .reduce((s, j) => s + j.pieces, 0);
  return {
    today: sum(startOfDay(now)),
    d7: sum(daysAgo(now, 7)),
    d30: sum(daysAgo(now, 30)),
    month: sum(monthStart(now)),
    lifetime: sum(null),
  };
}

/** DONE pieces by job kind, highest first. */
export function piecesByKind(jobs: JobPieceRow[]): Array<{ kind: string; pieces: number }> {
  const byKind = new Map<string, number>();
  for (const j of jobs) {
    if (j.status !== "DONE") continue;
    byKind.set(j.kind, (byKind.get(j.kind) ?? 0) + j.pieces);
  }
  return [...byKind.entries()]
    .map(([kind, pieces]) => ({ kind, pieces }))
    .sort((a, b) => b.pieces - a.pieces || a.kind.localeCompare(b.kind));
}

/** DONE pieces per day for the last `days` days, oldest first. */
export function dailyPieces(jobs: JobPieceRow[], now: Date, days = 30): Array<{ day: string; pieces: number }> {
  const done = jobs.filter((j) => j.status === "DONE");
  const out: Array<{ day: string; pieces: number }> = [];
  for (let i = days - 1; i >= 0; i--) {
    const dayStart = daysAgo(now, i + 1);
    const dayEnd = new Date(dayStart.getTime() + 24 * 60 * 60_000);
    const pieces = done
      .filter((j) => j.createdAt >= dayStart && j.createdAt < dayEnd)
      .reduce((s, j) => s + j.pieces, 0);
    out.push({ day: dayStart.toISOString().slice(0, 10), pieces });
  }
  return out;
}

export interface GrantsSummary {
  today: number;
  d7: number;
  d30: number;
  lifetime: number;
}

export function grantsSummary(grants: GrantRow[], now: Date): GrantsSummary {
  const sum = (from: Date | null) =>
    grants
      .filter((g) => from === null || g.createdAt >= from)
      .reduce((s, g) => s + g.amount, 0);
  return {
    today: sum(startOfDay(now)),
    d7: sum(daysAgo(now, 7)),
    d30: sum(daysAgo(now, 30)),
    lifetime: sum(null),
  };
}

export interface UserRollup {
  userId: string;
  /** Lifetime settled bridge credits (BridgeToken counters). */
  settledCredits: number;
  /** Lifetime DONE generation pieces (AgentJob). */
  piecesLifetime: number;
  /** DONE metered-kind pieces this calendar month (the plan-cap meter). */
  piecesThisMonth: number;
  /** Lifetime credits issued (CreditGrant). */
  grantsIssued: number;
  /** Newest of: token last use, any job creation, the user row's updatedAt. */
  lastActive: Date;
}

export function perUserRollups(
  users: Array<{ id: string; updatedAt: Date }>,
  tokens: TokenSpendRow[],
  jobs: JobPieceRow[],
  grants: GrantRow[],
  now: Date,
): UserRollup[] {
  const mStart = monthStart(now);
  return users.map((u) => {
    const uTokens = tokens.filter((t) => t.userId === u.id);
    const uJobs = jobs.filter((j) => j.userId === u.id);
    const uGrants = grants.filter((g) => g.userId === u.id);
    const stamps: number[] = [u.updatedAt.getTime()];
    for (const t of uTokens) if (t.lastUsedAt) stamps.push(t.lastUsedAt.getTime());
    for (const j of uJobs) stamps.push(j.createdAt.getTime());
    return {
      userId: u.id,
      settledCredits: uTokens.reduce((s, t) => s + t.spentCredits, 0),
      piecesLifetime: uJobs
        .filter((j) => j.status === "DONE")
        .reduce((s, j) => s + j.pieces, 0),
      piecesThisMonth: uJobs
        .filter((j) => j.status === "DONE" && METERED_KINDS.includes(j.kind) && j.createdAt >= mStart)
        .reduce((s, j) => s + j.pieces, 0),
      grantsIssued: uGrants.reduce((s, g) => s + g.amount, 0),
      lastActive: new Date(Math.max(...stamps)),
    };
  });
}

/** Rollups ranked by settled credits, then pieces — the top-spenders list. */
export function topSpenders(rollups: UserRollup[], n = 10): UserRollup[] {
  return [...rollups]
    .sort((a, b) => b.settledCredits - a.settledCredits || b.piecesLifetime - a.piecesLifetime)
    .slice(0, n);
}

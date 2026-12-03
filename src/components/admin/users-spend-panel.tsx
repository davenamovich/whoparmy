import { db } from "@/lib/db";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import {
  dailyPieces,
  grantsSummary,
  perUserRollups,
  piecesByKind,
  piecesSummary,
  settledCreditsSummary,
  topSpenders,
} from "@/lib/admin-metrics";

/**
 * Users + credit usage + spend metrics (Dave, 2026-12-01) — READ-ONLY.
 *
 * There is no single spend ledger in the lean schema, so every number
 * below names the record it came from:
 *   - "Settled credits" = BridgeToken.spentCredits counters. They are
 *     cumulative per token, so window figures are the lifetime totals
 *     of tokens last used inside the window — never "spent that day".
 *   - "Pieces" = DONE AgentJob piece counts (generation activity, not
 *     credits). "Metered pieces this month" is the plan-cap meter
 *     (MEME/CAMPAIGN/VIDEO, lib/monthly-usage.ts).
 *   - "Grants issued" = CreditGrant rows, beside spend so free-credit
 *     burn never masquerades as paid usage.
 * Credits are engine credits, never dollars. The credit pools are
 * shown distinctly and labelled on purpose — they are not yet one
 * balance (unification is a separate job), so nothing here merges
 * them into a single "credits" figure.
 */

const fmtDate = (d: Date) => d.toLocaleDateString("en-US", { year: "numeric", month: "short", day: "numeric" });
const fmtDateTime = (d: Date) => d.toLocaleString("en-US", { month: "short", day: "numeric", hour: "numeric", minute: "2-digit" });

export async function UsersSpendPanel() {
  const now = new Date();

  const [users, tokens, jobs, grants] = await Promise.all([
    db.user.findMany({
      orderBy: { createdAt: "desc" },
      select: {
        id: true, name: true, email: true, whopId: true, whopUsername: true,
        createdAt: true, updatedAt: true, plan: true, planSource: true, planUpdatedAt: true,
        listingActive: true, refCode: true, referredById: true,
        freeGenBalance: true, freeGenMonth: true, freeGenApplied: true,
        referredBy: { select: { name: true, whopUsername: true, email: true } },
      },
    }),
    db.bridgeToken.findMany({
      select: {
        id: true, userId: true, scope: true, budgetCredits: true, spentCredits: true,
        pendingCredits: true, lastUsedAt: true, createdAt: true, expiresAt: true, revokedAt: true,
      },
    }),
    db.agentJob.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, userId: true, kind: true, pieces: true, status: true, createdAt: true },
    }),
    db.creditGrant.findMany({
      orderBy: { createdAt: "desc" },
      select: { id: true, userId: true, source: true, amount: true, createdAt: true },
    }),
  ]);

  const settled = settledCreditsSummary(tokens, now);
  const pieces = piecesSummary(jobs, now);
  const byKind = piecesByKind(jobs);
  const daily = dailyPieces(jobs, now, 30);
  const issued = grantsSummary(grants, now);
  const rollups = perUserRollups(users, tokens, jobs, grants, now);
  const rollupByUser = new Map(rollups.map((r) => [r.userId, r]));
  const top = topSpenders(rollups, 10);
  const userLabel = (id: string) => {
    const u = users.find((x) => x.id === id);
    return u ? (u.whopUsername ?? u.name ?? u.email) : id;
  };
  const maxDaily = Math.max(1, ...daily.map((d) => d.pieces));

  const metricRows: Array<{ label: string; source: string; values: string }> = [
    {
      label: "Settled bridge credits",
      source: "BridgeToken.spentCredits",
      values: `Lifetime ${settled.lifetime} · on tokens used today ${settled.activeToday} · 7d ${settled.active7d} · 30d ${settled.active30d}`,
    },
    {
      label: "Generation pieces (DONE jobs)",
      source: "AgentJob.pieces",
      values: `Today ${pieces.today} · 7d ${pieces.d7} · 30d ${pieces.d30} · this month ${pieces.month} · lifetime ${pieces.lifetime}`,
    },
    {
      label: "Credits granted (issued)",
      source: "CreditGrant.amount",
      values: `Today ${issued.today} · 7d ${issued.d7} · 30d ${issued.d30} · lifetime ${issued.lifetime}`,
    },
  ];

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Spend metrics</CardTitle>
          <p className="text-sm text-muted-foreground">
            Credits are engine credits, never dollars — confirmed revenue is $0 and referral earnings stay
            SIMULATED-labelled elsewhere. Each row names its source record: there is no single spend ledger,
            and bridge-token counters are cumulative per token, so a window figure is the lifetime settled
            total of the tokens last used in that window, not credits spent that day.
          </p>
        </CardHeader>
        <CardContent className="space-y-4">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-4 font-medium">Metric</th>
                  <th className="py-2 pr-4 font-medium">Source</th>
                  <th className="py-2 font-medium">Values</th>
                </tr>
              </thead>
              <tbody>
                {metricRows.map((r) => (
                  <tr key={r.label} className="border-b last:border-0">
                    <td className="py-2 pr-4 font-medium">{r.label}</td>
                    <td className="py-2 pr-4 font-mono text-xs text-muted-foreground">{r.source}</td>
                    <td className="py-2">{r.values}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {byKind.length > 0 && (
            <p className="text-sm">
              <span className="font-medium">Pieces by kind (lifetime):</span>{" "}
              {byKind.map((k) => `${k.kind} ${k.pieces}`).join(" · ")}
            </p>
          )}

          <div>
            <p className="mb-2 text-sm font-medium">Generation pieces per day — last 30 days (AgentJob)</p>
            <div className="flex h-24 items-end gap-[2px]" role="img" aria-label="Bar chart of DONE generation pieces per day for the last 30 days">
              {daily.map((d) => (
                <div
                  key={d.day}
                  className="min-w-[3px] flex-1 bg-primary/70"
                  style={{ height: `${Math.max(2, (d.pieces / maxDaily) * 100)}%` }}
                  title={`${d.day}: ${d.pieces} pieces`}
                />
              ))}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              {daily[0]?.day} → {daily[daily.length - 1]?.day} · peak {maxDaily} pieces/day
            </p>
          </div>

          {top.length > 0 && (
            <div>
              <p className="mb-1 text-sm font-medium">Top spenders — settled bridge credits (lifetime)</p>
              <ol className="list-decimal space-y-0.5 pl-5 text-sm">
                {top.map((r) => (
                  <li key={r.userId}>
                    {userLabel(r.userId)} — {r.settledCredits} credits settled · {r.piecesLifetime} pieces ·{" "}
                    {r.grantsIssued} credits granted
                  </li>
                ))}
              </ol>
            </div>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Users ({users.length})</CardTitle>
          <p className="text-sm text-muted-foreground">
            Every account in the app DB, newest first. The two credit pools are shown in separate columns on
            purpose — the free-generation pool (User record) and bridge tokens (per-token budgets) are not yet
            one balance, so they are never added together here. Expand a row for its ledger: credit grants,
            recent jobs, and bridge tokens, newest first.
          </p>
        </CardHeader>
        <CardContent>
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b text-left text-xs uppercase tracking-wide text-muted-foreground">
                  <th className="py-2 pr-3 font-medium">User</th>
                  <th className="py-2 pr-3 font-medium">Joined</th>
                  <th className="py-2 pr-3 font-medium">Plan</th>
                  <th className="py-2 pr-3 font-medium">Referral</th>
                  <th className="py-2 pr-3 font-medium">Free-gen pool</th>
                  <th className="py-2 pr-3 font-medium">Bridge tokens</th>
                  <th className="py-2 pr-3 font-medium">Used</th>
                  <th className="py-2 font-medium">Last active</th>
                </tr>
              </thead>
              <tbody>
                {users.map((u) => {
                  const r = rollupByUser.get(u.id);
                  const uTokens = tokens.filter((t) => t.userId === u.id);
                  const uJobs = jobs.filter((j) => j.userId === u.id);
                  const uGrants = grants.filter((g) => g.userId === u.id);
                  const tokenBudget = uTokens.reduce((s, t) => s + t.budgetCredits, 0);
                  return (
                    <tr key={u.id} className="border-b align-top last:border-0">
                      <td className="py-2 pr-3">
                        <p className="font-medium">{u.whopUsername ?? u.name ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">{u.email}</p>
                        <p className="font-mono text-xs text-muted-foreground">
                          whop {u.whopId ?? "—"} · id {u.id}
                        </p>
                        <details className="mt-1">
                          <summary className="cursor-pointer text-xs font-medium text-primary">Ledger</summary>
                          <div className="mt-2 space-y-2 text-xs">
                            <p className="font-semibold uppercase tracking-wide text-muted-foreground">Credit grants ({uGrants.length})</p>
                            {uGrants.length === 0 ? <p className="text-muted-foreground">None.</p> : (
                              <ul className="space-y-0.5">
                                {uGrants.slice(0, 10).map((g) => (
                                  <li key={g.id}>+{g.amount} · {g.source} · {fmtDateTime(g.createdAt)}</li>
                                ))}
                              </ul>
                            )}
                            <p className="font-semibold uppercase tracking-wide text-muted-foreground">Recent jobs ({uJobs.length})</p>
                            {uJobs.length === 0 ? <p className="text-muted-foreground">None.</p> : (
                              <ul className="space-y-0.5">
                                {uJobs.slice(0, 10).map((j) => (
                                  <li key={j.id}>{j.kind} · {j.pieces} pieces · {j.status} · {fmtDateTime(j.createdAt)}</li>
                                ))}
                              </ul>
                            )}
                            <p className="font-semibold uppercase tracking-wide text-muted-foreground">Bridge tokens ({uTokens.length})</p>
                            {uTokens.length === 0 ? <p className="text-muted-foreground">None.</p> : (
                              <ul className="space-y-0.5">
                                {uTokens.map((t) => (
                                  <li key={t.id}>
                                    {t.scope} · spent {t.spentCredits} of {t.budgetCredits}
                                    {t.pendingCredits > 0 ? ` · ${t.pendingCredits} in flight` : ""} · last used{" "}
                                    {t.lastUsedAt ? fmtDateTime(t.lastUsedAt) : "never"}
                                    {t.revokedAt ? " · revoked" : t.expiresAt < now ? " · expired" : " · active window"}
                                  </li>
                                ))}
                              </ul>
                            )}
                          </div>
                        </details>
                      </td>
                      <td className="py-2 pr-3 whitespace-nowrap">{fmtDate(u.createdAt)}</td>
                      <td className="py-2 pr-3">
                        <p>{u.plan}</p>
                        <p className="text-xs text-muted-foreground">
                          via {u.planSource}
                          {u.planUpdatedAt ? ` · ${fmtDate(u.planUpdatedAt)}` : ""} · listing {u.listingActive ? "active" : "inactive"}
                        </p>
                      </td>
                      <td className="py-2 pr-3">
                        <p className="font-mono text-xs">{u.refCode ?? "—"}</p>
                        <p className="text-xs text-muted-foreground">
                          {u.referredBy
                            ? `referred by ${u.referredBy.whopUsername ?? u.referredBy.name ?? u.referredBy.email}`
                            : u.referredById
                              ? `referred by ${u.referredById} (record gone)`
                              : "no referrer"}
                        </p>
                      </td>
                      <td className="py-2 pr-3">
                        <p>{u.freeGenBalance} free-gen pool</p>
                        <p className="text-xs text-muted-foreground">
                          whoparmy free-generation pool, not engine credits · {u.freeGenApplied} applied{u.freeGenMonth ? ` · ${u.freeGenMonth}` : ""}
                        </p>
                      </td>
                      <td className="py-2 pr-3">
                        <p>{uTokens.length} tokens · {tokenBudget} budget</p>
                        <p className="text-xs text-muted-foreground">{r?.settledCredits ?? 0} settled</p>
                      </td>
                      <td className="py-2 pr-3">
                        <p>{r?.settledCredits ?? 0} credits settled</p>
                        <p className="text-xs text-muted-foreground">
                          {r?.piecesLifetime ?? 0} pieces lifetime · {r?.piecesThisMonth ?? 0} metered this month
                        </p>
                      </td>
                      <td className="py-2 whitespace-nowrap">{r ? fmtDateTime(r.lastActive) : "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}

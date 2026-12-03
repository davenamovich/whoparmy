import { daysAgo, startOfDay } from "./admin-metrics.ts";

export type Window = "today" | "7d" | "30d";
export function windowStart(win: Window, now: Date): Date {
  if (win === "today") return startOfDay(now);
  return daysAgo(now, win === "7d" ? 7 : 30);
}

export function userSummary(users: Array<{ createdAt: Date; referredById: string | null; updatedAt: Date }>, win: Window, now: Date) {
  const from = windowStart(win, now);
  return { total: users.length, newInWindow: users.filter(u => u.createdAt >= from).length, withReferrer: users.filter(u => !!u.referredById).length, activeInWindow: users.filter(u => u.updatedAt >= from).length };
}

export function referralSummary(users: Array<{ id: string; whopUsername: string | null; name: string | null; email: string; referredById: string | null }>) {
  const labels = new Map(users.map(u => [u.id, u.whopUsername ?? u.name ?? u.email]));
  const counts = new Map<string, number>();
  for (const u of users) if (u.referredById && labels.has(u.referredById)) counts.set(u.referredById, (counts.get(u.referredById) ?? 0) + 1);
  return { referredCount: users.filter(u => !!u.referredById).length, topReferrers: [...counts.entries()].sort((a,b) => b[1]-a[1] || (labels.get(a[0]) ?? "").localeCompare(labels.get(b[0]) ?? "")).slice(0,5).map(([id,count]) => ({ label: labels.get(id)!, count })) };
}

function scopeSummary<T extends { scope: string }>(rows: T[], scopes: string[], fn: (scope: string, rs: T[]) => Record<string, number>) {
  const out: Record<string, Record<string, number>> = {};
  for (const scope of [...scopes, "total"]) out[scope] = fn(scope, scope === "total" ? rows : rows.filter(r => r.scope === scope));
  return out;
}
export function codeClaimSummary(codes: Array<{ scope: string; usedAt: Date | null; expiresAt: Date; createdAt: Date }>, win: Window, now: Date) {
  const from = windowStart(win, now);
  return scopeSummary(codes, [...new Set(codes.map(c => c.scope))], (_scope, rs) => { const total = rs.length; const claimedTotal = rs.filter(c => c.usedAt !== null).length; return { mintedInWindow: rs.filter(c => c.createdAt >= from).length, claimedInWindow: rs.filter(c => c.usedAt !== null && c.usedAt >= from).length, claimedTotal, pending: rs.filter(c => c.usedAt === null && c.expiresAt > now).length, claimRate: total ? claimedTotal / total : 0 }; });
}
export function giftInviteSummary(invites: Array<{ status: string; createdAt: Date }>, win: Window, now: Date) { const from = windowStart(win, now); const byStatus: Record<string, number> = {}; for (const i of invites) byStatus[i.status] = (byStatus[i.status] ?? 0) + 1; return { total: invites.length, byStatus, createdInWindow: invites.filter(i => i.createdAt >= from).length }; }
export function jobStatusSummary(jobs: Array<{ status: string; pieces: number; createdAt: Date }>, win: Window, now: Date) { const from = windowStart(win, now); const rows = jobs.filter(j => j.createdAt >= from); const byStatus: Record<string, number> = {}; for (const j of rows) byStatus[j.status] = (byStatus[j.status] ?? 0) + 1; return { byStatus, donePiecesInWindow: rows.filter(j => j.status === "DONE").reduce((s,j)=>s+j.pieces,0), failedInWindow: rows.filter(j=>j.status === "FAILED").length }; }
export function dailySeries(jobs: Array<{ status: string; pieces: number; createdAt: Date }>, users: Array<{ createdAt: Date }>, views: Array<{ createdAt: Date }>, grants: Array<{ amount: number; createdAt: Date }>, now: Date, days = 30) { const out=[]; for(let i=days-1;i>=0;i--){const start=daysAgo(now,i+1), end=new Date(start.getTime()+86400000), day=start.toISOString().slice(0,10); out.push({day,pieces:jobs.filter(j=>j.status==="DONE"&&j.createdAt>=start&&j.createdAt<end).reduce((s,j)=>s+j.pieces,0),signups:users.filter(u=>u.createdAt>=start&&u.createdAt<end).length,views:views.filter(v=>v.createdAt>=start&&v.createdAt<end).length,grantsIssued:grants.filter(g=>g.createdAt>=start&&g.createdAt<end).reduce((s,g)=>s+g.amount,0)});} return out; }
export function funnelForWindow(input: { users: Array<{ createdAt: Date }>; builds: Array<{ createdAt: Date }>; codes: Array<{ createdAt: Date }>; connections: Array<{ status: string; createdAt: Date }>; jobs: Array<{ status: string; userId: string; createdAt: Date }>; grants: Array<{ source: string; amount: number; createdAt: Date }>; clicks: Array<{ createdAt: Date }> }, win: Window, now: Date) { const from=windowStart(win,now), inW=<T extends {createdAt:Date}>(xs:T[])=>xs.filter(x=>x.createdAt>=from); const doneUsers=new Set(inW(input.jobs).filter(j=>j.status==="DONE").map(j=>j.userId)); const packs=inW(input.grants).filter(g=>g.source==="pack"); return { signups:inW(input.users).length, builds:inW(input.builds).length, codesMinted:inW(input.codes).length, activeConnections:inW(input.connections).filter(c=>c.status==="ACTIVE").length, membersWithDoneJobs:doneUsers.size, packGrants:packs.length, packGrantAmount:packs.reduce((s,g)=>s+g.amount,0), clicks:inW(input.clicks).length }; }

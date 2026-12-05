import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionOperator } from "@/lib/site-gate";
import { INVITE_DRAFT_TTL_MS, isInviteDraftStale, serializeInviteDraft } from "@/lib/invite-draft-core";

export const runtime = "nodejs";

/**
 * Bot invite drafts — the operator's read-back / audit surface
 * (Dave, 2026-12-05). Read-only in v1: approval and drop are
 * bridge-tool actions taken in the operator's bot chat (Seat A);
 * this list is how the admin side reads the same queue. Pending
 * drafts list first, then the rest newest-first. Stale pending
 * drafts (unapproved for 7 days) are flipped to expired_unapproved
 * on read, matching the bridge tools' lazy TTL. Designated-operator
 * session only; everyone else gets a 404, matching the other
 * /api/admin routes.
 */
export async function GET() {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404 });

  const now = new Date();
  const stale = await db.inviteDraft.findMany({
    where: { status: "pending_approval", createdAt: { lt: new Date(now.getTime() - INVITE_DRAFT_TTL_MS) } },
    select: { id: true, status: true, createdAt: true },
  });
  for (const row of stale) {
    if (isInviteDraftStale(row, now)) {
      await db.inviteDraft.update({ where: { id: row.id }, data: { status: "expired_unapproved" } });
    }
  }

  const drafts = await db.inviteDraft.findMany({ orderBy: { createdAt: "desc" }, take: 300 });
  const pending = drafts.filter((d) => d.status === "pending_approval");
  const rest = drafts.filter((d) => d.status !== "pending_approval");
  return NextResponse.json(
    { drafts: [...pending, ...rest].map(serializeInviteDraft) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

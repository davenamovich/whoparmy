import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { giftAcceptRedirect, planGiftInviteAccept } from "@/lib/gift-invite-core";

export const runtime = "nodejs";

/**
 * Gift-invite accept (Dave, 2026-12-02) — PUBLIC by design: the invite
 * code in the URL is the credential (same class as /connect/<code>;
 * the prefix is on the middleware public list for exactly this route
 * family). Accepting registers the invite's tokens as accepted: the
 * status moves draft/ready → accepted and acceptedAt is stamped on the
 * FIRST accept only (the transition rules live in gift-invite-core as
 * planGiftInviteAccept). Revoked/exhausted invites cannot be accepted.
 * Nothing here grants a Space or hands over a key — those still happen
 * at handover; this only records the recipient's acceptance and sends
 * them TO MUSE (Dave, 2026-12-03 00:51 ET: giftAcceptRedirect — the
 * Muse door, or the inviter's chosen destination page) with the
 * doing prompt copied from the gift page itself — their own Muse
 * does the quiz and the research in chat (Dave, 2026-12-02 15:56 ET:
 * never the /build-quiz web flow).
 */
export async function POST(_req: Request, { params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const invite = await db.giftInvite.findUnique({ where: { code } });
  if (!invite) {
    return NextResponse.json(
      { error: "This invite isn't active — ask the person who sent it for a fresh one." },
      { status: 404 },
    );
  }

  const plan = planGiftInviteAccept(invite.status, invite.acceptedAt, invite.expiresAt);
  if (!plan.ok) {
    return NextResponse.json({ error: plan.error }, { status: 409 });
  }

  if (plan.nextStatus || plan.stampAcceptedAt) {
    await db.giftInvite.update({
      where: { id: invite.id },
      data: {
        ...(plan.nextStatus ? { status: plan.nextStatus } : {}),
        ...(plan.stampAcceptedAt ? { acceptedAt: new Date() } : {}),
      },
    });
  }

  return NextResponse.json(
    { ok: true, redirect: giftAcceptRedirect(invite.code, invite.destinationPath) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

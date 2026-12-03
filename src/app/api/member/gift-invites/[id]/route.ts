import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getWhopUser, statusForAuthError } from "@/lib/auth";
import { getSessionOperator } from "@/lib/site-gate";
import { serializeGiftInvite, validateGiftInviteStatus } from "@/lib/gift-invite-core";

export const runtime = "nodejs";

/**
 * Member gift-invite status moves — OWNER-SCOPED (Dave, 2026-12-03).
 * A member can only move their OWN invites (createdById = their id);
 * someone else's invite is a 404, never a leak. The designated
 * operator may move any invite (house bypass, same as the admin API).
 * Revoking frees a quota slot (see lib/gift-invite-server).
 */
export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    return NextResponse.json({ error: "Sign in required" }, { status: statusForAuthError(err, 401) });
  }
  const { id } = await params;
  const body = await req.json().catch(() => null);
  const validated = validateGiftInviteStatus(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  const operator = await getSessionOperator();
  const isOperator = Boolean(operator && operator.id === user.id);

  const existing = await db.giftInvite.findUnique({ where: { id } });
  if (!existing || (!isOperator && existing.createdById !== user.id)) {
    return NextResponse.json({ error: "Invite not found." }, { status: 404 });
  }

  const updated = await db.giftInvite.update({ where: { id }, data: { status: validated.status } });
  return NextResponse.json(
    { ok: true, invite: serializeGiftInvite(updated) },
    { headers: { "Cache-Control": "no-store" } },
  );
}

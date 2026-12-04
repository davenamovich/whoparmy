import { NextRequest, NextResponse } from "next/server";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import { getWhopUser, statusForAuthError } from "@/lib/auth";
import { getSessionOperator } from "@/lib/site-gate";
import {
  inviteExpiresAt,
  MEMBER_INVITE_READY_SPACES,
  MEMBER_INVITE_ACCOUNT_LABEL,
  MEMBER_INVITE_KEY_NAME,
  MEMBER_INVITE_TIER,
  resolveGiftSpace,
  serializeGiftInvite,
  validateMemberGiftInviteInput,
} from "@/lib/gift-invite-core";
import { getMemberInviteQuotaState } from "@/lib/gift-invite-server";
import { prestageOnboardingSession, resolveInviterVendorLink } from "@/lib/onboarding";

export const runtime = "nodejs";

/**
 * Member gift invites (Dave, 2026-12-03) — ALL-USERS lane.
 *
 * Any signed-in member whose Starimg account Muse manages (their
 * LLM/Starimg key saved on their engine record, read live via
 * check_my_unlock — fail closed) can create invites: 10 per purchase
 * (CreditGrant pack/bundle rows × 10). Members can invite, they
 * CANNOT give out API credits (Dave, 2026-12-03 00:06 ET correction):
 * a member invite carries tokenCap 0, no tier, and no key assignment —
 * the key columns hold a clear non-key marker only. Token-tier gifts
 * stay operator-only via /api/admin/gift-invites.
 *
 * The designated operator bypasses eligibility + quota here too
 * (house invites keep working exactly as before).
 *
 * Nothing here sends, emails, or grants anything — an invite is a
 * record plus its public temp page (/gift/<code>, expires in 24h).
 */

async function quotaView(user: Parameters<typeof getMemberInviteQuotaState>[0], isOperator: boolean) {
  const state = await getMemberInviteQuotaState(user);
  if (isOperator) return { ...state, eligible: true, reason: null };
  return state;
}

export async function GET() {
  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    return NextResponse.json({ error: "Sign in required" }, { status: statusForAuthError(err, 401) });
  }
  const operator = await getSessionOperator();
  const isOperator = Boolean(operator && operator.id === user.id);
  const [invites, quota] = await Promise.all([
    db.giftInvite.findMany({ where: { createdById: user.id }, orderBy: { createdAt: "desc" }, take: 300 }),
    quotaView(user, isOperator),
  ]);
  return NextResponse.json(
    {
      invites: invites.map(serializeGiftInvite),
      quota,
      // The Space picker's ONLY source (Dave, 2026-12-03 00:31 ET):
      // the invite-ready allowlist, resolved to catalog name + pitch.
      // MEMBER view (Dave, 2026-12-04): the operator-only tier
      // (realtor-muse-factory) is never serialized to members — they
      // see only the Spaces a member invite may actually include.
      inviteReadySpaces: MEMBER_INVITE_READY_SPACES.map((slug) => resolveGiftSpace(slug)),
    },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function POST(req: NextRequest) {
  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    return NextResponse.json({ error: "Sign in required" }, { status: statusForAuthError(err, 401) });
  }
  const body = await req.json().catch(() => null);
  const validated = validateMemberGiftInviteInput(body);
  if (!validated.ok) return NextResponse.json({ error: validated.error }, { status: 400 });

  const operator = await getSessionOperator();
  const isOperator = Boolean(operator && operator.id === user.id);
  if (!isOperator) {
    const quota = await getMemberInviteQuotaState(user);
    if (!quota.eligible) {
      return NextResponse.json(
        { error: quota.reason ?? "Invites are not available for your account yet.", quota },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
    if (quota.remaining <= 0) {
      return NextResponse.json(
        {
          error: `Your invite quota is used up — each purchase gets 10 invites (you have ${quota.purchases} purchase${quota.purchases === 1 ? "" : "s"} = ${quota.quota} invites, ${quota.used} used). Revoke an invite to free a slot, or a new purchase adds 10 more.`,
          quota,
        },
        { status: 403, headers: { "Cache-Control": "no-store" } },
      );
    }
  }

  const now = new Date();
  const invite = await db.giftInvite.create({
    data: {
      code: `gift_${randomBytes(9).toString("hex")}`,
      recipientName: validated.value.recipientName,
      recipientEmail: validated.value.recipientEmail,
      // Member invites carry NO credits/tokens and NO key assignment
      // (Dave, 2026-12-03 00:06 ET) — marker values only, never a key.
      tier: MEMBER_INVITE_TIER,
      tokenCap: 0,
      keyName: MEMBER_INVITE_KEY_NAME,
      accountLabel: MEMBER_INVITE_ACCOUNT_LABEL,
      notes: validated.value.notes,
      spaceSlug: validated.value.spaceSlug,
      destinationPath: validated.value.destinationPath,
      status: "draft",
      expiresAt: inviteExpiresAt(now),
      createdById: user.id,
    },
  });
  // Agent-to-agent teeth (2026-12-03): an invite is a HANDOFF, not
  // just a page — pre-stage the recipient's Day-0 onboarding session
  // on the invite now (the expected referrer is snapshotted from the
  // creator), and surface whether the inviter's own thanks.io signup
  // link is saved, so a missing link is a conversation with the GIVER
  // before the invite is sent, not a gap discovered mid-signup.
  // Pre-staging never fails the invite creation.
  let referrerLinkState: "saved" | "missing" | null = null;
  try {
    await prestageOnboardingSession(invite);
    referrerLinkState = (await resolveInviterVendorLink(user.id)).referrerLinkState;
  } catch {
    referrerLinkState = null;
  }
  return NextResponse.json(
    { ok: true, invite: serializeGiftInvite(invite), referrerLinkState },
    { headers: { "Cache-Control": "no-store" } },
  );
}

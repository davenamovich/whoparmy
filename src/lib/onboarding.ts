import "server-only";
import type { GiftInvite, OnboardingSession, OnboardingStep, User } from "@prisma/client";
import { db } from "@/lib/db";
import { LINK_SAVE_FREE_GENS } from "@/lib/bridge";
import { getMemberByok, getMemberEngineKey, mcpCall } from "@/lib/muse-bridge";
import { attributeReferral } from "@/lib/referrals";
import { resolveFindLeadsAccessForUser } from "@/lib/kit-gate-server";
import { getOfferCatalog } from "@/lib/offer-catalog-server";
import {
  ONBOARDING_SPACE_NAME,
  ONBOARDING_STEPS,
  assembleGrant,
  assembleHelp,
  findLeadsEntitlement,
  firstOpenStep,
  goalProgress,
  resolveVendorLink,
  stepDef,
  unmetPrereqs,
  type AttributionOutcome,
  type OnboardingGrantInput,
  type OnboardingStepKey,
  type OnboardingStepView,
  type VendorLinkResolution,
} from "@/lib/onboarding-core";

/**
 * Agent-to-agent TEETH — the server half (Dave, 2026-12-03).
 *
 * State, not instructions: the invite pre-stages a checklist, the
 * invite-bound exchange snapshots attribution and resolves links +
 * entitlements into a grant, steps advance only on server-re-verified
 * evidence, and get_onboarding_help reads the whole position back for
 * any cold agent. Spec: AGENT-TO-AGENT-TEETH-SPEC.md.
 *
 * The member-invite record's real home (spec §13 to-confirm,
 * resolved): the SAME GiftInvite Prisma model the operator token-tier
 * lane uses, extended by the member lane (spaceSlug / destinationPath
 * / expiresAt / createdById) and written by POST
 * /api/member/gift-invites — which is also the endpoint the bridge
 * create_gift_invite tool lands on. All binding lands there.
 */

type SessionWithSteps = OnboardingSession & { steps: OnboardingStep[] };

function parseEvidence(raw: string | null): Record<string, unknown> | null {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw) as unknown;
    return typeof parsed === "object" && parsed !== null ? (parsed as Record<string, unknown>) : null;
  } catch {
    return null;
  }
}

function stepViews(session: SessionWithSteps): OnboardingStepView[] {
  const byKey = new Map(session.steps.map((s) => [s.stepKey, s]));
  return ONBOARDING_STEPS.map((def) => {
    const row = byKey.get(def.key);
    return {
      key: def.key,
      title: def.title,
      phase: def.phase,
      state: (row?.state as OnboardingStepView["state"]) ?? "pending",
      evidence: parseEvidence(row?.evidence ?? null),
      blockedReason: row?.blockedReason ?? null,
      completedAt: row?.completedAt?.toISOString() ?? null,
    };
  });
}

async function ensureSteps(sessionId: string): Promise<void> {
  const existing = await db.onboardingStep.findMany({ where: { sessionId }, select: { stepKey: true } });
  const have = new Set(existing.map((s) => s.stepKey));
  const missing = ONBOARDING_STEPS.filter((s) => !have.has(s.key));
  if (missing.length > 0) {
    await db.onboardingStep.createMany({ data: missing.map((s) => ({ sessionId, stepKey: s.key })) });
  }
}

async function loadSession(session: OnboardingSession): Promise<SessionWithSteps> {
  await ensureSteps(session.id);
  const steps = await db.onboardingStep.findMany({ where: { sessionId: session.id } });
  return { ...session, steps };
}

async function markStep(
  sessionId: string,
  key: OnboardingStepKey,
  state: "done" | "blocked" | "awaiting_human" | "pending",
  evidence?: Record<string, unknown> | null,
  blockedReason?: string | null,
): Promise<void> {
  await db.onboardingStep.update({
    where: { sessionId_stepKey: { sessionId, stepKey: key } },
    data: {
      state,
      evidence: evidence ? JSON.stringify(evidence) : undefined,
      blockedReason: state === "done" ? null : (blockedReason ?? undefined),
      completedAt: state === "done" ? new Date() : undefined,
    },
  });
}

// ─── Vendor link (the inviter's thanks.io signup link) ──────────────

/** The catalog partner that carries the thanks.io signup, if the live catalog has one. */
async function thanksPartner(): Promise<{ key: string; example: string; missing: boolean } | null> {
  const catalog = await getOfferCatalog();
  const partner =
    catalog.find((p) => /thank/i.test(p.key) || /thanks/i.test(p.name)) ?? null;
  return partner ? { key: partner.key, example: partner.example, missing: partner.missing } : null;
}

export async function resolveInviterVendorLink(inviterId: string): Promise<{
  resolution: VendorLinkResolution;
  referrerLinkState: "saved" | "missing";
}> {
  const partner = await thanksPartner();
  let referrerSavedUrl: string | null = null;
  if (partner) {
    const link = await db.engineLink.findUnique({
      where: { userId_partner: { userId: inviterId, partner: partner.key } },
      select: { url: true },
    });
    referrerSavedUrl = link?.url?.trim() ? link.url : null;
  }
  const houseUrl = partner && !partner.missing && /^https?:\/\//.test(partner.example) ? partner.example : null;
  const resolution = resolveVendorLink({ hasReferrer: true, referrerSavedUrl, houseUrl });
  return { resolution, referrerLinkState: referrerSavedUrl ? "saved" : "missing" };
}

// ─── Pre-staging at invite creation ─────────────────────────────────

export async function prestageOnboardingSession(invite: {
  id: string;
  createdById: string | null;
  spaceSlug: string | null;
}): Promise<OnboardingSession> {
  const existing = await db.onboardingSession.findUnique({ where: { inviteId: invite.id } });
  if (existing) return existing;
  const session = await db.onboardingSession.create({
    data: {
      inviteId: invite.id,
      inviterId: invite.createdById ?? null,
      spaceSlug: invite.spaceSlug ?? "thank-you-engine",
      status: "staged",
    },
  });
  await ensureSteps(session.id);
  return session;
}

// ─── prepare_gift_handoff (the giver's agent) ───────────────────────

export async function prepareGiftHandoff(
  giver: User,
  inviteCode: string,
): Promise<
  | { ok: true; inviteCode: string; sessionId: string; spaceSlug: string | null; destinationPath: string | null; status: string; expiresAt: string | null; referrerLinkState: "saved" | "missing" }
  | { ok: false; error: string }
> {
  const invite = await db.giftInvite.findUnique({ where: { code: (inviteCode ?? "").trim() } });
  if (!invite) return { ok: false, error: "That invite code isn't one of yours — check it with list_my_gift_invites." };
  if (invite.createdById !== giver.id) return { ok: false, error: "That invite belongs to a different member — a handoff can only be prepared for your own invites." };
  const session = await prestageOnboardingSession(invite);
  const { referrerLinkState } = await resolveInviterVendorLink(giver.id);
  return {
    ok: true,
    inviteCode: invite.code,
    sessionId: session.id,
    spaceSlug: invite.spaceSlug,
    destinationPath: invite.destinationPath,
    status: invite.status,
    expiresAt: invite.expiresAt?.toISOString() ?? null,
    referrerLinkState,
  };
}

// ─── Activation at exchange: snapshot + grant ───────────────────────

export async function activateOnboardingAtExchange(input: {
  user: User;
  inviteId: string;
}): Promise<{ grant: ReturnType<typeof assembleGrant>; sessionId: string } | { grant: null; error: string }> {
  const invite = await db.giftInvite.findUnique({ where: { id: input.inviteId } });
  if (!invite) return { grant: null, error: "The bound invite no longer exists." };
  const user = input.user;
  const session = await prestageOnboardingSession(invite);

  // Attribution — claimed by the SERVER, set-once, first-arrival-wins.
  const inviterId = invite.createdById ?? session.inviterId ?? null;
  let outcome: AttributionOutcome;
  if (!inviterId) {
    outcome = "no_referrer";
  } else if (inviterId === user.id) {
    outcome = "self_invite";
  } else {
    const inviter = await db.user.findUnique({ where: { id: inviterId }, select: { refCode: true } });
    if (!inviter?.refCode) {
      outcome = "no_referrer";
    } else {
      const claimed = await attributeReferral(user.id, inviter.refCode);
      if (claimed.ok) {
        outcome = "bound";
      } else if (claimed.reason === "already-attributed") {
        const me = await db.user.findUnique({ where: { id: user.id }, select: { referredById: true } });
        outcome = me?.referredById === inviterId ? "bound" : "already_bound_other";
      } else if (claimed.reason === "self") {
        outcome = "self_invite";
      } else {
        outcome = "no_referrer";
      }
    }
  }

  const now = new Date();
  await db.onboardingSession.update({
    where: { id: session.id },
    data: { userId: user.id, status: "active", attributionOutcome: outcome, attributionAt: now, inviterId: inviterId ?? undefined },
  });
  await markStep(session.id, "connected", "done", { via: "invite_bound_exchange", inviteId: invite.id, at: now.toISOString() });

  const [{ resolution }, access] = await Promise.all([
    inviterId ? resolveInviterVendorLink(inviterId) : Promise.resolve({ resolution: { state: "no_referrer" } as VendorLinkResolution }),
    resolveFindLeadsAccessForUser(user),
  ]);
  const findLeads = findLeadsEntitlement(access.hasPlan, access.hasBridgeRecord);

  const loaded = await loadSession((await db.onboardingSession.findUnique({ where: { id: session.id } }))!);
  const views = stepViews(loaded);
  const grant = assembleGrant({
    sessionId: session.id,
    spaceSlug: invite.spaceSlug ?? "thank-you-engine",
    spaceName: ONBOARDING_SPACE_NAME,
    destinationPath: invite.destinationPath ?? null,
    attributionOutcome: outcome,
    attributionAt: now.toISOString(),
    whopSurfaceState: access.hasPlan ? "recorded" : "none",
    vendorLink: resolution,
    findLeads,
    nextStep: firstOpenStep(views)?.key ?? null,
    steps: views.map((v) => ({ key: v.key, state: v.state })),
  } satisfies OnboardingGrantInput);
  return { grant, sessionId: session.id };
}

// ─── State (the re-readable grant) ──────────────────────────────────

export async function findSessionForUser(user: User, inviteId?: string | null): Promise<SessionWithSteps | null> {
  let session: OnboardingSession | null = null;
  if (inviteId) session = await db.onboardingSession.findUnique({ where: { inviteId } });
  if (!session) {
    session = await db.onboardingSession.findFirst({
      where: { userId: user.id },
      orderBy: { updatedAt: "desc" },
    });
  }
  if (!session) return null;
  if (!session.userId) {
    // A staged session the caller reached via their token's invite —
    // arriving IS the claim of the recipient seat.
    if (inviteId && session.inviteId === inviteId) {
      session = await db.onboardingSession.update({ where: { id: session.id }, data: { userId: user.id, status: "active" } });
    } else {
      return null;
    }
  }
  if (session.userId !== user.id) return null;
  return loadSession(session);
}

/** Self-healing reads: anchors that flipped outside the checklist (the
 *  linksSavedAt flip, the exchange snapshot) flip their steps on read,
 *  with the anchor itself as the evidence. */
async function syncAnchorSteps(session: SessionWithSteps, user: User): Promise<SessionWithSteps> {
  const byKey = new Map(session.steps.map((s) => [s.stepKey, s]));
  const flips: Array<[OnboardingStepKey, Record<string, unknown>]> = [];
  if (session.attributionOutcome && byKey.get("attribution_readback")?.state !== "done") {
    flips.push(["attribution_readback", { outcome: session.attributionOutcome, claimedAt: session.attributionAt?.toISOString() ?? null, readBackVia: "get_onboarding_state" }]);
  }
  if (user.linksSavedAt) {
    if (byKey.get("links_saved")?.state !== "done") {
      flips.push(["links_saved", { linksSavedAt: user.linksSavedAt.toISOString(), anchor: "User.linksSavedAt" }]);
    }
    if (byKey.get("free_gens_granted")?.state !== "done" && byKey.get("links_saved")?.state === "done") {
      flips.push(["free_gens_granted", { linksSavedAt: user.linksSavedAt.toISOString(), freeGens: LINK_SAVE_FREE_GENS, source: "first referral-link save", saverPaid: true }]);
    }
  }
  for (const [key, evidence] of flips) await markStep(session.id, key, "done", evidence);
  if (flips.length > 0) return loadSession((await db.onboardingSession.findUnique({ where: { id: session.id } }))!);
  return session;
}

export interface OnboardingStateView {
  sessionId: string;
  status: string;
  spaceSlug: string;
  inviteId: string | null;
  attribution: { outcome: string | null; referrerBound: boolean; claimedAt: string | null };
  entitlements: { send: "free"; findLeads: ReturnType<typeof findLeadsEntitlement> };
  steps: OnboardingStepView[];
  goal: ReturnType<typeof goalProgress>;
  nextStep: OnboardingStepKey | null;
  helpTool: string;
}

export async function getOnboardingState(user: User, inviteId?: string | null): Promise<OnboardingStateView | null> {
  const found = await findSessionForUser(user, inviteId);
  if (!found) return null;
  const session = await syncAnchorSteps(found, user);
  const views = stepViews(session);
  const doneKeys = new Set(views.filter((v) => v.state === "done").map((v) => v.key));
  const access = await resolveFindLeadsAccessForUser(user);
  const fresh = await db.user.findUnique({ where: { id: user.id }, select: { linksSavedAt: true, referredById: true } });
  // Goal status is derived, never stored stale: all goal steps done → goal_reached.
  const goalKeys: OnboardingStepKey[] = ["links_saved", "free_gens_granted", "byok_giphy", "byok_agent37", "byok_starimg"];
  if (session.status === "active" && goalKeys.every((k) => doneKeys.has(k))) {
    await db.onboardingSession.update({ where: { id: session.id }, data: { status: "goal_reached" } });
    session.status = "goal_reached";
  }
  return {
    sessionId: session.id,
    status: session.status,
    spaceSlug: session.spaceSlug,
    inviteId: session.inviteId,
    attribution: {
      outcome: session.attributionOutcome,
      referrerBound: Boolean(fresh?.referredById),
      claimedAt: session.attributionAt?.toISOString() ?? null,
    },
    entitlements: { send: "free", findLeads: findLeadsEntitlement(access.hasPlan, access.hasBridgeRecord) },
    steps: views,
    goal: goalProgress({ doneKeys, linksSavedAt: fresh?.linksSavedAt?.toISOString() ?? null, freeGensPerLinkSave: LINK_SAVE_FREE_GENS }),
    nextStep: firstOpenStep(views)?.key ?? null,
    helpTool: "get_onboarding_help",
  };
}

// ─── Step completion (server re-verifies the evidence) ──────────────

export type CompleteStepResult =
  | { ok: true; step: OnboardingStepKey; state: "done"; evidence: Record<string, unknown> }
  | { ok: false; step: string; error: string };

async function verifyStepEvidence(
  user: User,
  session: SessionWithSteps,
  key: OnboardingStepKey,
  evidence: Record<string, unknown>,
): Promise<{ ok: true; evidence: Record<string, unknown> } | { ok: false; error: string }> {
  switch (key) {
    case "connected": {
      if (session.status === "staged" || !session.userId) return { ok: false, error: "No invite-bound exchange has activated this session yet." };
      return { ok: true, evidence: { via: "invite_bound_exchange", inviteId: session.inviteId } };
    }
    case "attribution_readback": {
      if (!session.attributionOutcome) return { ok: false, error: "No attribution snapshot exists yet — it is taken at the invite-bound exchange." };
      return { ok: true, evidence: { outcome: session.attributionOutcome, claimedAt: session.attributionAt?.toISOString() ?? null } };
    }
    case "muse_mail": {
      const address = typeof evidence.address === "string" ? evidence.address.trim() : "";
      if (!address.includes("@")) return { ok: false, error: "Evidence must carry the member-confirmed Muse Mail address (evidence.address)." };
      await db.onboardingSession.update({ where: { id: session.id }, data: { museMailAddress: address } });
      return { ok: true, evidence: { address, attestedBy: "member" } };
    }
    case "vendor_signup": {
      const code = typeof evidence.affiliateCode === "string" ? evidence.affiliateCode.trim() : "";
      if (!code) return { ok: false, error: "Evidence must carry the member's own thanks.io affiliate code (evidence.affiliateCode) — their Muse retrieves it after signup. The next step verifies it against the engine read-back." };
      return { ok: true, evidence: { affiliateCode: code, attestedBy: "member", signupSurface: "thanks.io", museMailAddress: session.museMailAddress } };
    }
    case "own_code_saved": {
      const prior = parseEvidence(session.steps.find((s) => s.stepKey === "vendor_signup")?.evidence ?? null);
      const code =
        (typeof evidence.affiliateCode === "string" && evidence.affiliateCode.trim()) ||
        (typeof prior?.affiliateCode === "string" ? prior.affiliateCode : "");
      if (!code) return { ok: false, error: "No affiliate code to verify — complete vendor_signup with the member's code first." };
      // The hard verification: the server re-reads the member's OWN
      // offers on the engine and only flips when the code is there.
      try {
        const member = await getMemberEngineKey(user, { fresh: true });
        const reply = await mcpCall(member.key, "tools/call", { name: "list_my_offers", arguments: {} });
        if (reply.error || reply.result?.isError) return { ok: false, error: "The engine read-back (list_my_offers) came back as an error — the code save cannot be verified yet." };
        const haystack = JSON.stringify(reply.result ?? {});
        if (!haystack.includes(code)) {
          return { ok: false, error: "The member's affiliate code was not found in the list_my_offers read-back. Save it with save_affiliate_link first, then complete this step." };
        }
      } catch {
        return { ok: false, error: "The engine read-back (list_my_offers) is unavailable right now — the code save cannot be verified yet. Nothing was flipped." };
      }
      return { ok: true, evidence: { affiliateCode: code, verifiedVia: "list_my_offers" } };
    }
    case "first_batch_approved": {
      const total = typeof evidence.total === "string" ? evidence.total.trim() : "";
      if (!total) return { ok: false, error: "Evidence must carry the previewed batch's exact total (evidence.total) — the approval being recorded is the member's tap on that preview." };
      return {
        ok: true,
        evidence: {
          total,
          batchRef: typeof evidence.batchRef === "string" ? evidence.batchRef : null,
          attestedBy: "member",
          approval: "member_tap_on_preview",
        },
      };
    }
    case "links_saved": {
      const fresh = await db.user.findUnique({ where: { id: user.id }, select: { linksSavedAt: true } });
      if (!fresh?.linksSavedAt) return { ok: false, error: "No first link save is on record yet (the linksSavedAt anchor hasn't flipped). Save a referral link first — save_affiliate_link, save_my_offer, or the bridge links page all flip the same anchor." };
      return { ok: true, evidence: { linksSavedAt: fresh.linksSavedAt.toISOString(), anchor: "User.linksSavedAt" } };
    }
    case "free_gens_granted": {
      const fresh = await db.user.findUnique({ where: { id: user.id }, select: { linksSavedAt: true, freeGenBalance: true } });
      if (!fresh?.linksSavedAt) return { ok: false, error: "No first-save receipt exists yet — the reward fires on the first verified link save (see links_saved)." };
      return { ok: true, evidence: { linksSavedAt: fresh.linksSavedAt.toISOString(), freeGens: LINK_SAVE_FREE_GENS, source: "first referral-link save", saverPaid: true } };
    }
    case "byok_giphy":
    case "byok_agent37":
    case "byok_starimg": {
      let byok: Awaited<ReturnType<typeof getMemberByok>> = null;
      try {
        const member = await getMemberEngineKey(user, { fresh: true });
        byok = await getMemberByok(member.key);
      } catch {
        byok = null;
      }
      if (!byok) return { ok: false, error: "The check_my_unlock read-back is unavailable right now — BYOK cannot be verified yet. Nothing was flipped." };
      if (key === "byok_giphy") {
        if (!byok.saved.giphy) return { ok: false, error: "check_my_unlock shows no Giphy key saved on the member's record yet. Save it by name via secure entry (save_my_key), then complete this step." };
        return { ok: true, evidence: { verifiedVia: "check_my_unlock", unlock: "giphy", saved: true } };
      }
      if (key === "byok_agent37") {
        if (!byok.saved.renderer) return { ok: false, error: "check_my_unlock shows no render worker saved on the member's record yet — Agent37 isn't set up on their own key. Set it up, save the worker, then complete this step." };
        if (byok.mp4QuoteCredits !== 1) return { ok: false, error: `check_my_unlock quotes ${byok.mp4QuoteCredits ?? "—"} credits for an MP4 right now, not 1 — the Agent37 renderer isn't the priced path yet.` };
        return { ok: true, evidence: { verifiedVia: "check_my_unlock", unlock: "renderer", saved: true, mp4QuoteCredits: 1 } };
      }
      if (!byok.saved.llm) return { ok: false, error: "check_my_unlock shows no LLM (Starimg) key saved on the member's record yet. Save it by name via secure entry (save_my_key), then complete this step." };
      return { ok: true, evidence: { verifiedVia: "check_my_unlock", unlock: "llm", saved: true, generationPath: "1-credit BYOK" } };
    }
  }
}

export async function completeOnboardingStep(
  user: User,
  stepKeyRaw: string,
  evidenceRaw: unknown,
): Promise<CompleteStepResult> {
  const def = stepDef(stepKeyRaw);
  if (!def) return { ok: false, step: stepKeyRaw, error: `Unknown onboarding step: ${stepKeyRaw}. Steps: ${ONBOARDING_STEPS.map((s) => s.key).join(", ")}.` };
  const key = def.key;
  const session = await findSessionForUser(user);
  if (!session) {
    return { ok: false, step: key, error: "No onboarding session exists for this member yet — it is pre-staged at gift-invite creation and activated at the invite-bound exchange." };
  }
  const row = session.steps.find((s) => s.stepKey === key);
  if (row?.state === "done") {
    return { ok: true, step: key, state: "done", evidence: parseEvidence(row.evidence) ?? {} };
  }
  const doneKeys = new Set(session.steps.filter((s) => s.state === "done").map((s) => s.stepKey));
  const missing = unmetPrereqs(key, doneKeys);
  if (missing.length > 0) {
    const reason = `Step ${key} can't complete before ${missing.join(", ")} — the checklist is ordered so each step's evidence exists before the next is claimed.`;
    await markStep(session.id, key, "blocked", null, reason);
    return { ok: false, step: key, error: reason };
  }
  const evidence = (typeof evidenceRaw === "object" && evidenceRaw !== null ? evidenceRaw : {}) as Record<string, unknown>;
  const verified = await verifyStepEvidence(user, session, key, evidence);
  if (!verified.ok) {
    await markStep(session.id, key, "blocked", null, verified.error);
    return { ok: false, step: key, error: verified.error };
  }
  await markStep(session.id, key, "done", verified.evidence);
  return { ok: true, step: key, state: "done", evidence: verified.evidence };
}

// ─── Find Leads entitlement mirror (bridge-side read + record) ──────

export async function recordFindLeadsEntitlement(user: User): Promise<{
  purchaseLeg: boolean;
  bridgeRecordLeg: boolean;
  state: "open" | "locked";
  recorded: boolean;
  at: string;
}> {
  const access = await resolveFindLeadsAccessForUser(user);
  const entitlement = findLeadsEntitlement(access.hasPlan, access.hasBridgeRecord);
  const at = new Date().toISOString();
  let recorded = false;
  const session = await findSessionForUser(user);
  if (session) {
    await db.onboardingSession.update({
      where: { id: session.id },
      data: { findLeadsReadback: JSON.stringify({ ...entitlement, at }) },
    });
    recorded = true;
  }
  return { ...entitlement, recorded, at };
}

// ─── Help ───────────────────────────────────────────────────────────

export async function getOnboardingHelp(user: User, inviteId?: string | null, stepKey?: string) {
  const state = await getOnboardingState(user, inviteId);
  if (!state) {
    return {
      session: null,
      goalState: {
        definition:
          "Done when BYOK is set up (Giphy + Agent37 + Starimg/cheaper inference, each verified by check_my_unlock), the member's referral links are saved, and the free generations for that first save have been received (25 to the saver, 25 to their referrer, once ever).",
        progress: null,
      },
      currentStep: null,
      nextAction: {
        who: "agent" as const,
        what: "No onboarding session exists for this member yet. Sessions are pre-staged when a gift invite is created and activated when the recipient exchanges the invite-bound bridge code. If you are the giver's agent, call prepare_gift_handoff with the invite code; if you are the recipient's agent, exchange the bridge code from the invite flow (the gift code rides along) and the grant will point back here.",
        tool: "prepare_gift_handoff",
      },
      doneSteps: [],
      blockedReasons: [],
      sessionStatus: "none",
    };
  }
  const help = assembleHelp({ steps: state.steps, progress: state.goal, sessionStatus: state.status });
  if (stepKey) {
    const def = stepDef(stepKey);
    const view = state.steps.find((s) => s.key === stepKey);
    return { ...help, session: state, stepDetail: def && view ? { def, view } : null };
  }
  return { ...help, session: state };
}

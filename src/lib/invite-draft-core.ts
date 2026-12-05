import {
  validateGiftInviteInput,
  validateMemberGiftInviteInput,
  validatePersonalVideoUrl,
} from "./gift-invite-core.ts";

/**
 * Joe-bot invite drafts — the PRE-MINT approval layer (Dave, 2026-12-05).
 *
 * One bot, two modes: in paired mode Joe can DRAFT a gift invite in
 * chat, but a bot-originated invite never mints on the spot. The draft
 * lands here as an InviteDraft row in `pending_approval`; only the
 * operator's per-item approval executes the mint, through the exact
 * member/operator create paths the routes already use (see
 * invite-draft-tools.ts + invite-draft-tools-server.ts). A draft
 * creates no GiftInvite, starts no 24h clock, pre-stages nothing, and
 * sends nothing.
 *
 * This file holds ONLY the draft-layer rules. Every payload rule is
 * delegated to the shared gift-invite validators — the member lane
 * delegates to validateMemberGiftInviteInput (tier/tokenCap/key
 * fields rejected, operator-only Spaces refused with the plain
 * reason, member invite-ready allowlist) and the operator lane to
 * validateGiftInviteInput (tier + sub-key reference required, raw key
 * values rejected). Nothing is re-implemented here, so the draft lane
 * can never drift from the mint lanes.
 *
 * Locked defaults (Dave, 2026-12-05): approval gates the BOT lane
 * only (the web/bridge member self-serve lane is unchanged); the
 * approval seat is the operator's in-bot chat; 5 pending drafts per
 * member; unapproved drafts expire after 7 days; there is NO comp
 * flag — a comp is an operator-lane invite for an operator-only
 * Space, exactly as the existing code models it; the recipient's 24h
 * clock starts at approval (mint), never at draft.
 */

export const INVITE_DRAFT_SOURCE = "telegram-bot";

/** Pending-draft cap per member (Dave, 2026-12-05). Operator exempt. */
export const MAX_PENDING_DRAFTS_PER_MEMBER = 5;

/** An unapproved draft auto-flips to expired_unapproved after 7 days. */
export const INVITE_DRAFT_TTL_MS = 7 * 24 * 60 * 60 * 1000;

export const INVITE_DRAFT_STATUSES = ["pending_approval", "approved_minted", "dropped", "expired_unapproved"] as const;
export type InviteDraftStatus = (typeof INVITE_DRAFT_STATUSES)[number];

export type InviteDraftLane = "member" | "operator";

export interface InviteDraftRow {
  id: string;
  requestedById: string;
  lane: string;
  recipientName: string;
  recipientEmail: string | null;
  tier: string | null;
  keyName: string | null;
  accountLabel: string | null;
  notes: string | null;
  spaceSlug: string | null;
  destinationPath: string | null;
  personalVideoUrl: string | null;
  source: string;
  status: string;
  dropReason: string | null;
  giftInviteId: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The ONLY shape a draft ever leaves the server in — built field by
 * field (the serializeGiftInvite discipline) so a future column can
 * never leak by accident. There is no key-value field to leak.
 */
export function serializeInviteDraft(row: InviteDraftRow) {
  return {
    id: row.id,
    requestedById: row.requestedById,
    lane: row.lane,
    recipientName: row.recipientName,
    recipientEmail: row.recipientEmail,
    tier: row.tier,
    keyName: row.keyName,
    accountLabel: row.accountLabel,
    notes: row.notes,
    spaceSlug: row.spaceSlug,
    destinationPath: row.destinationPath,
    personalVideoUrl: row.personalVideoUrl,
    source: row.source,
    status: row.status,
    dropReason: row.dropReason,
    giftInviteId: row.giftInviteId,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** A pending draft older than the TTL is stale and can never mint. */
export function isInviteDraftStale(row: Pick<InviteDraftRow, "status" | "createdAt">, now: Date): boolean {
  return row.status === "pending_approval" && now.getTime() - row.createdAt.getTime() >= INVITE_DRAFT_TTL_MS;
}

export interface InviteDraftInput {
  lane: InviteDraftLane;
  recipientName: string;
  recipientEmail: string | null;
  /** Operator lane only; null on the member lane (markers are applied at mint). */
  tier: string | null;
  keyName: string | null;
  accountLabel: string | null;
  notes: string | null;
  spaceSlug: string | null;
  destinationPath: string | null;
  personalVideoUrl: string | null;
}

export type InviteDraftValidationResult = { ok: true; value: InviteDraftInput } | { ok: false; error: string };

/** Fields whose presence marks a payload as an operator-lane attempt. */
const OPERATOR_LANE_FIELDS = ["tier", "tokenCap", "token_cap", "keyName", "key_name", "accountLabel", "account_label"] as const;

/**
 * Lane resolution (server-side, never the caller's word alone): a
 * payload is an operator-lane attempt when it says lane:"operator" OR
 * carries any tier/key field. Operator-lane attempts from a
 * non-operator caller refuse with the member-lane reason — the fields
 * themselves are the member validator's forbidden set, so this is the
 * same refusal the member lane would give, with the lane named.
 */
export function resolveInviteDraftLane(body: Record<string, unknown>): InviteDraftLane {
  if (body.lane === "operator") return "operator";
  for (const f of OPERATOR_LANE_FIELDS) {
    if (f in body) return "operator";
  }
  return "member";
}

/**
 * Validate a create_invite_draft payload for a caller whose operator
 * status is already resolved. Delegates every payload rule to the
 * shared gift-invite validators; the only draft-layer additions are
 * lane resolution/authority and the personalVideoUrl ride-along
 * (validated by the same validator the attach tool uses).
 */
export function validateInviteDraftInput(body: unknown, opts: { isOperator: boolean }): InviteDraftValidationResult {
  if (!body || typeof body !== "object") return { ok: false, error: "Body must be an object." };
  const b = body as Record<string, unknown>;

  if ("lane" in b && b.lane !== "member" && b.lane !== "operator") {
    return { ok: false, error: 'Field "lane" must be "member" or "operator" when present.' };
  }

  const lane = resolveInviteDraftLane(b);

  let personalVideoUrl: string | null = null;
  if (b.personalVideoUrl !== undefined && b.personalVideoUrl !== null && b.personalVideoUrl !== "") {
    const checked = validatePersonalVideoUrl(b.personalVideoUrl);
    if (!checked.ok) return { ok: false, error: checked.error };
    personalVideoUrl = checked.value;
  }

  if (lane === "operator") {
    if (!opts.isOperator) {
      return {
        ok: false,
        error:
          "Operator-lane drafts (a token tier or a Starimg sub-key assignment) are operator-only — member drafts carry no API credits, tokens, or key assignment. Drop the tier/key fields for a member draft, or ask the operator to queue this one.",
      };
    }
    const validated = validateGiftInviteInput(b);
    if (!validated.ok) return { ok: false, error: validated.error };
    return {
      ok: true,
      value: {
        lane,
        recipientName: validated.value.recipientName,
        recipientEmail: validated.value.recipientEmail,
        tier: validated.value.tier,
        keyName: validated.value.keyName,
        accountLabel: validated.value.accountLabel,
        notes: validated.value.notes,
        spaceSlug: validated.value.spaceSlug,
        destinationPath: validated.value.destinationPath,
        personalVideoUrl,
      },
    };
  }

  const validated = validateMemberGiftInviteInput(b);
  if (!validated.ok) return { ok: false, error: validated.error };
  return {
    ok: true,
    value: {
      lane,
      recipientName: validated.value.recipientName,
      recipientEmail: validated.value.recipientEmail,
      tier: null,
      keyName: null,
      accountLabel: null,
      notes: validated.value.notes,
      spaceSlug: validated.value.spaceSlug,
      destinationPath: validated.value.destinationPath,
      personalVideoUrl,
    },
  };
}

/**
 * Rebuild a create payload from a STORED draft, for the approval-time
 * re-validation. The stored fields were validated at draft time; the
 * approval path runs the same lane validator over this shape so a
 * rule that tightened while the draft waited (allowlist, quota rules)
 * is honored at mint, never bypassed by the stored row.
 */
export function draftToCreatePayload(row: Pick<InviteDraftRow, "lane" | "recipientName" | "recipientEmail" | "tier" | "keyName" | "accountLabel" | "notes" | "spaceSlug" | "destinationPath">): Record<string, unknown> {
  const payload: Record<string, unknown> = {
    recipientName: row.recipientName,
    recipientEmail: row.recipientEmail ?? undefined,
    notes: row.notes ?? undefined,
    spaceSlug: row.spaceSlug ?? undefined,
    destinationPath: row.destinationPath ?? undefined,
  };
  if (row.lane === "operator") {
    payload.tier = row.tier ?? undefined;
    payload.keyName = row.keyName ?? undefined;
    payload.accountLabel = row.accountLabel ?? undefined;
  }
  return payload;
}

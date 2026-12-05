import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import {
  GIFT_TIERS,
  giftInviteNote,
  giftInviteUrl,
  inviteExpiresAt,
  MEMBER_INVITE_ACCOUNT_LABEL,
  MEMBER_INVITE_KEY_NAME,
  MEMBER_INVITE_TIER,
  resolveGiftSpace,
  serializeGiftInvite,
  type GiftInviteRow,
  type GiftTier,
} from "./gift-invite-core.ts";
import {
  draftToCreatePayload,
  isInviteDraftStale,
  MAX_PENDING_DRAFTS_PER_MEMBER,
  serializeInviteDraft,
  validateInviteDraftInput,
  type InviteDraftRow,
} from "./invite-draft-core.ts";
import type { MemberInviteQuotaState } from "./gift-invite-server.ts";
import type { McpToolDef, ToolResult } from "./support/tools.ts";

/**
 * The Invite Draft tool family on the Muse bridge (Dave, 2026-12-05)
 * — the bot lane for gift invites. Joe (the Telegram bot) drafts
 * invites in paired mode through THESE tools and never through
 * create_gift_invite: a bot-originated invite must wait for the
 * operator's per-item approval before anything mints.
 *
 *   create_invite_draft  — drafts only. No GiftInvite, no 24h clock,
 *                          no pre-staging, nothing sent.
 *   list_my_invite_drafts — the caller's drafts + statuses; the
 *                          operator additionally sees the pending
 *                          queue across members.
 *   approve_invite_draft — OPERATOR ONLY. Re-validates the stored
 *                          payload, re-checks member quota, then mints
 *                          through the same create shapes the member
 *                          route / bridge tool / admin route use, and
 *                          returns the verbatim giftInviteNote + URL
 *                          for the inviter to forward themselves.
 *   drop_invite_draft    — operator drops any draft; a member drops
 *                          (withdraws) their own pending draft. Never
 *                          an approval path.
 *
 * Approval is single-use: approving or dropping a non-pending draft
 * is an idempotent no-op that reports the draft's current state —
 * double-taps and replayed callbacks mint nothing twice.
 *
 * Handlers take injected deps (house pattern, cf. gift-invite-tools);
 * src/lib/invite-draft-tools-server.ts wires the real deps.
 */

export const INVITE_DRAFT_TOOLS: McpToolDef[] = [
  {
    name: "create_invite_draft",
    description:
      "Draft a gift invite for the operator's approval — this is the ONLY invite tool a bot flow may use. It creates NO invite: no code, no gift URL, no expiry clock, nothing sent. The draft waits in the approval queue until the operator approves it in chat; only then does the invite mint (24-hour page clock starts at approval). Member-lane drafts carry no credits/tokens/key assignment (tier/key fields are refused; the Realtor Muse Factory Space is operator-only and refused with the reason). Pass lane:\"operator\" with tier (\"1m\"|\"10m\"), keyName and accountLabel (reference only, never a key value) only when the caller is the operator drafting an operator-lane invite. `spaceSlug` defaults to thank-you-engine. Free.",
    inputSchema: {
      type: "object",
      properties: {
        recipientName: { type: "string", description: "The recipient's name (required)." },
        recipientEmail: { type: "string", description: "The recipient's email (optional; never shown on the invite page)." },
        spaceSlug: { type: "string", description: "Invite-ready Space slug (member lane: thank-you-engine or super-muse-studios). Defaults to thank-you-engine." },
        destinationPath: { type: "string", description: "Optional Plunder & Riffle page the invite button lands on, e.g. \"/kits\". Site pages only." },
        notes: { type: "string", description: "Optional private note on the draft (never shown to the recipient)." },
        personalVideoUrl: { type: "string", description: "Optional https MP4 (plunderandriffle.com or here.now) — attached to the invite when it mints." },
        lane: { type: "string", description: "Optional: \"member\" (default) or \"operator\" (operator callers only)." },
        tier: { type: "string", description: "Operator lane only: \"1m\" or \"10m\"." },
        keyName: { type: "string", description: "Operator lane only: the Starimg sub-key NAME (reference only — never its value)." },
        accountLabel: { type: "string", description: "Operator lane only: which Starimg account the sub-key lives on." },
      },
      required: ["recipientName"],
    },
  },
  {
    name: "list_my_invite_drafts",
    description:
      "List invite drafts: the caller's own drafts with statuses (pending_approval / approved_minted with the minted invite's code and URL / dropped / expired_unapproved). The operator additionally sees every pending draft across members — the approval queue. Stale drafts (unapproved for 7 days) are flipped to expired_unapproved on read. Free.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
  {
    name: "approve_invite_draft",
    description:
      "OPERATOR ONLY. Approve one pending invite draft and mint its gift invite now: the stored payload is re-validated and (member lane) the requester's quota is re-checked first — a failure drops the draft with the reason instead of half-minting. On success returns the minted invite's giftInviteNote copy block and https://www.plunderandriffle.com/gift/<code> URL verbatim for the inviter to forward to the recipient themselves; the invite page expires 24 hours from this approval. Approving a draft that is no longer pending is a no-op that reports its current state. Free.",
    inputSchema: {
      type: "object",
      properties: {
        draftId: { type: "string", description: "The invite draft's id (required)." },
      },
      required: ["draftId"],
    },
  },
  {
    name: "drop_invite_draft",
    description:
      "Drop a pending invite draft so it can never mint. The operator can drop any draft; a member can drop (withdraw) only their own. Dropping a draft that is no longer pending is a no-op that reports its current state. Free.",
    inputSchema: {
      type: "object",
      properties: {
        draftId: { type: "string", description: "The invite draft's id (required)." },
        reason: { type: "string", description: "Optional short reason, stored on the draft." },
      },
      required: ["draftId"],
    },
  },
];

const INVITE_DRAFT_TOOL_NAMES = new Set(INVITE_DRAFT_TOOLS.map((t) => t.name));

export function isInviteDraftTool(name: string): boolean {
  return INVITE_DRAFT_TOOL_NAMES.has(name);
}

type Args = Record<string, unknown>;

function text(value: string, isError = false): ToolResult {
  return { content: [{ type: "text", text: value }], ...(isError ? { isError: true } : {}) };
}

export interface InviteDraftCreateData {
  code: string;
  recipientName: string;
  recipientEmail: string | null;
  tier: string;
  tokenCap: number;
  keyName: string;
  accountLabel: string;
  notes: string | null;
  spaceSlug: string | null;
  destinationPath: string | null;
  status: string;
  expiresAt: Date;
  createdById: string;
}

export interface InviteDraftToolDeps {
  /** Designated-operator check for the bridge-authenticated user. */
  isOperator: (user: User) => boolean;
  /** The shared member eligibility + quota read (fail closed). */
  getQuotaState: (user: User) => Promise<MemberInviteQuotaState>;
  /** A user record by id (the draft requester, at approval time). */
  getUserById: (id: string) => Promise<User | null>;
  /** Persist a new draft row. */
  createDraft: (data: {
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
  }) => Promise<InviteDraftRow>;
  countPendingDrafts: (userId: string) => Promise<number>;
  listDraftsForUser: (userId: string) => Promise<InviteDraftRow[]>;
  listPendingDrafts: () => Promise<InviteDraftRow[]>;
  findDraftById: (id: string) => Promise<InviteDraftRow | null>;
  updateDraft: (id: string, data: Partial<Pick<InviteDraftRow, "status" | "dropReason" | "giftInviteId">>) => Promise<InviteDraftRow>;
  /** The member-lane mint — the SAME create shape (and prestage hook)
   *  as gift-invite-tools-server's createInvite dep. */
  createMemberInvite: (data: InviteDraftCreateData) => Promise<GiftInviteRow>;
  /** The operator-lane mint — the admin route's create shape, with
   *  the prestage hook the admin route gains in this build (W4). */
  createOperatorInvite: (data: InviteDraftCreateData) => Promise<GiftInviteRow>;
  findInviteById: (id: string) => Promise<GiftInviteRow | null>;
  /** Attach the draft's carried video to the minted invite. */
  updateInvitePersonalVideo: (id: string, url: string) => Promise<GiftInviteRow>;
  /** Clock + code generation, injectable for tests. */
  now?: () => Date;
  newCode?: () => string;
}

function nowOf(deps: InviteDraftToolDeps): Date {
  return (deps.now ?? (() => new Date()))();
}

/** Lazy TTL: flip a stale pending draft to expired_unapproved. */
async function expireIfStale(deps: InviteDraftToolDeps, draft: InviteDraftRow): Promise<InviteDraftRow> {
  if (isInviteDraftStale(draft, nowOf(deps))) {
    return deps.updateDraft(draft.id, { status: "expired_unapproved" });
  }
  return draft;
}

function draftLine(row: InviteDraftRow): string {
  const view = serializeInviteDraft(row);
  const space = resolveGiftSpace(view.spaceSlug);
  return `${view.id} · for ${view.recipientName} · ${view.lane} lane · ${space.name} (${view.spaceSlug ?? "none"}) · ${view.status}${view.dropReason ? ` — ${view.dropReason}` : ""}`;
}

export async function createInviteDraftWithDeps(
  deps: InviteDraftToolDeps,
  user: User,
  args: Args = {},
): Promise<ToolResult> {
  const isOperator = deps.isOperator(user);
  const validated = validateInviteDraftInput(args, { isOperator });
  if (!validated.ok) return text(validated.error, true);
  const v = validated.value;

  // Quota PRE-CHECK (member lane, non-operator requester): refuse the
  // draft now, fail closed, with the mint's own reasons. Re-checked at
  // approval — purchases/revocations can move it while a draft waits.
  if (v.lane === "member" && !isOperator) {
    const quota = await deps.getQuotaState(user);
    if (!quota.eligible) {
      return text(quota.reason ?? "Invites are not available for your account yet.", true);
    }
    if (quota.remaining <= 0) {
      return text(
        `Your invite quota is used up — each purchase gets 10 invites (you have ${quota.purchases} purchase${quota.purchases === 1 ? "" : "s"} = ${quota.quota} invites, ${quota.used} used). Revoke an invite to free a slot, or a new purchase adds 10 more.`,
        true,
      );
    }
  }

  // Pending-draft cap (Dave, 2026-12-05): 5 per member, operator exempt.
  if (!isOperator) {
    const pending = await deps.countPendingDrafts(user.id);
    if (pending >= MAX_PENDING_DRAFTS_PER_MEMBER) {
      return text(
        `You already have ${pending} invite drafts waiting for approval — the cap is ${MAX_PENDING_DRAFTS_PER_MEMBER} pending drafts per member. Wait for approvals, or drop one with drop_invite_draft, before queueing another.`,
        true,
      );
    }
  }

  const draft = await deps.createDraft({
    requestedById: user.id,
    lane: v.lane,
    recipientName: v.recipientName,
    recipientEmail: v.recipientEmail,
    tier: v.tier,
    keyName: v.keyName,
    accountLabel: v.accountLabel,
    notes: v.notes,
    spaceSlug: v.spaceSlug,
    destinationPath: v.destinationPath,
    personalVideoUrl: v.personalVideoUrl,
    source: "telegram-bot",
    status: "pending_approval",
  });

  const view = serializeInviteDraft(draft);
  const space = resolveGiftSpace(view.spaceSlug);
  const lines = [
    `Invite draft queued for ${view.recipientName}.`,
    `Draft: ${view.id}`,
    `Lane: ${view.lane}${view.lane === "operator" ? ` · Tier: ${view.tier} · Key: ${view.keyName} (${view.accountLabel})` : ""}`,
    `Included Space: ${space.name} (${view.spaceSlug ?? "none"})`,
    `Status: ${view.status}`,
    "Draft queued for Dave's approval — nothing is created or sent until he approves it.",
  ];
  return text(lines.join("\n"));
}

export async function listInviteDraftsWithDeps(deps: InviteDraftToolDeps, user: User): Promise<ToolResult> {
  const isOperator = deps.isOperator(user);
  const own = await Promise.all((await deps.listDraftsForUser(user.id)).map((d) => expireIfStale(deps, d)));
  const lines: string[] = [];
  if (!own.length) {
    lines.push("No invite drafts on this member's record yet.");
  } else {
    const rendered: string[] = [];
    for (const row of own.slice(0, 50)) {
      let line = draftLine(row);
      if (row.status === "approved_minted" && row.giftInviteId) {
        const invite = await deps.findInviteById(row.giftInviteId);
        if (invite) line += `\n  Minted: ${giftInviteUrl(invite.code)} (code ${invite.code})`;
      }
      rendered.push(line);
    }
    lines.push(rendered.join("\n"));
  }
  if (isOperator) {
    const queue = await Promise.all((await deps.listPendingDrafts()).map((d) => expireIfStale(deps, d)));
    const pending = queue.filter((d) => d.status === "pending_approval");
    lines.push("");
    lines.push(pending.length ? `Approval queue (${pending.length} pending):` : "Approval queue: nothing pending.");
    for (const row of pending.slice(0, 50)) {
      lines.push(`${draftLine(row)} · requested by ${row.requestedById}`);
    }
  }
  return text(lines.join("\n"));
}

async function dropDraft(deps: InviteDraftToolDeps, draft: InviteDraftRow, reason: string): Promise<InviteDraftRow> {
  return deps.updateDraft(draft.id, { status: "dropped", dropReason: reason });
}

export async function approveInviteDraftWithDeps(
  deps: InviteDraftToolDeps,
  user: User,
  args: Args = {},
): Promise<ToolResult> {
  if (!deps.isOperator(user)) {
    return text("Approving invite drafts is operator-only — a member can queue a draft, but only Dave's approval mints an invite.", true);
  }
  const draftId = typeof args.draftId === "string" ? args.draftId.trim() : "";
  if (!draftId) return text("Draft id is required.", true);

  let draft = await deps.findDraftById(draftId);
  if (!draft) return text(`No invite draft found with id ${draftId}.`, true);
  draft = await expireIfStale(deps, draft);
  if (draft.status !== "pending_approval") {
    // Single-use approval: double-taps / replayed callbacks are
    // idempotent no-ops that report the current state, minting nothing.
    const extra = draft.status === "approved_minted" && draft.giftInviteId ? await mintedLine(deps, draft) : "";
    return text(`Draft ${draft.id} is already ${draft.status} — nothing minted by this call.${extra}`);
  }

  // Re-validate the stored payload with the CURRENT lane rules — a
  // rule that tightened while the draft waited is honored at mint.
  const recheck = validateInviteDraftInput(draftToCreatePayload(draft), { isOperator: true });
  if (!recheck.ok) {
    await dropDraft(deps, draft, recheck.error);
    return text(`Draft ${draft.id} failed its approval-time check and was dropped: ${recheck.error}`, true);
  }

  const now = nowOf(deps);
  const code = (deps.newCode ?? (() => `gift_${randomBytes(9).toString("hex")}`))();
  let invite: GiftInviteRow;
  if (draft.lane === "operator") {
    const tier = draft.tier as GiftTier;
    invite = await deps.createOperatorInvite({
      code,
      recipientName: draft.recipientName,
      recipientEmail: draft.recipientEmail,
      tier,
      tokenCap: GIFT_TIERS[tier],
      keyName: draft.keyName ?? "",
      accountLabel: draft.accountLabel ?? "",
      notes: draft.notes,
      spaceSlug: draft.spaceSlug,
      destinationPath: draft.destinationPath,
      status: "draft",
      expiresAt: inviteExpiresAt(now),
      createdById: draft.requestedById,
    });
  } else {
    // Member lane: quota RE-CHECK against the requester (the inviter
    // owns the minted invite, never the approver).
    const requester = await deps.getUserById(draft.requestedById);
    if (!requester) {
      await dropDraft(deps, draft, "The requesting member's record no longer exists.");
      return text(`Draft ${draft.id} was dropped: the requesting member's record no longer exists.`, true);
    }
    if (!deps.isOperator(requester)) {
      const quota = await deps.getQuotaState(requester);
      if (!quota.eligible || quota.remaining <= 0) {
        const reason = !quota.eligible
          ? (quota.reason ?? "Invites are not available for that member's account yet.")
          : `The requester's invite quota is used up (${quota.used} used of ${quota.quota}).`;
        await dropDraft(deps, draft, reason);
        return text(`Draft ${draft.id} failed its approval-time quota check and was dropped: ${reason}`, true);
      }
    }
    invite = await deps.createMemberInvite({
      code,
      recipientName: draft.recipientName,
      recipientEmail: draft.recipientEmail,
      // Member invites carry NO credits/tokens and NO key assignment
      // (Dave, 2026-12-03 00:06 ET) — marker values only, never a key.
      tier: MEMBER_INVITE_TIER,
      tokenCap: 0,
      keyName: MEMBER_INVITE_KEY_NAME,
      accountLabel: MEMBER_INVITE_ACCOUNT_LABEL,
      notes: draft.notes,
      spaceSlug: draft.spaceSlug,
      destinationPath: draft.destinationPath,
      status: "draft",
      expiresAt: inviteExpiresAt(now),
      createdById: draft.requestedById,
    });
  }

  // The draft's carried video attaches at mint, under the same rules
  // as attach_gift_invite_video (owner-scoped, live invites only) —
  // the mint just happened, so it is live and owned by the requester.
  if (draft.personalVideoUrl) {
    invite = await deps.updateInvitePersonalVideo(invite.id, draft.personalVideoUrl);
  }

  await deps.updateDraft(draft.id, { status: "approved_minted", giftInviteId: invite.id });

  const view = serializeGiftInvite(invite);
  const lines = [
    `Draft approved — gift invite minted for ${view.recipientName}.`,
    `Gift URL: ${giftInviteUrl(view.code)}`,
    `Code: ${view.code}`,
    `Expires: ${view.expiresAt} (24 hours after approval — the temp page dead-ends after that)`,
    "",
    "Forward this note to the recipient yourself — the invite sends nothing by itself:",
    giftInviteNote(view),
  ];
  return text(lines.join("\n"));
}

async function mintedLine(deps: InviteDraftToolDeps, draft: InviteDraftRow): Promise<string> {
  if (!draft.giftInviteId) return "";
  const invite = await deps.findInviteById(draft.giftInviteId);
  return invite ? ` Minted invite: ${giftInviteUrl(invite.code)} (code ${invite.code}).` : "";
}

export async function dropInviteDraftWithDeps(
  deps: InviteDraftToolDeps,
  user: User,
  args: Args = {},
): Promise<ToolResult> {
  const draftId = typeof args.draftId === "string" ? args.draftId.trim() : "";
  if (!draftId) return text("Draft id is required.", true);
  let draft = await deps.findDraftById(draftId);
  if (!draft) return text(`No invite draft found with id ${draftId}.`, true);

  const isOperator = deps.isOperator(user);
  if (!isOperator && draft.requestedById !== user.id) {
    return text("That draft isn't yours — a member can only drop their own drafts.", true);
  }
  draft = await expireIfStale(deps, draft);
  if (draft.status !== "pending_approval") {
    return text(`Draft ${draft.id} is already ${draft.status} — nothing changed by this call.`);
  }
  const reasonRaw = typeof args.reason === "string" ? args.reason.trim().slice(0, 500) : "";
  const reason = reasonRaw || (isOperator && draft.requestedById !== user.id ? "Dropped by the operator." : "Withdrawn by the requester.");
  await dropDraft(deps, draft, reason);
  return text(`Draft ${draft.id} (for ${draft.recipientName}) dropped: ${reason}`);
}

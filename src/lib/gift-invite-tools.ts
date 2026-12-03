import { randomBytes } from "node:crypto";
import type { User } from "@prisma/client";
import {
  giftInviteUrl,
  inviteExpiresAt,
  INVITE_READY_SPACES,
  MEMBER_INVITE_ACCOUNT_LABEL,
  MEMBER_INVITE_KEY_NAME,
  MEMBER_INVITE_TIER,
  resolveGiftSpace,
  serializeGiftInvite,
  validateMemberGiftInviteInput,
  type GiftInviteRow,
} from "./gift-invite-core.ts";
import type { MemberInviteQuotaState } from "./gift-invite-server.ts";
import type { McpToolDef, ToolResult } from "./support/tools.ts";

/**
 * The Gift Invite tool family on the Muse bridge (Dave, 2026-12-03).
 *
 * The member gift-invite backend (/api/member/gift-invites) is
 * session-gated, so a member's Muse — and the Mission Control 2
 * relay, which holds only a bridge token — could not create invites:
 * neither MCP surface exposed an invite tool and the first real
 * attempt (an invite for Glen) failed closed. These tools close that
 * gap by serving the SAME member lane on the bridge: bridge-token auth
 * resolves the member exactly like every other bridge tool (the route
 * verifies the token before dispatch), and creation reuses the member
 * core — validateMemberGiftInviteInput + getMemberInviteQuotaState —
 * with no parallel reimplementation of eligibility, quota, or
 * validation.
 *
 * Member rules, identical to the member API (Dave, 2026-12-03 00:06
 * ET): a member invite carries NO tokens/credits and NO key assignment
 * (tokenCap 0, tier "member", marker key columns only); any payload
 * attempting tier/tokenCap/key fields is rejected by the shared
 * validator. Spaces are limited to INVITE_READY_SPACES, the temp page
 * expires 24h after creation, quota is 10 invites per purchase, and
 * the designated operator bypasses eligibility + quota. Eligibility
 * fails closed with the leg-specific reason from the quota state.
 *
 * The handlers take injected deps (house pattern, cf. the bridge
 * token route) so the suite can exercise them with no DB and no
 * engine; src/lib/gift-invite-tools-server.ts wires the real deps.
 */

export const GIFT_INVITE_TOOLS: McpToolDef[] = [
  {
    name: "create_gift_invite",
    description:
      "Create a gift invite for someone your member wants to bring in. The invite is a personal temp page (expires 24 hours after creation) carrying the member's own Muse invite code and one included free Space. Member invites never carry API credits, tokens, or a key assignment — do not pass tier/tokenCap/key fields; they are rejected. `spaceSlug` must be an invite-ready Space (thank-you-engine or super-muse-studios; defaults to thank-you-engine). `destinationPath` optionally picks which Plunder & Riffle page the invite's button lands on (site path like \"/kits\"; external URLs are rejected). Returns the invite code and its https://www.plunderandriffle.com/gift/<code> URL to hand to the recipient. Free.",
    inputSchema: {
      type: "object",
      properties: {
        recipientName: { type: "string", description: "The recipient's name (required)." },
        recipientEmail: { type: "string", description: "The recipient's email (optional; never shown on the invite page)." },
        spaceSlug: { type: "string", description: "Invite-ready Space slug: thank-you-engine or super-muse-studios. Defaults to thank-you-engine." },
        destinationPath: { type: "string", description: "Optional Plunder & Riffle page the invite button lands on, e.g. \"/kits\". Site pages only." },
        notes: { type: "string", description: "Optional private note on the invite (never shown to the recipient)." },
      },
      required: ["recipientName"],
    },
  },
  {
    name: "list_my_gift_invites",
    description:
      "List the gift invites this member has created (newest first) with each invite's code, gift URL, status, Space, destination, and expiry — plus the member's invite quota state (purchases, quota, used, remaining) and the invite-ready Spaces. Free.",
    inputSchema: {
      type: "object",
      properties: {},
    },
  },
];

const GIFT_INVITE_TOOL_NAMES = new Set(GIFT_INVITE_TOOLS.map((t) => t.name));

export function isGiftInviteTool(name: string): boolean {
  return GIFT_INVITE_TOOL_NAMES.has(name);
}

type Args = Record<string, unknown>;

function text(value: string, isError = false): ToolResult {
  return { content: [{ type: "text", text: value }], ...(isError ? { isError: true } : {}) };
}

export interface GiftInviteToolDeps {
  /** Designated-operator check for the bridge-authenticated user. */
  isOperator: (user: User) => boolean;
  /** The shared member eligibility + quota read (fail closed). */
  getQuotaState: (user: User) => Promise<MemberInviteQuotaState>;
  /** Persist a new invite row (the member-API create shape). */
  createInvite: (data: {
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
  }) => Promise<GiftInviteRow>;
  /** The member's own invites, newest first. */
  listInvites: (userId: string) => Promise<GiftInviteRow[]>;
  /** Clock + code generation, injectable for tests. */
  now?: () => Date;
  newCode?: () => string;
}

function quotaLine(quota: MemberInviteQuotaState, isOperator: boolean): string {
  if (isOperator) return "Quota: operator account — eligibility and quota bypassed.";
  return `Quota: ${quota.used} used of ${quota.quota} (${quota.purchases} purchase${quota.purchases === 1 ? "" : "s"} × 10), ${quota.remaining} remaining.`;
}

export async function createGiftInviteWithDeps(
  deps: GiftInviteToolDeps,
  user: User,
  args: Args = {},
): Promise<ToolResult> {
  const validated = validateMemberGiftInviteInput(args);
  if (!validated.ok) return text(validated.error, true);

  const isOperator = deps.isOperator(user);
  let quota: MemberInviteQuotaState | null = null;
  if (!isOperator) {
    quota = await deps.getQuotaState(user);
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

  const now = (deps.now ?? (() => new Date()))();
  const invite = await deps.createInvite({
    code: (deps.newCode ?? (() => `gift_${randomBytes(9).toString("hex")}`))(),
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
  });

  const view = serializeGiftInvite(invite);
  const space = resolveGiftSpace(view.spaceSlug);
  const lines = [
    `Gift invite created for ${view.recipientName}.`,
    `Gift URL: ${giftInviteUrl(view.code)}`,
    `Code: ${view.code}`,
    `Included Space: ${space.name} (${view.spaceSlug ?? "none"})`,
    `Destination: ${view.destinationPath ?? "default (/build flow)"}`,
    `Status: ${view.status}`,
    `Expires: ${view.expiresAt} (24 hours after creation — the temp page dead-ends after that)`,
  ];
  if (quota) lines.push(quotaLine({ ...quota, used: quota.used + 1, remaining: Math.max(0, quota.remaining - 1) }, false));
  else lines.push("Quota: operator account — eligibility and quota bypassed.");
  lines.push("Hand the gift URL to the recipient — it carries your Muse invite code and walks them in. The invite sends nothing by itself.");
  return text(lines.join("\n"));
}

export async function listGiftInvitesWithDeps(deps: GiftInviteToolDeps, user: User): Promise<ToolResult> {
  const isOperator = deps.isOperator(user);
  const [invites, quota] = await Promise.all([deps.listInvites(user.id), deps.getQuotaState(user)]);
  const shownQuota = isOperator ? { ...quota, eligible: true, reason: null } : quota;
  const lines: string[] = [];
  if (!invites.length) {
    lines.push("No gift invites on this member's record yet.");
  } else {
    lines.push(
      invites
        .slice(0, 50)
        .map((row) => {
          const view = serializeGiftInvite(row);
          return [
            `${view.code} · for ${view.recipientName} · ${view.status}`,
            `  URL: ${giftInviteUrl(view.code)}`,
            `  Space: ${view.spaceSlug ?? "none"} · Destination: ${view.destinationPath ?? "default"} · Expires: ${view.expiresAt ?? "never (legacy)"}`,
          ].join("\n");
        })
        .join("\n"),
    );
  }
  lines.push("");
  lines.push(shownQuota.eligible ? quotaLine(shownQuota, isOperator) : `Invites not unlocked: ${shownQuota.reason}`);
  lines.push(`Invite-ready Spaces: ${INVITE_READY_SPACES.map((slug) => resolveGiftSpace(slug).name + ` (${slug})`).join(", ")}`);
  return text(lines.join("\n"));
}

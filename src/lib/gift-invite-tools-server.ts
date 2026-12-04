import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { isDesignatedOperator } from "@/lib/auth";
import { getMemberInviteQuotaState } from "@/lib/gift-invite-server";
import {
  attachGiftInviteVideoWithDeps,
  createGiftInviteWithDeps,
  listGiftInvitesWithDeps,
  type GiftInviteToolDeps,
} from "@/lib/gift-invite-tools";
import type { ToolResult } from "@/lib/support/tools";

/**
 * Server wiring for the bridge Gift Invite tool family
 * (src/lib/gift-invite-tools.ts): the real deps — operator status from
 * the bridge-authenticated user record (isDesignatedOperator, the
 * same designation the session lane checks), eligibility + quota from
 * the shared member read, and Prisma for persistence. Served locally
 * on /api/bridge/mcp next to the Support Desk family; never proxied
 * to the bot engine, never charged.
 */

const realDeps: GiftInviteToolDeps = {
  isOperator: (user) => isDesignatedOperator(user),
  getQuotaState: (user) => getMemberInviteQuotaState(user),
  createInvite: (data) => db.giftInvite.create({ data }),
  listInvites: (userId) =>
    db.giftInvite.findMany({ where: { createdById: userId }, orderBy: { createdAt: "desc" }, take: 300 }),
  findInviteByCode: (code) => db.giftInvite.findUnique({ where: { code } }),
  updateInvitePersonalVideo: (id, url) => db.giftInvite.update({ where: { id }, data: { personalVideoUrl: url } }),
};

function text(value: string, isError = false): ToolResult {
  return { content: [{ type: "text", text: value }], ...(isError ? { isError: true } : {}) };
}

export async function callGiftInviteTool(user: User, name: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
  try {
    switch (name) {
      case "create_gift_invite":
        return await createGiftInviteWithDeps(realDeps, user, args);
      case "attach_gift_invite_video":
        return await attachGiftInviteVideoWithDeps(realDeps, user, args);
      case "list_my_gift_invites":
        return await listGiftInvitesWithDeps(realDeps, user);
      default:
        return text(`Unknown gift invite tool: ${name}`, true);
    }
  } catch (err) {
    return text(
      `The gift invite tool hit a problem of its own: ${err instanceof Error ? err.message : "unknown error"}. No invite was created by this call. Try once more; if it repeats, file a support_report so the house can look.`,
      true,
    );
  }
}

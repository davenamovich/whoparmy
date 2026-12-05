import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import { isDesignatedOperator } from "@/lib/auth";
import { getMemberInviteQuotaState } from "@/lib/gift-invite-server";
import {
  approveInviteDraftWithDeps,
  createInviteDraftWithDeps,
  dropInviteDraftWithDeps,
  listInviteDraftsWithDeps,
  type InviteDraftToolDeps,
} from "@/lib/invite-draft-tools";
import type { ToolResult } from "@/lib/support/tools";

/**
 * Server wiring for the bridge Invite Draft tool family
 * (src/lib/invite-draft-tools.ts): the real deps — operator status
 * from the bridge-authenticated user record (isDesignatedOperator,
 * the same designation every lane checks), eligibility + quota from
 * the shared member read, and Prisma for persistence.
 *
 * The two mint deps are the SAME create shapes the existing lanes
 * use, prestage hook included: the member dep mirrors
 * gift-invite-tools-server's createInvite, and the operator dep
 * mirrors the admin route's create + the prestage parity that route
 * gains in this build (W4) — so a draft approval mints exactly what
 * a direct create would have, teeth included, and the 24h temp-page
 * clock starts at approval. Served locally on /api/bridge/mcp next
 * to the Gift Invite family; never proxied, never charged.
 */

async function createInviteWithPrestage(data: Parameters<InviteDraftToolDeps["createMemberInvite"]>[0]) {
  const invite = await db.giftInvite.create({ data });
  // Agent-to-agent teeth: an invite creation pre-stages the
  // recipient's Day-0 onboarding session. Best-effort: a staging
  // failure never fails the invite (activation can stage lazily at
  // exchange).
  try {
    const { prestageOnboardingSession } = await import("@/lib/onboarding");
    await prestageOnboardingSession(invite);
  } catch {
    /* staging is recoverable at exchange time */
  }
  return invite;
}

const realDeps: InviteDraftToolDeps = {
  isOperator: (user) => isDesignatedOperator(user),
  getQuotaState: (user) => getMemberInviteQuotaState(user),
  getUserById: (id) => db.user.findUnique({ where: { id } }),
  createDraft: (data) => db.inviteDraft.create({ data }),
  countPendingDrafts: (userId) =>
    db.inviteDraft.count({ where: { requestedById: userId, status: "pending_approval" } }),
  listDraftsForUser: (userId) =>
    db.inviteDraft.findMany({ where: { requestedById: userId }, orderBy: { createdAt: "desc" }, take: 300 }),
  listPendingDrafts: () =>
    db.inviteDraft.findMany({ where: { status: "pending_approval" }, orderBy: { createdAt: "asc" }, take: 300 }),
  findDraftById: (id) => db.inviteDraft.findUnique({ where: { id } }),
  updateDraft: (id, data) => db.inviteDraft.update({ where: { id }, data }),
  createMemberInvite: createInviteWithPrestage,
  createOperatorInvite: createInviteWithPrestage,
  findInviteById: (id) => db.giftInvite.findUnique({ where: { id } }),
  updateInvitePersonalVideo: (id, url) => db.giftInvite.update({ where: { id }, data: { personalVideoUrl: url } }),
};

function text(value: string, isError = false): ToolResult {
  return { content: [{ type: "text", text: value }], ...(isError ? { isError: true } : {}) };
}

export async function callInviteDraftTool(user: User, name: string, args: Record<string, unknown> = {}): Promise<ToolResult> {
  try {
    switch (name) {
      case "create_invite_draft":
        return await createInviteDraftWithDeps(realDeps, user, args);
      case "list_my_invite_drafts":
        return await listInviteDraftsWithDeps(realDeps, user);
      case "approve_invite_draft":
        return await approveInviteDraftWithDeps(realDeps, user, args);
      case "drop_invite_draft":
        return await dropInviteDraftWithDeps(realDeps, user, args);
      default:
        return text(`Unknown invite draft tool: ${name}`, true);
    }
  } catch (err) {
    return text(
      `The invite draft tool hit a problem of its own: ${err instanceof Error ? err.message : "unknown error"}. No invite was created by this call. Try once more; if it repeats, file a support_report so the house can look.`,
      true,
    );
  }
}

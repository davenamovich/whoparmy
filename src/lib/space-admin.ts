import "server-only";
import type { User } from "@prisma/client";
import { BridgeError, getMemberEngineKey, mcpCall } from "@/lib/muse-bridge";

/**
 * ─── Space access admin (Dave, 2026-12-01 spec; /admin UI 2026-12-02) ──
 *
 * The grants store and the member directory live on the ENGINE (the
 * bot): space_access_grants + the five hidden, operator-gated MCP
 * tools grant_space_access / revoke_space_access / list_space_grants /
 * admin_list_users / admin_user_detail (meme-loop-engine
 * bot/src/lib/spaces-admin.ts). There is no second copy here — this
 * module is only the call path:
 *
 *   operator session (route gate) → the operator's OWN derived engine
 *   key (lib/muse-bridge getMemberEngineKey, the same derivation every
 *   member surface uses) → tools/call on the bot MCP.
 *
 * The bot re-checks the caller itself: the tools answer only when the
 * key's identity is a platform operator (isPlatformAdminId). A refusal
 * comes back as the tool's own words and is surfaced verbatim — never
 * swallowed, never retried as someone else.
 */

export { SpaceAdminError, parseToolReply, type McpReplyShape } from "@/lib/space-admin-reply";
import { SpaceAdminError, parseToolReply, type McpReplyShape } from "@/lib/space-admin-reply";

async function callAdminTool(
  operator: User,
  name: string,
  args: Record<string, unknown>,
): Promise<Record<string, unknown>> {
  let key: string;
  try {
    key = (await getMemberEngineKey(operator)).key;
  } catch (err) {
    if (err instanceof BridgeError) throw new SpaceAdminError(err.status, err.message);
    throw err;
  }
  const reply = await mcpCall(key, "tools/call", { name, arguments: args });
  return parseToolReply(reply as McpReplyShape);
}

/** Identify a member to the engine with exactly one of the three ids. */
export interface SpaceAdminTarget {
  memberId?: string;
  telegramId?: string;
  whopEmail?: string;
}

function targetArgs(target: SpaceAdminTarget): Record<string, unknown> {
  const given = [target.memberId, target.telegramId, target.whopEmail].filter(
    (v) => typeof v === "string" && v.trim() !== "",
  );
  if (given.length !== 1) {
    throw new SpaceAdminError(400, "Identify the member with exactly one of member id, Telegram id, or Whop email.");
  }
  const args: Record<string, unknown> = {};
  if (target.memberId?.trim()) args.memberId = target.memberId.trim();
  if (target.telegramId?.trim()) args.telegramId = target.telegramId.trim();
  if (target.whopEmail?.trim()) args.whopEmail = target.whopEmail.trim();
  return args;
}

export function listSpaceGrants(
  operator: User,
  filter: { memberId?: string; spaceSlug?: string } = {},
): Promise<Record<string, unknown>> {
  const args: Record<string, unknown> = {};
  if (filter.memberId?.trim()) args.memberId = filter.memberId.trim();
  if (filter.spaceSlug?.trim()) args.spaceSlug = filter.spaceSlug.trim();
  return callAdminTool(operator, "list_space_grants", args);
}

export function grantSpaceAccess(
  operator: User,
  input: SpaceAdminTarget & { spaceSlug: string; expiresAt?: string; note?: string },
): Promise<Record<string, unknown>> {
  const args = targetArgs(input);
  if (!input.spaceSlug?.trim()) throw new SpaceAdminError(400, "A Space slug is required.");
  args.spaceSlug = input.spaceSlug.trim();
  if (input.expiresAt?.trim()) args.expiresAt = input.expiresAt.trim();
  if (input.note?.trim()) args.note = input.note.trim();
  return callAdminTool(operator, "grant_space_access", args);
}

export function revokeSpaceAccess(operator: User, grantId: string): Promise<Record<string, unknown>> {
  if (!grantId?.trim()) throw new SpaceAdminError(400, "A grant id is required.");
  return callAdminTool(operator, "revoke_space_access", { grantId: grantId.trim() });
}

export function adminUserDetail(operator: User, target: SpaceAdminTarget): Promise<Record<string, unknown>> {
  return callAdminTool(operator, "admin_user_detail", targetArgs(target));
}

/**
 * Referral-unlock thresholds live on the ENGINE — the gateway's own
 * threshold store, written by its hidden operator tools
 * (set_space_referral_threshold / list_space_referral_thresholds).
 * This is only the call path, same as the grants above: there is no
 * second threshold copy in whoparmy. Eligibility (Whop-gated Spaces
 * only, never Find Leads, never free Spaces) is enforced by the
 * caller (the /admin Spaces route) AND by the engine itself; an
 * engine refusal surfaces verbatim.
 */
export function listSpaceReferralThresholds(operator: User): Promise<Record<string, unknown>> {
  return callAdminTool(operator, "list_space_referral_thresholds", {});
}

export function setSpaceReferralThreshold(
  operator: User,
  input: { spaceSlug: string; referralsRequired: number },
): Promise<Record<string, unknown>> {
  if (!input.spaceSlug?.trim()) throw new SpaceAdminError(400, "A Space slug is required.");
  if (!Number.isInteger(input.referralsRequired) || input.referralsRequired < 1) {
    throw new SpaceAdminError(400, "Referrals required must be a whole number of at least 1.");
  }
  return callAdminTool(operator, "set_space_referral_threshold", {
    spaceSlug: input.spaceSlug.trim(),
    referralsRequired: input.referralsRequired,
  });
}

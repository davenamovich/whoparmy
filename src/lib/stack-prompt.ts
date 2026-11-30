import "server-only";
import type { User } from "@prisma/client";
import { db } from "@/lib/db";
import type { Stack } from "@/lib/stacks";
import { getMemberLanguage } from "@/lib/member-language";
import { codeTtlLabel } from "@/lib/experiment-scope";
import { fillDhMediaLink } from "@/lib/stack-prompt-core";

/**
 * Fill a stack's ignition prompt for one member and one minted code.
 * One implementation for every place a prompt is handed out — the
 * operator launcher (/api/admin/launch), the retired member launcher
 * (/api/bridge/agent) and the agent link (/connect/<code>) — so the
 * three can never disagree about what the agent is told.
 *
 * Slots: {BRIDGE_CODE}, {CODE_TTL} (the code's real lifetime for its
 * scope), {MEMBER_NAME}, {DH_MEDIA_LINK} (the CURRENT saved link,
 * never cached), {LANGUAGE} (the member's stored language).
 */

/** The member's saved DH Media link, read live from EngineLink.
 *  DH Media's canonical partner key is the MCP step "salarium"
 *  (Offers-from-MCP, 2026-11-21); the legacy "dh-media" read covers
 *  any row the boot migration has not rewritten yet. (Lived in the
 *  retired btc-addresses module until the 2026-11-30 lean reset;
 *  this prompt fill is its only remaining consumer.) */
async function getSavedDhMediaLink(userId: string): Promise<string | null> {
  const link =
    (await db.engineLink.findUnique({
      where: { userId_partner: { userId, partner: "salarium" } },
      select: { url: true },
    })) ??
    (await db.engineLink.findUnique({
      where: { userId_partner: { userId, partner: "dh-media" } },
      select: { url: true },
    }));
  const url = link?.url?.trim();
  return url ? url : null;
}
export async function fillStackPrompt(
  stack: Pick<Stack, "promptTemplate" | "bridgeScope">,
  user: Pick<User, "id" | "name" | "whopUsername">,
  code: string,
): Promise<string> {
  let prompt = (stack.promptTemplate ?? "").replaceAll("{BRIDGE_CODE}", code);
  prompt = prompt.replaceAll("{CODE_TTL}", codeTtlLabel(stack.bridgeScope ?? "week"));
  if (prompt.includes("{MEMBER_NAME}")) {
    prompt = prompt.replaceAll("{MEMBER_NAME}", user.name ?? user.whopUsername ?? "a Whop Army member");
  }
  if (prompt.includes("{DH_MEDIA_LINK}")) {
    // A saved link is supplied when available. Without one, DH Media
    // stays an optional offer and the prompt continues without a URL.
    const saved = await getSavedDhMediaLink(user.id).catch(() => null);
    prompt = fillDhMediaLink(prompt, saved);
  }
  if (prompt.includes("{LANGUAGE}")) {
    const memberLanguage = await getMemberLanguage(user.id).catch(() => null);
    prompt = prompt.replaceAll("{LANGUAGE}", memberLanguage?.label ?? "English");
  }
  return prompt;
}

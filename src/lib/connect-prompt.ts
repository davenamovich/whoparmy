/**
 * ─── THE DOING PROMPT (Dave, 2026-12-03 00:51 + 00:54 ET) ────────
 * The ONE canonical connect prompt every surface emits for a new
 * member's Muse (/bridge-code's copy-the-message button and the
 * /gift/<code> page's copyable block both build from here — no other
 * hand-written variants).
 *
 * The old prompt "will do nothing" (Dave): it named no connection
 * how-to, nowhere to put the token, and ended by ordering the new
 * Muse to describe itself and wait. This prompt is the opposite:
 * every sentence is an instruction a cold Muse can execute —
 * connect, verify against live tools, then POINT AT THE GIT KIT:
 * the prompt's core job after connecting is to send the new Muse to
 * the public onboarding kit repo, which carries the actual playbook
 * (super-muse-onboarding skill, onboarding-helper, the per-Space
 * registry, the Thank You Engine scoped prompt). The prompt does NOT
 * inline the playbook.
 *
 * Kit pin: plunderandriffle/onboarding-kit, commit-pinned (never an
 * unpinned "latest"). Pin verified live 2026-12-03 (anonymous
 * MANIFEST.json re-verification at the pin, 9/9):
 * a290e66085332ed298de6ac7280213f2896dc813 (repo HEAD — adds
 * skills/sitdown-muse-callin; the kit carries super-muse-onboarding,
 * onboarding-helper, ninety-nine-nine + sitdown-muse-callin. Member
 * skill distribution rides the kits — Skillsync is NOT load-bearing,
 * Dave 2026-12-03. Supersedes 6734237, the Muse + 1 Space goal-frame
 * pin, and through it the earlier TYE fold-in pins).
 * The kit is inert without the member's own
 * bridge credential — the engine entitlement is the gate.
 */

import type { GiftSpaceStack } from "./gift-invite-core.ts";

export const BRIDGE_MCP_URL = "https://whop.plunderandriffle.com/api/bridge/mcp";
export const BRIDGE_EXCHANGE_URL = "https://www.plunderandriffle.com/api/bridge/exchange";
export const BRIDGE_CODE_URL = "https://www.plunderandriffle.com/bridge-code";

export const ONBOARDING_KIT_COMMIT = "a290e66085332ed298de6ac7280213f2896dc813";
export const ONBOARDING_KIT_URL = `https://github.com/plunderandriffle/onboarding-kit/tree/${ONBOARDING_KIT_COMMIT}`;

/** The default keyless first-win Space (Dave, 2026-12-03 00:39). */
export const DEFAULT_FIRST_WIN_SPACE = "Thank You Engine";

export interface ConnectPromptInput {
  /** A minted bridge token shown once on /bridge-code (member variant). */
  token?: string | null;
  /** A one-time bridge code to exchange (code variant). */
  code?: string | null;
  /** Gift-invite code the member arrived with (rides into onboarding). */
  giftCode?: string | null;
  /** The inviter's own Muse invite code (gift guests redeem it first). */
  museCode?: string | null;
  /** The Space a gift invite names; defaults to Thank You Engine. */
  spaceName?: string | null;
  /**
   * The Space the member picked on /bridge-code (Dave, 2026-12-03
   * 01:47): its kit git at the pinned commit joins the prompt, and
   * its name becomes the setup target. Null = the default flow.
   */
  spaceKit?: { spaceName: string; gitUrl: string } | null;
  /**
   * The included Space's stack when it has NO public kit git (Dave,
   * 2026-12-05, gift customization): a GIFT_SPACE_STACKS entry from
   * lib/gift-invite-core — the Space's real install path (operator
   * grant → list_my_spaces confirmation → Spaces gateway) + its
   * lanes, inserted as a prompt step after the onboarding-kit step.
   * Mutually exclusive with spaceKit in practice (a Space has either
   * a public kit git or a stack entry, never both).
   */
  spaceStack?: GiftSpaceStack | null;
  /** The invite's chosen P&R page — the post-connect landing. */
  destinationPath?: string | null;
}

function tailSteps(firstWinSpace: string, giftCode?: string | null, destinationPath?: string | null, spaceKit?: { spaceName: string; gitUrl: string } | null, spaceStack?: GiftSpaceStack | null): string[] {
  const steps: string[] = [
    `Fetch the onboarding kit from GitHub at this exact pinned version: ${ONBOARDING_KIT_URL} — read its MANIFEST.json and README.md first, then follow its skills/super-muse-onboarding skill (and its onboarding-helper) for everything after this prompt. The kit carries the onboarding steps, the per-Space registry, and the scoped first-win prompts; work from the kit, not from memory.`,
  ];
  if (spaceKit) {
    steps.push(
      `For my ${spaceKit.spaceName} setup, also fetch that Space's kit git at this exact pinned version: ${spaceKit.gitUrl} — read its MANIFEST.json and README.md first, then follow it for the ${spaceKit.spaceName} setup.`,
    );
  }
  if (spaceStack) {
    steps.push(
      `My ${spaceStack.spaceName} access and stack: ${spaceStack.install} Its lanes: ${spaceStack.lanes.join("; ")}.`,
    );
  }
  steps.push(
    `Standing rules, in force from now on: never print my bridge token back to me or put it in a file; nothing publishes, sends, or spends without my approval for that specific item; my first win comes before any key or purchase ask.`,
  );
  const onboard = `Start onboarding now, following the kit: ask me four questions in one go — what I sell, my market, my listings or customer list, and my goal — research my business with the MCP research tools, and run my first win in ${firstWinSpace}. Then land me in Mission Control and show me what you did.`;
  steps.push(giftCode ? `${onboard} Register my gift invite (code: ${giftCode}) during onboarding, as the kit directs.` : onboard);
  if (destinationPath) {
    steps.push(`After I am connected, take me to https://www.plunderandriffle.com${destinationPath} — that is the page my invite points to.`);
  }
  return steps;
}

function connectSteps(credentialStep: string): string[] {
  return [
    credentialStep,
    `Create the Plunder & Riffle MCP connection: endpoint ${BRIDGE_MCP_URL}, with the token as its Bearer credential. Enter the token once through the secure connector entry (the secure card) — never paste it into a chat message, a file, or a web form.`,
    `Verify before you say we are connected: list the connection's tools (you should see 32 tools), then call list_my_spaces and tell me what actually answered. If the connection fails, name the one blocking step — do not claim a connection you did not verify.`,
  ];
}

/**
 * Build the canonical doing prompt. Exactly one credential variant is
 * used, in priority order: token (already minted) → code (exchange
 * it) → neither (gift guest: walk them to /bridge-code to get one).
 */
export function buildConnectPrompt(input: ConnectPromptInput): string {
  const firstWinSpace = input.spaceKit?.spaceName || input.spaceName?.trim() || input.spaceStack?.spaceName || DEFAULT_FIRST_WIN_SPACE;
  const lines: string[] = [];

  if (input.token) {
    lines.push(
      "Connect me to Plunder & Riffle and onboard me. Do these steps in order — the steps below are what I want; do not stop after connecting to ask what to do.",
      "",
      ...connectSteps(
        `Save this bridge token through the secure connector entry, as the Plunder & Riffle bridge credential — never print it back to me: ${input.token}`,
      ).map((s, i) => `${i + 1}. ${s}`),
    );
  } else if (input.code) {
    lines.push(
      "Connect me to Plunder & Riffle and onboard me. Do these steps in order — the steps below are what I want; do not stop after connecting to ask what to do.",
      "",
      ...connectSteps(
        `Exchange my one-time bridge code once: POST ${BRIDGE_EXCHANGE_URL} with {"code": "${input.code}"}. The exchange returns my bridge token; the code is spent by the exchange, so never retry it. Save the returned token through the secure connector entry — never print it back to me.`,
      ).map((s, i) => `${i + 1}. ${s}`),
    );
  } else {
    // Gift guest: no credential yet — the prompt itself walks them to
    // /bridge-code to mint one, then the same connect/verify/kit flow.
    const intro = input.giftCode
      ? `I arrived with a Plunder & Riffle gift invite (code: ${input.giftCode}). Connect me and onboard me — do these steps in order; do not stop after connecting to ask what to do.`
      : "Connect me to Plunder & Riffle and onboard me. Do these steps in order — the steps below are what I want; do not stop after connecting to ask what to do.";
    lines.push(intro, "");
    let n = 0;
    if (input.museCode) {
      lines.push(
        `${++n}. My inviter's Muse code is ${input.museCode} — help me redeem it first, in the Muse app: Settings → Redeem token (same day I sign up).`,
      );
    }
    lines.push(
      `${++n}. Send me to ${BRIDGE_CODE_URL} — I will sign in with Whop there and tap "Connect my Muse"; the page shows my bridge token once, and I will paste that token here for you.`,
      `${++n}. When I paste the token: save it through the secure connector entry, as the Plunder & Riffle bridge credential — never print it back to me.`,
      ...connectSteps("").slice(1).map((s) => `${++n}. ${s}`),
    );
  }

  const tail = tailSteps(firstWinSpace, input.giftCode, input.destinationPath, input.spaceKit, input.spaceStack);
  const start = lines.filter((l) => /^\d+\. /.test(l)).length;
  lines.push(...tail.map((s, i) => `${start + i + 1}. ${s}`));
  return lines.join("\n");
}

import type { User } from "@prisma/client";
import type { McpToolDef, ToolResult } from "@/lib/support/tools";
import {
  completeOnboardingStep,
  getOnboardingHelp,
  getOnboardingState,
  prepareGiftHandoff,
  recordFindLeadsEntitlement,
} from "@/lib/onboarding";

/**
 * The Onboarding tool family (agent-to-agent TEETH, Dave, 2026-12-03):
 * bridge-LOCAL tools, handled in the whoparmy MCP route like the
 * Support Desk family — never proxied to the engine, free (no credit
 * or budget charge), and scoped to the caller's own onboarding
 * session. They are the connect contract the TYE scoped prompt names:
 * exchange → read the grant → get_onboarding_state /
 * get_onboarding_help → complete_onboarding_step with evidence the
 * server re-verifies.
 */
export const ONBOARDING_TOOLS: McpToolDef[] = [
  {
    name: "get_onboarding_help",
    description:
      "Onboarding help — call this FIRST when unsure about a new member's setup. Returns the member's live Day-0 onboarding position from server state (not from chat notes): goal progress (BYOK set up + referral links saved + the 25 free generations each side earns on the first save), the current step, the exact next action and whose it is (agent or human), every done step with its read-back evidence, and any blocked reasons. Free. Works even in a brand-new chat — the server keeps the checklist.",
    inputSchema: {
      type: "object",
      properties: {
        step: { type: "string", description: "Optional step key (e.g. \"vendor_signup\") for that step's detail." },
      },
    },
  },
  {
    name: "get_onboarding_state",
    description:
      "Read the member's onboarding session back: every Day-0/goal step with its state and evidence, the attribution snapshot taken at exchange, live entitlements (Send is free; Find Leads shows both dual-gate legs separately), and goal progress. Free. This is the re-readable grant — call it to confirm where a member actually is instead of trusting chat history.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "complete_onboarding_step",
    description:
      "Mark one onboarding step done — with evidence the SERVER re-verifies before flipping it (a chat claim changes nothing; an unverifiable claim is refused with the named missing evidence). Steps: connected, attribution_readback, muse_mail (evidence.address = the member-confirmed Muse Mail address), vendor_signup (evidence.affiliateCode = the member's own thanks.io code), own_code_saved (server re-reads list_my_offers), first_batch_approved (evidence.total = the previewed batch's exact total the member approved), links_saved, free_gens_granted, byok_giphy, byok_agent37, byok_starimg (BYOK steps verify via check_my_unlock). Free.",
    inputSchema: {
      type: "object",
      properties: {
        stepKey: { type: "string", description: "The step key, e.g. \"muse_mail\"." },
        evidence: { type: "object", description: "Step-specific evidence the server can re-verify (see the description per step)." },
      },
      required: ["stepKey"],
    },
  },
  {
    name: "record_find_leads_entitlement",
    description:
      "Read the member's Find Leads dual gate LIVE and record the read-back on their onboarding session: purchaseLeg (their Whop memberships carry the Find Leads plan) and bridgeRecordLeg (a P&R bridge record exists) are returned separately, plus the combined state — neither leg alone ever reads as open. Free. The hosted and built lanes share this one read-back.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "prepare_gift_handoff",
    description:
      "For the GIVER's agent: prepare one of your own gift invites as a complete agent-to-agent handoff. Pre-stages the recipient's Day-0 onboarding session on the invite and reports whether YOUR thanks.io signup link is saved (referrerLinkState) — if it is missing, save it first so the new member signs up under your link; the gap surfaces here, not mid-signup. Pass the invite code (from list_my_gift_invites / create_gift_invite). Free.",
    inputSchema: {
      type: "object",
      properties: {
        inviteCode: { type: "string", description: "The gift invite code, e.g. gift_ab12cd34ef56." },
      },
      required: ["inviteCode"],
    },
  },
];

const ONBOARDING_TOOL_NAMES = new Set(ONBOARDING_TOOLS.map((t) => t.name));

export function isOnboardingTool(name: string): boolean {
  return ONBOARDING_TOOL_NAMES.has(name);
}

type Args = Record<string, unknown>;

function jsonResult(payload: unknown, isError = false): ToolResult {
  return { content: [{ type: "text", text: JSON.stringify(payload, null, 2) }], ...(isError ? { isError: true } : {}) };
}

export async function callOnboardingTool(
  user: User,
  name: string,
  args: Args,
  inviteId: string | null,
): Promise<ToolResult> {
  switch (name) {
    case "get_onboarding_help": {
      const step = typeof args.step === "string" ? args.step : undefined;
      return jsonResult(await getOnboardingHelp(user, inviteId, step));
    }
    case "get_onboarding_state": {
      const state = await getOnboardingState(user, inviteId);
      if (!state) {
        return jsonResult(
          {
            session: null,
            note: "No onboarding session exists for this member yet. One is pre-staged when a gift invite is created and activated when the recipient exchanges the invite-bound bridge code. Call get_onboarding_help for the goal and the way in.",
          },
          true,
        );
      }
      return jsonResult(state);
    }
    case "complete_onboarding_step": {
      const stepKey = typeof args.stepKey === "string" ? args.stepKey : "";
      const result = await completeOnboardingStep(user, stepKey, args.evidence ?? {});
      return jsonResult(result, !result.ok);
    }
    case "record_find_leads_entitlement": {
      return jsonResult(await recordFindLeadsEntitlement(user));
    }
    case "prepare_gift_handoff": {
      const inviteCode = typeof args.inviteCode === "string" ? args.inviteCode : "";
      const result = await prepareGiftHandoff(user, inviteCode);
      return jsonResult(result, !result.ok);
    }
    default:
      return jsonResult({ error: `Unknown onboarding tool: ${name}` }, true);
  }
}

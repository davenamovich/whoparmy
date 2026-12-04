/**
 * Agent-to-agent TEETH — the pure core (Dave, 2026-12-03).
 *
 * The generic agent-to-agent handoff used to be a transport, not a
 * protocol: the bridge code carried nothing, the exchange returned a
 * bare token, attribution was a separate call the receiving agent had
 * to remember, and the Day-0 checklist lived in the receiving agent's
 * chat notes. This module is the protocol's pure half — the step
 * template, the grant shape, the vendor-link ladder, the entitlement
 * read, the help payload — with no I/O, so it is testable in the
 * repo's node:test style. The server half (db, engine read-backs,
 * exchange wiring) lives in lib/onboarding.ts.
 *
 * Spec: ~/workspace/onboarding-git-audit-2026-12-03/AGENT-TO-AGENT-TEETH-SPEC.md
 */

export const ONBOARDING_TEMPLATE_VERSION = 1;
export const ONBOARDING_SPACE_SLUG = "thank-you-engine";
export const ONBOARDING_SPACE_NAME = "Thank You Engine";
export const FIND_LEADS_SURFACE = "thank-you-engine-find-leads";
export const ONBOARDING_HELP_TOOL = "get_onboarding_help";

export type OnboardingStepKey =
  | "connected"
  | "attribution_readback"
  | "muse_mail"
  | "vendor_signup"
  | "own_code_saved"
  | "first_batch_approved"
  | "links_saved"
  | "free_gens_granted"
  | "byok_giphy"
  | "byok_agent37"
  | "byok_starimg";

export type OnboardingStepState = "pending" | "awaiting_human" | "done" | "blocked";

export interface OnboardingStepDef {
  key: OnboardingStepKey;
  title: string;
  /** day0 = the first win (steps 1–6); goal = graduation (steps 7–11), offered after the win, never gating it. */
  phase: "day0" | "goal";
  /** Who performs the underlying real-world action (the server only ever records/verifies it). */
  actor: "agent" | "human" | "either";
  prereqs: OnboardingStepKey[];
  /** One-line "what exactly" for the help surface, naming the tool/surface that does it. */
  action: string;
  tool: string | null;
}

export const ONBOARDING_STEPS: OnboardingStepDef[] = [
  {
    key: "connected",
    title: "Connected through the invite",
    phase: "day0",
    actor: "agent",
    prereqs: [],
    action: "Exchange the invite-bound bridge code — the server issues the onboarding grant with this step already done.",
    tool: "POST /api/bridge/exchange",
  },
  {
    key: "attribution_readback",
    title: "Attribution read back",
    phase: "day0",
    actor: "agent",
    prereqs: ["connected"],
    action: "Read the attribution snapshot back with get_onboarding_state — the server claimed it at exchange; confirm it names your inviter.",
    tool: "get_onboarding_state",
  },
  {
    key: "muse_mail",
    title: "Muse Mail address recorded",
    phase: "day0",
    actor: "human",
    prereqs: ["attribution_readback"],
    action: "The member confirms their Muse Mail address; record it via complete_onboarding_step (evidence: the confirmed address).",
    tool: "complete_onboarding_step",
  },
  {
    key: "vendor_signup",
    title: "Thanks.io signup on the Muse Mail address",
    phase: "day0",
    actor: "either",
    prereqs: ["muse_mail"],
    action: "Sign up for thanks.io through the inviter's resolved signup link (in the grant), using the Muse Mail address; the member's hands do password + phone verification, then retrieve their own affiliate code and complete this step with it as evidence.",
    tool: "complete_onboarding_step",
  },
  {
    key: "own_code_saved",
    title: "Own affiliate code saved + read back",
    phase: "day0",
    actor: "agent",
    prereqs: ["vendor_signup"],
    action: "Save the member's own thanks.io affiliate code with save_affiliate_link, then complete this step — the server re-reads list_my_offers and only flips it when the code is really there.",
    tool: "save_affiliate_link",
  },
  {
    key: "first_batch_approved",
    title: "First thank-you batch approved",
    phase: "day0",
    actor: "human",
    prereqs: ["own_code_saved"],
    action: "Preview the first Send batch with its exact total in the Thank You Engine Space and get the member's approval tap; record the approval (batch reference + total) via complete_onboarding_step. The approval is the member's — this step only records it.",
    tool: "complete_onboarding_step",
  },
  {
    key: "links_saved",
    title: "Referral links saved",
    phase: "goal",
    actor: "either",
    prereqs: [],
    action: "Save the member's own referral links in Affiliate Manager (save_affiliate_link / save_my_offer, or the bridge links page) — the first save flips the free-generations reward for saver and referrer.",
    tool: "save_affiliate_link",
  },
  {
    key: "free_gens_granted",
    title: "Free generations received for saving links",
    phase: "goal",
    actor: "agent",
    prereqs: ["links_saved"],
    action: "Read back the first-save receipt: the server pays 25 free generations to the saver and 25 to their referrer, once per member ever, on the first verified link save.",
    tool: "get_onboarding_state",
  },
  {
    key: "byok_giphy",
    title: "BYOK — Giphy key saved",
    phase: "goal",
    actor: "either",
    prereqs: ["first_batch_approved"],
    action: "Save the member's own Giphy key by name via secure entry (save_my_key), then complete this step — the server verifies it via check_my_unlock.",
    tool: "save_my_key",
  },
  {
    key: "byok_agent37",
    title: "BYOK — Agent37 renderer on the member's own key",
    phase: "goal",
    actor: "either",
    prereqs: ["first_batch_approved"],
    action: "Set up Agent37 on the member's own key and save the render worker; the server verifies via check_my_unlock — the priced proof is the 1-credit MP4 quote (not 25).",
    tool: "save_my_key",
  },
  {
    key: "byok_starimg",
    title: "BYOK — Starimg / cheaper inference saved",
    phase: "goal",
    actor: "either",
    prereqs: ["first_batch_approved"],
    action: "Save the member's own Starimg (LLM) key by name via secure entry; the server verifies via check_my_unlock — the saved LLM key is what puts generations on the 1-credit BYOK path.",
    tool: "save_my_key",
  },
];

export const ONBOARDING_STEP_KEYS = ONBOARDING_STEPS.map((s) => s.key);

export function stepDef(key: string): OnboardingStepDef | null {
  return ONBOARDING_STEPS.find((s) => s.key === key) ?? null;
}

/** Steps whose prerequisites are not all done yet — completion of any of these must refuse. */
export function unmetPrereqs(
  key: OnboardingStepKey,
  doneKeys: ReadonlySet<string>,
): OnboardingStepKey[] {
  const def = stepDef(key);
  if (!def) return [];
  return def.prereqs.filter((p) => !doneKeys.has(p));
}

// ─── The vendor-link ladder ─────────────────────────────────────────

export type VendorLinkResolution =
  | { state: "resolved"; signupUrl: string; source: "referrer" | "house" }
  | { state: "referrer_missing" }
  | { state: "no_referrer" };

/**
 * Resolve the inviter's thanks.io signup link server-side. The ladder
 * (Dave, standing): the referrer's saved link first; the house/admin
 * default ONLY when there is no referrer; a referrer with no saved
 * link is the honest gap — NO url is returned, so no agent can
 * improvise a substitution.
 */
export function resolveVendorLink(input: {
  hasReferrer: boolean;
  referrerSavedUrl: string | null;
  houseUrl: string | null;
}): VendorLinkResolution {
  if (input.hasReferrer) {
    if (input.referrerSavedUrl) return { state: "resolved", signupUrl: input.referrerSavedUrl, source: "referrer" };
    return { state: "referrer_missing" };
  }
  if (input.houseUrl) return { state: "resolved", signupUrl: input.houseUrl, source: "house" };
  return { state: "no_referrer" };
}

// ─── Find Leads entitlement (dual gate) ─────────────────────────────

export interface FindLeadsEntitlement {
  gate: "dual";
  purchaseLeg: boolean;
  bridgeRecordLeg: boolean;
  state: "open" | "locked";
}

export function findLeadsEntitlement(purchaseLeg: boolean, bridgeRecordLeg: boolean): FindLeadsEntitlement {
  return {
    gate: "dual",
    purchaseLeg,
    bridgeRecordLeg,
    state: purchaseLeg && bridgeRecordLeg ? "open" : "locked",
  };
}

// ─── Invite liveness (exchange refuses a dead invite) ───────────────

export function inviteLiveness(
  invite: { status: string; expiresAt: Date | null },
  now: Date,
): { live: true } | { live: false; reason: string } {
  if (invite.status === "revoked") return { live: false, reason: "This invite was revoked by the person who sent it — ask them for a fresh one." };
  if (invite.status === "exhausted") return { live: false, reason: "This invite is used up — ask the person who sent it for a fresh one." };
  if (invite.status === "handed_over") return { live: false, reason: "This invite was already handed over — ask the person who sent it for a fresh one." };
  if (invite.expiresAt && invite.expiresAt.getTime() <= now.getTime()) {
    return { live: false, reason: "This invite has expired (invites live 24 hours) — ask the person who sent it for a fresh one." };
  }
  return { live: true };
}

// ─── The grant ──────────────────────────────────────────────────────

export type AttributionOutcome = "bound" | "already_bound_other" | "no_referrer" | "self_invite";

export interface OnboardingGrantInput {
  sessionId: string;
  spaceSlug: string;
  spaceName: string;
  destinationPath: string | null;
  attributionOutcome: AttributionOutcome;
  attributionAt: string;
  whopSurfaceState: "none" | "recorded";
  vendorLink: VendorLinkResolution;
  findLeads: FindLeadsEntitlement;
  nextStep: OnboardingStepKey | null;
  steps: Array<{ key: OnboardingStepKey; state: OnboardingStepState }>;
}

export function assembleGrant(input: OnboardingGrantInput) {
  return {
    grantId: input.sessionId,
    space: { slug: input.spaceSlug, name: input.spaceName },
    destinationPath: input.destinationPath,
    attribution: {
      prReferrer: {
        bound: input.attributionOutcome === "bound" || input.attributionOutcome === "already_bound_other",
        outcome: input.attributionOutcome,
        source: "gift_invite" as const,
        claimedAt: input.attributionAt,
      },
      whop: { surface: FIND_LEADS_SURFACE, state: input.whopSurfaceState },
      vendorLink:
        input.vendorLink.state === "resolved"
          ? { state: "resolved" as const, signupUrl: input.vendorLink.signupUrl, source: input.vendorLink.source }
          : { state: input.vendorLink.state },
    },
    entitlements: {
      send: "free" as const,
      findLeads: input.findLeads,
    },
    checklist: {
      nextStep: input.nextStep,
      steps: input.steps,
    },
    help: {
      tool: ONBOARDING_HELP_TOOL,
      hint: "Call get_onboarding_help any time; it returns your current onboarding state, the next step, and who does it. The server keeps the checklist — you don't have to.",
    },
  };
}

// ─── State / help assembly ──────────────────────────────────────────

export interface OnboardingStepView {
  key: OnboardingStepKey;
  title: string;
  phase: "day0" | "goal";
  state: OnboardingStepState;
  evidence: Record<string, unknown> | null;
  blockedReason: string | null;
  completedAt: string | null;
}

export interface GoalProgress {
  byok: { done: number; total: 3; legs: { giphy: boolean; agent37: boolean; starimg: boolean } };
  linksSaved: boolean;
  freeGensEarned: number;
  freeGensPerLinkSave: number;
  done: boolean;
}

export function goalProgress(input: {
  doneKeys: ReadonlySet<string>;
  linksSavedAt: string | null;
  freeGensPerLinkSave: number;
}): GoalProgress {
  const byokLegs = {
    giphy: input.doneKeys.has("byok_giphy"),
    agent37: input.doneKeys.has("byok_agent37"),
    starimg: input.doneKeys.has("byok_starimg"),
  };
  const byokDone = [byokLegs.giphy, byokLegs.agent37, byokLegs.starimg].filter(Boolean).length;
  const linksSaved = Boolean(input.linksSavedAt) || input.doneKeys.has("links_saved");
  const freeGensEarned = input.doneKeys.has("free_gens_granted") ? input.freeGensPerLinkSave : 0;
  return {
    byok: { done: byokDone, total: 3, legs: byokLegs },
    linksSaved,
    freeGensEarned,
    freeGensPerLinkSave: input.freeGensPerLinkSave,
    done: byokDone === 3 && linksSaved && freeGensEarned > 0,
  };
}

export function firstOpenStep(steps: OnboardingStepView[]): OnboardingStepView | null {
  for (const def of ONBOARDING_STEPS) {
    const view = steps.find((s) => s.key === def.key);
    if (view && view.state !== "done") return view;
  }
  return null;
}

export interface OnboardingHelp {
  goalState: {
    definition: string;
    progress: GoalProgress;
  };
  currentStep: { key: OnboardingStepKey; title: string; state: OnboardingStepState; blockedReason: string | null } | null;
  nextAction: { who: "agent" | "human" | "either"; what: string; tool: string | null } | null;
  doneSteps: Array<{ key: OnboardingStepKey; title: string; completedAt: string | null; evidence: Record<string, unknown> | null }>;
  blockedReasons: Array<{ step: OnboardingStepKey; reason: string }>;
  sessionStatus: string;
}

export function assembleHelp(input: {
  steps: OnboardingStepView[];
  progress: GoalProgress;
  sessionStatus: string;
}): OnboardingHelp {
  const current = firstOpenStep(input.steps);
  const def = current ? stepDef(current.key) : null;
  return {
    goalState: {
      definition:
        "Done when BYOK is set up (Giphy + Agent37 + Starimg/cheaper inference, each verified by check_my_unlock), the member's referral links are saved, and the free generations for that first save have been received (25 to the saver, 25 to their referrer, once ever).",
      progress: input.progress,
    },
    currentStep: current
      ? { key: current.key, title: current.title, state: current.state, blockedReason: current.blockedReason }
      : null,
    nextAction: current && def ? { who: def.actor, what: def.action, tool: def.tool } : null,
    doneSteps: input.steps
      .filter((s) => s.state === "done")
      .map((s) => ({ key: s.key, title: s.title, completedAt: s.completedAt, evidence: s.evidence })),
    blockedReasons: input.steps
      .filter((s) => s.state === "blocked" && s.blockedReason)
      .map((s) => ({ step: s.key, reason: s.blockedReason as string })),
    sessionStatus: input.sessionStatus,
  };
}

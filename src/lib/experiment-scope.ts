/**
 * ─── The "experiment" bridge scope (pure) ───────────────────────────
 *
 * The BTC Experiment's agent connection (Dave, 2026-11-20): a member
 * who played the game, has an agent, and saved their DH Media link
 * gets a bridge code from /bridge — ANY plan, Trial included. It is
 * not the Operator + Agency week offer:
 *
 *   - eligibility: a Whop-linked credit account + a saved DH Media
 *     link (checked in muse-bridge.ts, which has the database);
 *   - budget: the member's OWN balance, like the clips lane — they
 *     spend their own credits (BYOK: $0.01 a call at the engine);
 *   - lifetime: bridge codes and tokens never die by time (Dave,
 *     2026-12-02, Option 1) — a code lives until exchanged or
 *     superseded, a token until revoked; the budget is the limit;
 *   - tools: the week offer's content tools plus generate_ad_copy, so
 *     the agent can make the Facebook ads the 24/48-hour experiment
 *     runs on (Super Muse app/experiment/EXPERIMENT-24-48.md). Never
 *     create_sitdown (the Clip Factory's), never publish or MP4.
 *
 * No imports: unit-tested directly (experiment-scope.test.ts).
 */

/** List costs from the engine's own tool descriptions. */
export const EXPERIMENT_GENERATING_COSTS: Record<string, number> = {
  create_demo_pack: 115,
  create_before_pitch: 50,
  generate_ad_creative: 60,
  generate_multilanguage_ads: 60,
  generate_ad_copy: 10,
};

/**
 * The connection budget for an own-balance scope: the member's current
 * credits, clamped to the standing max. An unlimited key (credits < 0)
 * gets the max; zero is a real value (an empty account connects with a
 * zero budget, it is never upgraded to a default).
 */
export function ownBalanceBudget(credits: number, maxBudget: number): number {
  if (!Number.isFinite(credits)) return 0;
  if (credits < 0) return maxBudget;
  return Math.max(0, Math.min(maxBudget, Math.trunc(credits)));
}

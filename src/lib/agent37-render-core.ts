/**
 * Pure core for the /keys Agent37 render panel (Dave, 2026-11-30):
 * the bot's render payload shapes and the form → request-body
 * mapping. Kept free of React and fetch so the mapping is
 * unit-testable under node --test, like the other *-core modules.
 *
 * The bot is the only implementation (bot/src/lib/agent37/
 * render-routes.ts); this app is a second caller of the same routes
 * the hub render panel uses. The member's Agent37 key is write-only:
 * it is built into the account body once, sent to the engine, and
 * never read back from any payload. No dollar figure lives here —
 * the top-up amount the panel offers is the payload's own
 * minTopUpUsd, passed through.
 */

export type Agent37RenderStep = "account" | "fund" | "start" | "ready";
export type Agent37RenderRouting = "none" | "agent37" | "other";

export interface Agent37RenderWorker {
  instanceId: string;
  /** Null while the new machine has no public address yet. */
  url: string | null;
  status: string;
  createdAt?: string;
}

/** The bot's GET /api/agent37/render payload. */
export interface Agent37RenderStatus {
  success?: boolean;
  error?: string;
  /** The one-click lane itself is switched on bot-side. */
  enabled: boolean;
  /** The bot can create the member's Agent37 account from an email. */
  emailSignup: boolean;
  step: Agent37RenderStep;
  /** The smallest top-up the bot offers, AS THE BOT SENDS IT — the
   *  panel renders this number and no other. */
  minTopUpUsd: number;
  ownKey: { saved: boolean; masked?: string };
  /** The member's admin link for an account we created for them. */
  claimUrl: string | null;
  balanceUsd: number | null;
  /** A different worker (theirs, set up another way) is saved and a
   *  start would replace it — the bot refuses without { replace }. */
  otherWorker: boolean;
  worker: Agent37RenderWorker | null;
  routing: Agent37RenderRouting;
}

/** The bot's replies to the render POST actions + DELETE, one shape:
 *  every field optional, each action fills the ones it has. Errors
 *  carry the bot's own `error` text and pass through verbatim. */
export interface Agent37RenderReply {
  success?: boolean;
  error?: string;
  /** e.g. "has_worker" (start refused) / "insufficient_balance". */
  code?: string;
  created?: boolean;
  balanceUsd?: number;
  topUpUrl?: string;
  claimUrl?: string;
  url?: string;
  amountUsd?: number;
  pending?: boolean;
  warning?: string;
  next?: string;
  worker?: Agent37RenderWorker | null;
  /** Test replies: did the worker answer as a render worker. */
  ok?: boolean;
  state?: string;
  routing?: string;
  detail?: string;
  deleted?: boolean;
}

export interface Agent37RenderAccountFields {
  mode: "key" | "email";
  agent37Key: string;
  email: string;
  acceptTerms: boolean;
}

/**
 * The account body the bot expects: the terms acceptance exactly as
 * ticked, and exactly one identity — the member's own Agent37 key,
 * or the email a new account is created under. Values are trimmed;
 * the key is sent once and never stored here.
 */
export function buildRenderAccountBody(fields: Agent37RenderAccountFields): Record<string, unknown> {
  return fields.mode === "email"
    ? { email: fields.email.trim(), acceptTerms: fields.acceptTerms }
    : { agent37Key: fields.agent37Key.trim(), acceptTerms: fields.acceptTerms };
}

function looksLikeEmail(value: string): boolean {
  const v = value.trim();
  return v.length > 3 && v.includes("@") && v.includes(".");
}

/**
 * The form's readiness rule: the terms box ticked (the bot refuses
 * without it, so an unticked submit is a doomed round trip), plus a
 * plausible value for the chosen mode. The bot validates for real.
 */
export function renderAccountReadiness(fields: Agent37RenderAccountFields): { ready: boolean } {
  if (!fields.acceptTerms) return { ready: false };
  return { ready: fields.mode === "email" ? looksLikeEmail(fields.email) : fields.agent37Key.trim().length > 0 };
}

/**
 * The top-up body: the payload's own minimum when the bot sent one,
 * an empty body (the bot's default) when it didn't. Never a figure
 * invented here.
 */
export function buildRenderTopUpBody(minTopUpUsd: number | null | undefined): Record<string, number> {
  return typeof minTopUpUsd === "number" && minTopUpUsd > 0 ? { amountUsd: minTopUpUsd } : {};
}

/** The fund step's balance line: the payload's number, or a plain
 *  admission that it didn't come back — never a guessed figure. */
export function renderBalanceLine(balanceUsd: number | null | undefined): string {
  return typeof balanceUsd === "number"
    ? `Your Agent37 wallet holds $${balanceUsd.toFixed(2)}.`
    : "Your Agent37 balance didn't come back just now — adding funds makes sure there's enough.";
}

/**
 * Where the member's MP4s really go, from the payload's routing.
 * "none" says nothing definite (the worker may still be wiring
 * itself up), so it renders no line — the Test button gives the
 * bot's own detailed answer.
 */
export function renderRoutingLine(routing: Agent37RenderRouting): string | null {
  if (routing === "agent37") return "Your MP4s render on this worker.";
  if (routing === "other") return "Your MP4s currently go to a different saved worker, not this one.";
  return null;
}

/** The record's boot status: anything else is shown verbatim as-is. */
export function isRenderStarting(status: string | undefined | null): boolean {
  return status === "starting";
}

/** The test result in one line: the bot's own detail when it sent
 *  one, a plain verdict from its ok flag when it didn't. */
export function renderTestLine(reply: Agent37RenderReply): string {
  if (reply.detail) return reply.detail;
  return reply.ok
    ? "It answered — your MP4s render on this worker."
    : "It didn't answer as a render worker.";
}

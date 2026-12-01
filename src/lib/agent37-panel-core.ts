/**
 * Pure core for the /keys Agent37 panel (Dave, 2026-11-30): the bot's
 * instance payload shapes and the form → request-body mapping. Kept
 * free of React and fetch so the mapping is unit-testable under
 * node --test, like the other *-core modules.
 *
 * The bot is the only implementation (bot/src/lib/agent37/routes.ts);
 * this app is a second caller of the same routes the hub panel uses.
 * The BotFather token is write-only: it is built into the create body
 * once, sent to the engine, and never read back from any payload.
 *
 * There is deliberately NO model-key field here (Dave, 2026-12-01):
 * the member's LLM key (their Starimg key) is already saved on their
 * record by the key cards above, and the engine applies it when the
 * instance is created. The panel only reports that, via llmLine().
 */

/** The bot's GET /api/agent37/instance payload. `credits` is the
 *  platform-paid price AS THE BOT SENDS IT — the panel renders this
 *  number and no other; nothing here hardcodes a price. */
export interface Agent37Status {
  success?: boolean;
  error?: string;
  /** You can make one: your own key is saved, or the platform path is on. */
  enabled: boolean;
  /** The platform's wallet can pay for instances. */
  platformPaid?: boolean;
  /** Credits a platform-paid instance costs, per the bot. */
  credits: number;
  ownKey: { saved: boolean; masked?: string };
  /** The member's saved LLM key, as the bot reports it: masked only. */
  llm?: { saved: boolean; provider?: string; masked?: string };
  instance: Agent37InstanceView | null;
}

export interface Agent37InstanceView {
  instanceId: string;
  url: string;
  status: string;
  createdAt?: string;
  payer: "member" | "platform";
  /** The owner's Mnemos memory scope, when provisioning set memory up. */
  mnemos?: { person: string } | null;
}

/** The panel's memory line: memory is part of the instance, in the
 *  owner's own words — never a scope id or a token. */
export function instanceMemoryLine(view: Agent37InstanceView): string {
  return view.mnemos?.person
    ? "Memory is on: this agent remembers you through your Mnemos, the same memory your Muse uses."
    : "Memory is not attached to this instance.";
}

/** The bot's POST /api/agent37/instance reply. */
export interface Agent37ProvisionReply {
  success?: boolean;
  error?: string;
  healthy?: boolean;
  pending?: boolean;
  warning?: string;
  chargedCredits?: number;
  next?: string;
  instance?: Agent37InstanceView | null;
}

export interface Agent37FormFields {
  botToken: string;
  agent37Key: string;
  databaseUrl: string;
}

/**
 * Build the create body exactly the way the hub panel does: trimmed,
 * optional fields present only when they carry a value. No LLM fields:
 * the engine applies the member's saved LLM key itself.
 */
export function buildProvisionBody(fields: Agent37FormFields): Record<string, string> {
  const body: Record<string, string> = { botToken: fields.botToken.trim() };
  if (fields.agent37Key.trim()) body.agent37Key = fields.agent37Key.trim();
  if (fields.databaseUrl.trim()) body.databaseUrl = fields.databaseUrl.trim();
  return body;
}

/** Display names for the bot's LLM provider ids. */
export const LLM_PROVIDER_NAMES: Record<string, string> = {
  starimg: "Starimg",
  cheaperinference: "Cheaper Inference",
  openai: "OpenAI",
  openrouter: "OpenRouter",
  groq: "Groq",
  omniroute: "OmniRoute",
};

/**
 * The panel's brain line: the instance runs on the member's saved LLM
 * key — already on their record, nothing to paste (Dave, 2026-12-01).
 */
export function llmLine(status: Agent37Status | null | undefined): string {
  const llm = status?.llm;
  if (llm?.saved) {
    const name = (llm.provider && LLM_PROVIDER_NAMES[llm.provider]) || llm.provider || "LLM";
    const tail = llm.masked ? ` (••••${llm.masked})` : "";
    return `Runs on your saved ${name} key${tail} — it's already on your record, nothing to paste.`;
  }
  return "No LLM key saved yet — save your Starimg key in the key cards above and this instance will run on it.";
}

export function looksLikePostgresUrl(value: string): boolean {
  return /^postgres(ql)?:\/\//i.test(value.trim());
}

/**
 * The hub panel's readiness rule: a plausible BotFather token, and a
 * database URL that is either absent (the engine creates one) or
 * Postgres-shaped (a wrong-shaped one is refused by the bot anyway,
 * so the form warns instead of enabling a doomed submit).
 */
export function provisionReadiness(fields: Agent37FormFields): { ready: boolean; dbUrlWarning: boolean } {
  const hasDbUrl = fields.databaseUrl.trim().length > 0;
  const dbUrlWarning = hasDbUrl && !looksLikePostgresUrl(fields.databaseUrl);
  return { ready: fields.botToken.trim().length > 20 && !dbUrlWarning, dbUrlWarning };
}

/** The store's boot status: anything else is shown verbatim as-is. */
export function isProvisioningStatus(status: string | undefined | null): boolean {
  return status === "starting";
}

export function instancePayerLine(payer: "member" | "platform"): string {
  return payer === "member"
    ? "Running on your own Agent37 account — nothing is charged here."
    : "Running on the platform's account, paid with credits.";
}

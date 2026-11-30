/**
 * Pure core for the /keys Agent37 panel (Dave, 2026-11-30): the bot's
 * instance payload shapes, the six LLM providers, and the form →
 * request-body mapping. Kept free of React and fetch so the mapping
 * is unit-testable under node --test, like the other *-core modules.
 *
 * The bot is the only implementation (bot/src/lib/agent37/routes.ts);
 * this app is a second caller of the same routes the hub panel uses.
 * The BotFather token is write-only: it is built into the create body
 * once, sent to the engine, and never read back from any payload.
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

/** All six providers from the bot's LLM_PROVIDERS, hub labels. */
export const AGENT37_LLM_PROVIDERS = [
  { id: "groq", label: "Groq" },
  { id: "omniroute", label: "OmniRoute" },
  { id: "cheaperinference", label: "Cheaper Inference" },
  { id: "openai", label: "OpenAI" },
  { id: "openrouter", label: "OpenRouter" },
  { id: "starimg", label: "Starimg (ai.starimg.ru)" },
] as const;

export interface Agent37FormFields {
  botToken: string;
  agent37Key: string;
  databaseUrl: string;
  llmProvider: string;
  llmKey: string;
}

/**
 * Build the create body exactly the way the hub panel does: trimmed,
 * optional fields present only when they carry a value, and the LLM
 * provider/key pair sent only together.
 */
export function buildProvisionBody(fields: Agent37FormFields): Record<string, string> {
  const body: Record<string, string> = { botToken: fields.botToken.trim() };
  if (fields.agent37Key.trim()) body.agent37Key = fields.agent37Key.trim();
  if (fields.databaseUrl.trim()) body.databaseUrl = fields.databaseUrl.trim();
  if (fields.llmProvider && fields.llmKey.trim()) {
    body.llmProvider = fields.llmProvider;
    body.llmKey = fields.llmKey.trim();
  }
  return body;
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

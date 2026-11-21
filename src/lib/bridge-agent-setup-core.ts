/**
 * ─── BRIDGE AGENT SETUP — pure core (Whop Army 2.0, 2026-11-21) ──
 *
 * POST /api/bridge/agent/setup: a member's own Muse, acting inside
 * the member's Whop session, registers the member's OWN agent in
 * Whop Army — the missing span between the bridge and /agents (see
 * WHOPARMY-PROMPT-REVIEW-AND-BRIDGE-PLAN-2026-11-21 §5, slices
 * B1+B2). This module is the testable half, in the wallet-bind /
 * barry-agent-core shape: the exact hire payload, the idempotency
 * rule, and the whole find-or-create + wiring operation against an
 * injected Db slice. The server half (lib/bridge-agent-setup.ts)
 * adapts it onto the real db and mints the rotator code.
 *
 * Field choices, each following an existing hire convention:
 * - templateKey "member-agent" — NOT a catalog key. The agent is
 *   the member's own, designed in their Muse from the Super Muse
 *   scaffold; it is not rented from the bench (blueprint approval
 *   treats non-catalog keys as not-hirable, so it can never collide
 *   with a workforce hire) and not a stack agent like btc-barry.
 * - source "BRIDGE" — not RENTAL (no plan seat; the seat counter in
 *   lib/agents.ts reads source RENTAL only), not REFERRAL (not a
 *   24h earned bot), not STACK (no stack launched it). It arrived
 *   through the bridge, set up by the member's own Muse.
 * - status ACTIVE, expiresAt null, tokensUsed 0 — a working agent
 *   from birth, like Barry. tokenBudget is the caller's to supply
 *   (the server half passes internalBotBudget(plan), the same
 *   internal ops cap every hire carries — the agent itself runs on
 *   the member's own credits through the bridge).
 * - role → HiredAgent.role (plain-words job, clamped to 300 like
 *   the blueprint custom hire); mission → HiredAgent.instructions
 *   (the Factory convention: the standing instructions the agent
 *   runs on) AND → description (clamped to 200) so a published
 *   profile is never blank.
 * - toolsJson null — the agent's tools live in the member's Muse.
 *
 * Idempotency: ONE member-agent per member+name, ever (the Barry
 * rule, keyed on the member-chosen name instead of a fixed key).
 * A repeat setup returns the existing record and refreshes role /
 * mission / publish choice — it never spawns a duplicate. A slug,
 * once assigned, never changes: a published /agent/<slug> URL must
 * not move under its owner. Slugs are assigned at create even when
 * the profile stays private (the build-agent precedent) — the
 * profile is public only when publicProfile is ALSO true (the
 * agent-profile.ts publicity rule).
 *
 * Money wiring (B2), inside the same operation:
 * - The agent's AgentRotator is ensured and its link set is SYNCED
 *   (add-only) from the member's saved EngineLinks, in saved order.
 *   Add-only: a repeat setup picks up newly saved links but never
 *   deletes links the member arranged on purpose.
 * - The agent's wallet is a STATE, not a row: AgentWallet rows are
 *   created only by bindAgentWallet (lib/wallet-bind.ts) with a
 *   real member-supplied address. Setup never invents an address,
 *   so it reports "bound" when a wallet row exists for the agent
 *   and "unbound" when none does — the slot the member fills later
 *   from their own Bankr session.
 *
 * Slug allocation itself is lib/agent-profile.ts's uniqueSlug; the
 * server half injects it as `makeSlug` (the same exists-probe
 * injection uniqueSlug is built on), keeping this core standalone
 * and unit-testable under node --test like every pure core here.
 */

export const MEMBER_AGENT_TEMPLATE_KEY = "member-agent";
export const MEMBER_AGENT_SOURCE = "BRIDGE";

// ─── Request body ────────────────────────────────────────────────

export interface SetupBody {
  name: string;
  role: string;
  mission: string;
  publish: boolean;
}

export type ParseSetupBodyResult =
  | { ok: true; value: SetupBody }
  | { ok: false; error: string };

/**
 * Validate + normalize the setup body. Name clamps to 60 and role
 * to 300 (the blueprint hire clamps); mission is standing-instruction
 * text and stays whole. publish defaults to false — listing in the
 * public directory is the member's explicit choice, never a default.
 */
export function parseSetupBody(input: unknown): ParseSetupBodyResult {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { ok: false, error: "Invalid setup request." };
  }
  const body = input as Record<string, unknown>;
  const name = typeof body.name === "string" ? body.name.trim().slice(0, 60) : "";
  if (!name) return { ok: false, error: "Name is required." };
  const role = typeof body.role === "string" ? body.role.trim().slice(0, 300) : "";
  if (!role) return { ok: false, error: "Role is required." };
  const mission = typeof body.mission === "string" ? body.mission.trim() : "";
  if (!mission) return { ok: false, error: "Mission is required." };
  if (body.publish !== undefined && typeof body.publish !== "boolean") {
    return { ok: false, error: "Publish must be a boolean." };
  }
  return { ok: true, value: { name, role, mission, publish: body.publish === true } };
}

// ─── Hire shape ──────────────────────────────────────────────────

export interface MemberAgentHireData {
  userId: string;
  templateKey: string;
  name: string;
  tokenBudget: number;
  tokensUsed: number;
  status: string;
  source: string;
  expiresAt: null;
  role: string;
  instructions: string;
  toolsJson: null;
  slug: string;
  publicProfile: boolean;
  description: string;
}

/** The exact HiredAgent create payload for a member's own agent. */
export function memberAgentHireData(
  userId: string,
  tokenBudget: number,
  body: SetupBody,
  slug: string,
): MemberAgentHireData {
  return {
    userId,
    templateKey: MEMBER_AGENT_TEMPLATE_KEY,
    name: body.name,
    tokenBudget,
    tokensUsed: 0,
    status: "ACTIVE",
    source: MEMBER_AGENT_SOURCE,
    expiresAt: null,
    role: body.role,
    instructions: body.mission,
    toolsJson: null,
    slug,
    publicProfile: body.publish,
    description: body.mission.slice(0, 200),
  };
}

// ─── Idempotency ─────────────────────────────────────────────────

export interface MemberAgentCandidate {
  id: string;
  templateKey: string;
  name: string;
  createdAt: Date;
}

function byCreatedThenId<T extends { createdAt: Date; id: string }>(a: T, b: T): number {
  const dt = a.createdAt.getTime() - b.createdAt.getTime();
  return dt !== 0 ? dt : a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
}

/**
 * The idempotency rule: from a member's member-agent rows, the one
 * a setup for `name` reuses — the OLDEST row whose name matches
 * (trimmed, case-insensitive: the member re-typing their agent's
 * name with different casing is the same agent) — or null when this
 * name has no agent yet and one must be created.
 */
export function selectMemberAgent<T extends MemberAgentCandidate>(
  candidates: T[],
  name: string,
): T | null {
  const target = name.trim().toLowerCase();
  const mine = candidates
    .filter((c) => c.templateKey === MEMBER_AGENT_TEMPLATE_KEY && c.name.trim().toLowerCase() === target)
    .sort(byCreatedThenId);
  return mine[0] ?? null;
}

// ─── The setup operation (injected Db) ───────────────────────────

export interface SetupAgentRow {
  id: string;
  userId: string;
  templateKey: string;
  name: string;
  role: string | null;
  instructions: string | null;
  description: string | null;
  slug: string | null;
  publicProfile: boolean;
  status: string;
  createdAt: Date;
}

export interface MemberAgentUpdateData {
  role: string;
  instructions: string;
  description: string;
  publicProfile: boolean;
  slug?: string;
}

/** The slice of the prisma client the setup operation needs. */
export interface BridgeSetupDb {
  hiredAgent: {
    findMany(args: {
      where: { userId: string; templateKey: string };
    }): Promise<SetupAgentRow[]>;
    create(args: { data: MemberAgentHireData }): Promise<SetupAgentRow>;
    update(args: {
      where: { id: string };
      data: MemberAgentUpdateData;
    }): Promise<SetupAgentRow>;
  };
  engineLink: {
    findMany(args: {
      where: { userId: string };
      orderBy: [{ createdAt: "asc" }, { id: "asc" }];
    }): Promise<Array<{ id: string }>>;
  };
  agentRotator: {
    upsert(args: {
      where: { agentId: string };
      create: { agentId: string; userId: string };
      update: Record<string, never>;
    }): Promise<{ id: string; agentId: string; userId: string }>;
  };
  agentRotatorLink: {
    findMany(args: {
      where: { rotatorId: string };
    }): Promise<Array<{ id: string; engineLinkId: string; position: number }>>;
    createMany(args: {
      data: Array<{ rotatorId: string; engineLinkId: string; position: number }>;
    }): Promise<{ count: number }>;
  };
  agentWallet: {
    findMany(args: { where: { agentId: string } }): Promise<Array<{ id: string }>>;
  };
}

export interface BridgeAgentSetupResult {
  agentId: string;
  slug: string | null;
  profileUrl: string | null;
  published: boolean;
  created: boolean;
  rotatorId: string;
  /** Total links on the agent's rotator after the sync. */
  rotatorLinks: number;
  wallet: "bound" | "unbound";
}

/**
 * Find-or-create the member's agent for this name, apply the
 * publish choice, and wire the money machinery (rotator + links
 * synced from saved EngineLinks; wallet state read, never forged).
 */
export async function setupMemberAgent(
  db: BridgeSetupDb,
  input: {
    userId: string;
    tokenBudget: number;
    body: SetupBody;
    /** agent-profile.ts uniqueSlug, injected by the server half. */
    makeSlug: (name: string) => Promise<string>;
  },
): Promise<BridgeAgentSetupResult> {
  const { userId, body } = input;

  const candidates = await db.hiredAgent.findMany({
    where: { userId, templateKey: MEMBER_AGENT_TEMPLATE_KEY },
  });
  let agent = selectMemberAgent(candidates, body.name);
  let created = false;

  if (!agent) {
    const slug = await input.makeSlug(body.name);
    agent = await db.hiredAgent.create({
      data: memberAgentHireData(userId, input.tokenBudget, body, slug),
    });
    created = true;
  } else {
    const data: MemberAgentUpdateData = {
      role: body.role,
      instructions: body.mission,
      description: body.mission.slice(0, 200),
      publicProfile: body.publish,
    };
    // Defensive: a row that somehow never got its slug keeps the
    // invariant (slug assigned at create) on its next setup.
    if (!agent.slug) data.slug = await input.makeSlug(body.name);
    agent = await db.hiredAgent.update({ where: { id: agent.id }, data });
  }

  // B2 — the agent's rotator, with its links synced (add-only) from
  // the member's saved EngineLinks in saved order.
  const rotator = await db.agentRotator.upsert({
    where: { agentId: agent.id },
    create: { agentId: agent.id, userId },
    update: {},
  });
  const [saved, existingLinks] = await Promise.all([
    db.engineLink.findMany({
      where: { userId },
      orderBy: [{ createdAt: "asc" }, { id: "asc" }],
    }),
    db.agentRotatorLink.findMany({ where: { rotatorId: rotator.id } }),
  ]);
  const have = new Set(existingLinks.map((l) => l.engineLinkId));
  const missing = saved.filter((l) => !have.has(l.id));
  if (missing.length > 0) {
    let position = existingLinks.reduce((max, l) => Math.max(max, l.position), -1) + 1;
    await db.agentRotatorLink.createMany({
      data: missing.map((l) => ({
        rotatorId: rotator.id,
        engineLinkId: l.id,
        position: position++,
      })),
    });
  }

  // The wallet slot: a bound AgentWallet row (written only by the
  // set-once bind, with the member's real address) or nothing.
  const wallets = await db.agentWallet.findMany({ where: { agentId: agent.id } });

  const published = agent.publicProfile && Boolean(agent.slug);
  return {
    agentId: agent.id,
    slug: agent.slug,
    profileUrl: published ? `/agent/${agent.slug}` : null,
    published,
    created,
    rotatorId: rotator.id,
    rotatorLinks: existingLinks.length + missing.length,
    wallet: wallets.length > 0 ? "bound" : "unbound",
  };
}

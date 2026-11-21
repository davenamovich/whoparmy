import "server-only";
import { db } from "@/lib/db";
import { internalBotBudget } from "@/lib/agents";
import { uniqueSlug } from "@/lib/agent-profile";
import { mintAgentRotatorCode, resolveSigningSecret } from "@/lib/rotator-v2-core";
import {
  parseSetupBody,
  setupMemberAgent,
  type BridgeSetupDb,
} from "@/lib/bridge-agent-setup-core";

/**
 * ─── BRIDGE AGENT SETUP — server wrapper (2026-11-21) ────────────
 * Thin adapter from lib/bridge-agent-setup-core.ts onto the real
 * db, plus the things the pure core deliberately does not do: the
 * plan's internal ops budget (internalBotBudget — the same cap
 * every hire carries), slug allocation (agent-profile's uniqueSlug
 * against the real db), and the agent rotator's signed share code,
 * minted exactly as getAgentRotator mints it (null when no signing
 * secret is configured). Called by POST /api/bridge/agent/setup.
 */
const sdb = db as unknown as BridgeSetupDb;

export interface BridgeAgentSetupPayload {
  agentId: string;
  slug: string | null;
  profileUrl: string | null;
  published: boolean;
  created: boolean;
  rotatorCode: string | null;
  rotatorLinks: number;
  wallet: "bound" | "unbound";
}

export type SetupBridgeAgentResult =
  | { ok: true; setup: BridgeAgentSetupPayload }
  | { ok: false; error: string };

export async function setupBridgeAgent(
  user: { id: string; plan: string },
  body: unknown,
): Promise<SetupBridgeAgentResult> {
  const parsed = parseSetupBody(body);
  if (!parsed.ok) return { ok: false, error: parsed.error };
  const result = await setupMemberAgent(sdb, {
    userId: user.id,
    tokenBudget: internalBotBudget(user.plan),
    body: parsed.value,
    // agent-profile's uniqueSlug with the DB as its exists probe —
    // the build-agent-server slug block, verbatim in shape.
    makeSlug: (name) =>
      uniqueSlug(name, async (slug) =>
        Boolean(
          await db.hiredAgent.findFirst({
            where: { slug },
            select: { id: true },
          }),
        ),
      ),
  });
  const key = resolveSigningSecret(process.env);
  return {
    ok: true,
    setup: {
      agentId: result.agentId,
      slug: result.slug,
      profileUrl: result.profileUrl,
      published: result.published,
      created: result.created,
      rotatorCode: key ? mintAgentRotatorCode(result.rotatorId, key) : null,
      rotatorLinks: result.rotatorLinks,
      wallet: result.wallet,
    },
  };
}

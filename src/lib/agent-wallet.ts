import "server-only";
import { db } from "@/lib/db";
import { validateWalletAddress, walletViewRow } from "@/lib/agent-wallet-core";

/**
 * ─── AGENT WALLET — settlement bookkeeping ─────────────────────────
 *
 * Settlement bookkeeping for public receive addresses. Writes are
 * operator-only through the admin route. userId is always derived from
 * the agent row. Rebinding resets verifiedAt unless verified is passed
 * in the same call. Private keys and seed phrases are never stored.
 */

export type AgentWalletResult = { ok: true; detail: string } | { ok: false; error: string };

export async function bindAgentWallet(input: {
  agentId: unknown;
  walletAddress: unknown;
  provider?: unknown;
  verified?: unknown;
}): Promise<AgentWalletResult> {
  if (typeof input.agentId !== "string" || !input.agentId.trim()) {
    return { ok: false, error: "Agent id is required." };
  }
  const agentId = input.agentId.trim();
  const agent = await db.hiredAgent.findUnique({
    where: { id: agentId },
    select: { id: true, userId: true, name: true },
  });
  if (!agent) {
    return { ok: false, error: "Agent not found." };
  }
  const address = validateWalletAddress(input.walletAddress);
  if (!address.ok) {
    return { ok: false, error: address.error };
  }
  let provider = "bankr";
  if (input.provider !== undefined) {
    if (typeof input.provider !== "string" || !input.provider.trim()) {
      return { ok: false, error: "Provider must be a non-empty string." };
    }
    provider = input.provider.trim();
  }
  const verifiedAt = input.verified === true ? new Date() : null;
  await db.agentWallet.upsert({
    where: { agentId },
    create: {
      agentId,
      userId: agent.userId,
      provider,
      walletAddress: address.address,
      verifiedAt,
    },
    update: {
      userId: agent.userId,
      provider,
      walletAddress: address.address,
      verifiedAt,
    },
  });
  return {
    ok: true,
    detail: `Bound ${address.chain} wallet ${address.address} to ${agent.name}; verified ${verifiedAt ? "yes" : "no"}.`,
  };
}

export async function unbindAgentWallet(agentId: unknown): Promise<AgentWalletResult> {
  if (typeof agentId !== "string" || !agentId.trim()) {
    return { ok: false, error: "Agent id is required." };
  }
  const row = await db.agentWallet.findUnique({
    where: { agentId: agentId.trim() },
  });
  if (!row) {
    return { ok: false, error: "Wallet binding not found." };
  }
  await db.agentWallet.delete({ where: { agentId: agentId.trim() } });
  return {
    ok: true,
    detail: `Removed wallet binding for agent ${agentId.trim()}.`,
  };
}

export async function getAgentWallet(agentId: string) {
  return db.agentWallet.findUnique({ where: { agentId } });
}

export async function listAgentWallets() {
  const rows = await db.agentWallet.findMany({
    include: { agent: true, user: true },
    orderBy: { createdAt: "asc" },
  });
  return rows.map(({ agent, user, ...binding }) => walletViewRow(binding, agent, user));
}

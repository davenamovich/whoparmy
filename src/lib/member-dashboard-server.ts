import "server-only";

import type { User } from "@prisma/client";
import { isDesignatedOperator } from "@/lib/auth";
import { getOwnMuseInviteCode } from "@/lib/bridge";
import { db } from "@/lib/db";
import { fetchBridgeMemoryGraph } from "@/lib/memory-graph-server";
import {
  assembleMemberDashboard,
  type MemberDashboard,
  type MemberDashboardDeps,
} from "@/lib/member-dashboard";
import { SPACE_CATALOG, STOREFRONT_ORDER } from "@/lib/kit-gate";
import { resolveSpaceAccessStatesForUser } from "@/lib/kit-gate-server";
import { getBridgeAccountView } from "@/lib/muse-bridge";
import { getReferralState } from "@/lib/referrals";

/**
 * ─── Member home dashboard — the live reads (server-only) ──────────
 *
 * Each dep is one real source, read server-side for the signed-in
 * member only (the caller resolves the user from the session):
 *
 *  - credits    getBridgeAccountView — the canonical engine balance
 *               via the bot bridge on the member's own key (fresh,
 *               never the cached snapshot, never a second counter).
 *  - memories   the Mnemos Bridge memory graph for the member's own
 *               scope (lib/memory-graph-server; house token stays in
 *               env, the browser never sees it) — the tile shows the
 *               graph's total.
 *  - agents     the member's HiredAgent rows (the agents the record
 *               actually knows: hired seats + factory builds).
 *  - referrals  getReferralState — refCode, referral link, recruits.
 *  - inviteCode getOwnMuseInviteCode — the member's OWN saved Muse
 *               invite code (their engineLink muse row), house
 *               fallback per that resolver's own rule.
 *  - stats      EngineLink count (links saved) + LinkClick count
 *               (clicks this app itself served on their links — the
 *               model's own rule: clicks never served are never
 *               invented).
 *  - spaces     resolveSpaceAccessStatesForUser — the kit gate's own
 *               entitlement read (gift invites + live Whop
 *               memberships + the Find Leads bridge record), batched
 *               over every kit-gated Space; the catalog supplies the
 *               free shelf, so no Space gets a second source.
 *
 * Assembly + per-source degradation live in lib/member-dashboard.ts.
 */

const liveDeps: MemberDashboardDeps = {
  account: async (user) => {
    const view = await getBridgeAccountView(user as User);
    return { connected: view.connected, credits: view.credits, granted: view.granted };
  },
  memories: async (person, project) => {
    const graph = await fetchBridgeMemoryGraph(person, project);
    return { total: graph.total };
  },
  agents: async (userId) => {
    const rows = await db.hiredAgent.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      select: { name: true, status: true, expiresAt: true },
    });
    return rows;
  },
  referrals: async (userId) => {
    const state = await getReferralState(userId);
    return { code: state.code, link: state.link, recruitsCount: state.recruitsCount };
  },
  inviteCode: async (userId) => {
    const own = await getOwnMuseInviteCode(userId);
    return { code: own.code };
  },
  stats: async (userId) => {
    const [linksSaved, linkClicks] = await Promise.all([
      db.engineLink.count({ where: { userId } }),
      db.linkClick.count({ where: { ownerUserId: userId } }),
    ]);
    return { linksSaved, linkClicks };
  },
  spaces: async (user) => resolveSpaceAccessStatesForUser(user as User),
  spaceCatalog: () => ({ entries: SPACE_CATALOG, order: STOREFRONT_ORDER }),
};

export async function loadMemberDashboard(user: User): Promise<MemberDashboard> {
  return assembleMemberDashboard(user, isDesignatedOperator(user), liveDeps);
}

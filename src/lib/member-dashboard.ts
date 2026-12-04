/**
 * ─── Member home dashboard — data assembly (pure) ──────────────────
 *
 * The view model behind /home (Dave, 2026-12-03): one screen, four
 * tiles — bridge (invite code + credits + referrals, merged
 * 2026-12-03 09:28), memories, agents, stats — plus a Spaces section
 * below the tiles (Dave, 2026-12-03 13:20): one compact row per
 * catalog Space with the member's own state for it. Each fact is fed
 * by ONE live read of its real source, assembled here from injected
 * deps so the assembly is unit-testable without I/O.
 *
 * Degradation law (the dashboard brief): a source that is slow, down,
 * or unconfigured nulls ITS tile only — the page never breaks for one
 * bad read, and a failed tile renders a quiet "—", never an invented
 * number. Every dep call is settled individually below.
 *
 * Scope law (same discipline as /api/member/memory-graph): the
 * Mnemos scope is resolved from the signed-in user, never from a
 * client parameter — a regular member reads `member-<User.id>` (the
 * cuid primary key, via mnemosPersonFor); a designated operator reads
 * the house scope (the 2026-11-18 standing rule for Dave's own view).
 */

import { HOUSE_PERSON, mnemosPersonFor } from "./mnemos-bridge.ts";
import type { KitAccessState, SpaceCatalogEntry } from "./kit-gate.ts";

export interface DashboardUserLike {
  id: string;
  name: string | null;
  whopUsername: string | null;
  createdAt: Date;
}

export interface AccountSlice {
  /** A live engine key resolved for the member (their Muse can spend). */
  connected: boolean;
  /** The canonical engine balance (bot bridge, fresh read). -1 = unlimited. */
  credits: number | null;
  /** Credits granted in the current cycle (0 when none / not connected). */
  granted: number;
}

export interface AgentSlice {
  name: string;
  status: string; // ACTIVE | PAUSED | DEPLETED
  expiresAt: Date | null; // REFERRAL grants die at this instant
}

export interface ReferralSlice {
  code: string;
  link: string;
  recruitsCount: number;
}

export interface StatsSlice {
  linksSaved: number;
  linkClicks: number;
}

export interface MemberDashboardDeps {
  account: (user: DashboardUserLike) => Promise<AccountSlice>;
  memories: (person: string, project: string) => Promise<{ total: number }>;
  agents: (userId: string) => Promise<AgentSlice[]>;
  referrals: (userId: string) => Promise<ReferralSlice>;
  inviteCode: (userId: string) => Promise<{ code: string | null }>;
  stats: (userId: string) => Promise<StatsSlice>;
  /** The member's kit-gate access state per paid Space slug, read
   *  from the same entitlement sources the /kits pages use
   *  (lib/kit-gate-server). Free Spaces need no read — the catalog
   *  itself says they are free. */
  spaces: (user: DashboardUserLike) => Promise<Partial<Record<string, KitAccessState>>>;
  /** The Space catalog itself (SPACE_CATALOG + STOREFRONT_ORDER from
   *  lib/kit-gate), injected as data like every other dep so this
   *  module stays free of I/O and import-side effects. It is static —
   *  it cannot fail, so it is not settled with the live reads. */
  spaceCatalog: () => SpaceCatalogSlice;
}

export interface SpaceCatalogSlice {
  entries: Readonly<Record<string, SpaceCatalogEntry>>;
  order: readonly string[];
}

export interface MemberDashboard {
  scope: { person: string; project: string };
  credits: { balance: number | null; granted: number; connected: boolean } | null;
  memories: { total: number } | null;
  agents: { active: number; names: string[]; museConnected: boolean } | null;
  referrals: ReferralSlice | null;
  inviteCode: { code: string | null } | null;
  stats: { linksSaved: number; linkClicks: number; memberSince: string } | null;
  /** The Spaces section rows — always present (the catalog is static
   *  data); only the per-Space state label depends on the live read. */
  spaces: DashboardSpaceRow[];
}

export interface DashboardSpaceRow {
  slug: string;
  name: string;
  /** The catalog's one-liner for the Space (SPACE_CATALOG pitch). */
  pitch: string;
  /** The Space's own kit/storefront page: its detail page when the
   *  catalog has one, else its Get route, else the storefront. */
  href: string;
  /** Free | Included | Owned | $19 — or "—" when the entitlement
   *  read failed for a paid Space (never an invented state). */
  stateLabel: string;
}

/** One Space's state label for THIS member: free shelf reads Free
 *  straight from the catalog; a paid Space is Included when a gift
 *  invite opened it, Owned when the member holds the plan, and its
 *  catalog price otherwise. An unreadable state is a quiet "—". */
export function spaceStateLabel(entry: SpaceCatalogEntry, access: KitAccessState | undefined): string {
  if (!entry.paid) return "Free";
  if (access === "invited") return "Included";
  if (access === "purchased") return "Owned";
  if (access === "purchase") return `$${entry.priceUsd}`;
  return "—";
}

/** The Spaces section rows, in the storefront's own order. A null
 *  access map (the entitlement read failed) degrades every paid row
 *  to "—"; free rows are unaffected — the catalog alone proves them. */
export function dashboardSpaceRows(
  catalog: SpaceCatalogSlice,
  access: Partial<Record<string, KitAccessState>> | null,
): DashboardSpaceRow[] {
  return catalog.order.flatMap((slug) => {
    const entry = catalog.entries[slug];
    if (!entry) return [];
    return [
      {
        slug: entry.slug,
        name: entry.name,
        pitch: entry.pitch,
        href: entry.detailHref ?? entry.getHref ?? "/spaces",
        stateLabel: spaceStateLabel(entry, access?.[entry.slug]),
      },
    ];
  });
}

/** The ONLY scope resolution for the dashboard's memory tile. Mirrors
 *  memberMemoryGraphScope in /api/member/memory-graph — the two must
 *  agree or the tile and the graph page would read different memories. */
export function dashboardScope(userId: string, isOperator: boolean): { person: string; project: string } {
  if (isOperator) return { person: HOUSE_PERSON, project: "global" };
  return { person: mnemosPersonFor(userId), project: "global" };
}

/** Balance display: null (unreadable) → "—"; -1 is the engine's
 *  unlimited marker; anything else is the real number, grouped. */
export function creditsLabel(balance: number | null): string {
  if (balance === null) return "—";
  if (balance === -1) return "Unlimited";
  return balance.toLocaleString("en-US");
}

/**
 * Tile order on /home (Dave, 2026-12-03 09:28 — the Opus calls,
 * applied): Bridge first, then Memories, Agents, Stats. The page
 * renders by mapping over this list, so the order lives in exactly
 * one place and is testable here.
 */
export const DASHBOARD_TILE_ORDER = ["bridge", "memories", "agents", "stats"] as const;
export type DashboardTileId = (typeof DASHBOARD_TILE_ORDER)[number];

/**
 * The merged Bridge tile's facts (Dave, 2026-12-03 09:28): the old
 * Credits / Referrals / Bridge code tiles became ONE tile to
 * /bridge-code — invite code as the hero fact, the canonical credits
 * balance, and the referral count. The raw referral URL is NEVER
 * part of this view (Opus's #1 change; the link lives on /bridge-code
 * itself). Each fact degrades alone: a failed source yields "—" (or
 * the unavailable code state) for ITS fact only.
 */
export interface BridgeTileFacts {
  codeState: "saved" | "unsaved" | "unavailable";
  code: string | null;
  creditsText: string;
  referralsText: string;
}

export function bridgeTileFacts(dash: MemberDashboard): BridgeTileFacts {
  return {
    codeState: dash.inviteCode === null ? "unavailable" : dash.inviteCode.code ? "saved" : "unsaved",
    code: dash.inviteCode?.code ?? null,
    creditsText: dash.credits ? creditsLabel(dash.credits.balance) : "—",
    referralsText: dash.referrals ? `${dash.referrals.recruitsCount.toLocaleString("en-US")} joined` : "—",
  };
}

type Settled<T> = { ok: true; value: T } | { ok: false };

async function settle<T>(fn: () => Promise<T>): Promise<Settled<T>> {
  try {
    return { ok: true, value: await fn() };
  } catch {
    return { ok: false };
  }
}

function isLiveAgent(agent: AgentSlice, now: Date): boolean {
  if (agent.status !== "ACTIVE") return false;
  if (agent.expiresAt && agent.expiresAt.getTime() <= now.getTime()) return false;
  return true;
}

export async function assembleMemberDashboard(
  user: DashboardUserLike,
  isOperator: boolean,
  deps: MemberDashboardDeps,
  now: Date = new Date(),
): Promise<MemberDashboard> {
  const scope = dashboardScope(user.id, isOperator);
  const [account, memories, agents, referrals, inviteCode, stats, spaces] = await Promise.all([
    settle(() => deps.account(user)),
    settle(() => deps.memories(scope.person, scope.project)),
    settle(() => deps.agents(user.id)),
    settle(() => deps.referrals(user.id)),
    settle(() => deps.inviteCode(user.id)),
    settle(() => deps.stats(user.id)),
    settle(() => deps.spaces(user)),
  ]);

  const liveAgents = agents.ok ? agents.value.filter((a) => isLiveAgent(a, now)) : [];

  return {
    scope,
    credits: account.ok
      ? { balance: account.value.credits, granted: account.value.granted, connected: account.value.connected }
      : null,
    memories: memories.ok ? { total: memories.value.total } : null,
    agents: agents.ok
      ? {
          active: liveAgents.length,
          names: liveAgents.slice(0, 3).map((a) => a.name),
          museConnected: account.ok ? account.value.connected : false,
        }
      : null,
    referrals: referrals.ok ? referrals.value : null,
    inviteCode: inviteCode.ok ? { code: inviteCode.value.code } : null,
    stats: stats.ok
      ? {
          linksSaved: stats.value.linksSaved,
          linkClicks: stats.value.linkClicks,
          memberSince: user.createdAt.toLocaleDateString("en-US", { month: "short", year: "numeric", timeZone: "UTC" }),
        }
      : null,
    spaces: dashboardSpaceRows(deps.spaceCatalog(), spaces.ok ? spaces.value : null),
  };
}

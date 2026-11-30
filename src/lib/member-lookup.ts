import type { EngineLink, User } from "@prisma/client";
import type { BridgeAccountView } from "./muse-bridge";

type SummaryUser = Pick<User, "id" | "name" | "whopUsername" | "email" | "plan" | "createdAt">;
type LookupUser = SummaryUser & Pick<User, "whopId" | "planSource" | "planUpdatedAt" | "refCode" | "freeGenBalance"> & {
  referredBy: Pick<User, "name" | "whopUsername"> | null;
  brands: { name: string; website: string | null }[];
  hiredAgents: { slug: string | null; name: string; templateKey: string; status: string | null }[];
};

type LookupBridgeView = Pick<BridgeAccountView, "connected" | "botPlan" | "credits" | "granted" | "period" | "byok" | "rewards" | "tokens" | "error" | "errorCode">;

export function mapMemberSummary(user: SummaryUser) {
  return {
    id: user.id,
    name: user.name,
    whopUsername: user.whopUsername,
    email: user.email,
    plan: user.plan,
    createdAt: user.createdAt.toISOString(),
  };
}

function mapEngineAccount(view: LookupBridgeView) {
  const { byok, rewards } = view;
  return {
    status: "account" as const,
    connected: view.connected,
    botPlan: view.botPlan,
    credits: view.error !== null || view.errorCode !== null ? null : view.credits,
    granted: view.granted,
    period: view.period,
    byok: byok ? {
      anySaved: byok.anySaved === true,
      saved: {
        links: byok.saved.links === true,
        llm: byok.saved.llm === true,
        giphy: byok.saved.giphy === true,
        fish: byok.saved.fish === true,
        herenow: byok.saved.herenow === true,
        renderer: byok.saved.renderer === true,
      },
      ownWorker: byok.ownWorker === true,
      mp4QuoteCredits: byok.mp4QuoteCredits,
    } : null,
    rewards: rewards ? { enabled: rewards.enabled, total: rewards.total, earned: rewards.earned } : null,
    activeTokens: view.tokens.filter(({ active }) => active).map(({ scope, budgetCredits, spentCredits, expiresAt }) => ({
      scope, budgetCredits, spentCredits, expiresAt: expiresAt.toISOString(),
    })),
    error: view.error,
    errorCode: view.errorCode,
  };
}

export function mapMemberLookup(user: LookupUser, view: LookupBridgeView | null, links: Pick<EngineLink, "partner" | "url">[]) {
  const brand = user.brands[0];
  return {
    whop: {
      ...mapMemberSummary(user),
      whopId: user.whopId,
      planSource: user.planSource,
      planUpdatedAt: user.planUpdatedAt?.toISOString() ?? null,
      refCode: user.refCode,
      referredBy: user.referredBy ? { name: user.referredBy.name, whopUsername: user.referredBy.whopUsername } : null,
      freeGenBalance: user.freeGenBalance,
      brand: brand ? { name: brand.name, website: brand.website } : null,
      agents: user.hiredAgents.map(({ slug, name, templateKey, status }) => ({ slug, name, kind: templateKey, status })),
      engineLinks: links.map(({ partner, url }) => ({ step: partner, url })),
    },
    engine: user.whopId?.trim() && view ? mapEngineAccount(view) : { status: "no_whop_id" as const },
  };
}

export type MemberLookupDetail = ReturnType<typeof mapMemberLookup>;
export type MemberLookupResult = { member: MemberLookupDetail } | { candidates: ReturnType<typeof mapMemberSummary>[] };

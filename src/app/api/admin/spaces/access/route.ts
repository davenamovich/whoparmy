import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import type { User } from "@prisma/client";
import { getSessionOperator } from "@/lib/site-gate";
import { SPACE_CATALOG } from "@/lib/kit-gate";
import {
  resolveFindLeadsAccessForUser, resolveKitAccessForUser, resolveSpaceAccessStatesForUser,
} from "@/lib/kit-gate-server";
import { getBridgeAccountView } from "@/lib/muse-bridge";
import { adminUserDetail } from "@/lib/space-admin";
import { resolveAllSpaceStatuses } from "@/lib/space-status-server";
import { BYOK_SAVED_LABELS, SAVED_KEYS } from "@/lib/bridge-byok";

export const runtime = "nodejs";

/**
 * /api/admin/spaces/access?userId=<whoparmy user id> — per-member
 * access lookup for the /admin Spaces tab: every Space the member
 * can reach and WHY, from the same reads the product itself uses —
 * the kit gate (Whop plan / gift invite), the Find Leads dual gate,
 * the bridge account view (connection + BYOK saves via
 * check_my_unlock), this site's referral record, and the engine's
 * own admin_user_detail (gateway entitlements incl. operator
 * grants). An engine failure degrades to engineError — the
 * whoparmy-side reasons still answer. Operators only (404 for
 * everyone else, like /admin itself).
 */

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404, headers });

  const userId = new URL(request.url).searchParams.get("userId")?.trim() ?? "";
  if (!userId) return NextResponse.json({ error: "userId is required." }, { status: 400, headers });

  const user = await db.user.findUnique({
    where: { id: userId },
    select: { id: true, email: true, name: true, whopUsername: true, whopId: true, createdAt: true, referredById: true },
  });
  if (!user) return NextResponse.json({ error: "No member with that id." }, { status: 404, headers });

  const [statuses, kitStates, findLeads, account, referralCount] = await Promise.all([
    resolveAllSpaceStatuses(),
    resolveSpaceAccessStatesForUser(user as unknown as User),
    resolveFindLeadsAccessForUser(user as unknown as User),
    getBridgeAccountView(user as unknown as User).catch(() => null),
    db.user.count({ where: { referredById: user.id } }),
  ]);
  const statusBySlug = new Map(statuses.map((s) => [s.slug, s]));

  let engine: Record<string, unknown> | null = null;
  let engineError: string | null = null;
  if (user.email) {
    try {
      engine = await adminUserDetail(operator, { whopEmail: user.email });
    } catch (err) {
      engineError = err instanceof Error ? err.message : "The engine did not answer.";
    }
  } else {
    engineError = "Member has no email on record — the engine lookup needs one.";
  }

  const spaces = await Promise.all(Object.values(SPACE_CATALOG).map(async (entry) => {
    const reasons: string[] = [];
    const storefront = statusBySlug.get(entry.slug);
    if (storefront?.status === "coming-soon") reasons.push("Storefront: Coming Soon (door closed; holders keep access)");
    else if (storefront?.status === "cleared") reasons.push("Storefront: cleared / live");

    let access: string;
    if (!entry.paid) {
      access = "open — free shelf";
      reasons.push("Free Space — no purchase or grant needed");
    } else if (entry.requiresKey) {
      access = findLeads.state;
      reasons.push(findLeads.hasPlan ? "Find Leads plan held on Whop" : "Find Leads plan NOT held");
      reasons.push(findLeads.hasBridgeRecord ? "P&R bridge record present" : "No P&R bridge record yet");
      reasons.push("Dual gate: BOTH legs required — an invite or a referral threshold never substitutes");
    } else {
      const resolved = await resolveKitAccessForUser(user as unknown as User, entry.slug);
      const state = resolved?.state ?? kitStates[entry.slug] ?? "purchase";
      access = state;
      if (state === "purchased") reasons.push("Whop plan held (live membership read)");
      else if (state === "invited") reasons.push("Gift invite accepted under the member's email");
      else reasons.push("No Whop plan, no accepted invite — purchase door");
    }
    return { slug: entry.slug, name: entry.name, paid: entry.paid, requiresKey: entry.requiresKey, access, reasons };
  }));

  const byokSaved = account?.byok
    ? SAVED_KEYS.filter((k) => account.byok!.saved[k]).map((k) => BYOK_SAVED_LABELS[k])
    : null;
  // The engine's full-BYOK check (hasAllRequiredKeys on main) reads the
  // LLM / Fish / Giphy / here.now saves — report exactly those as the
  // core set, never a relabeled guess.
  const coreSavesComplete = account?.byok
    ? (["llm", "fish", "giphy", "herenow"] as const).every((k) => account.byok!.saved[k])
    : null;

  return NextResponse.json({
    member: {
      id: user.id, email: user.email, name: user.name, whopUsername: user.whopUsername,
      whopId: user.whopId, createdAt: user.createdAt, hasReferrer: Boolean(user.referredById),
    },
    spaces,
    bridge: account
      ? { connected: account.connected, credits: account.credits, byokSaved, coreSavesComplete }
      : null,
    referrals: {
      siteRecordedCount: referralCount,
      note: "Count of members who joined with this member as referrer, recorded on this site (User.referredById). The gateway's verified-referral count is the engine's own read — see the engine detail below.",
    },
    engine,
    engineError,
  }, { headers });
}

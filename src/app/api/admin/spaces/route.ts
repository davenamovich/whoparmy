import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getSessionOperator } from "@/lib/site-gate";
import { SPACE_CATALOG } from "@/lib/kit-gate";
import { SPACE_KITS } from "@/lib/space-kits";
import { isReferralThresholdEligible, summarizeSpaceTraffic, type SpaceStatus } from "@/lib/space-status";
import { clearSpaceStatusOverride, resolveAllSpaceStatuses, setSpaceStatus } from "@/lib/space-status-server";
import { listSpaceReferralThresholds, setSpaceReferralThreshold } from "@/lib/space-admin";
import { SpaceAdminError } from "@/lib/space-admin-reply";

export const runtime = "nodejs";

/**
 * /api/admin/spaces — the /admin Spaces tab's data + actions
 * (Dave, 2026-12-04: admin management of Spaces, access, traffic).
 * Designated operators only: everyone else gets the same 404 /admin
 * itself gives.
 *
 *   GET  — every catalog Space with its resolved storefront status
 *          (AppSetting override ?? kit-gate default), kit pin, the
 *          gateway's referral thresholds (read live from the engine;
 *          an engine failure degrades to thresholdsError, never a
 *          fake number), and the first-party PageView traffic rollup
 *          for the last 30 days.
 *   POST — { action: "set-status", slug, status } flips a Space
 *          cleared <-> coming-soon in the override store;
 *          { action: "clear-override", slug } returns it to default;
 *          { action: "set-threshold", slug, referralsRequired }
 *          writes the gateway threshold through the engine's own
 *          operator tool — Whop-gated Spaces only.
 */

const headers = { "Cache-Control": "no-store" };

function fail(err: unknown) {
  if (err instanceof SpaceAdminError) {
    return NextResponse.json({ error: err.message }, { status: err.status, headers });
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "The Spaces admin call failed." },
    { status: 502, headers },
  );
}

export async function GET() {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404, headers });

  const [statuses, views] = await Promise.all([
    resolveAllSpaceStatuses(),
    db.pageView.findMany({
      where: { createdAt: { gte: new Date(Date.now() - 30 * 86400000) } },
      select: { path: true, referrerHost: true },
    }).catch(() => [] as Array<{ path: string; referrerHost: string | null }>),
  ]);

  let thresholds: Record<string, unknown> | null = null;
  let thresholdsError: string | null = null;
  try {
    thresholds = await listSpaceReferralThresholds(operator);
  } catch (err) {
    thresholdsError = err instanceof Error ? err.message : "The engine did not answer.";
  }

  const spaces = statuses.map(({ slug, status, source, override }) => {
    const entry = SPACE_CATALOG[slug];
    const kit = SPACE_KITS[slug];
    return {
      slug,
      name: entry?.name ?? slug,
      status,
      statusSource: source,
      override,
      paid: entry?.paid ?? null,
      priceUsd: entry?.priceUsd ?? null,
      requiresKey: entry?.requiresKey ?? null,
      whopPlanId: entry?.whopPlanId ?? null,
      checkoutUrl: entry?.checkoutUrl ?? null,
      thresholdEligible: isReferralThresholdEligible(entry),
      kit: kit ? { repo: kit.repo, commit: kit.commit, gitUrl: kit.gitUrl } : null,
    };
  });

  return NextResponse.json(
    { spaces, thresholds, thresholdsError, traffic: summarizeSpaceTraffic(views), trafficWindowDays: 30 },
    { headers },
  );
}

export async function POST(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404, headers });

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "A JSON body is required." }, { status: 400, headers });
  }
  const action = typeof body.action === "string" ? body.action : "";
  const slug = typeof body.slug === "string" ? body.slug : "";

  try {
    if (action === "set-status") {
      const status = body.status;
      if (status !== "cleared" && status !== "coming-soon") {
        return NextResponse.json({ error: "status must be \"cleared\" or \"coming-soon\"." }, { status: 400, headers });
      }
      const record = await setSpaceStatus(operator, slug, status as SpaceStatus);
      return NextResponse.json({ ok: true, slug, override: record }, { headers });
    }
    if (action === "clear-override") {
      await clearSpaceStatusOverride(operator, slug);
      return NextResponse.json({ ok: true, slug, override: null }, { headers });
    }
    if (action === "set-threshold") {
      const entry = SPACE_CATALOG[slug];
      if (!isReferralThresholdEligible(entry)) {
        return NextResponse.json(
          { error: "Referral thresholds apply only to Whop-gated Spaces — never to free Spaces or to Find Leads (its dual gate is purchase + bridge record, unchanged)." },
          { status: 400, headers },
        );
      }
      const referralsRequired = typeof body.referralsRequired === "number" ? body.referralsRequired : NaN;
      const data = await setSpaceReferralThreshold(operator, { spaceSlug: slug, referralsRequired });
      return NextResponse.json({ ok: true, slug, data }, { headers });
    }
    return NextResponse.json({ error: `Unknown action: ${action || "(none)"}` }, { status: 400, headers });
  } catch (err) {
    return fail(err);
  }
}

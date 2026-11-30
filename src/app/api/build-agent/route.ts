import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { getBuildFlow, refreshBuildResearch } from "@/lib/build-agent-server";
import { getBridgeState } from "@/lib/bridge";
import { shouldSuggestWalkthrough } from "@/lib/build-walkthrough-core";
import { captureServerEventOnce, durationBucketSeconds } from "@/lib/posthog-events.server";
import { getResearchJob } from "@/lib/research-jobs";

export const runtime = "nodejs";

/**
 * GET /api/build-agent — the member's Build-an-Agent flow state
 * (Whop Army 2.0, Slice 4). Session-only (middleware floors it);
 * reading also refreshes a running research job to done/failed.
 */
export async function GET() {
  try {
    const user = await getWhopUser();
    const state = await refreshBuildResearch(user);
    if (state?.researchStatus === "done" && state.researchJobId) {
      const job = await getResearchJob(user.id, state.researchJobId);
      if (job?.status === "done") captureServerEventOnce(`research:${user.id}:${job.id}`, user.id, "research_completed", { duration_bucket: durationBucketSeconds(job.elapsedSec), mode: "build" });
    }
    const bridgeState = await getBridgeState(user.id);
    const savedLinkCount = bridgeState.partners.filter((partner) => Boolean(partner.url)).length;
    return NextResponse.json({ state: state ?? (await getBuildFlow(user.id)), savedLinkCount, suggestWalkthrough: shouldSuggestWalkthrough(savedLinkCount) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to load the build flow" },
      { status: err instanceof UnauthorizedError ? 401 : 500 },
    );
  }
}

import { NextResponse } from "next/server";
import { resolveAllSpaceStatuses } from "@/lib/space-status-server";

export const runtime = "nodejs";

/**
 * GET /api/spaces/status — the public storefront status read: every
 * Space slug with its resolved status (admin override ?? kit-gate
 * default). This is display state that is already public on the
 * storefront itself; the static /spaces page fetches it to honor
 * operator flips without a republish, and any other surface may read
 * the same single source. Short CDN-friendly cache; a failed read
 * degrades to the compiled defaults inside the resolver.
 */
export async function GET() {
  const resolved = await resolveAllSpaceStatuses();
  const statuses: Record<string, string | null> = {};
  for (const row of resolved) statuses[row.slug] = row.status;
  return NextResponse.json(
    { statuses },
    { headers: { "Cache-Control": "public, max-age=30, stale-while-revalidate=120" } },
  );
}

import { NextResponse } from "next/server";
import { getSessionOperator } from "@/lib/site-gate";
import { adminUserDetail } from "@/lib/space-admin";
import { SpaceAdminError } from "@/lib/space-admin-reply";

export const runtime = "nodejs";

/**
 * GET /api/admin/space-grants/detail?memberId=|telegramId=|whopEmail=
 * — the engine's admin_user_detail for one member: entitlements split
 * by source (free / Whop / grant), grants, recent Space jobs, and
 * Space spend/refund totals. Operators only (404 otherwise).
 */

const headers = { "Cache-Control": "no-store" };

export async function GET(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  const url = new URL(request.url);
  try {
    const data = await adminUserDetail(operator, {
      memberId: url.searchParams.get("memberId") ?? undefined,
      telegramId: url.searchParams.get("telegramId") ?? undefined,
      whopEmail: url.searchParams.get("whopEmail") ?? undefined,
    });
    return NextResponse.json(data, { headers });
  } catch (err) {
    if (err instanceof SpaceAdminError) {
      return NextResponse.json({ error: err.message }, { status: err.status, headers });
    }
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "The Space admin call failed." },
      { status: 502, headers },
    );
  }
}

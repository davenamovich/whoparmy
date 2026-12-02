import { NextResponse } from "next/server";
import { getSessionOperator } from "@/lib/site-gate";
import { revokeSpaceAccess } from "@/lib/space-admin";
import { SpaceAdminError } from "@/lib/space-admin-reply";

export const runtime = "nodejs";

/** POST /api/admin/space-grants/revoke { grantId } — operators only (404 otherwise). */

const headers = { "Cache-Control": "no-store" };

export async function POST(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: "A JSON body is required." }, { status: 400, headers });
  }
  try {
    const data = await revokeSpaceAccess(operator, typeof body.grantId === "string" ? body.grantId : "");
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

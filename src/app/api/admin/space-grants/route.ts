import { NextResponse } from "next/server";
import { getSessionOperator } from "@/lib/site-gate";
import { grantSpaceAccess, listSpaceGrants } from "@/lib/space-admin";
import { SpaceAdminError } from "@/lib/space-admin-reply";

export const runtime = "nodejs";

/**
 * /api/admin/space-grants — the /admin Space access panel's call path
 * to the engine's hidden operator tools (grant_space_access /
 * list_space_grants, via lib/space-admin). Designated operators only:
 * everyone else gets the same 404 /admin itself gives, and the engine
 * re-gates the caller key on its side regardless.
 */

const headers = { "Cache-Control": "no-store" };

function fail(err: unknown) {
  if (err instanceof SpaceAdminError) {
    return NextResponse.json({ error: err.message }, { status: err.status, headers });
  }
  return NextResponse.json(
    { error: err instanceof Error ? err.message : "The Space admin call failed." },
    { status: 502, headers },
  );
}

export async function GET(request: Request) {
  const operator = await getSessionOperator();
  if (!operator) return NextResponse.json({ error: "Not found" }, { status: 404, headers });
  const url = new URL(request.url);
  try {
    const data = await listSpaceGrants(operator, {
      memberId: url.searchParams.get("memberId") ?? undefined,
      spaceSlug: url.searchParams.get("spaceSlug") ?? undefined,
    });
    return NextResponse.json(data, { headers });
  } catch (err) {
    return fail(err);
  }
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
  const str = (v: unknown) => (typeof v === "string" ? v : undefined);
  try {
    const data = await grantSpaceAccess(operator, {
      memberId: str(body.memberId),
      telegramId: str(body.telegramId),
      whopEmail: str(body.whopEmail),
      spaceSlug: str(body.spaceSlug) ?? "",
      expiresAt: str(body.expiresAt),
      note: str(body.note),
    });
    return NextResponse.json(data, { headers });
  } catch (err) {
    return fail(err);
  }
}

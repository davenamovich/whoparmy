import { NextRequest, NextResponse } from "next/server";
import { validatePackageInput } from "@/lib/factory-package";
import { createPackageRequest } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * POST /api/factory/package — a visitor on the public /factory page
 * enters their business website and asks for their Factory package
 * (Dave, 2026-12-04). Works logged-out by design (same pattern as
 * /api/food-truck/demo): the row is the package queue AND the
 * result store, worked by the factory-package executor through the
 * secret-gated handoff doors. The Website Sniper research pass
 * runs on the row's website (plus its optional Google Business
 * Profile link) and writes back the dossier, the filled Factory
 * config, the takeover steps, and the replica preview.
 *
 * The response carries the request's token exactly once — the page
 * stores it in the browser so the anonymous visitor can poll their
 * package's status without an account. The token is never served
 * again by any route; the status route keys on it alone. The
 * package is viewed on the page by token and never emailed.
 */
export async function POST(req: NextRequest) {
  try {
    const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
    const validated = validatePackageInput(body);
    if (!validated.ok) {
      return NextResponse.json({ error: validated.error }, { status: 400 });
    }

    const pkg = await createPackageRequest(validated.value);
    return NextResponse.json(
      { package: { id: pkg.id, token: pkg.token, status: pkg.status } },
      { status: 201 },
    );
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Package request failed" },
      { status: 500 },
    );
  }
}

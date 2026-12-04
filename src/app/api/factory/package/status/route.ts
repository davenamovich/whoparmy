import { NextRequest, NextResponse } from "next/server";
import { publicPackageView } from "@/lib/factory-package";
import { findPackageByToken } from "@/lib/factory-package-server";

export const runtime = "nodejs";

/**
 * GET /api/factory/package/status?token=<redacted> — one package
 * request's status for the /factory page's polling. The per-request
 * token issued at submit time is the only key (`?token=<redacted> or the
 * x-demo-token header). Anyone without it gets a 404 — the route
 * does not confirm a package exists. The view never carries the
 * token itself.
 */
export async function GET(req: NextRequest) {
  try {
    const token = req.nextUrl.searchParams.get("token") ?? req.headers.get("x-demo-token") ?? "";
    const row = await findPackageByToken(token);
    if (!row) return NextResponse.json({ error: "Package not found" }, { status: 404 });
    return NextResponse.json({ package: publicPackageView(row) });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Could not load that package" },
      { status: 500 },
    );
  }
}

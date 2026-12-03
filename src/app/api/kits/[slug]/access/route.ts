import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { KIT_PRODUCTS, SPACE_CATALOG, bundleCreditsForPrice } from "@/lib/kit-gate";
import { resolveFindLeadsAccessForUser, resolveKitAccessForUser } from "@/lib/kit-gate-server";

export const runtime = "nodejs";

/**
 * GET /api/kits/[slug]/access — the gate state for the signed-in member:
 * signed-out | purchase | purchased | invited, plus the product facts the
 * page renders (price, bundled credits at 50% equivalent, checkout URL).
 */
export async function GET(_req: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const product = KIT_PRODUCTS[slug];
  if (!product) return NextResponse.json({ error: "Unknown kit" }, { status: 404 });

  const facts = {
    slug,
    name: product.name,
    priceUsd: product.priceUsd,
    bundleCredits: bundleCreditsForPrice(product.priceUsd),
    checkoutUrl: product.checkoutUrl,
    requiresKey: SPACE_CATALOG[slug]?.requiresKey ?? false,
  };

  let user;
  try {
    user = await getWhopUser();
  } catch (err) {
    if (err instanceof UnauthorizedError) {
      return NextResponse.json({ state: "signed-out", ...facts });
    }
    throw err;
  }

  const resolved = await resolveKitAccessForUser(user, slug);

  // Key-required Spaces (Find Leads) also report the dual-gate breakdown —
  // the exact read the Thank You Engine Space checks before opening Grow:
  // unlock is "open" only with the purchase AND a P&R bridge record.
  if (SPACE_CATALOG[slug]?.requiresKey) {
    const dual = await resolveFindLeadsAccessForUser(user);
    return NextResponse.json({
      state: resolved?.state ?? "purchase",
      ...facts,
      requiresKey: true,
      unlock: dual.state,
      hasPlan: dual.hasPlan,
      hasBridgeRecord: dual.hasBridgeRecord,
    });
  }

  return NextResponse.json({ state: resolved?.state ?? "purchase", ...facts });
}

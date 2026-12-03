import { NextRequest, NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { KIT_PRODUCTS, bundleCreditsForPrice } from "@/lib/kit-gate";
import { resolveKitAccessForUser } from "@/lib/kit-gate-server";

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
  return NextResponse.json({ state: resolved?.state ?? "purchase", ...facts });
}

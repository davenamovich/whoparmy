import { NextRequest, NextResponse } from "next/server";
import { getActiveCatalog } from "@/lib/offer-catalog";
import { recordLinkClick } from "@/lib/link-clicks";
import { DH_MEDIA_PARTNER, appendRefToGameUrl, etDayOfYear, pickHouseDestination, validRefCode } from "@/lib/rotator-house";
import { resolveMemberRotatorDestination } from "@/lib/rotator-member";

/**
 * PUBLIC — the rotator door. Every "no sign up link" CTA and every
 * member's first-comment rotator link points here.
 *
 * With ?ref=<a member's refCode>, the visitor is that member's
 * traffic and is served from the MEMBER'S OWN rotator (Dave,
 * 2026-12-03: each user has their own rotator, managed through
 * Affiliate Manager) — resolved live on the member's engine record
 * via lib/rotator-member.ts. The served redirect is recorded as a
 * click for the member whose link was served.
 *
 * Everyone else — no ref, an unknown code, or a member whose rotator
 * has nothing to serve — gets the house resolution, unchanged since
 * 2026-11-24: DH Media or the BTC Experiment only, alternating by
 * ET day (lib/rotator-house.ts), with the ref carried into the game
 * URL only. (The daily auction/placement pool that once shared this
 * door was removed by the 2026-11-30 lean reset and is not revived
 * here.)
 */
export async function GET(req: NextRequest) {
  const ref = validRefCode(req.nextUrl.searchParams.get("ref"));

  if (ref) {
    const member = await resolveMemberRotatorDestination(ref);
    if (member) {
      await recordLinkClick({ ownerUserId: member.ownerUserId, partner: member.partner, source: "rotator" });
      return NextResponse.redirect(member.url, 302);
    }
  }

  const dhMediaUrl = getActiveCatalog().find((p) => p.key === DH_MEDIA_PARTNER)?.example ?? null;
  const destination = pickHouseDestination(etDayOfYear(), dhMediaUrl);
  return NextResponse.redirect(appendRefToGameUrl(destination.url, ref), 302);
}

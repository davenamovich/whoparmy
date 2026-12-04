/**
 * Social preview (Open Graph / Twitter) image tags for a public page.
 *
 * Every card is a meme about its page, rendered ahead of time to
 * public/og/<slug>.jpg by bot/scripts/og-memes.ts (concepts in
 * bot/scripts/og-memes-pages.ts). Spread the result at the END of a route's
 * head().meta: TanStack keeps the last tag per name/property, so these replace
 * the root defaults and anything the route set earlier.
 */
import { OG_CARD_ALTS, type OgCardSlug } from "./og-cards.gen";

const SITE = "https://www.plunderandriffle.com";

export type { OgCardSlug };

export function ogCardUrl(slug: OgCardSlug): string {
  return `${SITE}/og/v2/${slug}.jpg`;
}

/**
 * Referral pages (/<slug>) that share as a meme instead of the site-wide card. More than one card
 * rotates by UTC day, so the same link unfurls with a different meme as it gets re-shared. Daily
 * (not per request) so the server and the browser pick the same tags.
 */
export const REFERRAL_OG_CARDS: Readonly<Record<string, readonly OgCardSlug[]>> = {
  whop: ["whop", "whop-fees", "whop-network"],
};

export function rotatingCard(cards: readonly OgCardSlug[], now = Date.now()): OgCardSlug | null {
  if (!cards.length) return null;
  return cards[Math.floor(now / 86_400_000) % cards.length] ?? null;
}

/** The meme tags for a referral page, or [] when it has no card of its own. */
export function referralSocialMeta(slug: string, now = Date.now()) {
  const card = rotatingCard(REFERRAL_OG_CARDS[slug] ?? [], now);
  return card ? pageSocialMeta(card) : [];
}

export function pageSocialMeta(slug: OgCardSlug) {
  const image = ogCardUrl(slug);
  const alt = OG_CARD_ALTS[slug];
  return [
    { property: "og:image", content: image },
    { property: "og:image:secure_url", content: image },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "900" },
    { property: "og:image:alt", content: alt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: image },
    { name: "twitter:image:alt", content: alt },
  ];
}

/**
 * The public offer page's data.
 *
 * `GET /api/offers/:slug` on the brain serves only offers that are `active`, and
 * only the fields a visitor acts on. The links come from the brain's own
 * `offerLinks`, so this page prints exactly what the launchpad and the hub print
 * — no face builds its own `t.me` URL.
 */
import { rawReq } from "./bot-api";

export interface PublicOfferLinks {
  /** The registered external page, kept for reference; never the CTA. */
  page: string | null;
  /** `/offer/<slug>` on this site. */
  landing: string | null;
  /** The per-offer bot, carrying `?start=offer_<slug>`. */
  telegram: string | null;
  /** The one link to hand someone: the bot when there is one, else the landing page. */
  share: string | null;
}

export interface PublicOffer {
  slug: string;
  name: string;
  brand: string;
  tagline: string;
  currency: string;
  /** e.g. "35% sales revshare"; empty when no commission is recorded. */
  commission: string;
  links: PublicOfferLinks;
}

export function getPublicOffer(slug: string) {
  const s = String(slug || "").trim().toLowerCase();
  if (!/^[a-z0-9][a-z0-9-]{0,63}$/.test(s)) {
    return Promise.resolve({ success: false as const, error: "not found" });
  }
  return rawReq<{ offer?: PublicOffer; error?: string }>(`/api/offers/${encodeURIComponent(s)}`);
}

/**
 * Polyshares referral page.
 * Offer facts are from https://polyshares.com/ (read 2026-11-04): they buy a company's
 * operational data, typical licenses are $100K to $2M and above, the company pays nothing.
 * The referral relationship is disclosed. The 6% fee is not the point of the page.
 */

export const POLYSHARES_URL = "https://polyshares.com/signup?ref=5a5a23fbd8eab2155ae6cd620284a30d";

export const POLYSHARES_PATH = "/polyshares";

export const POLYSHARES_CTA_LABEL = "Start at Polyshares →";

/** Homepage button. It opens this page; the page's own button opens the signup link. */
export const POLYSHARES_HOME_CTA_LABEL = "See the Polyshares referral";

/** Polyshares' own line, https://polyshares.com/ */
export const POLYSHARES_HEADLINE = "Your company is sitting on years of data. Polyshares pays for it.";

/** Their published typical range. The offer is theirs. */
export const POLYSHARES_RANGE = "$100K to $2M and above";

export const POLYSHARES_DISCLOSURE =
  "I'm a referrer. If you sign up through this link, I may receive a referral from Polyshares. Plunder & Riffle is not Polyshares and has no partnership with them.";

const SITE = "https://www.plunderandriffle.com";
const OG_IMAGE = `${SITE}/og/v2/polyshares.jpg`;

export function polysharesMeta() {
  const title = "Your company is sitting on years of data. Polyshares pays for it.";
  const description = `Polyshares buys a company's operational data. Typical deals run ${POLYSHARES_RANGE}. The company pays nothing and keeps its data. An offer comes within one to two weeks.`;
  return {
    title,
    description,
    url: `${SITE}${POLYSHARES_PATH}`,
    path: POLYSHARES_PATH,
  };
}

/** Open Graph / Twitter tags. Image tags stay last so they replace the sitewide home card. */
export function polysharesHeadMeta() {
  const { title, description, url } = polysharesMeta();
  const alt = `${POLYSHARES_HEADLINE} Typical deals run ${POLYSHARES_RANGE}. The company pays nothing and keeps its data.`;
  return [
    { title },
    { name: "description", content: description },
    { name: "theme-color", content: "#fbfbfd" },
    { property: "og:site_name", content: "Plunder & Riffle" },
    { property: "og:type", content: "website" },
    { property: "og:url", content: url },
    { property: "og:title", content: title },
    { property: "og:description", content: description },
    { name: "twitter:title", content: title },
    { name: "twitter:description", content: description },
    { property: "og:image", content: OG_IMAGE },
    { property: "og:image:secure_url", content: OG_IMAGE },
    { property: "og:image:type", content: "image/jpeg" },
    { property: "og:image:width", content: "1200" },
    { property: "og:image:height", content: "900" },
    { property: "og:image:alt", content: alt },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:image", content: OG_IMAGE },
    { name: "twitter:image:alt", content: alt },
  ];
}

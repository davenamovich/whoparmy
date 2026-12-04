/**
 * Amelia Robotics business-referral offer.
 * Figures are Amelia's published example at today's business rate. They are not a promise.
 * 10 people × 20 hrs/week × $10 × 4.3 weeks = $8,600.
 */

export const AMELIA_REFERRAL_URL = "https://ameliarobotics.com/referrals?via=21ff4c6135";

export const AMELIA_CTA_LABEL = "Check if your crew qualifies →";

/** About $10 per recorded hour, at today's business rate. */
export const HOURLY_EXAMPLE_USD = 10;

/** Amelia's month length for the example. */
export const WEEKS_PER_MONTH = 4.3;

export const EXAMPLE_DISCLAIMER = "Example at today's business rate, not guaranteed.";

export const REFERRAL_DISCLOSURE =
  "I'm a referrer. I get a referral bonus from Amelia if you sign up; it doesn't come out of your money.";

export const EXAMPLE_PEOPLE = 10;
export const EXAMPLE_HOURS = 20;

export const AMELIA_AD_PREVIEWS = [
  { href: "https://bot.plunderandriffle.com/m/VhpTbLOhz9yc/", label: "Example ad 1" },
  { href: "https://bot.plunderandriffle.com/m/ZcjczEiUjpdl/", label: "Example ad 2" },
  { href: "https://bot.plunderandriffle.com/m/Vvj66eX7j1td/", label: "Example ad 3" },
] as const;

const SITE = "https://www.plunderandriffle.com";
const OG_IMAGE = `${SITE}/og/v2/amelia.jpg`;

export type AmeliaVariant = "trades" | "hvac-raleigh";

/** Whole dollars. 4.3 weeks is 43/10 so the canonical 10×20 example stays $8,600. */
export function exampleMonthlyUsd(people: number, hoursPerWeek: number): number | null {
  if (!Number.isFinite(people) || !Number.isFinite(hoursPerWeek)) return null;
  if (people < 1 || hoursPerWeek < 1 || people > 500 || hoursPerWeek > 80) return null;
  return Math.round((people * hoursPerWeek * HOURLY_EXAMPLE_USD * 43) / 10);
}

export function formatExampleUsd(amount: number): string {
  const n = Math.round(amount);
  return `$${Math.abs(n)
    .toString()
    .replace(/\B(?=(\d{3})+(?!\d))/g, ",")}`;
}

export const EXAMPLE_MONTHLY_USD = exampleMonthlyUsd(EXAMPLE_PEOPLE, EXAMPLE_HOURS);

export function ameliaPath(variant: AmeliaVariant): string {
  return variant === "hvac-raleigh" ? "/amelia/hvac-raleigh" : "/amelia";
}

export function ameliaMeta(variant: AmeliaVariant): {
  title: string;
  description: string;
  url: string;
  path: string;
} {
  const path = ameliaPath(variant);
  const monthly = formatExampleUsd(EXAMPLE_MONTHLY_USD ?? 0);
  const title =
    variant === "hvac-raleigh"
      ? "HVAC in Raleigh, Cary, and Durham — about $10 an hour for work you already do"
      : "About $10 an hour for work your crew already does";
  const description = `AI and robotics companies pay businesses to film work the crew already does. About $10 an hour each employee records. Example: 10 people × 20 hrs/week is about ${monthly} a month. ${EXAMPLE_DISCLAIMER}`;
  return { title, description, url: `${SITE}${path}`, path };
}

/** Open Graph / Twitter tags. Image tags stay last so they replace the sitewide home card. */
export function ameliaHeadMeta(variant: AmeliaVariant) {
  const { title, description, url } = ameliaMeta(variant);
  const alt = `Get paid to film work your crew already does: about $10 an hour. A receipt shows the example, 10 crew × 20 hrs/week × $10 × 4.3 weeks = ${formatExampleUsd(EXAMPLE_MONTHLY_USD ?? 0)}. ${EXAMPLE_DISCLAIMER}`;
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

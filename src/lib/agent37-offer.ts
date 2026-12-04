/**
 * Agent37 referral page.
 * Offer facts are from https://www.agent37.com/ (read 2026-11-04): a cloud sandbox for AI
 * agents, a $5 starter credit once a card is on file (nothing charged until you top up),
 * and a 2 vCPU 4 GB sandbox running every minute of a month is $4.76.
 * The referral relationship is disclosed.
 */

export const AGENT37_URL = "https://www.agent37.com/?via=riffle";
export const AGENT37_BOT_URL = "https://t.me/theagent37bot?start=ref_745596535";

export const AGENT37_PATH = "/agent37";

export const AGENT37_CTA_LABEL = "Claim your $5 at Agent37 →";

/** Their published numbers. */
export const AGENT37_FREE = "$5";
export const AGENT37_MONTH = "$4.76";

export const AGENT37_DISCLOSURE =
  "I'm a referrer. If you sign up through this link, I may get a referral from Agent37. Plunder & Riffle is not Agent37 and has no partnership with them.";

const SITE = "https://www.plunderandriffle.com";
const OG_IMAGE = `${SITE}/og/v2/agent37.jpg`;

export function agent37Meta() {
  const title = "Hire an AI agent for $4.76 a month. The first $5 is on them.";
  const description = `Agent37 runs Claude Code, Codex, Hermes and OpenClaw in their own cloud sandbox. A 2 vCPU box running all month is ${AGENT37_MONTH}, and new accounts get ${AGENT37_FREE} free. Do the math: month one costs you nothing.`;
  return {
    title,
    description,
    url: `${SITE}${AGENT37_PATH}`,
    path: AGENT37_PATH,
  };
}

/** Open Graph / Twitter tags. Image tags stay last so they replace the sitewide home card. */
export function agent37HeadMeta() {
  const { title, description, url } = agent37Meta();
  const alt =
    "Agent 37, a smiling cartoon agent in a fedora and shades, points at you. Hire an AI agent for $4.76 a month. $5 free credit, so month one is on them.";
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

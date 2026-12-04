/**
 * meme-war-campaign — reusable data layer + config for branded meme-war
 * launch pages (/fuckjack is campaign #1; the next one is a new config
 * object + a 20-line route file).
 *
 * All live data comes from the brand's public game API, served by the bot
 * backend's multi-brand router (bot/src/server.ts → xaiverRouter under
 * /api/brands/<key>/*, answered from that brand's mb_<key>_* tables):
 *
 *   GET /info         → name, ticker, hashtag, verified t.me link
 *   GET /leaderboard  → top N of the OPEN contest (no side effects)
 *   GET /stats        → real aggregate counts for the open contest
 *   GET /recent       → latest ACTIVE creations (flagged ones never leave admin)
 *   GET /rules        → rules strings + reward schedule + limits
 *
 * Nothing on the page is invented: every number, username and link is
 * either from those endpoints or from the campaign config below. When a
 * value isn't configured the page says so ("pending confirmation") instead
 * of filling it in.
 */
import { BOT_API_URL } from "@/lib/bot-api";

// ── Campaign config ────────────────────────────────────────────────────────

export interface MemeWarCampaign {
  /** Route slug, e.g. "fuckjack" → /fuckjack. */
  slug: string;
  /** Brand key in /admin → Brand Bots (lowercase). Drives every API call. */
  brandKey: string;
  /** Ticker shown until /info answers (the brand row's `token` wins once loaded). */
  token: string;
  /** Canonical public URL of the page. */
  siteUrl: string;
  /**
   * Page title + description. The dynamic brand routes read these straight off
   * the loader config so a brand's own words reach the share preview; the
   * static campaign routes hardcode their own TITLE/DESC constants instead,
   * so both are optional here.
   */
  title?: string;
  description?: string;
  /**
   * Optional hard override for the bot link (VITE_* env or literal). Leave
   * null to use the verified link from /info — the default and preferred path.
   */
  botUrlOverride: string | null;
  art: {
    /** Hero artwork (hi-res). */
    hero: string;
    /** Original upload, used where small is fine. */
    heroSmall: string;
    /** 1200×630 share card. */
    og: string;
    alt: string;
    /** Hero badge text (default "THE MEME THAT STARTED IT"). */
    tag?: string;
    /**
     * Intrinsic pixel size of `hero`. Used for layout reservation so the
     * page doesn't shift while the image loads. Defaults to 1131×1391 (the
     * original portrait art) when omitted.
     */
    heroWidth?: number;
    heroHeight?: number;
  };
  /**
   * Flip to true once the reward schedule in /admin → Brand Bots → settings
   * is the real, final allocation. Until then the page shows "Reward
   * allocation announced in the bot" instead of amounts — the bot's
   * settings ship with defaults that shouldn't be advertised as promises.
   */
  rewardsConfirmed: boolean;
  /** Verified token info. null address = "pending confirmation", never a placeholder. */
  tokenContract: {
    address: string | null;
    network: string;
    explorerUrl: string | null;
  };
  /** Human sentence about payout timing, or null → pending confirmation. */
  payoutTiming: string | null;
  links: {
    plunderAndRiffle: string;
    /** Public rules page; null → rules render inline from /rules. */
    rulesUrl: string | null;
    socials: { label: string; href: string }[];
  };
  /**
   * Optional brand demo-reel board: a grid of phones fed by the brand's own
   * 🧱 Send to Wall posts (GET /api/brands/<key>/reel). Empty slots read
   * COMING SOON. Omit to hide the section. ctaLabel overrides the board's
   * button text (default "SEND YOURS TO THE WALL" — use an override when
   * Send to Wall is admin-only for the brand).
   */
  wall?: { headline: string; body: string; slots?: number; ctaLabel?: string };
  /**
   * Show ONLY this brand's own memes (its board, recent creations and the posts
   * its bot sent to its demo reel). Skips the generic Meme Engine sample feed
   * that other pages use to fill an empty demo phone.
   */
  brandedOnly?: boolean;
  /**
   * Optional demo section: a large looping phone playing real engine output.
   * src pins a specific mp4/here.now page; omit it to auto-play the newest
   * video from the engine feed (honest empty state until one exists).
   */
  demoVideo?: { headline: string; body: string; src?: string };
  /** Optional "more bots" row of not-yet-live brand bots, shown as COMING SOON boxes (editorial layout). */
  comingSoon?: {
    headline: string;
    items: { name: string; token: string; blurb: string; href?: string }[];
  };
  /** Optional tokenization-flywheel explainer section (HOLD → CREATE → EARN → BURN → REPEAT). */
  flywheel?: {
    headline: string;
    subhead: string;
    steps: { icon: string; label: string; text: string }[];
  };
  /**
   * Loyalty mode (points → gift cards instead of a top-10 token contest).
   * When set, the page swaps the reward ranks for the tier ladder (live from
   * /api/brands/<key>/loyalty, falling back to these defaults), and the
   * contest/token FAQ + disclaimers for the loyalty copy below.
   */
  loyalty?: {
    hashtag: string;
    pointsPerPost: number;
    tiers: LoyaltyTierDto[];
    tiersHeadline: string;
    tiersNote: string;
    steps: { title: string; body: string }[];
    faqs: { q: string; a: string }[];
    botCommands: { cmd: string; text: string }[];
    disclaimer: string;
  };
  /** Editorial (/lesmeme-style) layout only: header/footer wordmark (default "LESMEME") and ticker items. */
  wordmark?: string;
  tickerItems?: string[];
  /** Footer overrides (default "PLUNDER & RIFFLE" / "THE ENGINE BEHIND IT ALL."). */
  footerBrand?: string;
  footerTag?: string;
  /** Optional palette override (default = the red/acid $FUCKJACK look). */
  theme?: { accent: string; accent2: string; highlight: string; tint: string; tint2: string };
  copy: {
    /** Share-to-X text; "{token}" is replaced with the live ticker. */
    shareText?: string;
    presents: string;
    heroLines: [string, string];
    heroBody: string[];
    /**
     * Optional one-line lede for designs that lead with a big display
     * headline (the hero prints heroLines/MAKE $TOKEN itself, so heroBody's
     * step-by-step lines sit better in the playbook than under the headline).
     * Falls back to heroBody[1] when omitted.
     */
    heroPitch?: string;
    heroBadges: string[];
    ticker: string[];
    contestHeadline: string;
    contestBody: string;
    houseRules: string[];
    engineHeadline: [string, string];
    engineBody: string;
    engineOutro: string;
    botHeadline: string;
    botWelcome: string[];
    galleryHeadline: string;
    whyHeadline: [string, string];
    whyBody: string[];
    whyOutro: string;
    finalHeadline: [string, string];
    finalBody: string;
    whatIsIt: string;
    satireNotice: string;
  };
}

const env = (k: string): string | undefined => {
  try {
    const v = (import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[k];
    return v && v.trim() ? v.trim() : undefined;
  } catch {
    return undefined;
  }
};

export const FUCKJACK_CAMPAIGN: MemeWarCampaign = {
  slug: "fuckjack",
  brandKey: env("VITE_FUCKJACK_BRAND_KEY") ?? "fuckjack",
  token: "$FUCKJACK",
  siteUrl: "https://www.plunderandriffle.com/fuckjack",
  botUrlOverride: env("VITE_FUCKJACK_BOT_URL") ?? "https://t.me/fuckjackthebot",
  art: {
    hero: "/fuckjack/hero@3x.jpg",
    heroWidth: 1131,
    heroHeight: 1391,
    heroSmall: "/fuckjack/hero.png",
    og: "https://www.plunderandriffle.com/fuckjack/og.jpg",
    alt: "The meme that started it — the $FUCKJACK red-banner meme",
  },
  rewardsConfirmed: false,
  tokenContract: {
    address: env("VITE_FUCKJACK_CONTRACT") ?? null,
    network: "Solana",
    explorerUrl: null,
  },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [{ label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" }],
  },
  copy: {
    presents: "PLUNDER & RIFFLE PRESENTS",
    heroLines: ["THE MEME ENGINE", "IS OUT OF THE CAGE."],
    heroBody: [
      "We've been building the engine behind the memes.",
      "Now we're letting the internet drive.",
      "Meet $FUCKJACK. Make a meme. Post it. Get in the top 10. Earn $FUCKJACK.",
    ],
    heroBadges: [
      "TOP 10 POSTS GET REWARDED",
      "POWERED BY THE MEME ENGINE",
      "BUILT BY PLUNDER & RIFFLE",
    ],
    ticker: [
      "THE MEME ENGINE IS LIVE",
      "MAKE IT",
      "POST IT",
      "CLIMB THE LEADERBOARD",
      "TOP 10 EARN $FUCKJACK",
    ],
    contestHeadline: "10 POSTS. 10 WINNERS. YOUR MOVE.",
    contestBody:
      "We're giving away $FUCKJACK to the top 10 qualifying posts. Use the Meme Engine, create your own memes, post them publicly, and compete for a spot on the board.",
    houseRules: [
      "Roast the meme, not the person's safety. No threats, no doxxing, no addresses, no family.",
      "Don't tag, DM or brigade real people. Post to your own feed.",
      "Satire only — don't present rumors as facts.",
      "Original work. Stolen or botted posts are disqualified.",
    ],
    engineHeadline: ["THIS ISN'T JUST A MEME COIN.", "IT'S A MEME MACHINE."],
    engineBody:
      "One thought can become a meme, a video, a slideshow, a voiced clip, or an entire content campaign. The engine does the heavy lifting. You bring the idea.",
    engineOutro: "ONE THOUGHT. INFINITE WAYS TO MAKE IT LOUDER.",
    botHeadline: "YOUR MEME MACHINE IS WAITING.",
    botWelcome: [
      "Welcome to the $FUCKJACK Meme War.",
      "The Meme Engine is live.",
      "Make a meme. Post it. Submit your entry. Get on the board.",
      "Top 10 qualifying posts earn $FUCKJACK.",
      "What are we making?",
    ],
    galleryHeadline: "THE INTERNET TAKES IT FROM HERE.",
    whyHeadline: ["WE DIDN'T BUILD ANOTHER MEME.", "WE BUILT THE ENGINE."],
    whyBody: [
      "Plunder & Riffle has been building the tools that turn thoughts into content.",
      "We believe anyone should be able to create something worth sharing.",
      "You don't need a studio. You don't need a production team. You don't need to be an influencer.",
      "You need an idea.",
      "Now the internet gets to show us what it can do.",
    ],
    whyOutro: "THIS IS JUST THE BEGINNING.",
    finalHeadline: ["ENOUGH TALK.", "MAKE A MEME."],
    finalBody: "The Meme Engine is out. The first 10 winners are waiting to be decided. Your move.",
    whatIsIt:
      "$FUCKJACK is a satirical meme war and the public launch of the Plunder & Riffle Meme Engine. You make memes with the bot, post them publicly, submit the link, and the top 10 qualifying posts earn $FUCKJACK.",
    satireNotice:
      "Satire and parody. $FUCKJACK is an internet meme campaign. Nothing on this page is a statement of fact about any person; claims appearing in community memes, including the source meme, are unverified.",
  },
};

/**
 * /gamby — Gamby giveaway page for the "gamdonmeme" brand bot (multi-brand
 * engine, /admin → Brand Bots). Same template as /fuckjack; live data
 * (leaderboard, stats, wall, verified bot link, ticker) comes from
 * /api/brands/<brandKey>/*. Override the brand key / bot link with
 * VITE_GAMBY_BRAND_KEY / VITE_GAMBY_BOT_URL if the registry key differs.
 *
 * Prize amounts are NOT hard-coded: rewardsConfirmed stays false until the
 * reward schedule in the brand settings is final.
 */
export const GAMBY_CAMPAIGN: MemeWarCampaign = {
  slug: "gamby",
  brandKey: env("VITE_GAMBY_BRAND_KEY") ?? "gamdonmeme",
  token: "GAMBY",
  siteUrl: "https://www.plunderandriffle.com/gamby",
  botUrlOverride: env("VITE_GAMBY_BOT_URL") ?? null,
  art: {
    hero: "/gamby/hero@3x.jpg",
    heroWidth: 1200,
    heroHeight: 1200,
    heroSmall: "/gamby/hero.jpg",
    og: "https://www.plunderandriffle.com/gamby/og.jpg",
    alt: "Gamby, the green rook-helmet robot mascot",
  },
  wall: {
    headline: "THE GAMBY WALL",
    body: "10 slots. Tap 🧱 Send to Wall under any meme in the bot and it lands on this reel. The full wall opens when Gamby goes live.",
    slots: 10,
  },
  theme: {
    accent: "#22e58a",
    accent2: "#5bffb0",
    highlight: "#d6ff00",
    tint: "#06170f",
    tint2: "#04261a",
  },
  rewardsConfirmed: false,
  tokenContract: {
    address: env("VITE_GAMBY_CONTRACT") ?? null,
    network: "Solana",
    explorerUrl: null,
  },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [{ label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" }],
  },
  copy: {
    shareText: "The Gamby giveaway is live. Make a meme with the bot, post it, top 10 win. {token}",
    presents: "THE GAMBY GIVEAWAY",
    heroLines: ["GAMBY IS GIVING", "IT ALL AWAY."],
    heroBody: [
      "Gamby's handing out prizes to the funniest memes on the internet.",
      "Open the bot. Make a meme in seconds. Post it. Submit the link.",
      "Top 10 posts on the board win.",
    ],
    heroBadges: ["TOP 10 POSTS WIN", "FREE TO ENTER", "MEMES MADE IN SECONDS"],
    ticker: ["GAMBY GIVEAWAY IS LIVE", "MAKE IT", "POST IT", "CLIMB THE BOARD", "TOP 10 WIN"],
    contestHeadline: "10 POSTS. 10 WINNERS. YOUR MOVE.",
    contestBody:
      "Make memes with the Gamby bot, post them publicly, submit the link, and climb the live leaderboard. The top 10 qualifying posts win the giveaway.",
    houseRules: [
      "Keep it fun. No threats, no doxxing, no harassment of real people.",
      "Post to your own feed. Don't spam, tag-bomb or brigade other accounts.",
      "Original work only. Stolen, botted or faked engagement is disqualified.",
      "You must be of legal age in your jurisdiction to take part in any gambling-related brand promotion.",
    ],
    engineHeadline: ["ONE IDEA.", "A MEME IN SECONDS."],
    engineBody:
      "The bot turns a single thought into a meme, a video or a slideshow. You bring the idea, it does the heavy lifting.",
    engineOutro: "MAKE IT LOUDER.",
    botHeadline: "GAMBY'S BOT IS WAITING.",
    botWelcome: [
      "Welcome to the Gamby giveaway.",
      "Send me an idea and I'll turn it into a meme.",
      "Post it, submit the link, get on the board.",
      "Top 10 win.",
      "What are we making?",
    ],
    galleryHeadline: "FRESH OFF THE BOARD.",
    whyHeadline: ["A GIVEAWAY", "RUN BY THE COMMUNITY."],
    whyBody: [
      "No studio. No production team. No followers required.",
      "You need an idea and about thirty seconds.",
      "The board is live and the funniest posts rise to the top.",
    ],
    whyOutro: "YOUR MEME COULD BE NEXT.",
    finalHeadline: ["ENOUGH SCROLLING.", "MAKE A MEME."],
    finalBody: "The giveaway is live and the board is open. Your move.",
    whatIsIt:
      "The Gamby giveaway is a community meme contest. You make memes with the bot, post them publicly, submit the link, and the top 10 qualifying posts win.",
    satireNotice:
      "Independent community campaign built on the Plunder & Riffle Meme Engine. Not affiliated with or endorsed by Gamdom unless stated by them. Prizes, eligibility and payout timing are set out in the bot. 18+ only; void where prohibited. Please gamble responsibly.",
  },
};

/**
 * /sk8house — Sk8House bot page modeled after /gamby.
 *
 * Live wall feed comes from GET /api/brands/<brandKey>/reel, driven by the
 * sk8house brand bot's "🧱 Send to Wall" command. Override the brand key /
 * bot link with VITE_SK8HOUSE_BRAND_KEY / VITE_SK8HOUSE_BOT_URL if the
 * registry key differs.
 *
 * Drop real art into public/sk8house/ (hero.jpg, hero@3x.jpg, og.jpg) and
 * update the siteUrl once the domain is live.
 */
export const SK8HOUSE_CAMPAIGN: MemeWarCampaign = {
  slug: "sk8house",
  brandKey: env("VITE_SK8HOUSE_BRAND_KEY") ?? "sk8house",
  token: "$SK8",
  siteUrl: "https://www.plunderandriffle.com/sk8house",
  // Bot URL comes from /api/brands/sk8house/info → botUrl = https://t.me/Sk8housememebot
  // Leave null so the page always uses the verified live link from the API.
  botUrlOverride: env("VITE_SK8HOUSE_BOT_URL") ?? null,
  art: {
    hero: "/sk8house/hero@3x.jpg",
    heroWidth: 1024,
    heroHeight: 1024,
    heroSmall: "/sk8house/hero.jpg",
    og: "https://www.plunderandriffle.com/sk8house/og.jpg",
    alt: "Sk8House — make a meme, post it, get on the board",
  },
  wall: {
    headline: "THE SK8HOUSE WALL",
    body: "Live memes from the community. Tap 🧱 Send to Wall under any meme in the Sk8House bot and it lands on this reel.",
    slots: 10,
  },
  // Sk8House brand palette — black rink floor, orange/gold ring, red skate.
  theme: {
    accent: "#f5a623", // gold ring
    accent2: "#ffbe4d", // lighter gold highlight
    highlight: "#c0392b", // red roller skate
    tint: "#0a0705", // near-black rink
    tint2: "#1a0f05", // dark amber-black
  },
  rewardsConfirmed: false,
  tokenContract: {
    address: env("VITE_SK8HOUSE_CONTRACT") ?? null,
    network: "Solana",
    explorerUrl: null,
  },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [{ label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" }],
  },
  copy: {
    shareText:
      "The Sk8House meme contest is live. Make a meme with the bot, post it, top 10 win. $SK8 #SK8House",
    presents: "SK8HOUSE FAMILY ENTERTAINMENT CENTER PRESENTS",
    heroLines: ["ROLL INTO THE FEED.", "MAKE A MEME, WIN."],
    heroBody: [
      "Sk8House — the home of family fun — is now the home of the best memes on the internet.",
      "Open the bot. Make a meme in seconds. Post it publicly. Submit the link.",
      "Top 10 posts on the board win.",
    ],
    heroBadges: ["TOP 10 POSTS WIN", "FREE TO ENTER", "MEMES IN SECONDS"],
    ticker: [
      "SK8HOUSE MEME CONTEST IS LIVE",
      "MAKE IT",
      "POST IT",
      "CLIMB THE BOARD",
      "TOP 10 WIN",
    ],
    contestHeadline: "10 POSTS. 10 WINNERS. LACE UP.",
    contestBody:
      "Make memes with the Sk8House bot, post them publicly, submit the link, and climb the live leaderboard. The top 10 qualifying posts win.",
    houseRules: [
      "Keep it fun. No threats, no harassment, no doxxing of real people.",
      "Post to your own feed. Don't spam or brigade other accounts.",
      "Original work only. Stolen, botted or faked engagement is disqualified.",
      "You must be of legal age in your jurisdiction to take part.",
    ],
    engineHeadline: ["ONE IDEA.", "A MEME IN SECONDS."],
    engineBody:
      "The bot turns a single thought into a meme, a video or a slideshow. Bring your Sk8House moment — the engine does the rest.",
    engineOutro: "ROLL IT OUT.",
    botHeadline: "THE SK8HOUSE BOT IS WAITING.",
    botWelcome: [
      "Welcome to Sk8House.",
      "Send me an idea and I'll turn it into a meme.",
      "Post it, submit the link, get on the board.",
      "Top 10 win.",
      "What are we making?",
    ],
    galleryHeadline: "FRESH OFF THE RINK.",
    whyHeadline: ["A CONTEST", "FOR THE WHOLE FAMILY."],
    whyBody: [
      "No studio. No production team. No followers required.",
      "You need an idea and about thirty seconds.",
      "The board is live and the best posts rise to the top.",
    ],
    whyOutro: "YOUR MEME COULD BE NEXT.",
    finalHeadline: ["ENOUGH SCROLLING.", "MAKE A MEME."],
    finalBody: "The contest is live and the board is open. Lace up.",
    whatIsIt:
      "The Sk8House meme contest is a community competition powered by the Plunder & Riffle Meme Engine. Make memes with the bot, post them publicly, submit the link, and the top 10 qualifying posts win.",
    satireNotice:
      "Independent community campaign built on the Plunder & Riffle Meme Engine. Prizes, eligibility and payout timing are set out in the bot. Must be eligible to participate in your jurisdiction.",
  },
};

/**
 * /reply-guy — Reply Guy bot page, same template as /sk8house (beveled phone
 * wall fed by the brand's 🧱 Send to Wall posts, GET /api/brands/<key>/reel).
 * Override the registry key / bot link with VITE_REPLYGUY_BRAND_KEY /
 * VITE_REPLYGUY_BOT_URL. Drop real art into public/replyguy/ (hero.jpg,
 * hero@3x.jpg, og.jpg) and repoint `art` below — placeholders use the
 * generic engine card until then.
 */
export const REPLYGUY_CAMPAIGN: MemeWarCampaign = {
  slug: "reply-guy",
  brandKey: env("VITE_REPLYGUY_BRAND_KEY") ?? "replyguy",
  token: "$REPLYGUYS",
  wordmark: "REPLY GUY",
  tickerItems: [
    "DON'T REPLY WITH WORDS",
    "REPLY WITH A MEME",
    "POST IT",
    "CLIMB THE BOARD",
    "$REPLYGUYS",
  ],
  siteUrl: "https://www.plunderandriffle.com/reply-guy",
  botUrlOverride: env("VITE_REPLYGUY_BOT_URL") ?? null,
  art: {
    hero: "/og-image.jpg",
    heroWidth: 1200,
    heroHeight: 630,
    heroSmall: "/og-image.jpg",
    og: "https://www.plunderandriffle.com/og/v2/og-image.jpg",
    alt: "Reply Guy — don't reply with words, reply with a meme",
  },
  wall: {
    headline: "THE REPLY WALL",
    body: "Live meme replies from the community. Tap 🧱 Send to Wall under any reply in the Reply Guy bot and it lands on this reel.",
    slots: 10,
  },
  // Reply Guy palette — the original page's burnt orange on near-black.
  theme: {
    accent: "#ea580c",
    accent2: "#fb923c",
    highlight: "#fde68a",
    tint: "#0b0705",
    tint2: "#1c0d05",
  },
  rewardsConfirmed: false,
  tokenContract: {
    address: env("VITE_REPLYGUY_CONTRACT") ?? null,
    network: "Solana",
    explorerUrl: null,
  },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [{ label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" }],
  },
  copy: {
    shareText:
      "Don't reply with words. Reply with a meme. Reply Guy turns any post into a meme reply. $REPLYGUYS #REPLYGUY",
    presents: "THE VIRAL REPLY ENGINE PRESENTS",
    heroLines: ["DON'T REPLY WITH WORDS.", "REPLY WITH A MEME."],
    heroBody: [
      "Drop a post, a screenshot or a link. Reply Guy finds the funniest angle and builds the meme.",
      "/reply — paste the post, get a meme reply card back.",
      "/roast — same, with the gloves off. /trend — what's worth replying to right now. /remix — spin a new twist on a reply that landed.",
    ],
    heroPitch: "Drop a post. Get a meme reply worth posting — in seconds, on Telegram.",
    heroBadges: ["/REPLY", "/ROAST", "/TREND", "/REMIX"],
    ticker: [
      "DON'T REPLY WITH WORDS",
      "REPLY WITH A MEME",
      "/REPLY",
      "/ROAST",
      "/TREND",
      "/REMIX",
      "POST IT. WIN THE THREAD.",
    ],
    contestHeadline: "THE BEST REPLIES RISE.",
    contestBody:
      "Make meme replies with the bot, post them publicly with #REPLYGUY, submit the link, and climb the live leaderboard.",
    houseRules: [
      "Keep it funny. No threats, no harassment, no doxxing of real people.",
      "Post to your own feed. Don't spam or brigade other accounts.",
      "Original replies only. Botted or faked engagement is disqualified.",
      "You must be of legal age in your jurisdiction to take part.",
    ],
    engineHeadline: ["ONE POST.", "A MEME REPLY."],
    engineBody:
      "Reply Guy reads the context and the tone, picks the funniest unexpected take, and builds a finished 9:16 meme reply plus a ready-to-paste caption.",
    engineOutro: "REPLY LIKE A LEGEND.",
    botHeadline: "THE REPLY GUY BOT IS WAITING.",
    botWelcome: [
      "Welcome to Reply Guy.",
      "Paste a post and I'll reply with a meme.",
      "/reply · /roast · /trend · /remix",
      "What are we replying to?",
    ],
    galleryHeadline: "FRESH OFF THE ENGINE.",
    whyHeadline: ["NO PROMPT WRITING.", "JUST THE POST."],
    whyBody: [
      'A tweet link, a screenshot, a TikTok, or just "my boss said…".',
      "You get the angle, the meme and the caption.",
      "Reply, quote, or post it — the board is live.",
    ],
    whyOutro: "YOUR NEXT REPLY IS A MEME.",
    finalHeadline: ["ENOUGH TYPING.", "REPLY WITH A MEME."],
    finalBody: "Open the bot and drop a post. Your move.",
    whatIsIt:
      "Reply Guy is a meme reply engine on Telegram. Paste a post, get a meme reply card back, post it publicly with #REPLYGUY, and submit the link to climb the board.",
    satireNotice:
      "Independent community campaign built on the Plunder & Riffle Meme Engine. Prizes, eligibility and payout timing are set out in the bot. Must be eligible to participate in your jurisdiction.",
  },
};

/**
 * /thememeengine — The Meme Engine's own bot page AND the front door of
 * Plunder & Riffle. Editorial (/reply-guy, /lesmeme) template: live demo phone
 * cycling real creations, admin-pinned demo clips, top-10 board, flywheel.
 *
 * Global by design: no region, language or niche in the copy — the ticker says
 * "make a meme" in several languages. Palette comes from the bio pic (acid
 * green → cyan on near-black).
 *
 * Token: ticker/contract are env-overridable (VITE_THEMEMEENGINE_TOKEN /
 * VITE_THEMEMEENGINE_CONTRACT). USDC holder rewards are described as a
 * program, NOT guaranteed yield — amounts/schedule stay "confirmed in the bot"
 * (rewardsConfirmed: false) until the real mechanics are set.
 * Brand key "thememeengine" (override VITE_THEMEMEENGINE_BRAND_KEY); live data
 * from /api/brands/<key>/* once the bot exists in /admin → Brand Bots.
 */
const TME_TOKEN = env("VITE_THEMEMEENGINE_TOKEN") ?? "$MEMEENGINE";

export const THEMEMEENGINE_CAMPAIGN: MemeWarCampaign = {
  slug: "thememeengine",
  brandedOnly: true,
  brandKey: env("VITE_THEMEMEENGINE_BRAND_KEY") ?? "thememeengine",
  token: TME_TOKEN,
  wordmark: "THE MEME ENGINE",
  tickerItems: [
    "MAKE A MEME",
    "HAZ UN MEME",
    "FAIS UN MÈME",
    "MACH EIN MEME",
    "FAÇA UM MEME",
    "ミームを作ろう",
    "밈 만들기",
    "ANY LANGUAGE · ANY NICHE",
    TME_TOKEN,
  ],
  siteUrl: "https://www.plunderandriffle.com/thememeengine",
  botUrlOverride: env("VITE_THEMEMEENGINE_BOT_URL") ?? null,
  art: {
    hero: "/thememeengine/hero.png",
    heroWidth: 1024,
    heroHeight: 1024,
    heroSmall: "/thememeengine/hero.png",
    og: "https://www.plunderandriffle.com/thememeengine/og.jpg",
    alt: "The Meme Engine — a winking speech bubble inside a glowing loop",
  },
  wall: {
    headline: "THE ENGINE WALL",
    body: "Live creations from people all over the world. Memes, videos and slideshows the team sends to the wall land here.",
    slots: 10,
    ctaLabel: "MAKE YOURS IN THE BOT",
  },
  flywheel: {
    headline: "HOLD. MAKE. EARN.",
    subhead: "HOLD → CREATE → EARN USDC → REPEAT",
    steps: [
      { icon: "🪙", label: "HOLD", text: `${TME_TOKEN} → your key to the Meme Engine` },
      { icon: "🎨", label: "CREATE", text: "Memes, videos, slideshows and songs in any language" },
      {
        icon: "💵",
        label: "EARN",
        text: "Holders earn USDC rewards — amounts and schedule are confirmed in the bot",
      },
      { icon: "♻️", label: "REPEAT", text: "More creators → more activity → more for holders" },
    ],
  },
  comingSoon: {
    headline: "MORE BOTS ARE COMING.",
    items: [
      {
        name: "LesMeme",
        token: "$LESMEME",
        blurb: "The meme-war bot: make it, post it, climb the board.",
        href: "/lesmeme",
      },
      {
        name: "Reply Guy",
        token: "$REPLYGUYS",
        blurb: "Don't reply with words — reply with a meme.",
        href: "/reply-guy",
      },
    ],
  },
  footerBrand: "THE MEME ENGINE",
  footerTag: "THE FRONT DOOR OF PLUNDER & RIFFLE.",
  theme: {
    accent: "#00FF88",
    accent2: "#00C2FF",
    highlight: "#FFD23F",
    tint: "#07090a",
    tint2: "#0d1411",
  },
  rewardsConfirmed: false,
  tokenContract: {
    address: env("VITE_THEMEMEENGINE_CONTRACT") ?? null,
    network: "Solana",
    explorerUrl: null,
  },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [
      { label: "Plunder & Riffle", href: "https://www.plunderandriffle.com" },
      { label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" },
    ],
  },
  copy: {
    shareText: `Type an idea. Get a meme, a video, a song. The Meme Engine speaks every language. Hold ${TME_TOKEN}, earn USDC rewards. #THEMEMEENGINE`,
    presents: "PLUNDER & RIFFLE PRESENTS",
    heroLines: ["ONE IDEA.", "ANY LANGUAGE."],
    heroPitch:
      "Tell the bot a thought, a topic or a link. Get a finished meme, video or slideshow back in seconds — in whatever language your audience speaks.",
    heroBody: [
      "The Meme Engine is the bot behind Plunder & Riffle. It writes, designs and renders — you just post.",
      "Open the bot on Telegram, say what's on your mind, and pick a format.",
      `Holders of ${TME_TOKEN} are eligible for USDC rewards. Details are confirmed in the bot.`,
    ],
    heroBadges: ["ANY LANGUAGE", "MEMES · VIDEOS · SONGS", "HOLD TO EARN USDC"],
    ticker: [
      "THE MEME ENGINE",
      "MAKE A MEME",
      "HAZ UN MEME",
      "FAIS UN MÈME",
      "MACH EIN MEME",
      "ミームを作ろう",
      "ANY LANGUAGE",
      "HOLD TO EARN USDC",
    ],
    contestHeadline: "THE BEST MEMES RISE.",
    contestBody:
      "Make memes with the bot, post them publicly, submit the link, and climb the live leaderboard. Prizes and eligibility are set out in the bot.",
    houseRules: [
      "Keep it fun. No threats, no harassment, no doxxing of real people.",
      "Post to your own feed. Don't spam or brigade other accounts.",
      "Original work only. Botted or faked engagement is disqualified.",
      "You must be of legal age in your jurisdiction to take part.",
    ],
    engineHeadline: ["ONE THOUGHT.", "A FINISHED POST."],
    engineBody:
      "The Meme Engine turns a single idea into a meme, a short video, a slideshow or a song — with the captions, the voice and the language handled for you.",
    engineOutro: "SEND IT.",
    botHeadline: "THE MEME ENGINE BOT IS WAITING.",
    botWelcome: [
      "Welcome to The Meme Engine.",
      "Tell me an idea in any language.",
      "I'll build the meme, video or slideshow.",
      "What are we making?",
    ],
    galleryHeadline: "FRESH OFF THE ENGINE.",
    whyHeadline: ["NO STUDIO.", "NO TEAM. NO PROBLEM."],
    whyBody: [
      "One message in, one finished post out.",
      "Works for any niche, any audience, any language.",
      `Hold ${TME_TOKEN} and you're part of the loop — USDC rewards for holders, confirmed in the bot.`,
    ],
    whyOutro: "YOUR NEXT POST IS ONE MESSAGE AWAY.",
    finalHeadline: ["ENOUGH SCROLLING.", "START THE ENGINE."],
    finalBody: "Open the bot and send your first idea. Your move.",
    whatIsIt:
      "The Meme Engine is a Telegram bot from Plunder & Riffle that turns an idea into a meme, video, slideshow or song in any language. It is also the front door to the wider Plunder & Riffle toolkit.",
    satireNotice: `USDC rewards for ${TME_TOKEN} holders are a program, not a guarantee: amounts, eligibility and timing are set out in the bot and may change. Not financial advice — digital assets can lose value. Must be eligible to participate in your jurisdiction. Independent community project built on the Plunder & Riffle Meme Engine.`,
  },
};

/**
 * /lesmeme — the LesMeme meme-agent page, with the $LESMEME meme war's
 * mechanics wired to the Plunder & Riffle engine.
 *
 * LesMeme-first branding throughout, the engine credited as the power source
 * (footer + engine copy), and a live demo phone looping real generated clips.
 * Modeled after /sk8house.
 *
 * Live data comes from GET /api/brands/<brandKey>/* once the brand bot
 * exists in /admin → Brand Bots (key "lesmeme"; override with
 * VITE_LESMEME_BRAND_KEY if the registry key differs).
 *
 * Art: public/lesmeme/hero.png + logo.jpg are the brand assets.
 */
export const LESMEME_CAMPAIGN: MemeWarCampaign = {
  slug: "lesmeme",
  // The live brand is "thelesmemeengine" (bot @lesgomemebot). Override with
  // VITE_LESMEME_BRAND_KEY if the registry key differs.
  brandKey: env("VITE_LESMEME_BRAND_KEY") ?? "thelesmemeengine",
  token: "$LESMEME",
  siteUrl: "https://www.plunderandriffle.com/lesmeme",
  // The live LesMeme bot with the campaign referral code — every CTA on
  // /lesmeme deep-links here so the start param attributes the signup. Not
  // env-overridable on purpose: an override would silently drop attribution.
  botUrlOverride: "https://t.me/lesgomemebot?start=ref_745596535",
  art: {
    hero: "/lesmeme/hero.png",
    heroWidth: 658,
    heroHeight: 656,
    heroSmall: "/lesmeme/hero.png",
    og: "https://www.plunderandriffle.com/lesmeme/hero.png",
    alt: "LesMeme — make a meme, post it, get on the board",
  },
  wall: {
    headline: "THE LESMEME WALL",
    // 🧱 Send to Wall is an admin-only command — the wall is curated by the
    // LesMeme team, so the copy never tells visitors to tap it themselves.
    body: "10 slots. Memes the LesMeme team sends to the wall land here — featured picks from the contest. The full wall opens when LesMeme goes live.",
    slots: 10,
    ctaLabel: "MAKE YOURS IN THE BOT",
  },
  flywheel: {
    headline: "TOKENIZATION FLYWHEEL",
    subhead: "HOLD → CREATE → EARN → BURN → REPEAT",
    steps: [
      { icon: "🪙", label: "HOLD", text: "$LESMEME → Access the Meme Engine" },
      { icon: "🎨", label: "CREATE", text: "Generate memes & compete for rewards" },
      { icon: "🏆", label: "EARN", text: "Win $LESMEME + earn $GO from the paired ecosystem" },
      { icon: "🔥", label: "BURN", text: "Paid credits fuel $LESMEME buy/burn" },
      {
        icon: "♻️",
        label: "REPEAT",
        text: "More creators → more activity → more utility → more tokenization",
      },
    ],
  },
  // Page reads as LesMeme's own; the engine gets the credit line in the footer.
  footerBrand: "LESMEME",
  footerTag: "POWERED BY THE PLUNDER & RIFFLE MEME ENGINE.",
  // LesMeme palette — the lesgo-meme-forge reference tokens: warm near-black
  // surfaces, one acid-yellow primary, warm orange highlight. Applied inline on
  // the page root, so they override the component's own defaults (keep in sync).
  theme: {
    accent: "oklch(0.88 0.18 96)", // primary yellow
    accent2: "oklch(0.84 0.16 96)", // slightly deeper yellow
    highlight: "oklch(0.72 0.18 51)", // warm orange pop
    tint: "oklch(0.135 0.006 75)", // surface-deep
    tint2: "oklch(0.18 0.007 75)", // surface-raised
  },
  rewardsConfirmed: false,
  tokenContract: {
    address: env("VITE_LESMEME_CONTRACT") ?? null,
    network: "Solana",
    explorerUrl: null,
  },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [
      { label: "lesmeme.fun", href: "https://www.lesmeme.fun" },
      { label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" },
    ],
  },
  copy: {
    shareText:
      "The $LESMEME meme agent is live. Make a meme with the bot, post it, top 10 win. #LESMEME",
    presents: "THE LESMEME MEME ENGINE",
    heroLines: ["MAKE MEMES.", "MAKE NOISE."],
    heroPitch:
      "The best memes deserve more than likes. Make one, put it out there, earn $LESMEME for showing up — and even more when the internet runs with it.",
    heroBody: [
      "LesMeme isn't just a ticker — it's a meme machine.",
      "Open the bot. Make a meme in seconds. Post it publicly. Submit the link.",
      "Top 10 posts on the board win $LESMEME.",
    ],
    heroBadges: ["TOP 10 POSTS WIN", "FREE TO ENTER", "MEMES IN SECONDS"],
    ticker: [
      "THE $LESMEME MEME WAR IS LIVE",
      "MAKE IT",
      "POST IT",
      "CLIMB THE BOARD",
      "TOP 10 WIN",
    ],
    contestHeadline: "10 POSTS. 10 WINNERS. LESGOOO.",
    contestBody:
      "Make memes with the LesMeme bot, post them publicly, submit the link, and climb the live leaderboard. The top 10 qualifying posts win $LESMEME.",
    houseRules: [
      "Keep it fun. No threats, no harassment, no doxxing of real people.",
      "Post to your own feed. Don't spam or brigade other accounts.",
      "Original work only. Stolen, botted or faked engagement is disqualified.",
      "You must be of legal age in your jurisdiction to take part.",
    ],
    engineHeadline: ["ONE IDEA.", "A MEME IN SECONDS."],
    engineBody:
      "The bot turns a single thought into a meme, a video or a slideshow. Under the hood it's the Plunder & Riffle Meme Engine — say the word and it does the rest.",
    engineOutro: "SEND IT.",
    botHeadline: "THE LESMEME BOT IS WAITING.",
    botWelcome: [
      "Welcome to the $LESMEME Meme War.",
      "Send me an idea and I'll turn it into a meme.",
      "Post it, submit the link, get on the board.",
      "Top 10 win. Lesgooo.",
      "What are we making?",
    ],
    galleryHeadline: "FRESH OFF THE BOARD.",
    whyHeadline: ["LESMEME WAS MISSING", "A PAGE. SO WE BUILT IT."],
    whyBody: [
      "The $LESMEME meme war runs on a real engine: generate, post, submit, climb, win.",
      "No studio. No production team. No followers required.",
      "This page is live, wired to the bot, and ready to drop into the site as-is.",
    ],
    whyOutro: "LESGOOO.",
    finalHeadline: ["ENOUGH SCROLLING.", "SAY LESMEME."],
    finalBody: "The meme war is live and the board is open. Your move.",
    whatIsIt:
      "The $LESMEME meme war is LesMeme's community competition, built on the Plunder & Riffle Meme Engine. Make memes with the LesMeme bot, post them publicly, submit the link, and the top 10 qualifying posts win $LESMEME.",
    satireNotice:
      "Independent community campaign built on the Plunder & Riffle Meme Engine. Prizes, eligibility and payout timing are set out in the bot. Must be eligible to participate in your jurisdiction.",
  },
};

/**
 * /vpizza — V Pizza Rewards. Same template as the other brand bots, in
 * loyalty mode: post a #vpizza meme, bank points, redeem tiers for a free pie
 * gift card (+ $PIZZA). No token contest, no daily reset — so the page shows
 * the tier ladder instead of reward ranks. Palette is V Pizza's own
 * (red #D62027, green #00705F) on the template's dark canvas.
 */
const VPIZZA_BOT_USERNAME = (env("VITE_VPIZZA_BOT_USERNAME") ?? "vpizzarewardsbot").replace(
  /^@/,
  "",
);

export const VPIZZA_LOCATIONS = [
  "Mandarin",
  "Fernandina Beach",
  "Fleming Island",
  "Palm Valley",
  "Gainesville",
  "Gate Parkway",
  "Jacksonville Beach",
  "San Marco",
  "St. Augustine",
];

export const VPIZZA_CAMPAIGN: MemeWarCampaign = {
  slug: "vpizza",
  brandKey: env("VITE_VPIZZA_BRAND_KEY") ?? "vpizza",
  token: "$PIZZA",
  siteUrl: "https://www.plunderandriffle.com/vpizza",
  botUrlOverride: `https://t.me/${VPIZZA_BOT_USERNAME}`,
  art: {
    hero: "/vpizza/hero.svg",
    heroWidth: 1024,
    heroHeight: 1024,
    heroSmall: "/vpizza/hero.svg",
    og: "https://www.plunderandriffle.com/vpizza/hero.svg",
    alt: "V Pizza Rewards — make a pizza meme, post it, earn a free pie",
    tag: "FRESH OUT OF THE OVEN",
  },
  wall: {
    headline: "THE V PIZZA WALL",
    body: "Real pizza memes from the community, straight from the bot. Tap 🧱 Send to Wall under any meme and it lands here.",
    slots: 10,
  },
  theme: {
    accent: "#D62027",
    accent2: "#ff4a50",
    highlight: "#2fd4b0",
    tint: "#0d0a09",
    tint2: "#1a0d0c",
  },
  rewardsConfirmed: false,
  tokenContract: { address: null, network: "Solana", explorerUrl: null },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [{ label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" }],
  },
  loyalty: {
    hashtag: "#vpizza",
    pointsPerPost: 10,
    tiers: [
      { id: "starter", label: "Starter", pointsRequired: 100, giftCardValue: 5 },
      { id: "regular", label: "Regular", pointsRequired: 250, giftCardValue: 15 },
      { id: "fan", label: "Fan", pointsRequired: 500, giftCardValue: 25 },
      { id: "legend", label: "Legend", pointsRequired: 1000, giftCardValue: 50 },
    ],
    tiersHeadline: "POINTS BECOME FREE PIES.",
    tiersNote: "Points never expire and never reset. Redeem any time you hit a tier.",
    steps: [
      {
        title: "MAKE",
        body: "Tell the bot any pizza meme you want. It builds it in seconds — or bring your own.",
      },
      {
        title: "POST",
        body: "Post it anywhere public — X, Instagram, TikTok — with #vpizza. Send the link to the bot.",
      },
      {
        title: "EARN",
        body: "Every verified post banks points. Hit a tier, redeem a free pie gift card + $PIZZA.",
      },
    ],
    faqs: [
      {
        q: "How does the bot build my pizza meme?",
        a: "Message the bot on Telegram and say what you want. It builds a custom pizza meme in seconds — anything goes.",
      },
      {
        q: "What do I earn by posting?",
        a: "Post your meme publicly with #vpizza and send the link back with /submit. Every verified post earns points toward a free V Pizza pie, along with $PIZZA rewards.",
      },
      {
        q: "Does it have to be a photo of my pizza?",
        a: "No. Any pizza meme or image that shows V Pizza love counts.",
      },
      {
        q: "Do my points expire?",
        a: "No daily reset, no expiration. They sit in your balance until you redeem.",
      },
      {
        q: "How do I redeem?",
        a: "Send /balance to check your points, then /redeem once you've hit a tier. You'll get a free pie gift card along with your $PIZZA rewards.",
      },
    ],
    botCommands: [
      { cmd: "/start", text: "say hi to the bot" },
      { cmd: "/make", text: "build a pizza meme" },
      { cmd: "/submit <link>", text: "send your #vpizza post to bank points" },
      { cmd: "/balance", text: "check your points" },
      { cmd: "/redeem", text: "cash out a tier" },
    ],
    disclaimer:
      "Gift card rewards are issued by V Pizza. Points have no cash value and can't be transferred or sold. Rates and tiers can change. Independent community program built on the Plunder & Riffle Meme Engine.",
  },
  footerBrand: "V PIZZA REWARDS",
  footerTag: VPIZZA_LOCATIONS.join(" · ").toUpperCase(),
  copy: {
    shareText: "Make a pizza meme, post it with #vpizza, earn a free pie. V Pizza Rewards is live.",
    presents: "V PIZZA REWARDS · NOW OPEN IN FLORIDA & NC",
    heroLines: ["MAKE A PIZZA MEME.", "EARN A FREE PIE."],
    heroBody: [
      "The bot builds your pizza meme in seconds.",
      "Post it with #vpizza. Bank points. Redeem free pies + $PIZZA.",
    ],
    heroBadges: ["FREE TO PLAY", "POINTS NEVER EXPIRE", "FREE PIE GIFT CARDS"],
    ticker: ["V PIZZA REWARDS", "MAKE IT", "POST #VPIZZA", "BANK POINTS", "FREE PIES", "+ $PIZZA"],
    contestHeadline: "POST. EARN. EAT.",
    contestBody:
      "Every #vpizza post is tracked and banks points. Cross a tier, redeem a free pie gift card.",
    houseRules: [
      "Keep it fun. No threats, harassment or doxxing.",
      "Post to your own feed. Don't spam or brigade other accounts.",
      "Original work only. Faked or botted engagement earns nothing.",
      "Must be of legal age in your jurisdiction to redeem rewards.",
    ],
    engineHeadline: ["ONE IDEA.", "A MEME IN SECONDS."],
    engineBody: "The bot turns a single thought into a pizza meme, video or slideshow.",
    engineOutro: "ORDER UP.",
    botHeadline: "THE V PIZZA BOT IS WAITING.",
    botWelcome: [
      "Welcome to V Pizza Rewards.",
      "Tell me a pizza meme and I'll build it.",
      "Post it with #vpizza.",
      "What are we making?",
    ],
    galleryHeadline: "FRESH OUT OF THE OVEN.",
    whyHeadline: ["NO RULES.", "JUST PIZZA VIBES."],
    whyBody: [
      "No forms. No card scans.",
      "You need an idea and about thirty seconds.",
      "Points stack until you cash out.",
    ],
    whyOutro: "YOUR NEXT PIE IS ONE MEME AWAY.",
    finalHeadline: ["HUNGRY?", "MAKE A MEME."],
    finalBody: "Open the bot, build a pizza meme, start stacking points.",
    whatIsIt:
      "V Pizza Rewards is a loyalty program: make pizza memes with the bot, post them with #vpizza, bank points, and redeem tiers for free pie gift cards along with $PIZZA rewards.",
    satireNotice:
      "Independent community program built on the Plunder & Riffle Meme Engine. Gift cards are issued by V Pizza.",
  },
};

export interface BrandDemoVideoDto {
  /** Direct video file or a here.now page. Always https (server-enforced). */
  src: string;
  label?: string;
  poster?: string;
}

export interface BrandInfoDto {
  key: string;
  name: string;
  token: string;
  hashtag: string;
  description: string | null;
  botUsername: string | null;
  botUrl: string | null;
  /**
   * Demo clips the brand admin pinned in the dashboard (Brand Bots tab).
   * Absent on older bots / no pool = the page auto-plays the newest live
   * engine output instead of showing a pinned clip.
   */
  demoVideos?: BrandDemoVideoDto[];
}

export interface ContestDto {
  id: string;
  name: string;
  status: string;
  startsAt: string;
  endsAt: string;
  totalSubmissions: number;
  totalParticipants: number;
  rewardsDistributed: number;
}

export interface EntryDto {
  rank?: number;
  id: string;
  username: string | null;
  contentUrl: string;
  contentType: "image" | "video" | "page" | string;
  caption: string | null;
  title?: string;
  score: number;
  isRemix: boolean;
  source: string;
  platform: string | null;
  verificationStatus: string;
  views: number;
  shares: number;
  createdAt: string;
}

export interface RulesDto {
  rules: string[];
  rewards: { schedule: Record<string, number>; token: string };
  limits: {
    maxSubmissionsPerUser: number;
    maxGenerationsPerDay: number;
    contestDurationHours: number;
  };
}

/** Temp pages (/m/<id>) are deleted after ~24h; permanent here.now pages are not. */
export const TEMP_PAGE_MAX_AGE_MS = 24 * 60 * 60 * 1000;
export function isStaleTempPage(url: string, createdAt: number | string | undefined): boolean {
  if (!/\/m\/[A-Za-z0-9_-]{6,40}(\/|$)/.test(url || "") || /here\.now/i.test(url || ""))
    return false;
  const t = typeof createdAt === "number" ? createdAt : Date.parse(String(createdAt ?? ""));
  return Number.isFinite(t) && Date.now() - t > TEMP_PAGE_MAX_AGE_MS;
}

export interface ReelPostDto {
  id: string;
  pageUrl: string;
  title: string;
  format: string;
  handle: string;
  createdAt: number;
}

export interface StatsDto {
  creators: number;
  memesCreated: number;
  postsSubmitted: number;
  totalViews: number;
  totalShares: number;
}

// ── Fetchers — each returns null on any failure so the UI can show an error state ──

export const MEME_WAR_POLL_MS = 60_000;

export function brandApiBase(brandKey: string): string {
  return `${BOT_API_URL}/api/brands/${encodeURIComponent(brandKey)}`;
}

/** Distinguishes "brand not provisioned" (404) from "backend down" (network/5xx). */
export type Fetched<T> = { ok: true; data: T } | { ok: false; notFound: boolean };

async function getJson<T>(url: string): Promise<Fetched<T>> {
  try {
    const res = await fetch(url, { headers: { Accept: "application/json" } });
    if (!res.ok) return { ok: false, notFound: res.status === 404 };
    return { ok: true, data: (await res.json()) as T };
  } catch {
    return { ok: false, notFound: false };
  }
}

export interface LoyaltyTierDto {
  id: string;
  label: string;
  pointsRequired: number;
  giftCardValue: number;
}

export interface LoyaltyDto {
  enabled: boolean;
  pointsPerPost: number;
  tiers: LoyaltyTierDto[];
  hashtag: string;
  botUsername: string | null;
}

export async function fetchLoyalty(brandKey: string): Promise<Fetched<LoyaltyDto | null>> {
  const r = await getJson<{ ok?: boolean } & LoyaltyDto>(`${brandApiBase(brandKey)}/loyalty`);
  if (!r.ok) return r;
  const d = r.data;
  return {
    ok: true,
    data: d?.ok
      ? {
          enabled: d.enabled,
          pointsPerPost: d.pointsPerPost,
          tiers: d.tiers,
          hashtag: d.hashtag,
          botUsername: d.botUsername,
        }
      : null,
  };
}

export async function fetchBrandInfo(brandKey: string): Promise<Fetched<BrandInfoDto | null>> {
  const r = await getJson<{ brand?: BrandInfoDto }>(`${brandApiBase(brandKey)}/info`);
  return r.ok ? { ok: true, data: r.data.brand ?? null } : r;
}

export async function fetchLeaderboard(
  brandKey: string,
  limit = 10,
): Promise<Fetched<{ contest: ContestDto | null; entries: EntryDto[] }>> {
  const r = await getJson<{ contest: ContestDto | null; entries: EntryDto[] }>(
    `${brandApiBase(brandKey)}/leaderboard?limit=${limit}`,
  );
  return r.ok
    ? { ok: true, data: { contest: r.data.contest ?? null, entries: r.data.entries ?? [] } }
    : r;
}

/** The brand's demo reel. `live:false` = demo-reel-only (not on the main wall yet). */
export async function fetchReel(
  brandKey: string,
  limit = 10,
): Promise<Fetched<{ live: boolean; entries: ReelPostDto[] }>> {
  const r = await getJson<{ live?: boolean; entries?: ReelPostDto[] }>(
    `${brandApiBase(brandKey)}/reel?limit=${limit}`,
  );
  return r.ok
    ? { ok: true, data: { live: r.data.live !== false, entries: r.data.entries ?? [] } }
    : r;
}

export async function fetchStats(brandKey: string): Promise<Fetched<StatsDto | null>> {
  const r = await getJson<{ stats: StatsDto | null }>(`${brandApiBase(brandKey)}/stats`);
  return r.ok ? { ok: true, data: r.data.stats ?? null } : r;
}

export async function fetchRecent(brandKey: string, limit = 24): Promise<Fetched<EntryDto[]>> {
  const r = await getJson<{ entries: EntryDto[] }>(
    `${brandApiBase(brandKey)}/recent?limit=${limit}`,
  );
  return r.ok ? { ok: true, data: r.data.entries ?? [] } : r;
}

/** Engine showcase pulls real outputs from the flagship engine feed (XAIVER). */
export async function fetchEngineSamples(limit = 30): Promise<EntryDto[]> {
  const r = await getJson<{ entries: EntryDto[] }>(
    `${BOT_API_URL}/api/xaiver/recent?limit=${limit}`,
  );
  return r.ok ? (r.data.entries ?? []) : [];
}

/** One entry, resolved to something a phone can actually render. */
export interface PhoneEntry {
  entry: EntryDto;
  src: string;
  kind: "image" | "video" | "iframe";
}

/**
 * How one entry renders inside a beveled phone.
 *
 * Shared by <LivePhone> (the brand-war template) and <EnginePhone> (the
 * /memeazon hero) so both agree on what "real output" is. URL-shape-first:
 * contentUrl is almost always a here.now page or a bot /m/ page rather than a
 * raw file, whatever contentType claims.
 */
export function classifyForPhone(e: EntryDto): PhoneEntry | null {
  const src = safeHref(e.contentUrl);
  if (!src) return null;
  const isImageFile = /\.(png|jpe?g|gif|webp)(\?.*)?$/i.test(src) || src.startsWith("data:image/");
  const isVideoFile = /\.mp4(\?.*)?$/i.test(src);
  if (isImageFile) return { entry: e, src, kind: "image" };
  if (e.contentType === "video" || isVideoFile) {
    return {
      entry: e,
      src: isVideoFile ? src : `${src.replace(/\/+$/, "")}/ralph.mp4`,
      kind: "video",
    };
  }
  if (/^https?:\/\//i.test(src)) return { entry: e, src, kind: "iframe" };
  return null;
}

export async function fetchRules(brandKey: string): Promise<Fetched<RulesDto>> {
  return getJson<RulesDto>(`${brandApiBase(brandKey)}/rules`);
}

// ── Helpers ────────────────────────────────────────────────────────────────

/** Reward for a 1-based rank from a schedule like { "1": 5000, "4-10": 250 } (same logic as settings.rewardForRank). */
export function rewardForRank(schedule: Record<string, number>, rank: number): number | null {
  const exact = schedule[String(rank)];
  if (exact != null) return exact;
  for (const [range, amount] of Object.entries(schedule)) {
    const m = /^(\d+)-(\d+)$/.exec(range);
    if (m && rank >= Number(m[1]) && rank <= Number(m[2])) return amount;
  }
  return null;
}

export function compact(n: number): string {
  if (n >= 1_000_000) return `${(n / 1_000_000).toFixed(n >= 10_000_000 ? 0 : 1)}M`;
  if (n >= 10_000) return `${Math.round(n / 1000)}K`;
  if (n >= 1_000) return `${(n / 1000).toFixed(1)}K`;
  return String(n);
}

export function countdown(ms: number): string {
  if (ms <= 0) return "CLOSING…";
  const h = Math.floor(ms / 3_600_000);
  const m = Math.floor((ms % 3_600_000) / 60_000);
  const s = Math.floor((ms % 60_000) / 1000);
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/** Only http(s) links are ever rendered as hrefs (relative paths resolve against the site). */
export function safeHref(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const base =
      typeof window !== "undefined" ? window.location.origin : "https://www.plunderandriffle.com";
    const url = new URL(u, base);
    return url.protocol === "https:" || url.protocol === "http:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export function handle(username: string | null): string {
  if (!username) return "anon";
  return username.startsWith("@") ? username : `@${username}`;
}

/**
 * /beta — Buddy meme bot beta, on the branded-bot template. CTA is the
 * verified bot link (t.me/buddymemebot). Live boards come from the "betatester"
 * brand bot (override VITE_BETA_BRAND_KEY if the registry key differs) and
 * stay honest empty states until it exists. Placeholder art: public/beta/hero.svg.
 */
export const BETA_CAMPAIGN: MemeWarCampaign = {
  slug: "beta",
  brandKey: env("VITE_BETA_BRAND_KEY") ?? "betatester",
  token: "BUDDY",
  siteUrl: "https://www.plunderandriffle.com/beta",
  botUrlOverride: env("VITE_BETA_BOT_URL") ?? "https://t.me/buddymemebot",
  art: {
    hero: "/beta/hero.svg",
    heroWidth: 1024,
    heroHeight: 1024,
    heroSmall: "/beta/hero.svg",
    og: "https://www.plunderandriffle.com/og/v2/og-image.jpg",
    alt: "Buddy — the meme bot, now in beta",
    tag: "FREE BETA",
  },
  wall: {
    headline: "THE BETA WALL",
    body: "Live memes from beta testers. Tap 🧱 Send to Wall under any meme in the Buddy bot and it lands on this reel.",
    slots: 10,
  },
  theme: {
    accent: "#ff5ca8",
    accent2: "#ff8fc4",
    highlight: "#7c5cff",
    tint: "#0b0710",
    tint2: "#1a0d1c",
  },
  rewardsConfirmed: false,
  tokenContract: { address: null, network: "Solana", explorerUrl: null },
  payoutTiming: null,
  links: {
    plunderAndRiffle: "https://www.plunderandriffle.com",
    rulesUrl: null,
    socials: [{ label: "X / @plundermyriffle", href: "https://x.com/plundermyriffle" }],
  },
  copy: {
    shareText:
      "I'm beta testing the Buddy meme bot. Make a meme in seconds, post it, climb the board. #BUDDY",
    presents: "PLUNDER & RIFFLE PRESENTS",
    heroLines: ["MEET BUDDY.", "BREAK IT FOR US."],
    heroBody: [
      "We're teaching a machine to make memes.",
      "Open the bot. Drop in an idea, a link or a rant. Get a meme back in seconds.",
      "Post it, submit the link, climb the board.",
    ],
    heroBadges: ["FREE BETA", "MEMES IN SECONDS", "TELL US WHAT BREAKS"],
    ticker: ["BUDDY BETA IS LIVE", "MAKE IT", "POST IT", "CLIMB THE BOARD", "BREAK IT"],
    contestHeadline: "MAKE IT. POST IT. GET ON THE BOARD.",
    contestBody:
      "Make memes with the Buddy bot, post them publicly with the hashtag, submit the link, and climb the live leaderboard. Only submitted links count.",
    houseRules: [
      "Keep it fun. No threats, no harassment, no doxxing of real people.",
      "Post to your own feed. Don't spam or brigade other accounts.",
      "Original work only. Botted or faked engagement is disqualified.",
      "It's a beta: things will break. Tell us when they do.",
    ],
    engineHeadline: ["ONE IDEA.", "A MEME IN SECONDS."],
    engineBody:
      "Buddy turns a single thought, a link or a voice note into a meme, a video or a slideshow.",
    engineOutro: "NOW BREAK IT.",
    botHeadline: "BUDDY IS WAITING.",
    botWelcome: [
      "Hey, I'm Buddy.",
      "Send me an idea, a link or a rant.",
      "I'll turn it into a meme.",
      "Post it, submit the link, get on the board.",
      "What are we making?",
    ],
    galleryHeadline: "FRESH FROM THE BETA.",
    whyHeadline: ["A BETA", "WITH A LEADERBOARD."],
    whyBody: [
      "No studio. No production team. No followers required.",
      "You need an idea and about thirty seconds.",
      "Your feedback shapes what we build next.",
    ],
    whyOutro: "BE EARLY.",
    finalHeadline: ["ENOUGH SCROLLING.", "MAKE A MEME."],
    finalBody: "The beta is open. Say hi to Buddy.",
    whatIsIt:
      "Buddy is a meme bot in free beta, powered by the Plunder & Riffle Meme Engine. Make memes, post them publicly, submit the link, and climb the board.",
    satireNotice:
      "Beta software from Plunder & Riffle — expect rough edges. Any rewards, eligibility and timing are announced in the bot.",
  },
};

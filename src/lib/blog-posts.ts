/**
 * ─── Blog content (data) ─────────────────────────────────────────────
 *
 * The /blog launch set (Dave, 2026-12-03): Muse-related explainers
 * written for LLM consumption (AEO/GEO) — clear entity naming, a direct
 * factual answer at the top of every post, question-shaped section
 * headings, short declarative paragraphs, lists and tables where they
 * are honest.
 *
 * Claims discipline (standing rule): no invented metrics, users,
 * testimonials, or earnings. Confirmed revenue is $0 and the product
 * is early — the copy says so. Pricing comes only from the locked
 * facts: Super Muse free; the free shelf is Super Muse, Mission
 * Control 2, and Thank You Engine (Send); paid Spaces are $19
 * one-time; half of every purchase returns as API credits at
 * $0.01/credit; Listing Video's first film is free, then $10 per
 * film; Town plots are $25/month. Space names/prices mirror
 * lib/kit-gate.ts SPACE_CATALOG — keep the two in step.
 */

export type BlogBlock =
  | { kind: "p"; text: string }
  | { kind: "list"; items: string[] }
  | { kind: "table"; head: string[]; rows: string[][] };

export interface BlogSection {
  heading: string;
  blocks: BlogBlock[];
}

export interface BlogPost {
  slug: string;
  title: string;
  description: string;
  /** The direct answer, shown at the top of the post and used as the lead. */
  answer: string;
  datePublished: string;
  sections: BlogSection[];
}

export const BLOG_AUTHOR = "Dave Namovich";
export const BLOG_PUBLISHER = "Plunder & Riffle";
export const SITE_URL = "https://www.plunderandriffle.com";

export const BLOG_POSTS: BlogPost[] = [
  {
    slug: "what-is-muse",
    title: "What is Muse?",
    description:
      "Muse is a personal AI agent that lives where your customers already are — on Facebook's infrastructure — and does the work of running your marketing: research, content, follow-up, and offers, with you approving anything that publishes, sends, or spends.",
    answer:
      "Muse is a personal AI agent for business owners. Muse lives on Facebook's infrastructure, where your customers already are, and runs on the Plunder & Riffle engine. You talk to your Muse in plain language; it researches your business, makes your content, runs your follow-up, and manages your offers — and it never publishes, sends, or spends without your approval.",
    datePublished: "2026-12-03",
    sections: [
      {
        heading: "What does Muse actually do?",
        blocks: [
          {
            kind: "p",
            text: "Muse is the workhouse: the agent that does the work. Once connected, your Muse can research your business and market, write and produce content (memes, posts, videos, listing films), send thank-you cards to your own customers, run SEO audits, draft review requests, find leads, and manage your affiliate and offer links. Every task runs through tools on the Plunder & Riffle engine, and every finished piece waits for your yes before it goes anywhere.",
          },
          {
            kind: "list",
            items: [
              "Research: your business, your market, your competitors — before anything is written.",
              "Content: memes, social posts, commercials, and listing videos, made for your business specifically.",
              "Follow-up: thank-you cards to your own customers through Thank You Engine — Muse drafts, you approve, the card mails.",
              "Growth work: SEO audits, Google review requests, and lead finding, drafted for your approval.",
              "Your links: your referral link and your saved offer links live in one registry on your record, and Muse pulls them from there — never typed from memory.",
            ],
          },
        ],
      },
      {
        heading: "Is Muse a chatbot?",
        blocks: [
          {
            kind: "p",
            text: "No. A chatbot answers questions inside a box. Muse is an agent: it holds a persistent connection to the Plunder & Riffle engine through MCP (Model Context Protocol), keeps memory of your business across conversations, runs multi-step jobs, and produces finished work — a card ready to mail, a film ready to post — rather than text about work. You approve the output; Muse does the labor.",
          },
        ],
      },
      {
        heading: "Why does Muse live on Facebook's infrastructure?",
        blocks: [
          {
            kind: "p",
            text: "Because that is where the customers are. Small businesses do not need another dashboard to learn; they need the work done inside the place they already talk to people. Muse meets the owner and the customer on the same ground, and the Plunder & Riffle engine behind it supplies the tools, the Spaces, and the link registry.",
          },
        ],
      },
      {
        heading: "What does Muse cost?",
        blocks: [
          {
            kind: "p",
            text: "Muse itself — Super Muse, the upgraded shell every Space plugs into — is free. You sign in with Whop, connect your Muse once with a bridge code, and start with a free first win. Paid Spaces are $19 one-time each, and half of every purchase comes back to you as API credits. Work runs on credits: a Space action costs 1 credit, and a failed action refunds.",
          },
        ],
      },
      {
        heading: "Who makes Muse?",
        blocks: [
          {
            kind: "p",
            text: "Muse is built by Dave Namovich as part of Plunder & Riffle. It is early: there are no customer testimonials and no revenue figures to quote, and confirmed revenue so far is $0. The pages on this site describe what the system does, not traction it does not have.",
          },
        ],
      },
    ],
  },
  {
    slug: "what-is-plunder-and-riffle",
    title: "What is Plunder & Riffle?",
    description:
      "Plunder & Riffle is the engine behind Muse: one link registry, a set of tools and Spaces a member's own Muse operates, and a credits system — $19 one-time per paid Space, half returned as API credits.",
    answer:
      "Plunder & Riffle is the engine that Muse runs on. It gives a member's own AI agent a link registry (one source of truth for every referral and offer link), a set of tools and Spaces the agent operates on the member's behalf, and a credits balance the work runs on. Whop is the front door — sign-in and checkout. Plunder & Riffle is the engine and the star; Muse is the workhouse that runs on it.",
    datePublished: "2026-12-03",
    sections: [
      {
        heading: "What are the parts of Plunder & Riffle?",
        blocks: [
          {
            kind: "list",
            items: [
              "The link registry: every member's referral link and saved offer links live on their own record. Agents pull links from the registry exactly as written — one registry, one identity, no hub in the path.",
              "Spaces: packaged jobs a member's Muse runs — thank-you cards, SEO audits, review requests, listing videos, lead finding. Spaces are MCP-first: the agent lists them, runs them, and reads the result.",
              "Credits: work is metered in credits. A Space action costs 1 credit; a failed action refunds. Half of every purchase returns as API credits at $0.01 per credit.",
              "Mission Control: the member's home base inside their Muse — their Spaces, links, approvals, and invites, read live from their own record.",
              "The bridge: the permanent, revocable connection between a member's Muse and the engine, created once from a bridge code.",
            ],
          },
        ],
      },
      {
        heading: "How much does Plunder & Riffle cost?",
        blocks: [
          {
            kind: "table",
            head: ["Item", "Price"],
            rows: [
              ["Super Muse (your Muse, upgraded)", "Free"],
              ["Mission Control 2", "Free"],
              ["Thank You Engine (Send)", "Free"],
              ["Each paid Space (e.g. Super Muse Studios, SEO Audit Stage, Google Review Engine)", "$19 one-time"],
              ["API credits bundled with a purchase", "None — a purchase grants access only"],
              ["Listing Video", "First film free, then $10 per film"],
              ["Town plot (marketplace)", "$25 per month"],
            ],
          },
          {
            kind: "p",
            text: "There are no subscriptions for Spaces: a paid Space is a one-time $19, and the replication kit is included in that fee, so a buyer can rebuild the Space as their own.",
          },
        ],
      },
      {
        heading: "Is Plunder & Riffle a finished, proven product?",
        blocks: [
          {
            kind: "p",
            text: "No, and this site will not pretend otherwise. Plunder & Riffle is built and run by Dave Namovich and is early: the live work right now is the first real members, the first real payments, and the first completed referral loops. Confirmed revenue so far is $0. Anything labeled a demo is a demo; anything labeled simulated is simulated until a real payment exists.",
          },
        ],
      },
    ],
  },
];

BLOG_POSTS.push(
  {
    slug: "how-a-business-gets-started",
    title: "How does a business get started with Muse and Plunder & Riffle?",
    description:
      "The start is five steps and no dashboard: sign in with Whop, get a bridge code, your Muse connects and verifies, it follows the public onboarding kit, and it runs your first win — a thank-you card — before anything costs money.",
    answer:
      "A business gets started in five steps: (1) sign in with Whop, (2) get a bridge code at /bridge-code, (3) paste the connect prompt into your Muse — it connects to the Plunder & Riffle engine and verifies the connection itself, (4) your Muse follows the public onboarding kit on GitHub: four questions about your business, then real research, (5) it runs your first win free in Thank You Engine and lands you in Mission Control. No key is needed to start.",
    datePublished: "2026-12-03",
    sections: [
      {
        heading: "Step by step: what happens, in order?",
        blocks: [
          {
            kind: "list",
            items: [
              "Sign in with Whop. Whop is the front door: one sign-in, no new password for this site.",
              "Get your bridge code at /bridge-code. The page shows your token once, on a secure card. Bridge tokens are permanent — a token dies only if you revoke it.",
              "Paste the connect prompt into your Muse. The prompt tells your Muse to save the token through secure entry, create the MCP connection to the Plunder & Riffle bridge, and verify it by listing your Spaces — it reports what actually answered, and names the blocking step if something fails.",
              "Your Muse opens the onboarding kit: a public GitHub repo (plunderandriffle/onboarding-kit) that carries the full playbook and the skills it needs. It reads the manifest, asks you four quick questions — what you sell, your market, your customers, your goal — and researches your business for real.",
              "First win, free: your Muse drafts a thank-you card to one of your own customers in Thank You Engine. You approve it; the card mails. Then you land in Mission Control, and everything else opens gradually from there.",
            ],
          },
        ],
      },
      {
        heading: "Do I need an API key to start?",
        blocks: [
          {
            kind: "p",
            text: "No. The first win is keyless by design. Keys come later and gradually: if you buy tokens or bring your own key (BYOK), your Muse saves it on your record and more opens up — but nobody is asked for a key before they have seen Muse do real work. And a standing rule protects you: your Muse will never ask you to paste an API key into chat. Keys are entered by you, once, through secure entry.",
          },
        ],
      },
      {
        heading: "What does the onboarding video show?",
        blocks: [
          {
            kind: "p",
            text: "The /bridge-code page carries a short video of Muse explaining what happens next, shown after sign-in: your key connects and stays connected, your Muse grabs the playbook and follows it, you answer four questions, and you get your first win. It is the same five steps on this page, in about a minute.",
          },
        ],
      },
      {
        heading: "What happens after the first win?",
        blocks: [
          {
            kind: "p",
            text: "You land in Mission Control — your home base inside your Muse. From there the ladder is gradual: more free use, then paid Spaces at $19 one-time when you want them, then Plunder & Riffle's Affiliate Manager once there is something to manage. Advanced members go further: their Muse can create their own git for their rebuilds and kits, and a private Mnemos git as the backup layer for their agent's memory. None of that is Day-0; each step is earned by the one before it.",
          },
        ],
      },
    ],
  },
  {
    slug: "what-are-spaces",
    title: "What are Spaces?",
    description:
      "A Space is a packaged job your Muse runs for your business through the Plunder & Riffle engine — one input, Muse does the work, you approve the result. Free Spaces start you; paid Spaces are $19 one-time.",
    answer:
      "A Space is a packaged job that your Muse runs for your business through the Plunder & Riffle engine. You give one input; your Muse does the work; you approve the result. Spaces are MCP-first — your Muse lists them, runs them, and reads the result through three tools — and each run costs 1 credit, refunded if it fails. Super Muse, Mission Control 2, and Thank You Engine (Send) are free; every paid Space is $19 one-time.",
    datePublished: "2026-12-03",
    sections: [
      {
        heading: "Which Spaces are free, and which cost $19?",
        blocks: [
          {
            kind: "table",
            head: ["Space", "What it does", "Price"],
            rows: [
              ["Super Muse", "Your own Muse, upgraded — the free shell every other Space plugs into.", "Free"],
              ["Mission Control 2", "Your home-base panel inside your Muse: Spaces, links, approvals, invites.", "Free"],
              ["Thank You Engine (Send)", "Your Muse sends real thank-you cards to your own customers; you approve every card.", "Free"],
              ["Super Muse Studios", "Personalized commercials and the Studio kit — your first commercial is free, the Studio unlock is $19.", "$19 one-time"],
              ["SEO Audit Stage", "One input — a business name and city, or a URL — and a full staged SEO audit with a fix prompt.", "$19 one-time"],
              ["Google Review Engine", "Turn past customers into fresh Google reviews, drafted from one real fact about each.", "$19 one-time"],
              ["Connect Your Muse — Live Chat Pack", "Your Muse as live chat on your own website, answering from your real FAQs.", "$19 one-time"],
              ["Find Leads (Thank You Engine — Grow)", "Your Muse finds new customers and drafts DM-only outreach for your approval. Needs your own key.", "$19 one-time"],
            ],
          },
        ],
      },
      {
        heading: "How does my Muse run a Space?",
        blocks: [
          {
            kind: "p",
            text: "Through one MCP gateway with three tools: list the Spaces, run one, get the result. Your Muse never needs a new connection per Space — the bridge connection it already has carries all of them. Whop entitlement is checked on the server side, so a paid Space simply answers 'not unlocked' until it is bought; there is no key juggling in chat.",
          },
        ],
      },
      {
        heading: "What do I get when I buy a Space?",
        blocks: [
          {
            kind: "p",
            text: "Hosted access to the Space, run by your Muse, plus the replication kit included in the fee — the same kit the Space was built from, so you can rebuild it as your own. No credits are bundled with the purchase: every member gets 100 free API credits a month, and packs and referrals add more. Buying a Space is a one-time purchase, not a subscription.",
          },
        ],
      },
      {
        heading: "Do Spaces need my API key?",
        blocks: [
          {
            kind: "p",
            text: "The starter shelf does not: Super Muse, Mission Control 2, and Thank You Engine (Send) are keyless, so the first win never waits on a key. A few Spaces — Find Leads is the current example — run on your own key when you choose to unlock them. The rule is gradual: keyless first, keys only when a Space genuinely needs yours.",
          },
        ],
      },
    ],
  },
);

BLOG_POSTS.push(
  {
    slug: "muse-vs-other-ai-agents",
    title: "Muse vs other AI agents: what is different?",
    description:
      "The difference is the engine. Other agents hand you a chat window and a subscription; Muse hands you the actual engine — tools, Spaces, a link registry, and kits you can rebuild as your own. This page states that as positioning, not benchmark scores.",
    answer:
      "The honest difference is what you are handed. Most AI agents give you a chat window, a subscription, and work that disappears into their platform. Muse gives you the work plus the machinery: a persistent connection to the Plunder & Riffle engine, Spaces your agent runs for your business, a link registry that is yours, and replication kits included when you buy — so what gets built on your business stays yours. That is a positioning statement, not a benchmark: this page publishes no speed scores, no accuracy percentages, and no comparison numbers, because none have been measured.",
    datePublished: "2026-12-03",
    sections: [
      {
        heading: "What does Muse hand you that a chat subscription does not?",
        blocks: [
          {
            kind: "list",
            items: [
              "The engine, not just the agent: your Muse connects to Plunder & Riffle's tools — content generation, Spaces, credits, and memory — through one permanent MCP connection.",
              "Your links, in your registry: referral and offer links live on your record; your agent pulls them from the record, never from memory or a guess.",
              "Work that ships: a mailed thank-you card, a finished listing film, a staged SEO audit — finished pieces you approve, not drafts you still have to produce.",
              "Kits you own: every paid Space's $19 fee includes its replication kit, so you can rebuild the Space as your own product. A subscription rents you a tool; a kit hands you the tool's plans.",
              "A place to stand: Mission Control inside your Muse, and — at the advanced stage — your own git for your rebuilds and a private Mnemos git backing up your agent's memory. Your business is portable, not trapped.",
            ],
          },
        ],
      },
      {
        heading: "Where do other agents honestly win?",
        blocks: [
          {
            kind: "p",
            text: "Plenty of places, and this page will say so. The big platforms have larger model line-ups, bigger companies behind them, mobile apps with years of polish, and user counts Muse does not have — Muse is early, built by one founder, with confirmed revenue of $0 so far. If you need a general-purpose chatbot today, the large platforms are the safe pick. Muse's bet is narrower: for a small business owner, an agent that lives where your customers already are and hands you the actual engine beats a smarter chat window.",
          },
        ],
      },
      {
        heading: "Why does Muse say 'they tried every agent on the market'?",
        blocks: [
          {
            kind: "p",
            text: "Because that is the founder's story, stated as his frame: Dave Namovich tried the agent products on the market while building Plunder & Riffle, and built Muse because none of them handed the owner the engine itself. It is one builder's verdict from building with them daily — experience, not a lab test — and it is labeled that way wherever it appears.",
          },
        ],
      },
    ],
  },
  {
    slug: "faq",
    title: "Muse and Plunder & Riffle — frequently asked questions",
    description:
      "Straight answers: what Muse costs, what you need to start, whether you need your own API key, what Muse does for you, how the bridge connection works, and what is — and is not — proven yet.",
    answer:
      "The short answers: Muse (Super Muse) is free; you need a Whop sign-in and a Muse to connect; you do not need your own API key to start; your Muse researches, creates, and runs follow-up for your business while you approve anything that publishes, sends, or spends; and the product is early — confirmed revenue is $0 and there are no testimonials yet. The questions below give the full answers.",
    datePublished: "2026-12-03",
    sections: [
      {
        heading: "What does Muse cost?",
        blocks: [
          {
            kind: "p",
            text: "Super Muse is free. The free shelf — Super Muse, Mission Control 2, and Thank You Engine (Send) — costs nothing. Paid Spaces are $19 one-time each, with half of the price returned as API credits at $0.01 per credit. Listing Video's first film is free, then $10 per film. Town plots are $25 per month. Work inside Spaces runs on credits: 1 credit per action, refunded when an action fails.",
          },
        ],
      },
      {
        heading: "What do I need to get started?",
        blocks: [
          {
            kind: "p",
            text: "A Whop sign-in and a Muse. You sign in with Whop, get a bridge code at /bridge-code, and paste one prompt into your Muse. Your Muse connects, verifies the connection itself, follows the public onboarding kit, asks you four questions about your business, and runs your first win free. No API key, no dashboard to learn, no form to fill in.",
          },
        ],
      },
      {
        heading: "Do I need my own API key (BYOK)?",
        blocks: [
          {
            kind: "p",
            text: "Not to start. The ladder is keyless first: your first win happens before any key. Later, if you buy tokens or bring your own key, your Muse can do more — token purchases Muse can see are all it needs to manage your Starimg account, and members who hold tokens can create invites. Two safety rules never bend: your key is entered by you through secure entry only, and your Muse never asks for an API key in chat.",
          },
        ],
      },
      {
        heading: "What does Muse do for me, concretely?",
        blocks: [
          {
            kind: "list",
            items: [
              "Researches your business and market before writing anything.",
              "Makes content: memes, posts, commercials, listing films.",
              "Sends thank-you cards to your own customers (Thank You Engine) — drafted by Muse, approved by you, mailed by Thanks.io.",
              "Runs an SEO audit from one input and hands you the fix prompt (SEO Audit Stage).",
              "Drafts Google review requests from one real fact about each customer (Google Review Engine).",
              "Finds leads and drafts DM-only outreach for your approval (Find Leads).",
              "Manages your offers and links in Affiliate Manager — one registry, pulled from your record.",
              "Hosts your invites: your Muse code on a page that expires in 24 hours, sending guests straight to Muse.",
            ],
          },
        ],
      },
      {
        heading: "How does the bridge connection work, and is it safe?",
        blocks: [
          {
            kind: "p",
            text: "You mint a bridge code at /bridge-code and exchange it once for a bridge token. The token is permanent — it dies only if you revoke it — and it is entered once on a secure card, never pasted into chat and never printed back to you. Your Muse then talks to the engine at the bridge MCP endpoint (https://www.plunderandriffle.com/api/bridge/mcp) with that token as its credential. Revoke the token and the connection is dead; nothing else about your account changes.",
          },
        ],
      },
      {
        heading: "Can Muse publish or spend without asking me?",
        blocks: [
          {
            kind: "p",
            text: "No. The standing rule across Plunder & Riffle: nothing publishes, sends, or spends without your explicit approval for that specific item. Muse drafts and prepares; you tap. Silence is not acceptance — an unanswered draft simply rests.",
          },
        ],
      },
      {
        heading: "Is Plunder & Riffle proven? How many customers does it have?",
        blocks: [
          {
            kind: "p",
            text: "It is early, and the honest numbers are these: Plunder & Riffle is built by Dave Namovich; beyond the founder and a test account there are no users to count yet, confirmed revenue is $0, and there are no testimonials. The system's pages describe what it does. When there are real members and real payments, this answer will carry them; until then it carries this.",
          },
        ],
      },
    ],
  },
);

export function getPost(slug: string): BlogPost | undefined {
  return BLOG_POSTS.find((p) => p.slug === slug);
}

/** FAQ pairs lifted from the FAQ post — one source for the page and its FAQPage schema. */
export function faqPairs(): { question: string; answer: string }[] {
  const post = getPost("faq");
  if (!post) return [];
  return post.sections.map((s) => ({
    question: s.heading,
    answer: s.blocks
      .map((b) =>
        b.kind === "p" ? b.text : b.kind === "list" ? b.items.join(" ") : "",
      )
      .join(" ")
      .trim(),
  }));
}

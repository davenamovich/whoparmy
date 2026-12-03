import { BOT_API_URL } from "@/lib/bot-api";

export interface ComparisonBlock {
  tldr: string;
  best_for: { need: string; pick: string; why: string }[];
  table: { headers: string[]; rows: string[][] };
  alternatives: { name: string; best_for: string; tradeoff: string }[];
}

export const MEMEAZON_BOT_URL =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.[
    "VITE_MEMEAZON_BOT_URL"
  ] as string | undefined) || "https://t.me/TheMEMEazonbot";

export interface ProductProfile {
  name: string;
  brand?: string;
  category?: string;
  asin?: string;
  amazonUrl?: string;
  price?: string;
  priceObservedAt?: string;
  rating?: number;
  reviewCount?: number;
  images: string[];
  features: string[];
  specs: { label: string; value: string }[];
  variants: string[];
  material?: string;
  unavailable: string[];
  priceCheck?: PriceCheck;
}
export interface PriceCheck {
  checkedAt: string;
  amazon?: { price: number; display: string; observedAt: string };
  others: {
    retailer: string;
    price: number;
    display: string;
    url: string;
    checkedAt: string;
    source: "retailer-page" | "search-result";
  }[];
  verdict: "amazon-lowest" | "cheaper-elsewhere" | "unknown";
  cheapest?: { retailer: string; price: number; display: string; url: string };
  note: string;
  searched: string[];
}
export interface ReviewIntel {
  headline: string;
  meme_title: string;
  verdict: string;
  love: { title: string; detail?: string }[];
  hate: { title: string; detail?: string }[];
  love_headline?: string;
  hate_headline?: string;
  pattern: string;
  buy_if: string[];
  skip_if: string[];
  personas: { emoji: string; name: string; line: string }[];
  meme_review: { speaker: string; line: string }[];
  script_30s: {
    hook: string;
    what: string;
    best: string;
    problem: string;
    who: string;
    verdict: string;
  };
  scorecard: {
    categories: { label: string; score: number; note?: string }[];
    overall: number;
    summary: string;
  };
  alternatives: {
    name: string;
    kind: "cheaper" | "better" | "premium" | "similar" | "different";
    best_for: string;
    tradeoff: string;
  }[];
  lists: {
    top_reasons_buy: string[];
    top_reasons_skip: string[];
    things_to_know: string[];
    questions_before_buying: string[];
  };
  content: {
    hot_take: string;
    thread: string[];
    review_blurb: string;
    imessage: { from: string; text: string }[];
    top10_script: string;
    tweet: string;
  };
  receipts: {
    source: string;
    detail: string;
    status: "verified" | "reviewer-sentiment" | "editorial" | "unavailable";
  }[];
  evidence: {
    pageFacts: boolean;
    specResults: number;
    reviewResults: number;
    comparisonResults: number;
    reviewSignal: boolean;
    thin: boolean;
  };
}

/** Light shape used by feeds. */
export interface ArticleCard {
  slug: string;
  title: string;
  excerpt: string;
  product: { name: string; brand?: string; imageUrl?: string };
  published_at?: string;
  featured?: boolean;
  views?: number;
  headline?: string;
  verdict?: string;
  score?: number;
  price?: string;
  rating?: number;
  reviewCount?: number;
  pros?: string[];
}

export interface AmazonArticle {
  profile?: ProductProfile;
  intel?: ReviewIntel;
  featured?: boolean;
  views?: number;
  comparison?: ComparisonBlock;
  slug: string;
  asin?: string;
  title: string;
  seo_title: string;
  meta_description: string;
  excerpt: string;
  body_md?: string;
  faq?: { q: string; a: string }[];
  pros?: string[];
  cons?: string[];
  product: { name: string; brand?: string; imageUrl?: string };
  short_url?: string;
  published_at?: string;
}

const SITE = "https://www.plunderandriffle.com";
export const articlePath = (slug: string) => `/blog/amazon/${slug}`;
export const articleCanonical = (slug: string) => `${SITE}${articlePath(slug)}`;

export async function fetchAmazonArticles(): Promise<ArticleCard[]> {
  try {
    const r = await fetch(`${BOT_API_URL}/api/blog/amazon`);
    if (!r.ok) return [];
    return ((await r.json()).posts ?? []) as ArticleCard[];
  } catch {
    return [];
  }
}

export interface FoundingView {
  total: number;
  claimed: number;
  left: number;
  soldOut: boolean;
  basePrice: number;
  step: number;
  currentPrice: number | null;
  nextPrice: number | null;
  finalPrice: number;
  rungs: { n: number; price: number; state: "claimed" | "current" | "open" }[];
}

/** Memeazon founding-spot ladder (real, admin-maintained). null when the API is unreachable. */
export async function fetchFounding(): Promise<FoundingView | null> {
  try {
    const r = await fetch(`${BOT_API_URL}/api/memeazon/founding`);
    return r.ok ? ((await r.json()) as FoundingView) : null;
  } catch {
    return null;
  }
}

export async function fetchAmazonArticle(slug: string): Promise<AmazonArticle | null> {
  try {
    const r = await fetch(`${BOT_API_URL}/api/blog/amazon/${encodeURIComponent(slug)}`);
    if (!r.ok) return null;
    return ((await r.json()).post ?? null) as AmazonArticle | null;
  } catch {
    return null;
  }
}

/** Count one article view (fire-and-forget, de-duped server-side). */
export function trackArticleView(slug: string): void {
  try {
    // Referrer + utm_source let the backend spot visitors who clicked through from an AI answer
    // (ChatGPT appends utm_source=chatgpt.com). Query-string only so the beacon never preflights.
    const q = new URLSearchParams();
    if (typeof document !== "undefined" && document.referrer)
      q.set("ref", document.referrer.slice(0, 300));
    if (typeof location !== "undefined") {
      const utm = new URLSearchParams(location.search).get("utm_source");
      if (utm) q.set("utm", utm.slice(0, 60));
    }
    const qs = q.toString();
    void fetch(
      `${BOT_API_URL}/api/blog/amazon/${encodeURIComponent(slug)}/view${qs ? `?${qs}` : ""}`,
      {
        method: "POST",
        keepalive: true,
      },
    ).catch(() => {});
  } catch {
    /* analytics must never break the page */
  }
}

/** Funnel beacon (Telegram CTA / buy click / share). Fire-and-forget; query-string only so it never preflights. */
export function trackAmazonEvent(kind: "cta_telegram" | "buy_click" | "share"): void {
  try {
    void fetch(`${BOT_API_URL}/api/blog/amazon/event?kind=${kind}`, {
      method: "POST",
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* analytics must never break the page */
  }
}

/** One delegated click listener: sponsored/Amazon links → buy_click, the Memeazon bot link → cta_telegram. */
export function installAmazonClickTracking(): () => void {
  if (typeof document === "undefined") return () => {};
  const h = (e: MouseEvent) => {
    const a = (e.target as Element | null)?.closest?.("a");
    if (!a) return;
    const href = a.getAttribute("href") || "";
    if (/t\.me\/TheMEMEazonbot/i.test(href)) trackAmazonEvent("cta_telegram");
    else if ((a.getAttribute("rel") || "").includes("sponsored")) trackAmazonEvent("buy_click");
  };
  document.addEventListener("click", h, true);
  return () => document.removeEventListener("click", h, true);
}

// ── Public "paste a link → review" machine ─────────────────────────────────

export interface ReviewStage {
  key: string;
  label: string;
  blurb?: string;
}
export type StartOut =
  | { status: "done"; slug: string; cached?: boolean }
  | { status: "working"; jobId: string }
  | { status: "search"; q: string };
export interface JobOut {
  status: "working" | "done" | "error";
  stage: number;
  stages: ReviewStage[];
  slug?: string;
  error?: string;
}
export interface Candidate {
  asin: string;
  title: string;
  url: string;
}

export async function startReview(input: string): Promise<StartOut> {
  const r = await fetch(`${BOT_API_URL}/api/blog/amazon/review`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ input }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error((j as { error?: string }).error || "Something went wrong. Try again.");
  return j as StartOut;
}
export async function pollReview(jobId: string): Promise<JobOut> {
  const r = await fetch(`${BOT_API_URL}/api/blog/amazon/review/${encodeURIComponent(jobId)}`);
  if (!r.ok) throw new Error("Lost track of that review. Try again.");
  return (await r.json()) as JobOut;
}
export async function searchAmazon(
  q: string,
): Promise<{ reviews: ArticleCard[]; candidates: Candidate[] }> {
  try {
    const r = await fetch(`${BOT_API_URL}/api/blog/amazon/search?q=${encodeURIComponent(q)}`);
    if (!r.ok) return { reviews: [], candidates: [] };
    return await r.json();
  } catch {
    return { reviews: [], candidates: [] };
  }
}

// ── Live generations strip ──────────────────────────────────────────────────

export interface LiveGeneration {
  id: string;
  status: "working" | "done";
  stage: number;
  stageLabel?: string;
  title?: string;
  slug?: string;
  url?: string;
  created: number;
}
export interface LiveGenerationsOut {
  running: number;
  items: LiveGeneration[];
}

/**
 * Recent generations from the bot's job store (in-progress stages first, then
 * the latest published reviews). Returns null on any failure so the feed can
 * quietly hide itself instead of showing an empty box.
 */
export async function fetchLiveGenerations(): Promise<LiveGenerationsOut | null> {
  try {
    const r = await fetch(`${BOT_API_URL}/api/blog/amazon/generations`);
    if (!r.ok) return null;
    return (await r.json()) as LiveGenerationsOut;
  } catch {
    return null;
  }
}

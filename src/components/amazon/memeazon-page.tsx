"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Banknote,
  Flame,
  Link as LinkIcon,
  Menu,
  Package,
  Play,
  Share2,
  X,
} from "lucide-react";
import { BeveledPhone } from "@/components/pr-wall/beveled-phone";
import { fetchReel, isStaleTempPage, safeHref, type ReelPostDto } from "@/lib/meme-war-campaign";
import { AzStyles } from "@/components/amazon/az-styles";
import { isBannerImg } from "@/lib/amazon-image";
import { AmazonTracker } from "@/components/amazon/amazon-tracker";
import {
  fetchAmazonArticles,
  fetchFounding,
  fetchLiveGenerations,
  type ArticleCard,
  type FoundingView,
  type LiveGeneration,
} from "@/lib/amazon-articles";
import { AmazonLookup } from "@/components/amazon/amazon-lookup";
import { LiveGenerations } from "@/components/amazon/live-generations";

/**
 * /memeazon — The Memeazon Bot: one Telegram bot that turns an Amazon product link into
 * review memes + a short affiliate link. 50 founding spots, worldwide.
 * One phone on the page (the live-flow demo). No earnings claims, no fake counters.
 *
 * Styled after the MEMEazon landing workspace: warm cream ground, ink type, orange
 * accents, extrabold uppercase display headlines, rounded-full CTAs, border-2 cards.
 * The header's Explore tab routes to the generated reviews at /blog/amazon.
 */
const BOT_BASE =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.["VITE_MEMEAZON_BOT_URL"] as string | undefined) || "https://t.me/TheMEMEazonbot";
/** Every CTA deep-links into the bot's founding-spot offer (pay in SOL there). */
const BOT_URL = BOT_BASE.includes("?") ? BOT_BASE : `${BOT_BASE}?start=founder`;
export const SITE = "https://www.plunderandriffle.com/memeazon";
export const TITLE = "The Memeazon Bot — Turn Any Amazon Link Into Memes, Video & a Short Link";
export const DESC =
  "Paste an Amazon link. Get review memes, a video, a carousel and a short link built from what reviewers actually say. 50 founding spots, open worldwide.";

const NAV: ({ label: string; href: string } | { label: string; to: string })[] = [
  { label: "How It Works", href: "#how" },
  { label: "Explore", to: "/blog/amazon" as const },
  { label: "Make a Meme", href: "#try" },
];

const STEPS = [
  {
    n: "1",
    t: "Paste any Amazon link",
    d: "Long link, amzn.to, or just the ASIN. The bot finds the exact product.",
    Icon: LinkIcon,
    tone: "bg-primary text-primary-foreground",
  },
  {
    n: "2",
    t: "Get the whole pack",
    d: "A researched product profile, a funny review with a scorecard and alternatives, memes, a 30-second video, a carousel, a Top-10 listicle and a search-friendly review page — all from that one link.",
    Icon: Package,
    tone: "bg-[#f0559a] text-white",
  },
  {
    n: "3",
    t: "Post it with your link",
    d: "Your short link goes in the first comment. People tap it and buy on Amazon.",
    Icon: Share2,
    tone: "bg-[#3ecf9e] text-foreground",
  },
  {
    n: "4",
    t: "Commission, if they buy",
    d: "Amazon pays you its standard affiliate commission on qualifying purchases made through your link.",
    Icon: Banknote,
    tone: "bg-[#f5cd3f] text-foreground",
  },
];

const FEATURES = [
  {
    e: "👑",
    t: "Founders launch first",
    d: "Founding spots get into Memeazon before the public launch — you're live while everyone else is still on the waitlist.",
    tone: "bg-[#f5cd3f]/35",
  },
  {
    e: "😂",
    t: "Comedy first",
    d: "Memes people actually share, built from real review themes — not ad copy.",
    tone: "bg-primary/15",
  },
  {
    e: "🔟",
    t: "Every format",
    d: "Top-10 reasons to buy, hot takes, threads, iMessage skits, voiceovers and slideshows — one product, a week of posts.",
    tone: "bg-[#f0559a]/15",
  },
  {
    e: "🧾",
    t: "Receipts included",
    d: "Each review shows what came from the listing, what came from reviewer sentiment, and what is our opinion. Nothing is made up.",
    tone: "bg-[#3ecf9e]/25",
  },
  {
    e: "⚡",
    t: "One tap to schedule",
    d: "Meme, audio review, carousel and hybrid, queued at the best times for you.",
    tone: "bg-[#f5cd3f]/35",
  },
  {
    e: "🔥",
    t: "Trending picks",
    d: "Don't know what to push? /amazon trending gives you products to tap and build.",
    tone: "bg-[#4fa3f0]/15",
  },
  {
    e: "🌍",
    t: "Worldwide",
    d: "Works anywhere Telegram does. Pair it with your local Amazon Associates account.",
    tone: "bg-primary/15",
  },
];

const FAQ = [
  {
    q: "How do I actually get paid?",
    a: "Through Amazon's own affiliate program (Amazon Associates). Send the bot your Associates tag once with /amazon-tag and it remembers it; when someone buys through your link, Amazon pays you its standard commission and we don't take a cut. Until you set your own tag, links use the Plunder & Riffle default tag, so those commissions go to us, not you.",
  },
  {
    q: "How much can I make?",
    a: "It depends on what you post, how many people see it, and what they buy. We don't promise income — memes that get views and a relevant product earn; the rest don't.",
  },
  {
    q: "Is it really worldwide?",
    a: "The bot works from anywhere Telegram does. To get paid you need an Associates account for the Amazon store your viewers shop in — each country's store has its own program and rules.",
  },
  {
    q: "Do I need more than a phone?",
    a: "No. Telegram on one phone is the whole setup: paste a link, approve, post.",
  },
  {
    q: "Are the reviews honest?",
    a: "Yes. The bot summarizes what reviewers actually say, never claims you bought or used the product, and adds the affiliate disclosure for you.",
  },
  {
    q: "Why only 50 spots?",
    a: "We're onboarding a small founding group first so we can help every one of them. When the 50 are gone, the list closes.",
  },
];

/** Registry key of @TheMEMEazonbot on the brand API (/api/brands/<key>/reel). */
const MEMEAZON_BRAND_KEY =
  ((import.meta as unknown as { env?: Record<string, string | undefined> }).env?.["VITE_MEMEAZON_BRAND_KEY"] as string | undefined) || "memeazonbot";

const EYEBROW = "label-mono font-semibold text-primary";

export function MemeazonPage() {
  const [menuOpen, setMenuOpen] = useState(false);
  const [founding, setFounding] = useState<FoundingView | null>(null);
  const [packs, setPacks] = useState<ArticleCard[]>([]);
  const [reel, setReel] = useState<ReelPostDto[]>([]);
  useEffect(() => {
    // The channel's own posts (memes, temp pages, videos sent to the wall), same feed the other brand pages use.
    const loadReel = () =>
      void fetchReel(MEMEAZON_BRAND_KEY, 12).then((r) => {
        if (!r.ok) return;
        const fresh = r.data.entries.filter(
          (e) => safeHref(e.pageUrl) && !isStaleTempPage(e.pageUrl, e.createdAt),
        );
        setReel(fresh);
      });
    loadReel();
    const rt = setInterval(loadReel, 60_000);
    void fetchFounding().then(setFounding);
    // The demo phone is live: pull the newest packs now and again every minute so fresh bot output shows up without a reload.
    const load = () =>
      void fetchAmazonArticles().then((all) => {
        const next = all.filter((a) => a.product?.imageUrl).slice(0, 6);
        if (next.length) setPacks(next);
      });
    load();
    const t = setInterval(load, 60_000);
    return () => {
      clearInterval(t);
      clearInterval(rt);
    };
  }, []);
  const spotLabel = founding
    ? founding.soldOut
      ? "FOUNDING GROUP FULL — JOIN THE LIST"
      : `CLAIM SPOT #${founding.claimed + 1} · $${founding.currentPrice}`
    : "CLAIM A FOUNDING SPOT";
  const closeMenu = () => setMenuOpen(false);

  return (
    <div className="theme-memeazon min-h-screen bg-background text-foreground">
      <AmazonTracker />
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{
          __html: JSON.stringify({
            "@context": "https://schema.org",
            "@type": "FAQPage",
            mainEntity: FAQ.map((f) => ({
              "@type": "Question",
              name: f.q,
              acceptedAnswer: { "@type": "Answer", text: f.a },
            })),
          }),
        }}
      />

      {/* ── Sticky header ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-40 border-b border-foreground/10 bg-background/95 backdrop-blur-md">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
          <Link
            href="/"
            className="flex items-center"
            aria-label="MEMEazon — Amazon product reviews, meme style"
          >
            <img
              src="/Memeazon/memeazon-header.png"
              alt="MEMEazon"
              width={1024}
              height={227}
              className="h-9 w-auto sm:h-11"
            />
          </Link>

          <nav className="hidden items-center gap-6 md:flex">
            {NAV.map((item) =>
              "to" in item ? (
                <Link
                  key={item.label}
                  href={item.to}
                  className="text-sm font-semibold text-foreground/80 transition-colors hover:text-primary"
                >
                  {item.label}
                </Link>
              ) : (
                <a
                  key={item.label}
                  href={item.href}
                  className="text-sm font-semibold text-foreground/80 transition-colors hover:text-primary"
                >
                  {item.label}
                </a>
              ),
            )}
          </nav>

          <div className="flex items-center gap-2">
            <a
              href={BOT_URL}
              target="_blank"
              rel="noopener noreferrer"
              className="hidden items-center gap-1.5 rounded-full bg-primary px-4 py-2 text-sm font-bold text-primary-foreground shadow-sm transition-all hover:scale-105 sm:inline-flex"
            >
              <Flame className="size-4" />
              MAKE ME A MEME
            </a>
            <button
              type="button"
              className="p-2 md:hidden"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={menuOpen ? "Close menu" : "Open menu"}
              aria-expanded={menuOpen}
            >
              {menuOpen ? <X className="size-6" /> : <Menu className="size-6" />}
            </button>
          </div>
        </div>

        {menuOpen && (
          <div className="border-t border-foreground/10 px-4 pb-4 pt-3 md:hidden">
            <nav className="flex flex-col gap-3">
              <a
                href="#how"
                onClick={closeMenu}
                className="font-semibold transition-colors hover:text-primary"
              >
                How It Works
              </a>
              <Link
                href="/blog/amazon"
                onClick={closeMenu}
                className="font-semibold transition-colors hover:text-primary"
              >
                Explore
              </Link>
              <a
                href="#try"
                onClick={closeMenu}
                className="font-semibold transition-colors hover:text-primary"
              >
                Make a Meme
              </a>
              <a
                href={BOT_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-1 inline-flex items-center justify-center gap-1.5 rounded-full bg-primary px-4 py-2.5 text-sm font-bold text-primary-foreground"
              >
                <Flame className="size-4" />
                MAKE ME A MEME
              </a>
            </nav>
          </div>
        )}
      </header>

      <main>
        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section className="relative overflow-hidden">
          <div aria-hidden className="pointer-events-none absolute inset-0">
            <div className="absolute -left-32 top-1/4 size-96 rounded-full bg-primary/15 blur-3xl" />
            <div className="absolute -right-32 bottom-1/4 size-96 rounded-full bg-[#f0559a]/15 blur-3xl" />
          </div>

          <div className="relative mx-auto max-w-7xl px-4 pt-10 pb-14 sm:px-6 sm:pt-16 sm:pb-20 lg:px-8 lg:pt-20 lg:pb-28">
            <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
              <div className="text-center lg:col-span-7 lg:text-left">
                <span className="inline-flex items-center gap-2 rounded-full border-2 border-foreground bg-card px-3 py-1.5 shadow-sm">
                  <span className="size-2 animate-pulse-dot rounded-full bg-primary" />
                  <span className={EYEBROW}>THE MEMEAZON BOT · 50 FOUNDING SPOTS · WORLDWIDE</span>
                </span>

                <h1 className="mt-5 font-display text-5xl font-extrabold uppercase leading-[0.92] tracking-tighter text-balance sm:text-6xl lg:text-7xl">
                  Turn any Amazon link into{" "}
                  <span className="relative inline-block">
                    <span
                      aria-hidden
                      className="absolute inset-x-0 bottom-1.5 h-3 bg-[#f5cd3f] sm:bottom-2.5 sm:h-4"
                    />
                    <span className="relative text-primary">memes</span>
                  </span>
                  .
                </h1>

                <p className="mx-auto mt-5 max-w-xl text-lg leading-relaxed text-muted-foreground sm:text-xl lg:mx-0">
                  Paste a product link. Get review memes, a 30-second video, a carousel and a short
                  link, built from what reviewers actually say. Post it with your own Amazon
                  Associates link.{" "}
                  <span className="font-semibold text-foreground">One phone. No editing.</span>
                </p>

                <div className="mt-4 flex flex-col items-center justify-center gap-1 text-sm sm:flex-row sm:gap-3 lg:justify-start">
                  <span className="font-semibold text-foreground">
                    Don&apos;t read 4,000 reviews.
                  </span>
                  <span aria-hidden className="hidden text-muted-foreground sm:inline">
                    →
                  </span>
                  <span className="text-muted-foreground">
                    The bot turns the useful ones into memes.
                  </span>
                </div>

                <ul
                  aria-label="Best for"
                  className="mt-4 flex flex-wrap justify-center gap-2 lg:justify-start"
                >
                  {[
                    "Gag gadgets under $30",
                    "Pet stuff",
                    "Kitchen tools",
                    "Desk tech",
                    "Gifts",
                  ].map((c) => (
                    <li
                      key={c}
                      className="rounded-full border-2 border-foreground/20 bg-card px-3 py-1 text-xs font-semibold text-foreground/80"
                    >
                      {c}
                    </li>
                  ))}
                </ul>

                <div className="mt-7 flex flex-col justify-center gap-3 sm:flex-row lg:justify-start">
                  <a
                    href={BOT_URL}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center justify-center gap-2 rounded-full bg-primary px-7 py-4 text-base font-bold text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-105 sm:text-lg"
                  >
                    <Flame className="size-5" />
                    {spotLabel}
                    <ArrowRight className="size-5" />
                  </a>
                  <a
                    href="#how"
                    className="inline-flex items-center justify-center gap-2 rounded-full border-2 border-foreground bg-card px-7 py-4 text-base font-bold text-foreground transition-all hover:bg-muted sm:text-lg"
                  >
                    <Play className="size-5" />
                    SEE HOW IT WORKS
                  </a>
                </div>

                <p className="mt-4 text-xs text-muted-foreground">
                  Your founding price locks in when you claim. If you add your Amazon Associates
                  link, commissions come from Amazon&apos;s program and aren&apos;t guaranteed.
                </p>
              </div>

              <div className="flex justify-center lg:col-span-5 lg:justify-end">
                {reel.length > 0 ? (
                  <ReelPhone reel={reel} />
                ) : (
                  <BeveledPhone
                    contentType="children"
                    width={250}
                    deviceColor="titanium-dark"
                    title="Memeazon bot demo"
                  >
                    {packs.length > 0 ? (
                      <PackPhoneBody packs={packs} />
                    ) : (
                      <div
                        style={{
                          background: "#0e1621",
                          color: "#e8eef5",
                          height: "100%",
                          padding: 12,
                          fontSize: 12,
                          display: "flex",
                          flexDirection: "column",
                          gap: 8,
                        }}
                      >
                        <div
                          style={{
                            fontWeight: 700,
                            textAlign: "center",
                            paddingBottom: 6,
                            borderBottom: "1px solid #1f2b3a",
                          }}
                        >
                          Memeazon Bot
                        </div>
                        <div
                          style={{
                            alignSelf: "flex-end",
                            background: "#2b5278",
                            padding: "8px 10px",
                            borderRadius: 12,
                            maxWidth: "85%",
                          }}
                        >
                          /amazon https://www.amazon.com/dp/B0CJZW65R3
                        </div>
                        <div
                          style={{
                            background: "#182533",
                            padding: "8px 10px",
                            borderRadius: 12,
                            maxWidth: "90%",
                          }}
                        >
                          🔎 Found it. Reading what reviewers say…
                        </div>
                        <div
                          style={{
                            background: "#182533",
                            padding: "8px 10px",
                            borderRadius: 12,
                            maxWidth: "90%",
                          }}
                        >
                          ✅ Pack ready: 3 memes · video · carousel · review article · short link
                        </div>
                        <div
                          style={{
                            background: "#182533",
                            padding: "8px 10px",
                            borderRadius: 12,
                            maxWidth: "90%",
                          }}
                        >
                          📅 Best drops: Tue 7:20 PM · Wed 12:10 PM · Wed 7:40 PM
                        </div>
                        <div style={{ marginTop: "auto", display: "flex", gap: 6 }}>
                          <span
                            style={{
                              flex: 1,
                              background: "#2b5278",
                              textAlign: "center",
                              padding: 8,
                              borderRadius: 8,
                            }}
                          >
                            Publish
                          </span>
                          <span
                            style={{
                              flex: 1,
                              background: "#243447",
                              textAlign: "center",
                              padding: 8,
                              borderRadius: 8,
                            }}
                          >
                            Schedule all
                          </span>
                        </div>
                      </div>
                    )}
                  </BeveledPhone>
                )}
              </div>
            </div>
          </div>
        </section>

        {/* ── Try the machine (live demo, feed at /blog/amazon) ────────── */}
        <section id="try" className="scroll-mt-20 px-4 py-16 sm:px-6 sm:py-20 lg:px-8">
          <div className="mx-auto max-w-5xl overflow-hidden rounded-3xl border-2 border-foreground shadow-[5px_5px_0_var(--foreground)]">
            <AzStyles />
            <div className="az" style={{ padding: "32px 22px", color: "#17140f" }}>
              <p className="az-eyebrow">Try the machine — free, no signup</p>
              <h2 className="az-h2" style={{ marginTop: 8 }}>
                Paste an Amazon link. Watch it become a review.
              </h2>
              <p className="az-sub" style={{ marginBottom: 6 }}>
                Product data, public research, reviewer themes, alternatives, a scorecard and a meme
                review — built live. The Memeazon Bot does the same thing, then turns it into memes
                and video you post with your own link.
              </p>
              <AmazonLookup compact />
              <LiveGenerations />
              <p className="az-fine" style={{ marginTop: 12 }}>
                <Link href="/blog/amazon" style={{ fontWeight: 800 }}>
                  See reviews the machine already made →
                </Link>
              </p>
            </div>
          </div>
        </section>

        {/* ── How you get paid ─────────────────────────────────────────── */}
        <section
          id="how"
          className="scroll-mt-20 border-y-2 border-foreground bg-white py-16 sm:py-24"
        >
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-12 text-center">
              <span className={EYEBROW}>HOW IT WORKS</span>
              <h2 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tighter sm:text-5xl lg:text-6xl">
                From link to post
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              {STEPS.map((s) => (
                <div
                  key={s.n}
                  className="rounded-3xl border-2 border-foreground bg-card p-6 shadow-sm transition-all hover:-translate-y-1 hover:shadow-lg"
                >
                  <div className="mb-4 flex items-center justify-between">
                    <span className="font-display text-5xl font-extrabold leading-none text-foreground/10">
                      {s.n}
                    </span>
                    <span
                      className={`flex size-12 items-center justify-center rounded-full ${s.tone}`}
                    >
                      <s.Icon className="size-6" />
                    </span>
                  </div>
                  <h3 className="font-display text-xl font-extrabold tracking-tight">{s.t}</h3>
                  <p className="mt-2 text-sm leading-relaxed text-muted-foreground">{s.d}</p>
                </div>
              ))}
            </div>

            <div className="mt-10 rounded-3xl bg-foreground px-6 py-10 text-center sm:px-12 sm:py-14">
              <p className="font-display text-3xl font-extrabold uppercase tracking-tighter text-balance text-background sm:text-5xl lg:text-6xl">
                One link <span className="text-primary">→</span> a week of posts
              </p>
            </div>
          </div>
        </section>

        {/* ── What you get ─────────────────────────────────────────────── */}
        <section className="border-y-2 border-foreground bg-white py-16 sm:py-24">
          <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
            <div className="mb-12 text-center">
              <span className={EYEBROW}>WHAT YOU GET</span>
              <h2 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tighter sm:text-5xl lg:text-6xl">
                The whole pack
              </h2>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {FEATURES.map((f) => (
                <div
                  key={f.t}
                  className="rounded-3xl border-2 border-foreground bg-card p-6 transition-all hover:-translate-y-1 hover:shadow-lg"
                >
                  <span
                    className={`flex size-12 items-center justify-center rounded-full text-2xl ${f.tone}`}
                  >
                    {f.e}
                  </span>
                  <h3 className="mt-4 font-display text-lg font-extrabold tracking-tight">{f.t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{f.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── What you pay / what you bring ─────────────────────────────── */}
        <section className="px-4 pb-4 pt-16 sm:px-6 sm:pt-24 lg:px-8">
          <div className="mx-auto max-w-4xl">
            <div className="mb-8 text-center">
              <span className={EYEBROW}>NO SURPRISES</span>
              <h2 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tighter sm:text-5xl">
                What you pay. What you bring.
              </h2>
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              {[
                {
                  t: "You pay",
                  d: "One founding spot, at the ladder price shown below. Priced in USD, paid in SOL inside the Memeazon Telegram bot.",
                },
                {
                  t: "You bring",
                  d: "Telegram on a phone, and your own Amazon Associates tag for the store your viewers shop in. Until you add it, links carry ours.",
                },
                {
                  t: "Not promised",
                  d: "Commissions come from Amazon, not us, and aren't guaranteed. Results depend on what you post and who sees it.",
                },
              ].map((c) => (
                <div key={c.t} className="rounded-3xl border-2 border-foreground bg-card p-6">
                  <h3 className="font-display text-lg font-extrabold tracking-tight">{c.t}</h3>
                  <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{c.d}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        {/* ── FAQ ──────────────────────────────────────────────────────── */}
        <section className="py-16 sm:py-24">
          <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
            <div className="mb-10 text-center">
              <span className={EYEBROW}>GOOD TO KNOW</span>
              <h2 className="mt-2 font-display text-4xl font-extrabold uppercase tracking-tighter sm:text-5xl">
                Questions
              </h2>
            </div>

            <div className="grid gap-3">
              {FAQ.map((f) => (
                <details
                  key={f.q}
                  className="group rounded-2xl border-2 border-foreground bg-card px-5 py-4"
                >
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 font-bold [&::-webkit-details-marker]:hidden">
                    {f.q}
                    <span
                      aria-hidden
                      className="text-2xl leading-none text-primary transition-transform group-open:rotate-45"
                    >
                      +
                    </span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-muted-foreground">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </section>

        <FoundingLadder founding={founding} />

        {/* ── Final CTA ────────────────────────────────────────────────── */}
        <section className="pb-16 sm:pb-24">
          <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
            <div className="relative overflow-hidden rounded-3xl bg-foreground px-6 py-14 text-center sm:px-12 sm:py-20">
              <div aria-hidden className="pointer-events-none absolute inset-0">
                <div className="absolute -left-24 top-0 size-72 rounded-full bg-primary/25 blur-3xl" />
                <div className="absolute -right-24 bottom-0 size-72 rounded-full bg-[#f0559a]/25 blur-3xl" />
              </div>

              <div className="relative">
                <span className="label-mono font-semibold text-[#f5cd3f]">THE FOUNDING GROUP</span>
                <h2 className="mt-3 font-display text-4xl font-extrabold uppercase tracking-tighter text-balance text-background sm:text-6xl">
                  {founding
                    ? `${founding.total} spots. The price climbs with every one.`
                    : "50 spots. Then it closes."}
                </h2>
                <p className="mt-4 text-background/70">
                  Open Telegram, tap start, paste your first product.
                </p>
                <a
                  href={BOT_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="mt-8 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-8 py-4 text-base font-bold text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-105 sm:text-lg"
                >
                  <Flame className="size-5" />
                  {spotLabel}
                  <ArrowRight className="size-5" />
                </a>
                <p className="mt-5 text-xs text-background/50">
                  Your founding price locks in when you claim. If you add your Amazon Associates
                  link, commissions come from Amazon&apos;s program and aren&apos;t guaranteed.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <p className="mx-auto max-w-3xl px-4 pb-12 text-center text-[11px] leading-relaxed text-muted-foreground">
        As an Amazon Associate you earn from qualifying purchases. Not affiliated with or endorsed
        by Amazon. Income is not guaranteed and varies by audience and content.
      </p>
    </div>
  );
}

// ── Demo phone: the channel's real posts (memes, videos, temp pages) ─────────

function ReelPhone({ reel }: { reel: ReelPostDto[] }) {
  const [i, setI] = useState(0);
  const [failed, setFailed] = useState<Set<string>>(new Set());
  useEffect(() => {
    if (reel.length < 2) return;
    const t = setInterval(() => setI((n) => (n + 1) % reel.length), 11_000);
    return () => clearInterval(t);
  }, [reel.length]);
  const post = reel[i % reel.length]!;
  const page = safeHref(post.pageUrl)!;
  const isVideo = post.format === "video" && !failed.has(post.id);
  const src = isVideo
    ? /\.mp4(\?.*)?$/i.test(page)
      ? page
      : `${page.replace(/\/+$/, "")}/ralph.mp4`
    : page;
  return (
    <div className="flex flex-col items-center gap-2">
      <BeveledPhone
        key={`${post.id}-${isVideo ? "v" : "p"}`}
        src={src}
        contentType={isVideo ? "video" : "iframe"}
        active
        lazy={false}
        width={250}
        deviceColor="titanium-dark"
        title={post.title}
        onVideoFailed={() => setFailed((p) => new Set(p).add(post.id))}
      />
      <div className="flex items-center gap-1.5" aria-hidden="true">
        {reel.map((_, k) => (
          <span
            key={k}
            className={`size-1.5 rounded-full ${k === i % reel.length ? "bg-primary" : "bg-foreground/20"}`}
          />
        ))}
      </div>
      <a
        href={page}
        target="_blank"
        rel="noopener noreferrer"
        className="label-mono text-[10px] text-muted-foreground hover:text-foreground"
      >
        LIVE FROM THE CHANNEL · {post.handle} · OPEN ↗
      </a>
    </div>
  );
}

// ── Demo phone: real packs the bot has generated ─────────────────────────────

function PackPhoneBody({ packs }: { packs: ArticleCard[] }) {
  const [i, setI] = useState(0);
  const [imgOk, setImgOk] = useState(true);
  const [running, setRunning] = useState<LiveGeneration[]>([]);
  // Poll the bot's job store: while a review is being built right now, the phone shows it happening.
  useEffect(() => {
    let alive = true;
    const poll = async () => {
      const d = await fetchLiveGenerations();
      if (alive && d) setRunning(d.items.filter((g) => g.status === "working").slice(0, 1));
    };
    void poll();
    const t = setInterval(poll, 8_000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, []);
  const live = running[0];
  useEffect(() => {
    if (live) return;
    const t = setInterval(() => {
      setImgOk(true);
      setI((n) => (n + 1) % packs.length);
    }, 4500);
    return () => clearInterval(t);
  }, [packs.length, live]);
  const p = packs[i % packs.length]!;
  const short = (p.product?.name || p.title).replace(/\s+/g, " ").slice(0, 44);
  const blurb = (p.headline || p.verdict || p.excerpt || "").replace(/\s+/g, " ").slice(0, 90);
  const bubble = {
    background: "#182533",
    padding: "8px 10px",
    borderRadius: 12,
    maxWidth: "92%",
  } as const;
  const user = {
    alignSelf: "flex-end",
    background: "#2b5278",
    padding: "8px 10px",
    borderRadius: 12,
    maxWidth: "85%",
  } as const;
  return (
    <div
      style={{
        background: "#0e1621",
        color: "#e8eef5",
        height: "100%",
        padding: 12,
        fontSize: 12,
        display: "flex",
        flexDirection: "column",
        gap: 8,
      }}
    >
      <style>
        {
          "@keyframes mzFade{from{opacity:0}to{opacity:1}}@keyframes mzPulse{0%,100%{opacity:.35}50%{opacity:1}}"
        }
      </style>
      <div
        style={{
          fontWeight: 700,
          textAlign: "center",
          paddingBottom: 6,
          borderBottom: "1px solid #1f2b3a",
          display: "flex",
          justifyContent: "center",
          alignItems: "center",
          gap: 6,
        }}
      >
        Memeazon Bot
        <span
          style={{
            width: 7,
            height: 7,
            borderRadius: 4,
            background: "#3ddc84",
            animation: "mzPulse 1.6s infinite",
          }}
          aria-label="live"
        />
      </div>
      {live ? (
        <div
          key={live.id}
          style={{ display: "flex", flexDirection: "column", gap: 8, animation: "mzFade .5s" }}
        >
          <div style={user}>/amazon {(live.title || "a product").slice(0, 44)}</div>
          <div style={bubble}>
            <div style={{ fontWeight: 700 }}>⚙️ Building the pack…</div>
            <div style={{ opacity: 0.85, marginTop: 2, animation: "mzPulse 1.6s infinite" }}>
              {live.stageLabel || "Working"}
            </div>
            <div style={{ display: "flex", gap: 4, marginTop: 8 }}>
              {[0, 1, 2, 3, 4, 5].map((k) => (
                <span
                  key={k}
                  style={{
                    flex: 1,
                    height: 4,
                    borderRadius: 2,
                    background: k <= live.stage ? "#5eb5f7" : "#2b3a4d",
                  }}
                />
              ))}
            </div>
          </div>
        </div>
      ) : (
        <div
          key={p.slug}
          style={{ display: "flex", flexDirection: "column", gap: 8, animation: "mzFade .5s" }}
        >
          <div style={user}>/amazon {short}</div>
          <a
            href={`/blog/amazon/${p.slug}`}
            style={{ ...bubble, textDecoration: "none", color: "inherit", display: "block" }}
          >
            {imgOk && p.product?.imageUrl && (
              <img
                src={p.product.imageUrl}
                alt=""
                referrerPolicy="no-referrer"
                onError={() => setImgOk(false)}
                onLoad={(e) => isBannerImg(e.currentTarget) && setImgOk(false)}
                loading="lazy"
                style={{
                  width: "100%",
                  height: 110,
                  objectFit: "contain",
                  background: "#fff",
                  borderRadius: 8,
                  marginBottom: 6,
                }}
              />
            )}
            <div style={{ fontWeight: 700 }}>✅ {short}</div>
            {blurb && <div style={{ opacity: 0.85, marginTop: 2 }}>{blurb}</div>}
            <div style={{ display: "flex", gap: 6, marginTop: 6, flexWrap: "wrap" }}>
              {p.score ? (
                <span style={{ background: "#2b5278", borderRadius: 6, padding: "2px 6px" }}>
                  {p.score.toFixed(1)}/10
                </span>
              ) : null}
              {p.price ? (
                <span style={{ background: "#243447", borderRadius: 6, padding: "2px 6px" }}>
                  {p.price}
                </span>
              ) : null}
              <span style={{ background: "#243447", borderRadius: 6, padding: "2px 6px" }}>
                memes · video · article
              </span>
            </div>
          </a>
          <div style={bubble}>📅 Best drops queued · 🔗 short link ready</div>
        </div>
      )}
      <div style={{ marginTop: "auto", display: "flex", justifyContent: "center", gap: 5 }}>
        {packs.map((_, k) => (
          <span
            key={k}
            style={{
              width: 6,
              height: 6,
              borderRadius: 3,
              background: !live && k === i % packs.length ? "#5eb5f7" : "#2b3a4d",
            }}
          />
        ))}
      </div>
      <div style={{ textAlign: "center", fontSize: 10, opacity: 0.6 }}>
        {live ? "Being made right now" : "Real packs the bot just made"}
      </div>
    </div>
  );
}

// ── Founding-spot price ladder ───────────────────────────────────────────────

function FoundingLadder({ founding }: { founding: FoundingView | null }) {
  if (!founding) return null;
  const pct = Math.round((founding.claimed / founding.total) * 100);
  const shown = founding.rungs.filter(
    (r) => r.state === "current" || (r.state === "open" && r.n <= founding.claimed + 4),
  );
  return (
    <section className="pb-12 sm:pb-16">
      <div className="mx-auto max-w-3xl px-4 sm:px-6">
        <div className="rounded-3xl border-2 border-foreground bg-card p-6 sm:p-8">
          <span className={EYEBROW}>THE FOUNDING LADDER</span>
          <h2 className="mt-2 font-display text-3xl font-extrabold uppercase tracking-tighter sm:text-4xl">
            Every spot costs more than the last.
          </h2>
          <p className="mt-2 text-sm text-muted-foreground">
            Spot #1 is ${founding.basePrice}. Each one claimed adds ${founding.step}. Spot #
            {founding.total} is ${founding.finalPrice}.
          </p>
          <div
            className="mt-5 h-3 overflow-hidden rounded-full border-2 border-foreground bg-muted"
            role="progressbar"
            aria-valuenow={founding.claimed}
            aria-valuemax={founding.total}
          >
            <div className="h-full bg-primary" style={{ width: `${pct}%` }} />
          </div>
          <p className="mt-2 font-mono text-xs text-muted-foreground">
            {founding.claimed} of {founding.total} claimed · {founding.left} left
          </p>
          {!founding.soldOut && (
            <ul className="mt-4 grid gap-2 sm:grid-cols-5">
              {shown.map((r) => (
                <li
                  key={r.n}
                  className={`rounded-xl border-2 px-3 py-3 text-center ${r.state === "current" ? "border-primary bg-primary/10" : "border-foreground/20"}`}
                >
                  <div className="font-mono text-[10px] uppercase text-muted-foreground">
                    {r.state === "current" ? "Now" : `Spot #${r.n}`}
                  </div>
                  <div className="font-display text-xl font-extrabold">${r.price}</div>
                  {r.state === "current" && (
                    <div className="font-mono text-[10px] text-muted-foreground">Spot #{r.n}</div>
                  )}
                </li>
              ))}
            </ul>
          )}
          <p className="mt-5 rounded-xl border-2 border-foreground/20 bg-muted/40 px-4 py-3 text-sm">
            <b>Founder perk:</b> early access — founders get into Memeazon{" "}
            <b>before the public launch</b>, plus your locked-in price.
          </p>
          <a
            href={BOT_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="mt-6 inline-flex items-center justify-center gap-2 rounded-full bg-primary px-7 py-4 text-base font-bold text-primary-foreground shadow-lg shadow-primary/30 transition-all hover:scale-105"
          >
            <Flame className="size-5" />
            {founding.soldOut
              ? "JOIN THE LIST"
              : `CLAIM SPOT #${founding.claimed + 1} · $${founding.currentPrice}`}
            <ArrowRight className="size-5" />
          </a>
        </div>
      </div>
    </section>
  );
}

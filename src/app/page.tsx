import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RefStash } from "@/components/ref-stash";
import { CtaTracker } from "@/components/analytics/cta-tracker";
import { AdminNavLink } from "@/components/shell/member-chrome";
import { db } from "@/lib/db";
import { HOME_HREF, LOGIN_HREF, rootLanding } from "@/lib/home-default";
import { getSessionUserId } from "@/lib/session";
import styles from "./home-warm.module.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Homepage (Dave, 2026-12-03 — option A copy, trifecta warm skin).
 *
 * Copy frame kept from option A (547cdef → 1fd40f9): the promise is a
 * finished job tonight, not a course — hero, one proof, three short
 * promises, one closing CTA, signup above the fold.
 *
 * RE-SKIN (Dave, 2026-12-03 22:09 ET): the page now MATCHES the
 * house's best-performing pages (/realtors, /thankyouengine,
 * /closinggift, /vendorquotesaver, /gitsearch): warm paper, deep
 * green, Cormorant display, numbered sections, image-led — tokens in
 * home-warm.module.css, copied from the trifecta stylesheet. People
 * don't read: below the hero sits the OFFERS GRID — every cell is a
 * real screenshot of the offer's own live page (captured 2026-12-03,
 * in public/previews/), the offer's name, ONE line, a true price
 * chip, one tap. Thank You Engine is card 01. The hero stays
 * trade-neutral — no houses, letters or paintings up here; those
 * live on /realtors + /closinggift, where they belong.
 *
 * Variant discipline (Design Engine): 3 variants built + critiqued
 * (A faithful trifecta / B grid-first / C poster) — A ships; see
 * ~/workspace/homepage-spaces-restyle-2026-12-03/REPORT.md.
 *
 * MERGE NOTE: d2ec0a2 (Dave, 2026-12-03 22:04 — signed-in → /home
 * redirect + server-rendered Log in) landed on main while this
 * re-skin was in flight; both are preserved in full below.
 */

export const metadata: Metadata = {
  title: "Plunder & Riffle — your Muse finishes the job tonight",
  description:
    "Sign in with Whop, answer three questions, and one real job gets done tonight — the thank-yous written, the quotes chased, the reminders sent. You approve everything. Free to join.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Plunder & Riffle — your Muse finishes the job tonight",
    description:
      "One real job finished on day one. Your Muse does the work; you approve it. Free to join on Whop.",
    url: "/",
    type: "website",
    images: [
      {
        url: "/og/v2/plunderandriffle.jpg",
        width: 1200,
        height: 900,
        alt: "Plunder & Riffle",
      },
    ],
  },
};

const START_HREF = "/api/auth/whop?next=/bridge-code";

const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:wght@400;500;600;700&display=swap";

function StartButton({ label = "Start free with Whop" }: { label?: string }) {
  return (
    <CtaTracker href={START_HREF} className={`${styles.btn} ${styles.btnLight} ${styles.btnBig}`}>
      {label}
    </CtaTracker>
  );
}

/** The offers grid — preview first, one line, true price, one tap.
 *  Prices verified 2026-12-03 against SPACE_CATALOG (src/lib/kit-gate.ts)
 *  and the offers' own pages (/realtors frame plans $49/$89/$119,
 *  /vendorquotesaver "no charge, ever, for asking"). */
const offers = [
  {
    name: "Thank You Engine",
    href: "/thankyouengine",
    img: "/previews/v2/thankyouengine.jpg",
    alt: "Preview of the Thank You Engine page",
    chip: "Free",
    free: true,
    line: "Real thank-you cards to your own customers — you approve every one.",
    go: "$10 tries it →",
  },
  {
    name: "For Realtors",
    href: "/realtors",
    img: "/previews/v2/realtors.jpg",
    alt: "Preview of the For Realtors page",
    chip: "Frames $49–$119",
    free: false,
    line: "One closing gift, three engines — portrait, thank-yous, quotes.",
    go: "See the trifecta →",
  },
  {
    name: "Closing Frame",
    href: "/closinggift",
    img: "/previews/v2/closinggift.jpg",
    alt: "Preview of the Closing Frame page",
    chip: "From $49",
    free: false,
    line: "Their new home as a framed portrait — from the listing photos.",
    go: "Paste a listing →",
  },
  {
    name: "Homeowner Quotes",
    href: "/vendorquotesaver",
    img: "/previews/v2/vendorquotesaver.jpg",
    alt: "Preview of the Homeowner Quotes page",
    chip: "Free to ask",
    free: true,
    line: "Their first projects, quoted — pros found, quotes side by side.",
    go: "Ask for quotes →",
  },
  {
    name: "Git Search",
    href: "/gitsearch",
    img: "/previews/v2/gitsearch.jpg",
    alt: "Preview of the Git Search page",
    chip: "$19 one-time",
    free: false,
    line: "GitHub's new repos, measured and judged every morning.",
    go: "See a real find →",
  },
  {
    name: "Super Muse Studios",
    href: "/kits/super-muse-studios/",
    img: "/previews/v2/studios.jpg",
    alt: "Preview of the Super Muse Studios kit page",
    chip: "$19 one-time",
    free: false,
    line: "Watch the series — your first personalized commercial is free.",
    go: "See the Studio →",
  },
  {
    name: "The Muse Factory",
    href: "/factory",
    img: "/previews/v2/factory.jpg",
    alt: "Preview of The Muse Factory page",
    chip: "Free preview",
    free: true,
    line: "Enter your website — Muse builds your Space around your biggest challenge.",
    go: "Build my package →",
  },
  {
    name: "Every Space",
    href: "/spaces",
    img: "/previews/v2/kits.jpg",
    alt: "Preview of the Spaces storefront",
    chip: "Free to start",
    free: true,
    line: "The whole storefront — every Space, one tap each.",
    go: "Browse all Spaces →",
  },
];

const jobs = [
  {
    trade: "The florist",
    job: "Thank-yous to this week's customers — written, approved, in the mail before she locks up.",
  },
  {
    trade: "The groomer",
    job: "Rebooking reminders to every client who hasn't been back in six weeks.",
  },
  {
    trade: "The contractor",
    job: "Three open quotes chased, replies lined up side by side, ready for his yes.",
  },
];

const promises = [
  { title: "Nothing spends quietly", body: "Every action is quoted before it runs. Short on credits? It stops and says so." },
  { title: "Nothing goes out without you", body: "No post, card or email leaves on the agent's judgment. You approve the item, not the idea." },
  { title: "It works for you, not us", body: "Your accounts, your keys, your credits. No retainer, no subscription." },
];

export default async function HomePage() {
  // /home is the default page for signed-in users (Dave, 2026-12-03
  // 22:04, d2ec0a2 — preserved through this re-skin): a REAL signed
  // session (cookie → existing user row, the first branch of
  // getWhopUser — never the anonymous operator fallback) landing on /
  // goes straight to /home, server-side, so there is no flash of the
  // public page. Signed-out visitors fall through to the public
  // homepage below; a lookup failure also falls through — the public
  // page never breaks because a session read did.
  const sessionUserId = await getSessionUserId().catch(() => null);
  if (sessionUserId) {
    const user = await db.user
      .findUnique({ where: { id: sessionUserId }, select: { id: true } })
      .catch(() => null);
    if (rootLanding(sessionUserId, Boolean(user)) === HOME_HREF) redirect(HOME_HREF);
  }

  return (
    <div className={styles.page}>
      <link rel="stylesheet" href={FONT_LINK} />
      <RefStash />
      <div className={styles.width}>
        <header className={styles.siteNav}>
          <Link href="/" translate="no" className={styles.wordmark}>
            Plunder <span>&amp;</span> Riffle
          </Link>
          <nav aria-label="Main" className={styles.navLinks}>
            <Link href="/#offers" className={styles.navText}>
              The offers
            </Link>
            <Link href="/#the-job" className={styles.navText}>
              The job
            </Link>
            <Link href="/#how" className={styles.navText}>
              How it works
            </Link>
            <AdminNavLink />
            {/* Log in (Dave, 2026-12-03 22:04 — in the nav bar):
                this page only renders for signed-out visitors (a
                signed-in session redirected to /home above), so the
                button renders server-side with the page — no wait
                for a client session read. Same Whop sign-in route
                as <LoginNavLink> elsewhere. */}
            <a href={LOGIN_HREF} className={styles.btnGhost}>
              Log in
            </a>
            <CtaTracker href={START_HREF} className={styles.btn}>
              Start free
            </CtaTracker>
          </nav>
        </header>
      </div>

      <main>
        {/* ── Hero: one job, finished tonight (trade-neutral) ── */}
        <section aria-labelledby="hero-heading" className={styles.hero}>
          <div className={`${styles.width} ${styles.heroInner}`}>
            <div>
              <p className={styles.eyebrow}>Day 0 · the win is a finished job</p>
              <h1 id="hero-heading">
                Your own AI agent finishes the job you <em>keep putting off.</em>
              </h1>
              <p className={styles.heroCopy}>
                Sign in with Whop, answer three questions, and{" "}
                <strong>one real job gets done tonight</strong> — thank-yous written, quotes chased, reminders sent.
                You approve every item before it leaves.
              </p>
              <div className={styles.heroActions}>
                <StartButton />
                <span className={styles.heroMeta}>Free to join · One sitting · Nothing to install</span>
              </div>
              <p className={styles.heroSignin}>
                Already joined? <Link href={START_HREF}>Sign in</Link>
              </p>
            </div>

            <div className={styles.winCard}>
              <h2>Today&apos;s win</h2>
              <p className={styles.winBig}>
                <span className={styles.winNum}>1</span>
                <span className={styles.winTitle}>job finished tonight</span>
              </p>
              <dl className={styles.winRows}>
                <div>
                  <dt>The job</dt>
                  <dd>yours — picked tonight</dd>
                </div>
                <div>
                  <dt>Who does it</dt>
                  <dd>your Muse</dd>
                </div>
                <div>
                  <dt>Who approves it</dt>
                  <dd>you, item by item</dd>
                </div>
              </dl>
            </div>
          </div>
        </section>

        {/* ── 01 · The offers grid — previews carry the meaning ── */}
        <section id="offers" aria-labelledby="offers-heading" className={`${styles.width} ${styles.section}`}>
          <div className={styles.sectionHead}>
            <p className={styles.eyebrow}>01 · The offers</p>
            <h2 id="offers-heading">
              Pick the job. <em>Tap the page.</em>
            </h2>
          </div>
          <div className={styles.grid}>
            {offers.map((o) => (
              <a key={o.name} className={styles.cell} href={o.href}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={o.img} alt={o.alt} loading="lazy" />
                <div className={styles.cellBody}>
                  <div className={styles.cellTop}>
                    <h3>{o.name}</h3>
                    <span className={`${styles.chip} ${o.free ? styles.chipFree : ""}`}>{o.chip}</span>
                  </div>
                  <p>{o.line}</p>
                  <span className={styles.cellGo}>{o.go}</span>
                </div>
              </a>
            ))}
          </div>

          {/* ── The Muse Factory band (Dave, 2026-12-04): the
              lead magnet gets its own band under the grid — enter
              your website, Muse builds the Space around your
              biggest challenge. Free preview; the package unlocks
              when you're ready. ── */}
          <div className={styles.closing}>
            <h2 id="factory-heading">
              The Muse Factory — your website in, <em>your Space out.</em>
            </h2>
            <p className={styles.closingCopy}>
              Enter your website and name your biggest challenge — where the hours disappear each week. Muse
              researches your business, fills your config, and shows you the Space it builds, built around that
              challenge. The preview is free; the full package unlocks when you&apos;re ready.
            </p>
            <Link href="/factory" className={`${styles.btn} ${styles.btnLight} ${styles.btnBig}`}>
              Build my package →
            </Link>
            <p className={styles.closingNote}>
              Free preview · Nothing emailed, nothing posted — your package waits for you on the page.
            </p>
          </div>
        </section>

        {/* ── 02 · One proof: what "a job" means ── */}
        <section id="the-job" aria-labelledby="job-heading" className={`${styles.width} ${styles.section}`}>
          <div className={styles.sectionHead}>
            <p className={styles.eyebrow}>02 · The job</p>
            <h2 id="job-heading">
              A job, not a lesson. <em>Three that finished this week.</em>
            </h2>
          </div>
          <div className={styles.cards3}>
            {jobs.map((j) => (
              <article key={j.trade} className={styles.miniCard}>
                <p className={styles.kicker}>{j.trade}</p>
                <p className={styles.body}>{j.job}</p>
              </article>
            ))}
          </div>
        </section>

        {/* ── 03 · Three promises, then the door ── */}
        <section id="how" aria-labelledby="how-heading" className={`${styles.width} ${styles.section}`}>
          <div className={styles.sectionHead}>
            <p className={styles.eyebrow}>03 · How it works</p>
            <h2 id="how-heading">
              It works <em>while you don&apos;t.</em>
            </h2>
          </div>
          <div className={styles.cards3}>
            {promises.map((p) => (
              <article key={p.title} className={styles.miniCard}>
                <h3 className={styles.title}>{p.title}</h3>
                <p className={styles.bodyMuted}>{p.body}</p>
              </article>
            ))}
          </div>

          <div className={styles.closing}>
            <h2>
              One sitting. <em>One finished job.</em>
            </h2>
            <StartButton />
            <p className={styles.closingNote}>
              Free to join. Your agent runs on your credits and quotes every cost before it spends.
            </p>
          </div>
        </section>
      </main>

      <div className={styles.width}>
        <footer className={styles.footer}>
          <p>Plunder &amp; Riffle · your Muse does the work, you keep the yes</p>
          <Link href={START_HREF}>Start free with Whop</Link>
        </footer>
      </div>
    </div>
  );
}

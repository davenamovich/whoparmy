import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { RefStash } from "@/components/ref-stash";
import { Button } from "@/components/ui/button";
import { CtaTracker } from "@/components/analytics/cta-tracker";
import { AdminNavLink } from "@/components/shell/member-chrome";
import { db } from "@/lib/db";
import { HOME_HREF, LOGIN_HREF, rootLanding } from "@/lib/home-default";
import { getSessionUserId } from "@/lib/session";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Homepage (Dave, 2026-12-03 — option A).
 *
 * Day-0 frame kept: the promise is a finished job tonight, not a course.
 * What changed: the headline now says what the thing IS, and the page is a
 * front door again — hero, one proof, three short promises, one closing CTA.
 * The old page ran 922 words over 6,362px with the signup button below the
 * fold; a first-time visitor read a sales letter and left.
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
  },
};

const START_HREF = "/api/auth/whop?next=/bridge-code";

function StartButton({ label = "Start free with Whop" }: { label?: string }) {
  return (
    <Button asChild size="lg" className="h-14 rounded-full px-9 text-base font-bold shadow-[var(--de-shadow-soft)]">
      <CtaTracker href={START_HREF}>{label}</CtaTracker>
    </Button>
  );
}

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
  // 22:04): a REAL signed session (cookie → existing user row, the
  // first branch of getWhopUser — never the anonymous operator
  // fallback) landing on / goes straight to /home, server-side, so
  // there is no flash of the public page. Signed-out visitors fall
  // through to the public homepage below, byte-for-byte as before;
  // a lookup failure also falls through — the public page never
  // breaks because a session read did.
  const sessionUserId = await getSessionUserId().catch(() => null);
  if (sessionUserId) {
    const user = await db.user
      .findUnique({ where: { id: sessionUserId }, select: { id: true } })
      .catch(() => null);
    if (rootLanding(sessionUserId, Boolean(user)) === HOME_HREF) redirect(HOME_HREF);
  }

  return (
    <div className="paper min-h-screen w-full">
      <RefStash />
      <div className="mx-auto w-full max-w-[1180px] px-5">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
          <Link href="/" translate="no" className="font-display text-[19px] font-extrabold tracking-tight">
            Plunder <span className="text-primary">&amp;</span> Riffle
          </Link>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
            <Link href="/#the-job" className="text-muted-foreground hover:text-foreground">
              The job
            </Link>
            <Link href="/#how" className="text-muted-foreground hover:text-foreground">
              How it works
            </Link>
            <AdminNavLink />
            {/* Log in (Dave, 2026-12-03 22:04 — in the nav bar):
                this page only renders for signed-out visitors (a
                signed-in session redirected to /home above), so the
                button renders server-side with the page — no wait
                for a client session read. Same Whop sign-in route
                and pill styling as <LoginNavLink> elsewhere. */}
            <a
              href={LOGIN_HREF}
              className="rounded-full border border-border px-4 py-1.5 font-semibold text-foreground transition-colors hover:bg-muted"
            >
              Log in
            </a>
          </nav>
        </header>
      </div>

      <main>
        {/* ── Hero: one job, finished tonight ── */}
        <section aria-labelledby="hero-heading" className="bg-[var(--de-ink)] text-[var(--de-ink-on-dark)]">
          <div className="mx-auto w-full max-w-[1180px] px-5 pt-10 pb-14 md:pt-14 md:pb-16">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-[var(--de-steel-on-dark)] uppercase">
              Day 0 · the win is a finished job
            </p>
            <div className="mt-5 grid items-start gap-10 lg:grid-cols-[1.15fr_1fr]">
              <div>
                <h1 id="hero-heading" className="font-display text-[34px] leading-[1.05] font-extrabold tracking-tight md:text-[52px]">
                  Your own AI agent finishes the job you keep putting off.
                </h1>
                <p className="mt-3 max-w-[52ch] text-lg text-[var(--de-steel-on-dark)]">
                  Sign in with Whop, answer three questions, and{" "}
                  <strong className="text-[var(--de-ink-on-dark)]">one real job gets done tonight</strong> — thank-yous
                  written, quotes chased, reminders sent. You approve every item before it leaves.
                </p>
                <div className="mt-5">
                  <StartButton />
                </div>
                <p className="mt-4 font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">
                  Free to join · One sitting · Nothing to install
                </p>
                <p className="mt-3 text-sm text-[var(--de-steel-on-dark)]">
                  Already joined?{" "}
                  <Link href={START_HREF} className="font-semibold text-[var(--de-ink-on-dark)] underline underline-offset-4">
                    Sign in
                  </Link>
                </p>
              </div>

              <div className="rounded-[10px] border border-[var(--de-border-dark)] bg-[var(--de-surface-dark)] p-6">
                <p className="font-mono text-xs font-medium tracking-[0.18em] text-[var(--de-steel-on-dark)] uppercase">
                  Today&apos;s win
                </p>
                <p className="mt-3 flex items-baseline gap-3">
                  <span className="font-display text-[56px] leading-none font-extrabold text-primary">1</span>
                  <span className="font-display text-lg font-extrabold">job finished tonight</span>
                </p>
                <dl className="mt-5 space-y-3 border-t border-[var(--de-border-dark)] pt-4 text-[15px]">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">The job</dt>
                    <dd className="text-right font-semibold">yours — picked tonight</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">Who does it</dt>
                    <dd className="text-right font-semibold">your Muse</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">Who approves it</dt>
                    <dd className="text-right font-semibold">you, item by item</dd>
                  </div>
                </dl>
              </div>
            </div>
          </div>
        </section>

        {/* ── One proof: what "a job" means ── */}
        <section id="the-job" aria-labelledby="job-heading" className="mx-auto w-full max-w-[1180px] px-5 pt-16">
          <h2 id="job-heading" className="font-display text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
            A job, not a lesson. Three that finished this week.
          </h2>
          <ul className="mt-7 grid gap-4 md:grid-cols-3">
            {jobs.map((j) => (
              <li key={j.trade} className="rounded-[10px] border border-border bg-white p-5 shadow-[var(--de-shadow-soft)]">
                <p className="font-mono text-xs font-medium tracking-[0.16em] text-muted-foreground uppercase">{j.trade}</p>
                <p className="mt-3 text-[15px] leading-relaxed">{j.job}</p>
              </li>
            ))}
          </ul>
        </section>

        {/* ── Three promises, then the door ── */}
        <section id="how" aria-labelledby="how-heading" className="mx-auto w-full max-w-[1180px] px-5 pt-14 pb-16">
          <h2 id="how-heading" className="font-display text-[26px] leading-tight font-extrabold tracking-tight md:text-[32px]">
            It works while you don&apos;t.
          </h2>
          <ul className="mt-7 grid gap-4 md:grid-cols-3">
            {promises.map((p) => (
              <li key={p.title} className="rounded-[10px] border border-border bg-white p-5 shadow-[var(--de-shadow-soft)]">
                <p className="text-[15px] font-bold">{p.title}</p>
                <p className="mt-2 text-[14px] leading-relaxed text-muted-foreground">{p.body}</p>
              </li>
            ))}
          </ul>

          <div className="mt-12 rounded-[10px] border border-border bg-white p-8 text-center shadow-[var(--de-shadow-soft)]">
            <p className="font-display text-[24px] leading-tight font-extrabold tracking-tight md:text-[30px]">
              One sitting. One finished job.
            </p>
            <div className="mt-5 flex justify-center">
              <StartButton />
            </div>
            <p className="mt-4 text-sm text-muted-foreground">
              Free to join. Your agent runs on your credits and quotes every cost before it spends.
            </p>
          </div>
        </section>
      </main>

      <div className="mx-auto w-full max-w-[1180px] px-5">
        <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border py-8 text-sm text-muted-foreground">
          <p>Plunder &amp; Riffle · your Muse does the work, you keep the yes</p>
          <Link href={START_HREF} className="font-semibold text-foreground underline underline-offset-4">
            Start free with Whop
          </Link>
        </footer>
      </div>
    </div>
  );
}

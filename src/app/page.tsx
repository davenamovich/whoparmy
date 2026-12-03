import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, Check, Factory, Heart, KeyRound, LayoutGrid, MailCheck, ReceiptText } from "lucide-react";
import { RefStash } from "@/components/ref-stash";
import { Button } from "@/components/ui/button";
import { CtaTracker } from "@/components/analytics/cta-tracker";
import { AdminNavLink, LoginNavLink } from "@/components/shell/member-chrome";

export const metadata: Metadata = {
  title: "Plunder & Riffle — day one is a job, not a lesson",
  description:
    "Sign in tonight and five thank-you letters go out — each one painted with the house you're thanking them for. Free to join. Your Muse does the work; nothing goes out without your yes.",
  alternates: { canonical: "/" },
  openGraph: {
    title: "Plunder & Riffle — day one is a job, not a lesson",
    description:
      "You don't finish onboarding. You finish a job. Five thank-you letters, painted, approved by you, in the mail — on day one.",
    url: "/",
    type: "website",
  },
};

// Homepage redesign (Dave, 2026-12-03): sells the finished job, not the
// setup. Day 0 win = five thank-you letters out the door. Structure follows
// Joe's Board Room preview; copy written for a small-business owner who has
// never heard of us. Free-first; no subscription, no token giveaways, no
// replication pitch (Opus calls adopted 2026-12-03). Plumbing preserved:
// RefStash attribution, the Whop sign-in route, PostHog (layout + CTA
// tracker), Admin/Login nav behaviour, no Connect/Bridge nav items.

const START_HREF = "/api/auth/whop?next=/bridge-code";

function StartButton({ label = "Start free with Whop", compact = false }: { label?: string; compact?: boolean }) {
  return (
    <Button asChild size="lg" className={compact ? "h-10 rounded-full px-5 font-semibold shadow-[var(--de-shadow-soft)]" : "h-14 rounded-full px-9 text-base font-bold shadow-[var(--de-shadow-soft)]"}>
      <CtaTracker href={START_HREF}>{label}</CtaTracker>
    </Button>
  );
}

function PlainButton({ href, label }: { href: string; label: string }) {
  return (
    <Button asChild size="lg" className="h-14 rounded-full px-9 text-base font-bold shadow-[var(--de-shadow-soft)]">
      <Link href={href}>{label}</Link>
    </Button>
  );
}

const firstDay = [
  {
    time: "0:00",
    title: "You sign in on Whop",
    body: "One tap. No form, no password to invent, nothing to download.",
  },
  {
    time: "0:05",
    title: "Your Muse asks three questions",
    body: "Whose house. Whose name. What it's for. That's the whole intake.",
  },
  {
    time: "0:20",
    title: "Your Space gets built",
    body: "Not configured — built. The paint chain, the letter, the mail lane, already installed and wired to your accounts.",
  },
  {
    time: "0:40",
    title: "Five letters are written",
    body: "Each one carries a painted house and your name on it. You read them. You change what you don't like.",
  },
  {
    time: "0:55",
    title: "You tap yes",
    body: "They're printed and mailed for you. A few days later the first one lands on a doorstep, and the loop has started.",
  },
];

const threeThings = [
  {
    icon: Factory,
    tag: "built, not configured",
    title: "The Muse Factory",
    body: "Your Space isn't a template you fill in. It's a factory that stamps one out for your job — realtor, lender, groomer, whatever you do — with the skills already installed and the order to install them in.",
  },
  {
    icon: LayoutGrid,
    tag: "one per job",
    title: "Spaces",
    body: "One Space per job. Closing gifts. Listing films. Gratitude. Each one does a thing you can point at, and each one keeps your accounts and your credits.",
  },
  {
    icon: Heart,
    tag: "paint once, mail five",
    title: "Gratitude",
    body: "The Thank You Engine. Paint the house once — watercolor, ink, oil — and every letter after it carries that painting. Addresses, names, postage: handled. Your yes: still required.",
  },
];

const fiveLetters = [
  "the house you just closed",
  "the referral that got you there",
  "the client from last spring",
  "the agent who sent you one",
  "the one you keep forgetting",
];

const dealPoints = [
  {
    icon: ReceiptText,
    title: "Nothing spends quietly",
    body: "Every action is quoted before it runs. If credits run short, it stops and says so.",
  },
  {
    icon: MailCheck,
    title: "Nothing goes out without you",
    body: "No post, no letter, no email leaves on the agent's judgment. You approve the item, not the idea.",
  },
  {
    icon: KeyRound,
    title: "Your agent works for you",
    body: "It runs on your keys and your credits. We're not holding your work hostage to a subscription.",
  },
];

const setupPoints = [
  "Your highest-value Space, built and wired to your accounts",
  "Your first real job, run together, start to finish",
  "Your Muse trained on how you work",
  "Then it's yours — no retainer, no subscription",
];

export default function HomePage() {
  return (
    <div className="paper min-h-screen w-full">
      <RefStash />
      <div className="mx-auto w-full max-w-[1180px] px-5">
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
          <Link href="/" translate="no" className="font-display text-[19px] font-extrabold tracking-tight">
            Plunder <span className="text-primary">&amp;</span> Riffle
          </Link>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
            <Link href="/#first-day" className="text-muted-foreground hover:text-foreground">The first day</Link>
            <Link href="/#why-five" className="text-muted-foreground hover:text-foreground">Why five</Link>
            <Link href="/#beta" className="text-muted-foreground hover:text-foreground">The beta</Link>
            {/* Admin door: operator sessions only, hidden otherwise.
                Log in: logged-out visitors only (Dave, 2026-12-02).
                Connect + Bridge nav items stay removed (Dave, 2026-12-03):
                members get everything on /home. */}
            <AdminNavLink />
            <LoginNavLink />
          </nav>
        </header>
      </div>

      <main>
        {/* ——— Hero: the win is a job finished ——— */}
        <section aria-labelledby="hero-heading" className="bg-[var(--de-ink)] text-[var(--de-ink-on-dark)]">
          <div className="mx-auto w-full max-w-[1180px] px-5 pt-14 pb-16 md:pt-20 md:pb-20">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-[var(--de-steel-on-dark)] uppercase">
              Day 0 · the win is a job finished
            </p>
            <div className="mt-6 grid items-start gap-10 lg:grid-cols-[1.25fr_1fr]">
              <div>
                <h1 id="hero-heading" className="font-display text-[40px] leading-[1.02] font-extrabold tracking-tight md:text-[64px]">
                  You don&apos;t finish onboarding. You finish <span className="text-primary">a job</span>.
                </h1>
                <p className="mt-5 max-w-[56ch] text-lg text-[var(--de-steel-on-dark)]">
                  Sign in tonight and <strong className="text-[var(--de-ink-on-dark)]">five thank-you letters go out</strong> — each one
                  painted with the house you&apos;re thanking them for. Not a course. Not a setup wizard. A stack of
                  finished work on the table before you go to bed.
                </p>
                <div className="mt-8">
                  <StartButton />
                </div>
                <p className="mt-4 font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">
                  Free to join · One sitting · Nothing to install
                </p>
                <p className="mt-4 text-sm text-[var(--de-steel-on-dark)]">
                  Already joined?{" "}
                  <Link href={START_HREF} className="font-semibold text-[var(--de-ink-on-dark)] underline underline-offset-4">
                    Sign in
                  </Link>
                </p>
              </div>

              {/* The job ticket */}
              <div className="rounded-[10px] border border-[var(--de-border-dark)] bg-[var(--de-surface-dark)] p-6">
                <p className="font-mono text-xs font-medium tracking-[0.18em] text-[var(--de-steel-on-dark)] uppercase">
                  Today&apos;s win
                </p>
                <p className="mt-4 flex items-baseline gap-3">
                  <span className="font-display text-[64px] leading-none font-extrabold text-primary">5</span>
                  <span className="font-display text-xl font-extrabold">letters out the door</span>
                </p>
                <dl className="mt-6 space-y-3 border-t border-[var(--de-border-dark)] pt-5 text-[15px]">
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">Painted</dt>
                    <dd className="text-right font-semibold">the houses, from your photos</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">Written</dt>
                    <dd className="text-right font-semibold">in your voice, signed by you</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">Your yes</dt>
                    <dd className="text-right font-semibold">required</dd>
                  </div>
                  <div className="flex items-baseline justify-between gap-4">
                    <dt className="text-[var(--de-steel-on-dark)]">Cost per letter</dt>
                    <dd className="text-right font-semibold">quoted first</dd>
                  </div>
                </dl>
              </div>
            </div>

            {/* The engine strip: in → engine → out */}
            <div role="group" className="mt-14 grid items-stretch gap-3 md:grid-cols-[1fr_auto_1.2fr_auto_1fr]" aria-label="How work moves through the engine">
              <div className="rounded-[10px] border border-[var(--de-border-dark)] px-5 py-4">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">In</p>
                <p className="mt-1.5 font-display text-[17px] font-extrabold">Your customers. Your photos.</p>
              </div>
              <div aria-hidden="true" className="hidden items-center justify-center md:flex">
                <ArrowRight className="size-5 text-[var(--de-steel-on-dark)]" />
              </div>
              <div className="rounded-[10px] border border-[var(--de-teal)] px-5 py-4">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">The engine</p>
                <p className="mt-1.5 font-display text-[17px] font-extrabold">Muse paints, writes, addresses</p>
              </div>
              <div aria-hidden="true" className="hidden items-center justify-center md:flex">
                <ArrowRight className="size-5 text-[var(--de-steel-on-dark)]" />
              </div>
              <div className="rounded-[10px] border border-[var(--de-border-dark)] px-5 py-4">
                <p className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">Out</p>
                <p className="mt-1.5 font-display text-[17px] font-extrabold">Five letters in the mail</p>
              </div>
            </div>
          </div>
        </section>

        <div className="mx-auto w-full max-w-[1180px] px-5">
          {/* ——— The first day, hour by hour ——— */}
          <section id="first-day" aria-labelledby="first-day-heading" className="mt-[72px]">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">The first day, hour by hour</p>
            <h2 id="first-day-heading" className="mt-3 font-display text-[32px] leading-tight font-extrabold tracking-tight md:text-[40px]">
              No 90-day plan. One evening.
            </h2>
            <p className="mt-3 max-w-[62ch] text-muted-foreground">
              This is the shape of it. Your Muse asks, builds, and writes — you read and approve. Nothing leaves without your yes.
            </p>
            <ol className="mt-8 grid gap-4 md:grid-cols-2 lg:grid-cols-5">
              {firstDay.map((step) => (
                <li key={step.time} className="rounded-[10px] border border-border bg-card p-5">
                  <span className="font-mono text-sm font-semibold text-[var(--de-teal)]">{step.time}</span>
                  <h3 className="mt-2.5 font-display text-[17px] leading-snug font-extrabold">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
          </section>

          {/* ——— Three things, plainly ——— */}
          <section aria-labelledby="plainly-heading" className="mt-[72px]">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">What you&apos;re actually getting</p>
            <h2 id="plainly-heading" className="mt-3 font-display text-[32px] leading-tight font-extrabold tracking-tight md:text-[40px]">
              Three things, plainly.
            </h2>
            <p className="mt-3 max-w-[62ch] text-muted-foreground">No dashboard tour. These are the parts that do the work.</p>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {threeThings.map((item, index) => (
                <article key={item.title} className="rounded-[10px] border border-border bg-card p-6">
                  <div className="flex items-center justify-between">
                    <item.icon aria-hidden="true" className="size-6 text-[var(--de-teal)]" />
                    <span aria-hidden="true" className="font-display text-sm font-extrabold text-muted-foreground">0{index + 1}</span>
                  </div>
                  <h3 className="mt-4 font-display text-[22px] font-extrabold">{item.title}</h3>
                  <p className="mt-2 text-[15px] text-muted-foreground">{item.body}</p>
                  <p className="mt-4 font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-teal)] uppercase">{item.tag}</p>
                </article>
              ))}
            </div>
          </section>
        </div>

        {/* ——— Why five ——— */}
        <section id="why-five" aria-labelledby="why-five-heading" className="mt-[72px] bg-[var(--de-ink)] text-[var(--de-ink-on-dark)]">
          <div className="mx-auto w-full max-w-[1180px] px-5 py-16 md:py-20">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-[var(--de-steel-on-dark)] uppercase">Why five</p>
            <h2 id="why-five-heading" className="mt-3 max-w-[22ch] font-display text-[32px] leading-tight font-extrabold tracking-tight md:text-[40px]">
              A hundred letters is a project. Five is a Tuesday.
            </h2>
            <p className="mt-3 max-w-[62ch] text-[var(--de-steel-on-dark)]">
              We&apos;re not going to hand you a to-do list and call it progress. The day has a finish line you can actually cross.
            </p>
            <ol className="mt-10 grid gap-3 md:grid-cols-2 lg:grid-cols-5">
              {fiveLetters.map((letter, index) => (
                <li key={letter} className="rounded-[10px] border border-[var(--de-border-dark)] bg-[var(--de-surface-dark)] p-5">
                  <span className="font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">
                    Letter 0{index + 1}
                  </span>
                  <p className="mt-2.5 font-display text-[17px] leading-snug font-extrabold">{letter}</p>
                </li>
              ))}
            </ol>
            <p className="mt-8 max-w-[62ch] text-[var(--de-steel-on-dark)]">
              Five out the door beats fifty planned. That&apos;s the whole argument for starting today instead of reading about starting.
            </p>
          </div>
        </section>

        <div className="mx-auto w-full max-w-[1180px] px-5">
          {/* ——— The beta ——— */}
          <section id="beta" aria-labelledby="beta-heading" className="mt-[72px]">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">The beta</p>
            <h2 id="beta-heading" className="mt-3 max-w-[26ch] font-display text-[32px] leading-tight font-extrabold tracking-tight md:text-[40px]">
              We&apos;re letting people in while it&apos;s still being built.
            </h2>
            <p className="mt-3 max-w-[62ch] text-muted-foreground">
              Beta testers get their Space built with Muse, in exchange for using it on real work and telling us exactly
              what breaks. That&apos;s the trade — you get the work done on day one, we get the truth about what&apos;s rough.
            </p>
            <div className="mt-8 grid gap-4 md:grid-cols-2">
              <article className="rounded-[10px] border border-border bg-card p-6">
                <h3 className="font-display text-[20px] font-extrabold">What a tester gets</h3>
                <p className="mt-2 text-[15px] text-muted-foreground">
                  One Space, built and wired to your accounts. Your first run of letters through the mail, with every cost
                  quoted before it spends. A direct line to the person who built it.
                </p>
              </article>
              <article className="rounded-[10px] border border-border bg-card p-6">
                <h3 className="font-display text-[20px] font-extrabold">What we ask</h3>
                <p className="mt-2 text-[15px] text-muted-foreground">
                  Use it for a real job, not a demo. Then tell us where it stalled — in plain words, no survey.
                </p>
              </article>
            </div>
            <div className="mt-8">
              {/* No Space Launch Pad / beta route exists in the app yet, so the
                  beta CTA rides the Whop sign-in route (flagged in the build
                  report, 2026-12-03). Repoint when the Launch Pad ships. */}
              <PlainButton href={START_HREF} label="Apply for the beta" />
            </div>
          </section>

          {/* ——— First Win Setup (Opus bridge product, adopted 2026-12-03) ——— */}
          <section aria-labelledby="setup-heading" className="mt-[72px] rounded-[10px] bg-[var(--de-ink)] px-6 py-12 text-[var(--de-ink-on-dark)] md:px-10">
            <div className="grid items-start gap-10 lg:grid-cols-[1.2fr_1fr]">
              <div>
                <p className="font-mono text-xs font-medium tracking-[0.18em] text-[var(--de-steel-on-dark)] uppercase">First Win Setup</p>
                <h2 id="setup-heading" className="mt-3 font-display text-[30px] leading-tight font-extrabold tracking-tight md:text-[36px]">
                  Want the first win done with you?
                </h2>
                <p className="mt-3 max-w-[52ch] text-[var(--de-steel-on-dark)]">
                  We set up your highest-value Space, run the first job with you, train your Muse, and hand it over.
                  One sitting, one time — then it runs the way everything here runs: with your yes.
                </p>
                <p className="mt-6 flex items-baseline gap-3">
                  <span className="font-display text-[40px] leading-none font-extrabold text-primary">$397</span>
                  <span className="text-[var(--de-steel-on-dark)]">one time · join free first, add the setup when you&apos;re in</span>
                </p>
                <div className="mt-7">
                  <StartButton />
                </div>
              </div>
              <ul className="space-y-3.5 lg:pt-10">
                {setupPoints.map((point) => (
                  <li key={point} className="flex gap-3 text-[15px]">
                    <Check aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-primary" />
                    <span>{point}</span>
                  </li>
                ))}
              </ul>
            </div>
          </section>

          {/* ——— The deal, plainly ——— */}
          <section aria-labelledby="deal-heading" className="mt-[72px]">
            <p className="font-mono text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">The deal, plainly</p>
            <h2 id="deal-heading" className="mt-3 font-display text-[32px] leading-tight font-extrabold tracking-tight md:text-[40px]">
              Your accounts. Your credits. Your yes.
            </h2>
            <div className="mt-8 grid gap-4 md:grid-cols-3">
              {dealPoints.map((point) => (
                <article key={point.title} className="rounded-[10px] border border-border bg-card p-6">
                  <point.icon aria-hidden="true" className="size-6 text-[var(--de-teal)]" />
                  <h3 className="mt-4 font-display text-[19px] font-extrabold">{point.title}</h3>
                  <p className="mt-1.5 text-[15px] text-muted-foreground">{point.body}</p>
                </article>
              ))}
            </div>
          </section>

          {/* ——— Final CTA ——— */}
          <section aria-labelledby="final-heading" className="mt-[72px] mb-[72px] rounded-[10px] bg-[var(--de-ink)] px-6 py-14 text-center text-[var(--de-ink-on-dark)]">
            <h2 id="final-heading" className="mx-auto max-w-[24ch] font-display text-[32px] leading-tight font-extrabold tracking-tight md:text-[40px]">
              Tonight you could have five letters in the mail.
            </h2>
            <p className="mx-auto mt-3 max-w-[52ch] text-[var(--de-steel-on-dark)]">
              Or you could read about it for another month. One of those is a win for the day.
            </p>
            <div className="mt-8">
              <StartButton />
            </div>
            <p className="mt-5 font-mono text-xs font-medium tracking-[0.14em] text-[var(--de-steel-on-dark)] uppercase">
              Free to join · Your agent runs on your credits · Every cost quoted first
            </p>
          </section>

          <footer className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-border pb-10">
            <p className="pt-5 font-display text-[15px] font-extrabold tracking-tight">
              Plunder <span className="text-primary">&amp;</span> Riffle
            </p>
            <nav aria-label="More from Plunder and Riffle" className="flex flex-wrap gap-x-5 gap-y-2 pt-5 text-sm font-medium">
              <Link href="/thankyouengine" className="text-muted-foreground hover:text-foreground">Thank You Engine</Link>
              <Link href="/realtors" className="text-muted-foreground hover:text-foreground">For realtors</Link>
              <Link href="/closinggift" className="text-muted-foreground hover:text-foreground">Closing gifts</Link>
              <Link href="/spaces" className="text-muted-foreground hover:text-foreground">All Spaces</Link>
            </nav>
            <p className="w-full pt-2 text-[13px] text-muted-foreground">© 2026 Plunder &amp; Riffle. Muse is the workhouse; Whop is the front door.</p>
          </footer>
        </div>
      </main>
    </div>
  );
}

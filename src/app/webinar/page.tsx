import type { Metadata } from "next";
import Link from "next/link";
import { RefStash } from "@/components/ref-stash";
import { WebinarShareBox, WebinarStartButton } from "@/components/webinar-ref";
import { AdminNavLink, LoginNavLink } from "@/components/shell/member-chrome";

/**
 * /webinar — THE 95% WINDOW watch + share page (Dave, 2026-12-01).
 *
 * The webinar lives on YouTube (durable); this page is the referral
 * surface: watch it here, then share it with your own code riding the
 * link (components/webinar-ref.tsx, stash = lib/ref-stash "wa_ref").
 * Copy discipline (script + pack, goals/reusable-webinar-creator):
 * the 95% is told as the 100-people illustration, never as a sourced
 * stat; the trade builds are labelled example builds; no earnings
 * claims; food is "sponsor covers the food at a sponsored meetup",
 * never a blanket free-food promise. There is no meetup door on the
 * site yet, so the meetup CTA takes the homepage's main conversion
 * path (/build) like everything else.
 */

export const metadata: Metadata = {
  title: "THE 95% WINDOW — Plunder & Riffle",
  description:
    "A 15-minute webinar for the people AI forgot: stylists, truckers, realtors, teachers. Come hungry. Leave built. December is when you get ahead of them.",
};

const trades = [
  {
    title: "The hair stylist",
    body: "One chair photo in → a week of posts + a 90-day win-back list out.",
  },
  {
    title: "The trucker",
    body: "One load-sheet photo in → paperwork filed + broker updates drafted out.",
  },
  {
    title: "The realtor",
    body: "One old lead list in → personal re-openers drafted + a listing pack out.",
  },
  {
    title: "The teacher",
    body: "One topic in → a plan, levelled worksheets + parent-email drafts out.",
  },
];

const meetupSteps = [
  {
    title: "Eat first",
    body: "At a sponsored meetup, a sponsor covers the food. Attention is earned fed — you bring your phone and your one pain.",
  },
  {
    title: "Watch one live build",
    body: "The host's pain, built in front of the room. Peer proof, not a pitch deck.",
  },
  {
    title: "Get set up",
    body: "Your Muse connected on your own account, your world in from one link, a starter prompt in hand.",
  },
  {
    title: "Leave built",
    body: "Your one pain — the thing that eats your time, money, or headspace — built into a working solution before you leave.",
  },
];

export default function WebinarPage() {
  return (
    <div className="paper min-h-screen w-full">
      <div className="mx-auto w-full max-w-[1180px] px-5 pb-[72px]">
        <RefStash />
        <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
          <Link href="/" translate="no" className="font-display text-[19px] font-extrabold tracking-tight">
            Plunder <span className="text-primary">&amp;</span> Riffle
          </Link>
          <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
            <Link href="/#outcomes" className="text-muted-foreground hover:text-foreground">Outcomes</Link>
            <Link href="/#how-it-works" className="text-muted-foreground hover:text-foreground">How it works</Link>
            <Link href="/bridge-code" className="text-muted-foreground hover:text-foreground">Connect</Link>
            <Link href="/bridge-code" className="text-muted-foreground hover:text-foreground">Bridge</Link>
            {/* Admin door: operator sessions only, hidden otherwise.
                Log in: logged-out visitors only (Dave, 2026-12-02). */}
            <AdminNavLink />
            <LoginNavLink />
            <WebinarStartButton compact />
          </nav>
        </header>

        <main>
          <section aria-label="Watch the webinar" className="pt-11">
            <p className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">A 15-minute webinar</p>
            <h1 className="mt-3 font-display text-[40px] leading-[1.02] font-extrabold tracking-tight md:text-[56px]">
              THE 95% WINDOW
            </h1>
            <p className="mt-4 max-w-[56ch] text-lg text-muted-foreground">
              Come hungry. Leave built. Picture a room of 100 people — the stylist, the trucker, the
              realtor, the teacher. Ask who is really using AI every day, and almost every hand stays
              down. Not ability. Not price. Nobody ever sat next to them and built the first thing.
            </p>
            <div className="mt-8 overflow-hidden rounded-[32px] border border-border bg-black shadow-[var(--de-shadow-soft)]">
              <iframe
                src="https://www.youtube.com/embed/zHQtn-nSpjk"
                title="THE 95% WINDOW — webinar video"
                className="aspect-video w-full"
                loading="lazy"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                referrerPolicy="strict-origin-when-cross-origin"
                allowFullScreen
              />
            </div>
            <div className="mt-6 flex flex-wrap items-center gap-4">
              <WebinarStartButton />
              <p className="text-sm text-muted-foreground">Free to join on Whop. Set up in one sitting.</p>
            </div>
          </section>

          <section aria-label="Name your one pain" className="mt-[72px]">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Name your one pain</h2>
            <p className="mt-3 max-w-[62ch] text-lg text-muted-foreground">
              Nobody&apos;s pain was ever &ldquo;I don&apos;t know AI.&rdquo; Every pain was a specific,
              nameable, buildable thing. Example builds from the webinar — the build we&apos;d do in
              the room for each trade:
            </p>
            <ul className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {trades.map((trade) => (
                <li key={trade.title} className="rounded-3xl border border-border bg-card p-[22px] shadow-[var(--de-shadow-soft)]">
                  <h3 className="font-display text-[19px] font-extrabold">{trade.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{trade.body}</p>
                </li>
              ))}
            </ul>
            <p className="mt-4 text-sm text-muted-foreground">
              Yours doesn&apos;t have to be one of these. Any pain counts — the one thing that eats
              your time, your money, or your headspace.
            </p>
          </section>

          <section aria-label="Muse Meetups" className="mt-[72px]">
            <h2 className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">Muse Meetups</h2>
            <p className="mt-3 max-w-[62ch] text-lg text-muted-foreground">
              The webinar ends in a room. A Muse Meetup is a local business hosting an evening where
              you don&apos;t watch a demo — you leave with your Muse set up and your #1 pain already
              built. Any city, any venue, any trade, any person with one pain.
            </p>
            <ol className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
              {meetupSteps.map((step, index) => (
                <li key={step.title} className="rounded-3xl border border-border bg-card p-[22px] shadow-[var(--de-shadow-soft)]">
                  <span aria-hidden="true" className="font-display text-sm font-extrabold text-primary">0{index + 1}</span>
                  <h3 className="mt-2 font-display text-[19px] font-extrabold">{step.title}</h3>
                  <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
                </li>
              ))}
            </ol>
            <div className="mt-6">
              <WebinarStartButton label="Get set up like a meetup guest" />
            </div>
          </section>

          <section aria-label="Share this webinar" className="mx-auto mt-[72px] max-w-[760px]">
            <h2 className="text-center font-display text-[26px] font-extrabold">Pass the window on</h2>
            <div className="mt-6">
              <WebinarShareBox />
            </div>
          </section>

          <section className="mt-20 rounded-[32px] bg-[var(--de-ink)] px-5 py-12 text-center text-[var(--de-ink-on-dark)]">
            <h2 className="font-display text-[30px] leading-tight font-extrabold">January is when everyone starts.</h2>
            <p className="mt-2.5 mb-6 text-[var(--de-steel-on-dark)]">Your head start is still on the table — but only while it&apos;s early.</p>
            <WebinarStartButton />
          </section>
        </main>

        <footer className="mt-14 text-center">
          <p className="font-display text-[17px] font-extrabold">December is when you get ahead of them.</p>
          <p className="mt-2 text-sm text-muted-foreground">Plunder &amp; Riffle · THE 95% WINDOW · Come hungry. Leave built.</p>
        </footer>
      </div>
    </div>
  );
}

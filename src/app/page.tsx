import Link from "next/link";
import { StoryboardStage } from "@/components/storyboard-stage";
import { RefStash } from "@/components/ref-stash";
import { Button } from "@/components/ui/button";
import { CtaTracker } from "@/components/analytics/cta-tracker";

const steps = [
  {
    title: "Join on Whop",
    body: "One tap. No form, no password here.",
  },
  {
    title: "Tell it your business",
    body: "One input: your URL. We research the rest.",
  },
  {
    title: "Connect your agent",
    body: "One pairing code, one paste into your Muse. Send “start.”",
  },
  {
    title: "Your agent goes to work",
    body: "It makes the first piece — and waits for your yes.",
  },
];

const trust = [
  {
    title: "Nothing goes out without your yes.",
    body: "Your agent makes it. You approve it.",
  },
  {
    title: "Yours alone.",
    body: "Its own key, your credits, your accounts.",
  },
  {
    title: "Your conversations stay yours.",
    body: "We see the work, not the chat.",
  },
];

const faqs = [
  {
    q: "How do I join?",
    a: "Tap Start your agent, sign in with Whop. Whop is the front door — nothing to fill in here.",
  },
  {
    q: "How does my agent connect?",
    a: "Your connect screen shows a one-time pairing code. Paste its message into your Muse, send “start” — done. Can't use a code? The same screen has a copyable agent link.",
  },
  {
    q: "What does it cost?",
    a: "Your agent runs on your credits and quotes the exact cost before spending any. Setup steps earn credits — 500 pieces in all.",
  },
  {
    q: "I don't have Muse. Can I still join?",
    a: "Yes — Lane B runs your agent on Agent37: your account, your key, same Whop door.",
  },
];

const poweredBy = [
  { name: "Muse", role: "your agent, the workhouse" },
  { name: "Whop", role: "the front door" },
  { name: "Plunder & Riffle", role: "the engine" },
  { name: "Opus", role: "the hard critique" },
  { name: "Fable", role: "the creative angle" },
  { name: "Codex", role: "the builder" },
];

function Ribbon() {
  return (
    <svg aria-hidden="true" viewBox="0 0 1200 36" preserveAspectRatio="none" className="mt-14 h-9 w-full">
      <path d="M0 22 C 150 4, 300 34, 450 16 S 750 4, 900 20 S 1100 30, 1200 12" fill="none" stroke="#e8a33d" strokeWidth="5" strokeLinecap="round" />
      <path d="M0 30 C 200 14, 380 36, 580 22 S 900 10, 1200 26" fill="none" stroke="#147d7a" strokeWidth="3" strokeLinecap="round" opacity="0.65" />
    </svg>
  );
}

function StartButton({ compact = false }: { compact?: boolean }) {
  return (
    <Button asChild size="lg" className={compact ? "h-10 rounded-full px-5 font-semibold shadow-[var(--de-shadow-soft)]" : "h-14 rounded-full px-9 text-base font-bold shadow-[var(--de-shadow-soft)]"}>
      <CtaTracker href="/build">Start your agent</CtaTracker>
    </Button>
  );
}

export default function HomePage() {
  return (
    <div className="paper min-h-screen w-full">
    <div className="mx-auto w-full max-w-[1180px] px-5 pb-[72px]">
      <RefStash />
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
        <Link href="/" translate="no" className="font-display text-[19px] font-extrabold tracking-tight">
          Plunder <span className="text-primary">&amp;</span> Riffle
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
          <Link href="/#how-it-works" className="text-muted-foreground hover:text-foreground">How it works</Link>
          <Link href="/bridge-code" className="text-muted-foreground hover:text-foreground">Connect</Link>
          <Link href="/bridge-code" className="text-muted-foreground hover:text-foreground">Bridge</Link>
          <StartButton compact />
        </nav>
      </header>

      <main>
        <section aria-label="Super Muse teaser" className="pt-6">
          <video
            className="mx-auto aspect-[3/2] w-full max-w-[880px] rounded-[32px] border border-border bg-black shadow-[var(--de-shadow-soft)]"
            src="/hero/super-muse-teaser.mp4"
            poster="/hero/super-muse-poster.jpg"
            autoPlay
            muted
            loop
            playsInline
            controls
            preload="metadata"
          >
            <track kind="captions" src="/hero/super-muse-captions.vtt" srcLang="en" label="English" default />
          </video>
          <p className="mt-3 text-center text-sm text-muted-foreground">
            Everyone starts out with Muse. <strong className="text-foreground">You need Super Muse</strong> — powered by Plunder &amp; Riffle.
          </p>
        </section>

        <div className="grid items-center gap-10 pt-11 md:grid-cols-[1.05fr_0.95fr] md:gap-11">
          <div>
            <h1 className="font-display text-[40px] leading-[1.02] font-extrabold tracking-tight md:text-[56px]">
              Your marketing stops every time you get busy.
            </h1>
            <p className="mt-4 max-w-[56ch] text-lg text-muted-foreground">
              Your own agent keeps it going. Your accounts, your credits, your yes on every item.
            </p>
            <div className="mt-6"><StartButton /></div>
            <p className="mt-3 text-sm text-muted-foreground">Free to join on Whop. One sitting to set up.</p>
            <p className="mt-2 text-sm text-muted-foreground">
              Already joined? <Link href="/bridge-code" className="font-semibold text-foreground underline underline-offset-4">Connect your agent</Link> · <Link href="/bridge-code" className="font-semibold text-foreground underline underline-offset-4">Bridge &amp; pairing code</Link>
            </p>
            <p className="mt-5 inline-block rounded-full border border-accent/40 bg-white px-4 py-1.5 text-[13px] font-semibold text-foreground shadow-[var(--de-shadow-soft)]">
              For businesses of one to five — where you&apos;re the marketing department
            </p>
            <p className="mt-5 text-sm text-muted-foreground">
              Works with <strong className="text-foreground">Muse</strong> — or <strong className="text-foreground">Agent37</strong> if you don&apos;t have one yet.
            </p>
          </div>
          <StoryboardStage />
        </div>

        <section aria-label="Powered by" className="mt-16">
          <h2 className="text-center font-mono text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase">Powered by</h2>
          <ul className="mt-4 flex flex-wrap items-stretch justify-center gap-2.5">
            {poweredBy.map((item) => (
              <li key={item.name} className="flex items-baseline gap-2 rounded-full border border-border bg-white py-2.5 pr-5 pl-5 shadow-[var(--de-shadow-soft)]">
                <span className="font-display text-[15px] font-extrabold whitespace-nowrap">{item.name}</span>
                <span className="text-[13px] whitespace-nowrap text-muted-foreground">{item.role}</span>
              </li>
            ))}
          </ul>
        </section>

        <Ribbon />

        <section id="how-it-works" className="mt-[72px]">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">How it works</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-3xl border border-border bg-card p-[22px] shadow-[var(--de-shadow-soft)]">
                <span aria-hidden="true" className="font-display text-sm font-extrabold text-primary">0{index + 1}</span>
                <h3 className="mt-2 font-display text-[19px] font-extrabold">{step.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">
            Already joined? <Link href="/bridge-code" className="font-semibold text-foreground underline underline-offset-4">Connect your agent</Link> · <Link href="/bridge-code" className="font-semibold text-foreground underline underline-offset-4">Bridge &amp; pairing code</Link>
          </p>
        </section>

        <section aria-label="What we promise" className="mt-[72px]">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">The deal, plainly</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {trust.map((item) => (
              <div key={item.title} className="rounded-3xl border border-border bg-card p-[22px] shadow-[var(--de-shadow-soft)]">
                <h3 className="font-display text-[17px] font-extrabold leading-snug">{item.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{item.body}</p>
              </div>
            ))}
          </div>
        </section>

        <section aria-label="Questions" className="mx-auto mt-[72px] max-w-[760px]">
          <h2 className="text-center font-display text-[26px] font-extrabold">Questions</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((faq) => (
              <details key={faq.q} className="group rounded-3xl border border-border bg-card px-5 py-4 shadow-[var(--de-shadow-soft)]">
                <summary className="cursor-pointer list-none font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                  {faq.q}
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-20 rounded-[32px] bg-[var(--de-ink)] px-5 py-12 text-center text-[var(--de-ink-on-dark)]">
          <h2 className="font-display text-[30px] leading-tight font-extrabold">Busy is not a marketing plan.</h2>
          <p className="mt-2.5 mb-6 text-[var(--de-steel-on-dark)]">Your agent is.</p>
          <StartButton />
        </section>
      </main>
    </div>
    </div>
  );
}

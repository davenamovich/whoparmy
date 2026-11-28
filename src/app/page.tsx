import Link from "next/link";
import { StoryboardStage } from "@/components/storyboard-stage";
import { RefStash } from "@/components/ref-stash";
import { Button } from "@/components/ui/button";

const steps = [
  {
    title: "Join on Whop",
    body: "One tap. Whop handles sign-in and membership — no form, no password, no phone number on this site.",
  },
  {
    title: "Tell it your business",
    body: "One input: your business URL. We research it, and that research becomes your agent's standing brief.",
  },
  {
    title: "Connect your agent",
    body: "Your connect screen shows one pairing code and one message to copy into your Muse. Paste it, send “start” — that's the install.",
  },
  {
    title: "Your agent goes to work",
    body: "It sets itself up, makes the first piece, and waits for your yes. That's the rule on every item, forever.",
  },
];

const trust = [
  {
    title: "Nothing goes out without your yes.",
    body: "Your agent makes it; you approve it. Publishing never happens behind your back.",
  },
  {
    title: "Your agent works for your business only.",
    body: "Its own key, your own credits, your accounts. It never changes how it treats you.",
  },
  {
    title: "Your conversations stay yours.",
    body: "Your chats and what your agent remembers stay with your agent. We see the work, not the conversation.",
  },
];

const faqs = [
  {
    q: "How do I join?",
    a: "Tap Start your agent and sign in with Whop. Whop is the front door — it handles your account and any membership, so there's nothing to fill in here.",
  },
  {
    q: "How does my agent connect?",
    a: "After Whop sign-in, your connect screen shows a pairing code that works once. Copy the message it gives you into your Muse and send “start” — your agent exchanges the code for its own key and tools. No API key handling on your side.",
  },
  {
    q: "What if my agent can't use a pairing code?",
    a: "The same screen offers a permanent connection brief for your Muse, and a copyable agent link that shows the same instructions. One of the three doors fits every agent.",
  },
  {
    q: "Do I have to do anything after setup?",
    a: "Only approve. Your agent researches, writes and renders; you say yes or no on each piece before anything goes out.",
  },
  {
    q: "What does it cost?",
    a: "Your agent works on your own credits, and it quotes the exact cost and waits for your go before spending any. Setup steps earn credits as they land — 500 pieces in all.",
  },
  {
    q: "I don't have Muse. Can I still join?",
    a: "Yes — Lane B runs your agent on Agent37 instead: your own account, your own key, the same Whop front door.",
  },
];

function StartButton({ compact = false }: { compact?: boolean }) {
  return (
    <Button asChild size="lg" className={compact ? "h-10 rounded-lg px-4 font-semibold" : "h-12 rounded-lg px-7 text-base font-semibold"}>
      <Link href="/build">Start your agent</Link>
    </Button>
  );
}

export default function HomePage() {
  return (
    <div className="mx-auto w-full max-w-[1180px] px-5 pb-[72px]">
      <RefStash />
      <header className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 py-5">
        <Link href="/" translate="no" className="font-display text-[19px] font-extrabold tracking-tight">
          Plunder <span className="text-primary">&amp;</span> Riffle
        </Link>
        <nav aria-label="Main" className="flex flex-wrap items-center gap-x-5 gap-y-2 text-sm font-medium">
          <Link href="/#outcomes" className="text-muted-foreground hover:text-foreground">Outcomes</Link>
          <Link href="/#how-it-works" className="text-muted-foreground hover:text-foreground">How it works</Link>
          <StartButton compact />
        </nav>
      </header>

      <main>
        <div className="grid items-center gap-10 pt-11 md:grid-cols-[1.05fr_0.95fr] md:gap-11">
          <div>
            <h1 className="font-display text-[34px] leading-[1.05] font-extrabold tracking-tight md:text-[44px]">
              Your marketing stops every time you get busy.
            </h1>
            <p className="mt-4 max-w-[56ch] text-lg text-muted-foreground">
              Your own agent keeps it going — on your accounts, on your credits, with your yes on every item.
            </p>
            <div className="mt-6"><StartButton /></div>
            <p className="mt-3 text-sm text-muted-foreground">Free to join on Whop. Set up in one sitting.</p>
            <p className="mt-5 inline-block rounded-3xl border border-accent/30 bg-accent/10 px-3 py-1.5 text-[13px] font-semibold text-foreground">
              For small businesses of one to five people — where you&apos;re the marketing department
            </p>
            <p className="mt-5 text-sm text-muted-foreground">
              Works with <strong className="text-foreground">Muse</strong> — or on <strong className="text-foreground">Agent37</strong> if you don&apos;t have one yet.
            </p>
          </div>
          <StoryboardStage />
        </div>

        <section id="how-it-works" className="mt-[72px]">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">How it works</h2>
          <ol className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            {steps.map((step, index) => (
              <li key={step.title} className="rounded-[10px] border border-border bg-card p-[22px]">
                <span aria-hidden="true" className="font-display text-sm font-extrabold text-primary">0{index + 1}</span>
                <h3 className="mt-2 font-display text-[19px] font-extrabold">{step.title}</h3>
                <p className="mt-1.5 text-sm text-muted-foreground">{step.body}</p>
              </li>
            ))}
          </ol>
          <p className="mt-4 text-sm text-muted-foreground">
            Already joined? <Link href="/bridge-code" className="font-semibold text-foreground underline underline-offset-4">Get your pairing code</Link>
          </p>
        </section>

        <section aria-label="What we promise" className="mt-[72px]">
          <h2 className="text-xs font-semibold tracking-[0.14em] text-primary uppercase">The deal, plainly</h2>
          <div className="mt-5 grid gap-4 md:grid-cols-3">
            {trust.map((item) => (
              <div key={item.title} className="rounded-[10px] border border-border bg-card p-[22px]">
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
              <details key={faq.q} className="group rounded-[10px] border border-border bg-card px-5 py-4">
                <summary className="cursor-pointer list-none font-semibold marker:hidden [&::-webkit-details-marker]:hidden">
                  {faq.q}
                </summary>
                <p className="mt-2 text-sm text-muted-foreground">{faq.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="mt-20 rounded-[10px] border border-border bg-card px-5 py-12 text-center">
          <h2 className="font-display text-[30px] leading-tight font-extrabold">Busy is not a marketing plan.</h2>
          <p className="mt-2.5 mb-6 text-muted-foreground">Your agent is. It sets itself up — you just approve what it makes.</p>
          <StartButton />
        </section>
      </main>
    </div>
  );
}

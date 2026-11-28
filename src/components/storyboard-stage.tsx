"use client";

import { useEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Copy, Pause, Play, RotateCcw } from "lucide-react";

/**
 * Interactive phone storyboard (Dave, 2026-11-28: "Make the phone
 * interactive"). The phone is a working miniature of the real flow:
 * pick your agent (the choice carries through), the Whop button is the
 * real door, Copy copies the real build link, "start" gets the agent's
 * reply, and Approve flips the final beat. Auto-play runs until the
 * visitor touches anything; then they drive.
 */

const BUILD_URL = "https://whop.plunderandriffle.com/build";
const LABELS = ["Step 1", "Step 2", "Step 3", "Step 4", "Done"];
const TITLES = [
  "Which agent do you use?",
  "Join on Whop",
  "Your pairing code",
  "Copy your link, send “start”",
  "Your agent is working for you",
];
const CAPTIONS = [
  "Start with the agent you already have — tap one.",
  "Whop is the door in — it handles sign-in, no form here.",
  "One code, one job: it connects your agent to your account.",
  "One paste into your agent. That's the whole install.",
  "Our own run — the house agent, working on this business.",
];

type Agent = "muse" | "agent37";

export function StoryboardStage() {
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(true);
  const [agent, setAgent] = useState<Agent>("muse");
  const [copied, setCopied] = useState(false);
  const [started, setStarted] = useState(false);
  const [approved, setApproved] = useState(false);
  const touchX = useRef<number | null>(null);

  useEffect(() => {
    if (!auto) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % TITLES.length), 3600);
    return () => clearInterval(t);
  }, [auto]);

  const drive = () => setAuto(false);
  const go = (i: number) => setIndex(Math.max(0, Math.min(TITLES.length - 1, i)));
  const agentName = agent === "muse" ? "Muse" : "your Agent37 agent";

  function copyLink() {
    drive();
    void navigator.clipboard
      .writeText(BUILD_URL)
      .then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
      })
      .catch(() => undefined);
  }

  function replay() {
    setIndex(0);
    setStarted(false);
    setApproved(false);
    setCopied(false);
    setAuto(true);
  }

  const body = (() => {
    switch (index) {
      case 0:
        return (
          <div className="space-y-2">
            <button
              type="button"
              aria-pressed={agent === "muse"}
              onClick={() => { drive(); setAgent("muse"); setTimeout(() => go(1), 350); }}
              className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm font-semibold transition-colors ${agent === "muse" ? "border border-primary bg-primary/10" : "border border-border hover:border-primary/60"}`}
            >
              Muse — your own agent
              <span className="block text-[12px] font-normal text-muted-foreground">Tap to pick Muse</span>
            </button>
            <button
              type="button"
              aria-pressed={agent === "agent37"}
              onClick={() => { drive(); setAgent("agent37"); setTimeout(() => go(1), 350); }}
              className={`block w-full rounded-lg px-3 py-2.5 text-left text-sm transition-colors ${agent === "agent37" ? "border border-primary bg-primary/10 font-semibold" : "border border-border text-muted-foreground hover:border-primary/60"}`}
            >
              No Muse? Agent37 runs one for you
              <span className="block text-[12px] font-normal">Tap to pick Agent37</span>
            </button>
          </div>
        );
      case 1:
        return (
          <div className="space-y-2">
            <a
              href={BUILD_URL}
              onClick={drive}
              className="block rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-semibold text-primary-foreground"
            >
              Continue with Whop
            </a>
            <p className="text-[13px] text-muted-foreground">That button is real — it opens the actual build door. One tap, no password, no phone number, nothing to fill in.</p>
            <button type="button" onClick={() => { drive(); go(2); }} className="text-[13px] font-semibold underline underline-offset-4">
              Or keep watching how it works →
            </button>
          </div>
        );
      case 2:
        return (
          <div className="space-y-2">
            <p className="text-center font-mono text-[26px] font-bold tracking-[0.18em]">482 913</p>
            <p className="text-center text-[13px] text-muted-foreground">Example code — yours is shown once, on your own connect screen, after you join.</p>
            <button type="button" onClick={() => { drive(); go(3); }} className="block w-full rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-semibold text-primary-foreground">
              Got it — next
            </button>
          </div>
        );
      case 3:
        return (
          <div className="space-y-2">
            <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
              <span className="truncate font-mono text-[13px]">whop.plunderandriffle.com/build</span>
              <button type="button" onClick={copyLink} aria-label="Copy the build link" className="ml-2 flex shrink-0 items-center gap-1 font-semibold text-emerald-600">
                {copied ? <><Check className="size-3.5" /> Copied</> : <><Copy className="size-3.5" /> Copy</>}
              </button>
            </div>
            <p className="text-[12px] text-muted-foreground">That copy is real — the actual build link is on your clipboard now.</p>
            {!started ? (
              <button type="button" onClick={() => { drive(); setStarted(true); }} className="block w-full rounded-lg bg-secondary px-3 py-2.5 text-left text-[13px]">
                <strong>You:</strong> start <span className="text-muted-foreground">— tap to send</span>
              </button>
            ) : (
              <>
                <div className="rounded-lg bg-secondary px-3 py-2.5 text-[13px]"><strong>You:</strong> start</div>
                <div className="rounded-lg bg-primary/10 px-3 py-2.5 text-[13px]">
                  <strong>{agentName}:</strong> You&apos;re connected. I work on your accounts, on your credits — and nothing goes out without your yes.
                </div>
                <button type="button" onClick={() => { drive(); go(4); }} className="block w-full rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-semibold text-primary-foreground">
                  See it working →
                </button>
              </>
            )}
          </div>
        );
      default:
        return (
          <div className="space-y-2">
            <div aria-hidden="true" className="grid min-h-[110px] place-items-center rounded-[10px] border border-border bg-linear-to-br from-secondary to-card">
              <span className="grid size-[44px] place-items-center rounded-full bg-primary text-primary-foreground">
                <Play className="ml-0.5 size-4 fill-current" />
              </span>
            </div>
            <p className="text-[13px] text-muted-foreground"><strong className="text-foreground">A week of posts, made before Monday.</strong><br />Researched, written and rendered by {agentName}.</p>
            {!approved ? (
              <button type="button" onClick={() => { drive(); setApproved(true); }} className="block w-full rounded-lg bg-primary px-2 py-2.5 text-center text-sm font-semibold text-primary-foreground">
                Approve &amp; post
              </button>
            ) : (
              <p className="flex items-center justify-center gap-1.5 rounded-lg bg-emerald-600/15 px-2 py-2.5 text-center text-sm font-semibold text-emerald-700">
                <Check className="size-4" /> Approved — {agentName} queues the next piece.
              </p>
            )}
          </div>
        );
    }
  })();

  return (
    <section id="outcomes" aria-label="How connecting works — interactive demo">
      <figure>
        <div
          className="relative mx-auto aspect-[9/16] w-[min(340px,80vw)]"
          onTouchStart={(e) => { touchX.current = e.touches[0]?.clientX ?? null; }}
          onTouchEnd={(e) => {
            if (touchX.current === null) return;
            const dx = (e.changedTouches[0]?.clientX ?? touchX.current) - touchX.current;
            if (Math.abs(dx) > 48) { drive(); go(index + (dx < 0 ? 1 : -1)); }
            touchX.current = null;
          }}
        >
          <div aria-hidden="true" className="absolute -left-[13px] top-[22%] h-[14%] w-1 rounded-[3px] bg-[#2c2c2e]" />
          <div aria-hidden="true" className="absolute -left-[13px] top-[calc(22%_+_14%_+_8px)] h-[14%] w-1 rounded-[3px] bg-[#2c2c2e]" />
          <div aria-hidden="true" className="absolute -right-[13px] top-[28%] h-[18%] w-1 rounded-[3px] bg-[#2c2c2e]" />
          <div className="relative h-full w-full overflow-hidden rounded-[44px] border-[10px] border-[#1c1c1e] bg-black shadow-[0_0_0_1px_#3a3a3c,0_24px_60px_rgba(16,20,24,0.28),inset_0_0_0_1px_#48484a]">
            <div aria-hidden="true" className="absolute left-1/2 top-[10px] z-30 h-[26px] w-[36%] -translate-x-1/2 rounded-[20px] bg-[#1c1c1e]" />
            <div className="flex h-full flex-col overflow-hidden rounded-[34px] bg-card">
              <div className="flex items-center justify-between border-b border-border px-4 pb-3.5 pt-10 text-[13px] font-semibold">
                <span>Plunder &amp; Riffle · {LABELS[index]} of {TITLES.length}</span>
                <span className="flex gap-1">
                  <button type="button" aria-label="Previous step" onClick={() => { drive(); go(index - 1); }} className="grid size-6 place-items-center rounded-full border border-border disabled:opacity-40" disabled={index === 0}>
                    <ChevronLeft className="size-3.5" />
                  </button>
                  <button type="button" aria-label="Next step" onClick={() => { drive(); go(index + 1); }} className="grid size-6 place-items-center rounded-full border border-border disabled:opacity-40" disabled={index === TITLES.length - 1}>
                    <ChevronRight className="size-3.5" />
                  </button>
                </span>
              </div>
              <div className="flex min-h-0 flex-1 flex-col p-4" aria-live="polite">
                <p className="font-display text-[19px] font-extrabold leading-snug">{TITLES[index]}</p>
                <div className="mt-3">{body}</div>
                <div className="mt-auto flex items-center justify-center gap-1.5 pt-3.5" role="tablist" aria-label="Onboarding steps">
                  {TITLES.map((t, i) => (
                    <button
                      key={t}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={`${LABELS[i]}: ${t}`}
                      onClick={() => { drive(); go(i); }}
                      className={`h-2 rounded-full transition-all ${i === index ? "w-6 bg-primary" : "w-2 bg-border hover:bg-muted-foreground"}`}
                    />
                  ))}
                </div>
              </div>
            </div>
          </div>
        </div>
        <figcaption className="mt-4 flex items-baseline justify-center gap-2 text-[13px] text-muted-foreground">
          <span aria-hidden="true" className="size-2 shrink-0 self-center rounded-full bg-accent" />
          {CAPTIONS[index]}
        </figcaption>
      </figure>
      <div className="mt-2 flex items-center justify-center gap-3 text-[12px] text-muted-foreground">
        <span className="flex items-center gap-1"><Copy className="size-3" aria-hidden="true" /> Tap inside the phone — it&apos;s live.</span>
        <button type="button" onClick={() => setAuto((a) => !a)} className="flex items-center gap-1 font-semibold underline underline-offset-4" aria-label={auto ? "Pause the auto-play" : "Play the walkthrough"}>
          {auto ? <><Pause className="size-3" /> Pause</> : <><Play className="size-3" /> Play</>}
        </button>
        <button type="button" onClick={replay} className="flex items-center gap-1 font-semibold underline underline-offset-4">
          <RotateCcw className="size-3" /> Replay
        </button>
      </div>
    </section>
  );
}

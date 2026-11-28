"use client";

import { useEffect, useState } from "react";
import { Check, Copy, Play } from "lucide-react";

/**
 * Reach-style phone storyboard (Dave, 2026-11-28 — Slices 1+2):
 * the phone tells the onboarding story in 5 beats instead of paragraphs.
 * All copy is our own; figures shown are labelled as an example walkthrough.
 */

type Beat = {
  label: string;
  title: string;
  caption: string;
  body: React.ReactNode;
};

const beats: Beat[] = [
  {
    label: "Step 1",
    title: "Which agent do you use?",
    caption: "Start with the agent you already have.",
    body: (
      <div className="space-y-2">
        <div className="rounded-lg border border-primary bg-primary/10 px-3 py-2.5 text-sm font-semibold">Muse — your own agent</div>
        <div className="rounded-lg border border-border px-3 py-2.5 text-sm text-muted-foreground">No Muse? Agent37 runs one for you</div>
      </div>
    ),
  },
  {
    label: "Step 2",
    title: "Join on Whop",
    caption: "Whop is the door in — it handles sign-in, no form here.",
    body: (
      <div className="space-y-2">
        <div className="rounded-lg bg-primary px-3 py-2.5 text-center text-sm font-semibold text-primary-foreground">Continue with Whop</div>
        <p className="text-[13px] text-muted-foreground">One tap. No password, no phone number, nothing to fill in on this site.</p>
      </div>
    ),
  },
  {
    label: "Step 3",
    title: "Your pairing code",
    caption: "One code, one job: it connects your agent to your account.",
    body: (
      <div className="space-y-2">
        <p className="text-center font-mono text-[26px] font-bold tracking-[0.18em]">482 913</p>
        <p className="text-center text-[13px] text-muted-foreground">Example code — yours works once and is shown on your connect screen.</p>
      </div>
    ),
  },
  {
    label: "Step 4",
    title: "Copy your link, send “start”",
    caption: "One paste into your agent. That's the whole install.",
    body: (
      <div className="space-y-2">
        <div className="flex items-center justify-between rounded-lg border border-border px-3 py-2.5 text-sm">
          <span className="truncate font-mono text-[13px]">whop.plunderandriffle.com/connect/…</span>
          <span className="ml-2 flex shrink-0 items-center gap-1 font-semibold text-emerald-600"><Check className="size-3.5" /> Copied</span>
        </div>
        <div className="rounded-lg bg-secondary px-3 py-2.5 text-[13px]">
          <strong>Your agent:</strong> You&apos;re connected. I work on your accounts, on your credits — and nothing goes out without your yes.
        </div>
      </div>
    ),
  },
  {
    label: "Done",
    title: "Your agent is working for you",
    caption: "Our own run — the house agent, working on this business.",
    body: (
      <div className="space-y-2">
        <div aria-hidden="true" className="grid min-h-[110px] place-items-center rounded-[10px] border border-border bg-linear-to-br from-secondary to-card">
          <span className="grid size-[44px] place-items-center rounded-full bg-primary text-primary-foreground">
            <Play className="ml-0.5 size-4 fill-current" />
          </span>
        </div>
        <p className="text-[13px] text-muted-foreground"><strong className="text-foreground">A week of posts, made before Monday.</strong><br />Researched, written and rendered by your agent.</p>
        <div className="rounded-lg bg-primary px-2 py-2.5 text-center text-sm font-semibold text-primary-foreground">Approve &amp; post</div>
      </div>
    ),
  },
];

export function StoryboardStage() {
  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    if (paused) return;
    const t = setInterval(() => setIndex((i) => (i + 1) % beats.length), 3600);
    return () => clearInterval(t);
  }, [paused]);

  const beat = beats[index]!;

  return (
    <section id="outcomes" aria-label="How connecting works">
      <figure onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)}>
        <div className="relative mx-auto aspect-[9/16] w-[min(340px,80vw)]">
          <div aria-hidden="true" className="absolute -left-[13px] top-[22%] h-[14%] w-1 rounded-[3px] bg-[#2c2c2e]" />
          <div aria-hidden="true" className="absolute -left-[13px] top-[calc(22%_+_14%_+_8px)] h-[14%] w-1 rounded-[3px] bg-[#2c2c2e]" />
          <div aria-hidden="true" className="absolute -right-[13px] top-[28%] h-[18%] w-1 rounded-[3px] bg-[#2c2c2e]" />
          <div className="relative h-full w-full overflow-hidden rounded-[44px] border-[10px] border-[#1c1c1e] bg-black shadow-[0_0_0_1px_#3a3a3c,0_24px_60px_rgba(16,20,24,0.28),inset_0_0_0_1px_#48484a]">
            <div aria-hidden="true" className="absolute left-1/2 top-[10px] z-30 h-[26px] w-[36%] -translate-x-1/2 rounded-[20px] bg-[#1c1c1e]" />
            <div className="flex h-full flex-col overflow-hidden rounded-[34px] bg-card">
              <div className="border-b border-border px-4 pb-3.5 pt-10 text-[13px] font-semibold">
                Plunder &amp; Riffle · {beat.label} of {beats.length}
              </div>
              <div className="flex min-h-0 flex-1 flex-col p-4" aria-live="polite">
                <p className="font-display text-[19px] font-extrabold leading-snug">{beat.title}</p>
                <div className="mt-3">{beat.body}</div>
                <div className="mt-auto flex items-center justify-center gap-1.5 pt-3.5" role="tablist" aria-label="Onboarding steps">
                  {beats.map((b, i) => (
                    <button
                      key={b.label}
                      type="button"
                      role="tab"
                      aria-selected={i === index}
                      aria-label={`${b.label}: ${b.title}`}
                      onClick={() => setIndex(i)}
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
          {beat.caption}
        </figcaption>
      </figure>
      <p className="mt-2 flex items-center justify-center gap-1 text-center text-[12px] text-muted-foreground">
        <Copy className="size-3" aria-hidden="true" /> One code, one paste — that&apos;s the install.
      </p>
    </section>
  );
}

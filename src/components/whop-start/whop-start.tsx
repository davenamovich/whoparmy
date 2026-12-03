"use client";

import { useEffect } from "react";
import { useAccessGate } from "@/hooks/use-access-gate";

const FALLBACK_BOT = "BankrMEMEbot";

/* ── Analytics ─────────────────────────────────────────────────────────── */

function track(event: string, props?: Record<string, string>) {
  // PostHog (if loaded)
  if (typeof window !== "undefined" && (window as any).posthog) {
    (window as any).posthog.capture(event, props);
  }
  // GA4 (if loaded)
  if (typeof window !== "undefined" && (window as any).gtag) {
    (window as any).gtag("event", event, props);
  }
  console.log(`[analytics] ${event}`, props || {});
}

/* ── Data ──────────────────────────────────────────────────────────────── */

const STEPS = [
  {
    num: "1",
    title: "Open the bot in Telegram",
    body: "Tap the button below to open the bot directly in Telegram. Hit Start.",
    command: null,
  },
  {
    num: "2",
    title: "Check your credits",
    body: "Type /credits to see your balance. You started with 10 free credits — each page generation uses 1.",
    command: "/credits",
  },
  {
    num: "3",
    title: "Turn on Research",
    body: "Run /research to let the bot search the web before generating. It finds trending angles, competitors, and viral hooks in your niche — then uses them in your content.",
    command: "/research",
  },
  {
    num: "4",
    title: "Spend time with Brain",
    body: "Run /brainstorm to talk to the bot about your niche. Tell it your audience, what you sell, what works. It remembers everything — the more you share, the better your pages get.",
    command: "/brainstorm",
  },
  {
    num: "5",
    title: "Save your links & keys",
    body: "Connect your API keys, affiliate links, and referral codes. Two ways to do this — pick whichever is easier for you.",
    command: null,
  },
  {
    num: "6",
    title: "Create your first page",
    body: "Type /slideshow and describe what you want. The bot generates a full-bleed viral page with AI images, text, and a CTA — ready to post.",
    command: "/slideshow",
  },
];

const FORMATS = [
  { cmd: "/slideshow", label: "Slideshow", desc: "AI image carousel with text overlays" },
  { cmd: "/imessage", label: "iMessage", desc: "Fake iMessage ad conversation" },
  { cmd: "/hottake", label: "Hot Take", desc: "Bold opinion page with CTA" },
  { cmd: "/hybrid", label: "Hybrid", desc: "iMessage intro → slideshow" },
  { cmd: "/carousel", label: "Carousel", desc: "Auto-posts as TikTok/IG carousel" },
  { cmd: "/vf", label: "Viral Framework", desc: "20 proven viral structures" },
  { cmd: "/voice", label: "Voice", desc: "Narrated slideshow with AI voiceover" },
  { cmd: "/videos", label: "Videos", desc: "X / YouTube / Facebook link → MP3 + video" },
];

const LANGUAGES = [
  { flag: "🇺🇸", name: "English" },
  { flag: "🇪🇸", name: "Spanish" },
  { flag: "🇫🇷", name: "French" },
  { flag: "🇩🇪", name: "German" },
  { flag: "🇵🇹", name: "Portuguese" },
  { flag: "🇮🇹", name: "Italian" },
  { flag: "🇳🇱", name: "Dutch" },
  { flag: "🇷🇺", name: "Russian" },
  { flag: "🇯🇵", name: "Japanese" },
  { flag: "🇰🇷", name: "Korean" },
  { flag: "🇨🇳", name: "Chinese" },
  { flag: "🇸🇦", name: "Arabic" },
  { flag: "🇮🇳", name: "Hindi" },
  { flag: "🇮🇩", name: "Indonesian" },
  { flag: "🇹🇭", name: "Thai" },
  { flag: "🇻🇳", name: "Vietnamese" },
  { flag: "🇵🇭", name: "Filipino" },
  { flag: "🇧🇩", name: "Bengali" },
  { flag: "🇵🇰", name: "Urdu" },
  { flag: "🇸🇪", name: "Swedish" },
  { flag: "🇺🇦", name: "Ukrainian" },
  { flag: "🇹🇷", name: "Turkish" },
];

/* ── Component ─────────────────────────────────────────────────────────── */

export default function WhopStart() {
  const gate = useAccessGate();
  const botUsername = gate.founderBotUsername || FALLBACK_BOT;
  const botLink = `https://t.me/${botUsername}`;

  // Track page view on mount
  useEffect(() => {
    track("whop_start_viewed", { source: "whop_post_purchase" });
  }, []);

  const handleOpenBot = () => {
    track("whop_start_open_bot_clicked");
  };

  const handleStartCreating = () => {
    track("whop_start_cta_clicked");
  };

  return (
    <div className="theme-genesis min-h-screen bg-background text-foreground">
      {/* Hero */}
      <section className="relative overflow-hidden border-b border-border">
        <div className="absolute inset-0 bg-gradient-to-br from-acid/5 via-transparent to-cyan/5" />
        <div className="relative mx-auto max-w-2xl px-6 py-16 text-center">
          <div className="mb-4 font-mono text-xs tracking-[0.3em] text-acid uppercase">
            You're in
          </div>
          <h1 className="font-display text-4xl font-bold tracking-tight text-foreground sm:text-5xl">
            Quick Start
          </h1>
          <p className="mt-4 text-lg text-muted-foreground">
            Get from zero to your first viral page in under 2 minutes.
          </p>
          <a
            href={botLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleOpenBot}
            className="mt-8 inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-acid to-cyan px-8 py-4 font-mono text-xs font-bold tracking-[0.2em] text-background uppercase transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="currentColor">
              <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm4.64 6.8c-.15 1.58-.8 5.42-1.13 7.19-.14.75-.42 1-.68 1.03-.58.05-1.02-.38-1.58-.75-.88-.58-1.38-.94-2.23-1.5-.99-.65-.35-1.01.22-1.59.15-.15 2.71-2.48 2.76-2.69.01-.03.01-.14-.07-.2-.08-.06-.19-.04-.27-.02-.12.03-1.96 1.25-5.54 3.66-.52.36-1 .53-1.42.52-.47-.01-1.37-.26-2.03-.48-.82-.27-1.47-.42-1.42-.88.03-.24.37-.48 1.02-.74 3.97-1.73 6.62-2.87 7.95-3.44 3.79-1.6 4.58-1.88 5.09-1.89.11 0 .37.03.54.17.14.12.18.28.2.46-.01.06.01.24 0 .38z" />
            </svg>
            Open Bot in Telegram
          </a>
        </div>
      </section>

      {/* How It Works */}
      <section className="border-b border-border bg-muted/20">
        <div className="mx-auto max-w-2xl px-6 py-16">
          <h2 className="mb-2 font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">
            How It Works
          </h2>
          <p className="mb-8 text-sm text-muted-foreground">
            Two things happen when you create content — understanding the difference saves you
            credits.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="rounded-lg border border-border bg-background/50 p-5">
              <div className="mb-2 text-2xl">🧠</div>
              <h3 className="font-display text-base font-bold text-foreground">Generation</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                The LLM writes your copy, picks angles, and builds the page structure. This is the
                fast, cheap part — 1 credit per page.
              </p>
              <div className="mt-3 inline-flex items-center gap-1.5 rounded-full bg-acid/10 px-3 py-1 font-mono text-xs text-acid">
                1 credit
              </div>
            </div>
            <div className="rounded-lg border border-acid/30 bg-acid/5 p-5">
              <div className="mb-2 text-2xl">🎬</div>
              <h3 className="font-display text-base font-bold text-foreground">Video Rendering</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Converting your page into an MP4 video takes serious compute. Your plan includes
                render credits — or deploy your own Railway instance for ~3,000–4,000 renders at
                $5/mo.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-muted px-3 py-1 font-mono text-xs text-muted-foreground">
                  render credits included
                </span>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-acid/10 px-3 py-1 font-mono text-xs text-acid">
                  Railway = ~3–4k renders
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Render Credits */}
      <section className="border-b border-border">
        <div className="mx-auto max-w-2xl px-6 py-16">
          <h2 className="mb-2 font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">
            Render Credits
          </h2>
          <p className="mb-8 text-sm text-muted-foreground">
            Page generations are cheap (1 credit). Video rendering is the expensive part — here's
            what each plan includes.
          </p>
          <div className="grid gap-4 sm:grid-cols-3">
            <a
              href="https://whop.com/plunderandriffle/plunder-riffle-the-30-minute-challenge-d7/"
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-border bg-background/50 p-6 transition-colors hover:border-foreground/30"
            >
              <div className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">
                Creator Pack
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-foreground">$5</div>
              <div className="mt-1 font-mono text-xs text-muted-foreground">one-time</div>
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> 4 finished MP4s — main + Slideshow, Hybrid &
                  iMessage
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> Full posting kit (captions, titles, hashtags)
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> All formats + languages
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> Paid via Whop — no account needed
                </div>
              </div>
            </a>

            <a
              href="https://whop.com/plunderandriffle/plunder-riffle-the-30-minute-challenge-d7/"
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-border bg-background/50 p-6 transition-colors hover:border-foreground/30"
            >
              <div className="font-mono text-xs tracking-[0.2em] text-muted-foreground uppercase">
                Pro Pack
              </div>
              <div className="mt-2 font-display text-3xl font-bold text-foreground">$29</div>
              <div className="mt-1 font-mono text-xs text-muted-foreground">one-time</div>
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> 50 finished MP4s — main + Slideshow, Hybrid &
                  iMessage
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> Full posting kit (captions, titles, hashtags)
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> All formats + languages
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> Paid via Whop — no account needed
                </div>
              </div>
            </a>

            <a
              href="https://whop.com/plunderandriffle/plunder-riffle-the-30-minute-challenge-d7/"
              target="_blank"
              rel="noreferrer"
              className="block rounded-lg border border-acid/30 bg-acid/5 p-6 transition-colors hover:border-acid/60"
            >
              <div className="font-mono text-xs tracking-[0.2em] text-acid uppercase">VIP</div>
              <div className="mt-2 font-display text-3xl font-bold text-foreground">$79</div>
              <div className="mt-1 font-mono text-xs text-muted-foreground">one-time</div>
              <div className="mt-4 space-y-2 text-sm text-muted-foreground">
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> Deploy your own Railway worker
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span>{" "}
                  <b className="text-foreground">We grant your bot access</b> once it's live
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> ~3,000–4,000 renders/mo (infra ~$5/mo)
                </div>
                <div className="flex items-center gap-2">
                  <span className="text-acid">✓</span> Bring your own API keys
                </div>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* Steps */}
      <section className="mx-auto max-w-2xl px-6 py-16">
        <h2 className="mb-8 font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">
          Setup Steps
        </h2>
        <div className="space-y-6">
          {STEPS.map((step) => (
            <div
              key={step.num}
              className="flex gap-4 rounded-lg border border-border bg-background/50 p-5"
            >
              <div className="flex h-8 w-8 flex-none items-center justify-center rounded-full bg-acid/10 font-mono text-sm font-bold text-acid">
                {step.num}
              </div>
              <div className="min-w-0 flex-1">
                <h3 className="font-display text-base font-bold text-foreground">{step.title}</h3>
                <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{step.body}</p>
                {step.command && (
                  <code className="mt-2 inline-block rounded bg-muted px-2 py-1 font-mono text-xs text-acid">
                    {step.command}
                  </code>
                )}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Save Your Links — two paths */}
      <section className="border-t border-border bg-muted/20">
        <div className="mx-auto max-w-2xl px-6 py-16">
          <h2 className="mb-2 font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">
            Save Your Links & Keys
          </h2>
          <p className="mb-8 text-sm text-muted-foreground">
            Connect your API keys, affiliate links, and referral codes so the bot can use them. Two
            ways — pick whichever is easier.
          </p>
          <div className="grid gap-4 sm:grid-cols-2">
            <a
              href="https://www.plunderandriffle.com/dashboard"
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => track("whop_start_dashboard_clicked")}
              className="group rounded-lg border border-border bg-background/50 p-6 transition-colors hover:border-acid/30"
            >
              <div className="mb-2 text-2xl">🖥️</div>
              <h3 className="font-display text-base font-bold text-foreground group-hover:text-acid">
                Dashboard
              </h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Visual editor — paste your links, see them saved instantly. Best for affiliate links
                and API keys.
              </p>
              <div className="mt-3 font-mono text-xs text-acid">Open Dashboard →</div>
            </a>
            <div className="rounded-lg border border-border bg-background/50 p-6">
              <div className="mb-2 text-2xl">🤖</div>
              <h3 className="font-display text-base font-bold text-foreground">In-Bot (/ladder)</h3>
              <p className="mt-1 text-sm text-muted-foreground">
                Walk through each step in Telegram. Paste a link or key when asked — each step earns
                +5 bonus credits.
              </p>
              <code className="mt-3 inline-block rounded bg-muted px-2 py-1 font-mono text-xs text-acid">
                /ladder
              </code>
            </div>
          </div>
        </div>
      </section>

      {/* All Commands */}
      <section className="border-t border-border bg-muted/30">
        <div className="mx-auto max-w-2xl px-6 py-16">
          <h2 className="mb-2 font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">
            All Commands
          </h2>
          <p className="mb-8 text-sm text-muted-foreground">
            Every format the bot can create. Type any command in Telegram to start.
          </p>
          <div className="grid gap-3 sm:grid-cols-2">
            {FORMATS.map((f) => (
              <div
                key={f.cmd + f.label}
                className="flex items-start gap-3 rounded-lg border border-border bg-background/50 p-4 transition-colors hover:border-acid/30"
              >
                <code className="mt-0.5 flex-none rounded bg-muted px-1.5 py-0.5 font-mono text-xs font-bold text-acid">
                  {f.cmd}
                </code>
                <div className="min-w-0">
                  <div className="text-sm font-bold text-foreground">{f.label}</div>
                  <div className="text-xs text-muted-foreground">{f.desc}</div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Languages */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-2xl px-6 py-16">
          <h2 className="mb-2 font-mono text-xs tracking-[0.3em] text-muted-foreground uppercase">
            22 Languages
          </h2>
          <p className="mb-8 text-sm text-muted-foreground">
            Create content in any of these languages. The bot writes native, viral copy — not
            translated filler.
          </p>
          <div className="flex flex-wrap gap-2">
            {LANGUAGES.map((l) => (
              <span
                key={l.name}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background/50 px-3 py-1.5 text-sm"
              >
                <span>{l.flag}</span>
                <span className="text-muted-foreground">{l.name}</span>
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="border-t border-border">
        <div className="mx-auto max-w-2xl px-6 py-16 text-center">
          <h2 className="font-display text-2xl font-bold text-foreground">Ready?</h2>
          <p className="mt-2 text-muted-foreground">
            Open the bot and type <code className="text-acid">/slideshow</code> to create your first
            page.
          </p>
          <a
            href={botLink}
            target="_blank"
            rel="noopener noreferrer"
            onClick={handleStartCreating}
            className="mt-6 inline-flex items-center gap-2 rounded-md bg-gradient-to-r from-acid to-cyan px-8 py-4 font-mono text-xs font-bold tracking-[0.2em] text-background uppercase transition-transform hover:-translate-y-0.5 active:translate-y-0"
          >
            Start Creating →
          </a>
          <p className="mt-6 font-mono text-[11px] text-muted-foreground/50">
            Questions? Type /help in the bot for the full command list.
          </p>
        </div>
      </section>
    </div>
  );
}

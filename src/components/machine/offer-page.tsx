"use client";

import { useEffect, useState } from "react";
import { getLadderStepsWithReferrer, getReferrerInfo } from "@/lib/bot-api";
import { useHomeAnalytics } from "@/lib/home-analytics";
import { Reveal, SectionTag, Chip } from "@/components/machine/primitives";

/** Shared `validateSearch` for every /offer-page route — reads `?ref=<botId>`. */
export function offerSearchSchema(search: Record<string, unknown>): { ref?: string | undefined } {
  return { ref: typeof search["ref"] === "string" ? search["ref"] : undefined };
}

/**
 * OFFER PAGE — shared shell for /salarium, /fishaudio, /tinyfish,
 * /uploadpost, /freebuff.
 *
 * These are FIXED pages (one per affiliate offer, not per-visitor generated
 * content) so a P&R user — or an agent acting for them — can hand a prospect
 * a link to ONE specific tool without the prospect needing to already be
 * signed up. The page itself never changes; only the signup link changes.
 *
 * Personalization: when the URL carries `?ref=<botId>`, we call the same
 * `/ladder/steps/referrer` endpoint the /invite and /vip pages already use
 * to overlay that user's own saved link over the platform default, and we
 * fetch their public display info to credit them by name. No `ref` (or a
 * `ref` with nothing saved) falls back to the platform default link —
 * the page still works, it just isn't credited to anyone.
 *
 * Claims discipline, matching /invite/$ref.tsx's own rules: every capability
 * line on this page is pulled from bot/src/lib/credit-ladder.ts's LADDER
 * entry for this offer (passed in as props) — nothing invented. The referral
 * is disclosed in plain words, and no page claims a specific income outcome.
 */

export interface OfferPageContent {
  /** LADDER step key — must match a key in bot/src/lib/credit-ladder.ts. */
  offerKey: string;
  icon: string;
  name: string;
  role: string;
  headline: string;
  /** LADDER `benefit` text, verbatim — keeps this page from drifting out of
   *  sync with what the bot itself tells users about this step. */
  benefit: string;
  body: string;
  /** Plain-language referral disclosure. Only state a commission figure if
   *  it's grounded in the LADDER copy for this step — leave neutral otherwise. */
  disclosure: string;
  /** LADDER `signupUrl` — the platform default, used until/unless a valid
   *  `?ref=` resolves to a personal link. */
  defaultSignupUrl: string;
  /** Optional callout for offers that are also BYOK (e.g. Fish Audio) —
   *  signing up isn't enough on its own, the key has to come back to the bot. */
  followUpNote?: string;
}

export function OfferPage({
  content,
  ref: refParam,
}: {
  content: OfferPageContent;
  ref?: string | undefined;
}) {
  const [signupUrl, setSignupUrl] = useState(content.defaultSignupUrl);
  const [referrerName, setReferrerName] = useState<string | null>(null);
  useHomeAnalytics(content.offerKey);

  useEffect(() => {
    if (!refParam) return;
    let cancelled = false;

    void getLadderStepsWithReferrer(refParam)
      .then((res) => {
        if (cancelled) return;
        const step = res.steps?.find((s) => s.key === content.offerKey);
        if (step?.signupUrl) setSignupUrl(step.signupUrl);
      })
      .catch(() => {
        /* keep the default link — the page still has to work */
      });

    void getReferrerInfo(refParam)
      .then((res) => {
        if (cancelled) return;
        if (res.referrer?.displayName) setReferrerName(res.referrer.displayName);
      })
      .catch(() => {
        /* no credit line, no problem */
      });

    return () => {
      cancelled = true;
    };
  }, [refParam, content.offerKey]);

  const prInviteUrl = refParam
    ? `https://www.plunderandriffle.com/invite/${refParam}`
    : "https://www.plunderandriffle.com/";

  return (
    <main className="theme-genesis min-h-screen bg-background text-foreground">
      <div className="mx-auto flex max-w-2xl flex-col gap-10 px-6 py-16 sm:py-24">
        <Reveal>
          <SectionTag>Plunder &amp; Riffle // Affiliate Offer</SectionTag>
          <div className="mt-6 flex items-start gap-4">
            <span className="text-4xl">{content.icon}</span>
            <div>
              <p className="label-mono text-[11px] uppercase tracking-[0.2em] text-cyan/90">
                {content.role}
              </p>
              <h1 className="mt-1 text-3xl font-bold leading-tight sm:text-4xl">
                {content.headline}
              </h1>
            </div>
          </div>
        </Reveal>

        <Reveal delay={80}>
          <p className="text-lg leading-relaxed text-muted-foreground">{content.body}</p>
          <div className="mt-4 rounded-lg border border-border bg-background/40 p-4">
            <p className="font-mono text-sm leading-relaxed text-foreground/90">
              {content.benefit}
            </p>
          </div>
        </Reveal>

        {referrerName && (
          <Reveal delay={120}>
            <Chip tone="cyan">Sent via {referrerName}'s Plunder &amp; Riffle machine</Chip>
          </Reveal>
        )}

        <Reveal delay={160}>
          <a
            href={signupUrl}
            target="_blank"
            rel="noopener noreferrer"
            data-track={`ref_${content.offerKey}_cta`}
            className="flex w-full items-center justify-center rounded-md bg-gradient-to-r from-acid to-cyan px-6 py-3.5 text-center font-mono text-sm font-bold tracking-[0.14em] text-background uppercase shadow-[0_0_18px_rgba(215,255,61,0.25)] transition-transform hover:-translate-y-0.5 sm:w-auto"
          >
            Sign up for {content.name} ↗
          </a>
          {content.followUpNote && (
            <p className="mt-3 font-mono text-xs text-muted-foreground/80">
              {content.followUpNote}
            </p>
          )}
        </Reveal>

        <Reveal delay={200}>
          <p className="border-t border-border pt-6 font-mono text-[11px] leading-relaxed text-muted-foreground/70">
            {content.disclosure}
          </p>
        </Reveal>

        <Reveal delay={240}>
          <div className="rounded-lg border border-violet/30 bg-violet/5 p-5">
            <p className="label-mono text-[10px] uppercase tracking-[0.2em] text-violet">
              What sent you this
            </p>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              Plunder &amp; Riffle turns one raw thought into finished, ready-to-post content —
              memes, videos, and pages like this one — automatically.
            </p>
            <a
              href={prInviteUrl}
              className="mt-4 inline-block font-mono text-xs font-bold tracking-[0.12em] text-violet uppercase underline-offset-4 hover:underline"
            >
              See how it works ↗
            </a>
          </div>
        </Reveal>
      </div>
    </main>
  );
}

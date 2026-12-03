"use client";

import { useEffect, useState } from "react";
import { CAMPAIGN_CSS } from "@/components/campaign/campaign-theme";
import { CampaignNav } from "@/components/campaign/campaign-nav";
import { CampaignPhone } from "@/components/home/campaign-phone";
import { POLYSHARES_CSS } from "@/components/polyshares/polyshares-landing";
import { PHONE_SLOTS, type PhoneSlot } from "@/lib/campaign-phone";
import { useHomeAnalytics } from "@/lib/home-analytics";
import { captureRef } from "@/lib/referral-links";
import {
  fetchReferralPage,
  referralDisclosure,
  withRef,
  withStartRef,
  type PublicReferralPage,
} from "@/lib/referral-pages";

/**
 * A partner's referral page in the /polyshares layout, driven by the referral-pages store
 * (admin → Referral pages). Served at /<slug> (routes/$slug.tsx) and by /fishaudio and /freebuff.
 *
 * The page renders on the server with the house link. In the browser, a visitor who came in on a
 * member's ?ref= (or still has one stored) gets the page again with THAT member's link, so the
 * person who shared it gets the credit. The disclosure says whose link it is.
 */

const CSS = `
.rp-cmds{display:grid;gap:12px;margin:40px auto 0;max-width:760px}
.rp-cmd{display:grid;gap:8px;padding:20px 22px;border-radius:22px;background:#fff;border:1px solid rgba(0,0,0,.06);text-align:left}
@media (min-width:700px){.rp-cmd{grid-template-columns:minmax(0,1fr) auto;align-items:center}}
.rp-cmd code{display:block;overflow-x:auto;white-space:nowrap;padding:10px 14px;border-radius:12px;background:#0b0b0f;color:#f5f5f7;font:500 14px/1.4 ui-monospace,SFMono-Regular,Menlo,monospace}
.rp-cmd p{margin:0;font-size:14px;line-height:1.45;color:var(--mute)}
.rp-copy{min-height:44px;padding:0 16px;border-radius:999px;border:1px solid var(--line);background:#fff;font:inherit;font-size:13px;font-weight:600;color:var(--ink);cursor:pointer}
.rp-copy:hover{border-color:var(--ink)}
.rp-logo{display:block;height:34px;width:auto;margin:0 auto 16px}
.rp-aside{margin:14px 0 0;font-size:14px;color:var(--mute)}
.rp-aside a{color:var(--ink);text-decoration:underline;text-underline-offset:3px}
.rp-code{display:flex;align-items:center;gap:10px;justify-content:center;margin:28px auto 0;padding:10px 10px 10px 20px;max-width:360px;border-radius:999px;background:#fff;border:1px dashed var(--ink);cursor:pointer;font:inherit;color:var(--ink)}
.rp-code-l{font-size:12px;font-weight:600;letter-spacing:.06em;text-transform:uppercase;color:var(--mute)}
.rp-code b{font:700 22px/1 ui-monospace,SFMono-Regular,Menlo,monospace;letter-spacing:.12em}
.rp-code-btn{margin-left:auto;min-height:40px;padding:0 16px;border-radius:999px;background:var(--ink);color:#fff;font-size:13px;font-weight:600;display:inline-flex;align-items:center}
.rp-code-note{margin:10px 0 0;font-size:13px;color:var(--mute)}
.rp-back{display:inline-flex;min-height:44px;align-items:center;font-size:14px;color:var(--mute)}
`;

function Cta({ page }: { page: PublicReferralPage }) {
  return (
    <div className="ps-cta">
      <a
        className="bl-go"
        href={page.href}
        target="_blank"
        rel="noopener sponsored"
        data-track={`ref_${page.slug}_cta`}
      >
        {page.copy?.ctaLabel || `Start at ${page.name} →`}
      </a>
      <p className="ps-note">{referralDisclosure(page)}</p>
    </div>
  );
}

function CopyButton({ text }: { text: string }) {
  const [done, setDone] = useState(false);
  return (
    <button
      type="button"
      className="rp-copy"
      onClick={() => {
        void navigator.clipboard?.writeText(text).then(
          () => {
            setDone(true);
            setTimeout(() => setDone(false), 1600);
          },
          () => {},
        );
      }}
    >
      {done ? "Copied" : "Copy"}
    </button>
  );
}

function CodeBox({ code, slug }: { code: { label: string; value: string; note: string }; slug: string }) {
  const [done, setDone] = useState(false);
  return (
    <>
      <button
        type="button"
        className="rp-code"
        data-track={`ref_${slug}_code`}
        aria-label={`Copy ${code.label.toLowerCase()} ${code.value}`}
        onClick={() => {
          void navigator.clipboard?.writeText(code.value).then(
            () => {
              setDone(true);
              setTimeout(() => setDone(false), 1600);
            },
            () => {},
          );
        }}
      >
        <span className="rp-code-l">{code.label}</span>
        <b>{code.value}</b>
        <span className="rp-code-btn" aria-live="polite">
          {done ? "Copied ✓" : "Copy"}
        </span>
      </button>
      {code.note ? <p className="rp-code-note">{code.note}</p> : null}
    </>
  );
}

export function ReferralLanding({ page: initial }: { page: PublicReferralPage }) {
  const [page, setPage] = useState(initial);
  const [ref, setRef] = useState<string | null>(null);
  useHomeAnalytics(initial.slug);

  useEffect(() => {
    const r = captureRef();
    setRef(r);
    if (!r) return;
    let live = true;
    void fetchReferralPage(initial.slug, r).then((p) => {
      if (live && p) setPage(p);
    });
    return () => {
      live = false;
    };
  }, [initial.slug]);

  const c = page.copy;
  if (!c) return null;
  const titleId = `rp-${page.slug}-title`;

  return (
    <div className="bl pr-light">
      <style>{CAMPAIGN_CSS + POLYSHARES_CSS + CSS}</style>
      <CampaignNav />
      <main id="top">
        <section className="bl-hero bl-wrap" aria-labelledby={titleId}>
          {page.logo ? <img className="rp-logo" src={page.logo} alt={page.name} /> : null}
          {c.eyebrow ? (
            <p className="bl-eyebrow">
              <i aria-hidden="true" /> {c.eyebrow}
            </p>
          ) : null}
          <h1 id={titleId} className="bl-h1">
            {c.headline}
            {c.accent ? (
              <>
                <br />
                <em>{c.accent}</em>
              </>
            ) : null}
          </h1>
          {c.lede ? <p className="bl-lede">{c.lede}</p> : null}
          {c.chips.length ? (
            <ul className="ps-vault" aria-label={`What ${page.name} covers`}>
              {c.chips.slice(0, 6).map((chip) => (
                <li key={chip}>{chip}</li>
              ))}
            </ul>
          ) : null}
          {c.code ? <CodeBox code={c.code} slug={page.slug} /> : null}
          <Cta page={page} />
          {c.aside ? (
            <p className="rp-aside">
              {c.aside.text}{" "}
              <a
                href={withStartRef(c.aside.href, ref)}
                target="_blank"
                rel="noopener"
                data-track={`ref_${page.slug}_aside`}
              >
                {c.aside.label}
              </a>
            </p>
          ) : null}
        </section>

        {c.facts.length ? (
          <div className="bl-wrap">
            <div className="bl-stage ps-stage">
              <CampaignPhone {...((PHONE_SLOTS as readonly string[]).includes(page.slug) ? { slot: page.slug as PhoneSlot } : {})} />
              <div>
                {c.factsTag ? <span className="bl-tag">{c.factsTag}</span> : null}
                <div className="ps-facts">
                  {c.facts.map((f) => (
                    <div key={f.n} className="ps-fact">
                      <b>{f.n}</b>
                      <span>{f.d}</span>
                    </div>
                  ))}
                </div>
                {c.stageCaption ? <p className="bl-stage-cap">{c.stageCaption}</p> : null}
              </div>
            </div>
          </div>
        ) : null}

        {c.steps.length ? (
          <section id="how" className="bl-sec bl-wrap" aria-labelledby={`${titleId}-how`}>
            <h2 id={`${titleId}-how`} className="bl-h2">
              {c.stepsTitle || "How it works"} {c.stepsAccent ? <em>{c.stepsAccent}</em> : null}
            </h2>
            <div className="bl-steps3">
              {c.steps.map((s, i) => (
                <article key={s.t} className="bl-card">
                  <span className="n">{i + 1}</span>
                  <h3>{s.t}</h3>
                  <p>{s.d}</p>
                </article>
              ))}
            </div>
          </section>
        ) : null}

        {c.howTo ? (
          <section id="engine" className="bl-sec bl-wrap" aria-labelledby={`${titleId}-engine`}>
            <h2 id={`${titleId}-engine`} className="bl-h2">
              {c.howTo.title} {c.howTo.accent ? <em>{c.howTo.accent}</em> : null}
            </h2>
            {c.howTo.lede ? (
              <p className="bl-stage-cap" style={{ margin: "18px auto 0" }}>
                {c.howTo.lede}
              </p>
            ) : null}
            <div className="rp-cmds">
              {c.howTo.commands.map((cmd) => (
                <div key={cmd.cmd} className="rp-cmd">
                  <div style={{ display: "grid", gap: 8, minWidth: 0 }}>
                    <code>{cmd.cmd}</code>
                    {cmd.note ? <p>{cmd.note}</p> : null}
                  </div>
                  <CopyButton text={cmd.cmd} />
                </div>
              ))}
            </div>
          </section>
        ) : null}

        {c.faq.length ? (
          <section id="questions" className="bl-sec bl-wrap" aria-labelledby={`${titleId}-faq`}>
            <h2 id={`${titleId}-faq`} className="bl-h2">
              Questions people ask.
            </h2>
            <div className="ps-faq">
              {c.faq.map((item) => (
                <details key={item.q}>
                  <summary>{item.q}</summary>
                  <p>{item.a}</p>
                </details>
              ))}
            </div>
          </section>
        ) : null}

        <section className="bl-next bl-wrap" aria-label="Sign up">
          <div className="bl-next-card">
            <h2 className="bl-h2">
              {c.closeTitle || "Ready?"} {c.closeAccent ? <em>{c.closeAccent}</em> : null}
            </h2>
            {c.closeLede ? <p className="bl-lede">{c.closeLede}</p> : null}
            <Cta page={page} />
            <a className="rp-back" href={withRef("/#offers", ref)}>
              ← Every tool in the engine
            </a>
          </div>
        </section>
      </main>
    </div>
  );
}

/** <head> tags for a template page. */
export function referralPageHead(page: PublicReferralPage | null | undefined) {
  if (!page?.copy) return { meta: [{ title: "Plunder & Riffle" }] };
  const url = `https://www.plunderandriffle.com${page.path}`;
  const title = `${page.copy.headline} ${page.copy.accent}`.trim();
  const description = page.copy.lede || page.note;
  return {
    meta: [
      { title: `${title} | Plunder & Riffle` },
      { name: "description", content: description },
      { name: "theme-color", content: "#fbfbfd" },
      { property: "og:site_name", content: "Plunder & Riffle" },
      { property: "og:type", content: "website" },
      { property: "og:url", content: url },
      { property: "og:title", content: title },
      { property: "og:description", content: description },
      { name: "twitter:title", content: title },
      { name: "twitter:description", content: description },
    ],
    links: [{ rel: "canonical", href: url }],
  };
}

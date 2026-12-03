"use client";
import { useReferralHref } from "@/components/referral/use-referral-href";
import { useHomeAnalytics } from "@/lib/home-analytics";
import { useState } from "react";
import { CAMPAIGN_CSS } from "@/components/campaign/campaign-theme";
import { CampaignNav } from "@/components/campaign/campaign-nav";
import { CampaignPhone } from "@/components/home/campaign-phone";
import {
  AMELIA_AD_PREVIEWS,
  AMELIA_CTA_LABEL,
  AMELIA_REFERRAL_URL,
  EXAMPLE_DISCLAIMER,
  EXAMPLE_HOURS,
  EXAMPLE_MONTHLY_USD,
  EXAMPLE_PEOPLE,
  HOURLY_EXAMPLE_USD,
  REFERRAL_DISCLOSURE,
  WEEKS_PER_MONTH,
  exampleMonthlyUsd,
  formatExampleUsd,
  type AmeliaVariant,
} from "@/lib/amelia-offer";

/**
 * /amelia and /amelia/hvac-raleigh.
 * Same light campaign canvas as /before (campaign-theme.ts + before-landing.tsx):
 * frosted nav, centered clamp headline, pill button, soft stage, three white cards.
 */

const CSS = `
.bl{min-height:100vh;overflow-x:hidden;color-scheme:light}
.bl a{color:inherit}
.bl-wrap{width:100%;max-width:1080px;margin:0 auto;padding:0 16px}
@media (min-width:640px){.bl-wrap{padding:0 28px}}

.bl-nav{position:sticky;top:0;z-index:20;background:rgba(251,251,253,.78);backdrop-filter:saturate(180%) blur(20px);-webkit-backdrop-filter:saturate(180%) blur(20px);border-bottom:1px solid rgba(0,0,0,.06)}
.bl-nav .bl-wrap{display:flex;align-items:center;justify-content:space-between;height:52px;gap:12px}
.bl-brand{font-weight:700;font-size:15px;letter-spacing:-.01em;text-decoration:none;color:var(--ink)}
.bl-nav-links{display:flex;align-items:center;gap:16px;font-size:13px}
.bl-nav-links a{text-decoration:none;color:var(--ink2);min-height:44px;display:inline-flex;align-items:center}
.bl-nav-links a:hover{color:var(--ink)}

.bl-hero{padding-top:32px;padding-bottom:8px;text-align:center}
@media (min-width:860px){.bl-hero{padding-top:72px}}
.bl-eyebrow{display:inline-flex;align-items:center;gap:8px;margin:0 0 18px;font-size:13px;font-weight:500;color:var(--mute)}
.bl-eyebrow i{width:6px;height:6px;border-radius:99px;background:var(--brand)}
.bl-h1{margin:0 auto;max-width:1040px;font-size:clamp(34px,7.4vw,80px);line-height:1.02;font-weight:700;letter-spacing:-.045em}
.bl-h1 em{font-style:normal;background:linear-gradient(180deg,#86868b,#b0b0b5);-webkit-background-clip:text;background-clip:text;color:transparent}
.bl-lede{margin:22px auto 0;max-width:640px;font-size:clamp(17px,2.2vw,21px);line-height:1.45;color:var(--mute);letter-spacing:-.01em}

.bl a.bl-go{display:inline-flex;align-items:center;justify-content:center;gap:8px;flex-shrink:0;min-height:48px;padding:14px 22px;border:0;border-radius:999px;background:var(--ink);color:#fff;font:inherit;font-size:15px;font-weight:600;cursor:pointer;text-decoration:none;transition:background .2s,transform .2s}
.bl a.bl-go:hover{background:#000;color:#fff}
.bl a.bl-go:active{transform:scale(.98)}
@media (max-width:559px){.am-cta .bl-go{width:100%}}

.am-cta{display:flex;flex-direction:column;align-items:center;gap:14px;margin-top:28px}
.am-ghost{min-height:44px;display:inline-flex;align-items:center;font-size:15px;font-weight:600;color:var(--ink2);text-decoration:none}
.am-ghost:hover{color:var(--ink)}
.am-disclaimer{margin:18px auto 0;max-width:460px;text-align:center;font-size:14px;font-weight:600;line-height:1.4;color:var(--ink2)}
.am-note{margin:0;max-width:560px;text-align:center;font-size:15px;line-height:1.45;color:var(--ink2)}

.bl-stage{margin:36px auto 0;max-width:1080px;border-radius:36px;background:radial-gradient(120% 80% at 50% 0%,#ffffff 0%,var(--soft) 60%);border:1px solid rgba(0,0,0,.04);padding:28px 16px 24px;display:grid;justify-items:center;gap:12px}
@media (min-width:860px){.bl-stage{padding:56px 40px 48px}.am-stage{grid-template-columns:auto minmax(0,1fr);align-items:center;gap:28px}}
.bl-tag{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:#fff;border:1px solid var(--line);font-size:12px;font-weight:600;color:var(--ink2)}
.am-figure{margin:0;font-size:clamp(40px,8vw,72px);font-weight:700;letter-spacing:-.045em;line-height:1;text-align:center}
.am-figure span{display:block;margin-top:8px;font-size:clamp(18px,2.4vw,22px);font-weight:500;letter-spacing:-.02em;color:var(--mute)}
.bl-stage-cap{max-width:460px;margin:0;text-align:center;font-size:15px;line-height:1.5;color:var(--mute)}
.bl-stage-cap b{color:var(--ink);font-weight:600}

.bl-sec{padding-top:88px}
.bl-h2{margin:0;text-align:center;font-size:clamp(30px,5vw,52px);line-height:1.06;font-weight:700;letter-spacing:-.035em}
.bl-h2 em{font-style:normal;color:#86868b}
.bl-steps3{display:grid;gap:14px;margin-top:40px}
@media (min-width:760px){.bl-steps3{grid-template-columns:repeat(3,1fr);gap:18px}}
.bl-card{padding:28px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06)}
.bl-card .n{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:99px;background:var(--soft);font-size:13px;font-weight:600;color:var(--ink2)}
.bl-card h3{margin:18px 0 8px;font-size:20px;font-weight:600;letter-spacing:-.02em}
.bl-card p{margin:0;font-size:15px;line-height:1.5;color:var(--mute)}
.am-aside{margin:22px auto 0;max-width:640px;text-align:center;font-size:15px;line-height:1.5;color:var(--mute)}
.am-aside a{color:var(--ink2)}

.am-pills{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:28px}
.am-calc{max-width:680px;margin:28px auto 0;text-align:left}
.am-fields{display:grid;gap:12px}
@media (min-width:560px){.am-fields{grid-template-columns:1fr 1fr}}
.am-field{display:flex;flex-direction:column;gap:6px;font-size:13px;font-weight:600;color:var(--ink2)}
.am-field input{min-height:48px;border:1px solid var(--line);border-radius:14px;padding:0 14px;font:inherit;font-size:17px;font-weight:500;color:var(--ink);background:#fff}
.am-result{margin-top:18px;text-align:center}
.am-result b{display:block;font-size:clamp(32px,6vw,48px);letter-spacing:-.04em;line-height:1.05}
.am-faq{display:grid;gap:14px;margin-top:40px;text-align:left}
.am-faq details{padding:22px 24px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06)}
.am-faq summary{cursor:pointer;font-weight:600;font-size:18px;letter-spacing:-.02em;min-height:44px;display:flex;align-items:center}
.am-faq p{margin:10px 0 0;color:var(--mute);font-size:15px;line-height:1.5}
.am-ads{display:grid;gap:14px;margin-top:28px}
@media (min-width:760px){.am-ads{grid-template-columns:repeat(3,1fr);gap:18px}}
.am-ads a{display:flex;flex-direction:column;gap:6px;padding:28px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06);text-decoration:none;min-height:44px}
.am-ads a:hover{border-color:var(--ink)}
.am-ads a b{font-size:18px;letter-spacing:-.02em}
.am-ads a span{color:var(--mute);font-size:14px;line-height:1.4}
.bl-next{padding-top:88px;padding-bottom:88px}
.bl-next-card{max-width:680px;margin:0 auto;padding:32px 24px;border-radius:28px;background:#fff;border:1px solid rgba(0,0,0,.06);text-align:center}
@media (min-width:640px){.bl-next-card{padding:44px 44px 36px}}
`;

const COPY: Record<
  AmeliaVariant,
  {
    eyebrow: string;
    h1: string;
    h1em: string;
    lede: string;
    whoTitle: string;
    whoEm: string;
    who: string;
  }
> = {
  trades: {
    eyebrow: "Plunder & Riffle for shop owners",
    h1: "Your crew's work is worth more",
    h1em: "than the job. Put all of it to work.",
    lede: "Amelia is the first door: AI and robotics companies pay your business, about $10 an hour, to film work your crew already does. Behind it is the rest of Plunder & Riffle: the memes, videos, and business agents that bring in customers and give your shop a voice. Start where it pays, then use the rest.",
    whoTitle: "Shops this fits.",
    whoEm: "HVAC first.",
    who: "HVAC, including crews in Raleigh, Cary, and Durham. Also plumbing, electrical, construction, auto repair, ag, and workshops.",
  },
  "hvac-raleigh": {
    eyebrow: "HVAC · Raleigh, Cary, and Durham",
    h1: "Your HVAC crew's work is worth more",
    h1em: "than the job. Put all of it to work.",
    lede: "Amelia is the first door: AI and robotics companies pay your business, about $10 an hour, to film HVAC work your crew already does. Behind it is the rest of Plunder & Riffle: the memes, videos, and business agents that bring in local customers and give your shop a voice. Start where it pays, then use the rest.",
    whoTitle: "HVAC in Raleigh, Cary, and Durham.",
    whoEm: "The same offer.",
    who: "Built for HVAC companies in Raleigh, Cary, and Durham. Also open to plumbing, electrical, construction, auto repair, ag, and workshops.",
  },
};

const STEPS = [
  {
    t: "You pick the jobs",
    d: "The owner picks the jobs and the places. Amelia sets up the owner or a team lead in about an hour.",
  },
  {
    t: "Hands, not faces",
    d: "A phone goes on a head mount. The camera stays on the hands, not faces. The crew does the job they were already doing.",
  },
  {
    t: "They start the recording",
    d: "Workers start each recording themselves. The business is paid monthly, with a statement.",
  },
];

const TRADES = ["HVAC", "Plumbing", "Electrical", "Construction", "Auto repair", "Ag", "Workshops"];

const FAQ = [
  {
    q: "Is this a scam?",
    a: "No. AI and robotics companies need real footage of real work. Amelia pays the business monthly, with a statement.",
  },
  {
    q: "What about customer privacy?",
    a: "The owner picks the jobs and the places. The camera stays on the hands, not faces. Workers start each recording themselves.",
  },
  {
    q: "Are robots taking the jobs?",
    a: "Not anytime soon. They help with the dull, heavy parts, the way power tools did. Meanwhile the business gets paid to teach them.",
  },
];

/** The button: the house link, or the referring member's own saved link on their ?ref=. */
function QualifyLink() {
  const href = useReferralHref("amelia", AMELIA_REFERRAL_URL);
  return (
    <a
      className="bl-go"
      href={href}
      target="_blank"
      rel="noopener"
      data-track="ref_amelia_cta"
    >
      {AMELIA_CTA_LABEL}
    </a>
  );
}

function HoursExample() {
  const [people, setPeople] = useState(String(EXAMPLE_PEOPLE));
  const [hours, setHours] = useState(String(EXAMPLE_HOURS));
  const monthly = exampleMonthlyUsd(Number(people), Number(hours));

  return (
    <div className="bl-card am-calc">
      <div className="am-fields">
        <label className="am-field">
          People recording
          <input
            inputMode="decimal"
            min={1}
            max={500}
            value={people}
            onChange={(e) => setPeople(e.target.value)}
          />
        </label>
        <label className="am-field">
          Hours a week, each
          <input
            inputMode="decimal"
            min={1}
            max={80}
            value={hours}
            onChange={(e) => setHours(e.target.value)}
          />
        </label>
      </div>
      <div className="am-result" aria-live="polite">
        {monthly == null ? (
          <b>Enter 1–500 people and 1–80 hours.</b>
        ) : (
          <b>About {formatExampleUsd(monthly)} a month</b>
        )}
        <p className="bl-stage-cap" style={{ marginTop: 10 }}>
          <b>
            {people || "0"} people × {hours || "0"} hours a week × about ${HOURLY_EXAMPLE_USD} ×{" "}
            {WEEKS_PER_MONTH} weeks.
          </b>
        </p>
        <p className="am-disclaimer">{EXAMPLE_DISCLAIMER}</p>
      </div>
    </div>
  );
}

export function AmeliaLanding({ variant }: { variant: AmeliaVariant }) {
  useHomeAnalytics("amelia");
  const copy = COPY[variant];
  const example =
    EXAMPLE_MONTHLY_USD == null ? null : `About ${formatExampleUsd(EXAMPLE_MONTHLY_USD)}`;

  return (
    <div className="bl pr-light">
      <style>{CAMPAIGN_CSS + CSS}</style>
      <CampaignNav />

      <main id="top">
        <section className="bl-hero bl-wrap" aria-labelledby="am-title">
          <p className="bl-eyebrow">
            <i aria-hidden="true" /> {copy.eyebrow}
          </p>
          <h1 id="am-title" className="bl-h1">
            {copy.h1}
            <br />
            <em>{copy.h1em}</em>
          </h1>
          <p className="bl-lede">{copy.lede}</p>
          <p className="am-disclaimer">{EXAMPLE_DISCLAIMER}</p>
          <div className="am-cta">
            <QualifyLink />
            <a className="am-ghost" href="/#team">
              See the rest of Plunder &amp; Riffle →
            </a>
            <p className="am-note">{REFERRAL_DISCLOSURE}</p>
          </div>
          <div className="am-pills" aria-label="What Plunder & Riffle covers">
            <span className="bl-tag">Paid data work (Amelia)</span>
            <span className="bl-tag">Memes &amp; videos</span>
            <span className="bl-tag">Business agents</span>
          </div>
        </section>

        <div className="bl-wrap">
          <div className="bl-stage am-stage">
            <CampaignPhone slot="amelia" />
            <div>
            <span className="bl-tag">Example</span>
            {example && (
              <p className="am-figure">
                {example}
                <span>a month</span>
              </p>
            )}
            <p className="am-disclaimer">{EXAMPLE_DISCLAIMER}</p>
            <p className="bl-stage-cap">
              <b>
                {EXAMPLE_PEOPLE} people × {EXAMPLE_HOURS} hours a week
              </b>{" "}
              × about ${HOURLY_EXAMPLE_USD} × {WEEKS_PER_MONTH} weeks.
            </p>
            </div>
          </div>
        </div>

        <section id="how" className="bl-sec bl-wrap" aria-labelledby="am-how">
          <h2 id="am-how" className="bl-h2">
            The whole ask. <em>Then a monthly statement.</em>
          </h2>
          <div className="bl-steps3">
            {STEPS.map((s, i) => (
              <article key={s.t} className="bl-card">
                <span className="n">{i + 1}</span>
                <h3>{s.t}</h3>
                <p>{s.d}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="bl-sec bl-wrap" aria-labelledby="am-who">
          <h2 id="am-who" className="bl-h2">
            {copy.whoTitle} <em>{copy.whoEm}</em>
          </h2>
          <p className="am-aside">{copy.who}</p>
          <div className="am-pills">
            {TRADES.map((trade) => (
              <span key={trade} className="bl-tag">
                {trade}
              </span>
            ))}
          </div>
          {variant === "trades" ? (
            <p className="am-aside">
              <a href="/amelia/hvac-raleigh">HVAC page for Raleigh, Cary, and Durham</a>
            </p>
          ) : (
            <p className="am-aside">
              <a href="/amelia">Other trades</a>
            </p>
          )}
        </section>

        <section id="example" className="bl-sec bl-wrap" aria-labelledby="am-calc">
          <h2 id="am-calc" className="bl-h2">
            Run the same example. <em>On your crew.</em>
          </h2>
          <p className="am-aside">
            People × hours a week × about ${HOURLY_EXAMPLE_USD} × {WEEKS_PER_MONTH} weeks.{" "}
            {EXAMPLE_DISCLAIMER}
          </p>
          <HoursExample />
        </section>

        <section id="questions" className="bl-sec bl-wrap" aria-labelledby="am-faq">
          <h2 id="am-faq" className="bl-h2">
            Questions owners ask.
          </h2>
          <div className="am-faq">
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section id="ads" className="bl-sec bl-wrap" aria-labelledby="am-ads">
          <h2 id="am-ads" className="bl-h2">
            See the ads. <em>Examples, not a promise.</em>
          </h2>
          <div className="am-ads">
            {AMELIA_AD_PREVIEWS.map((ad) => (
              <a key={ad.href} href={ad.href} target="_blank" rel="noopener">
                <b>{ad.label}</b>
                <span>Opens an example ad.</span>
              </a>
            ))}
          </div>
        </section>

        <section className="bl-next bl-wrap" aria-label="Check qualification">
          <div className="bl-next-card">
            <h2 className="bl-h2">See if your crew qualifies.</h2>
            <div className="am-cta">
              <QualifyLink />
              <p className="am-disclaimer">{EXAMPLE_DISCLAIMER}</p>
              <p className="am-note">{REFERRAL_DISCLOSURE}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

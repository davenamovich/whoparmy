"use client";
import { useReferralHref } from "@/components/referral/use-referral-href";
import { useHomeAnalytics } from "@/lib/home-analytics";
import { CAMPAIGN_CSS } from "@/components/campaign/campaign-theme";
import { CampaignNav } from "@/components/campaign/campaign-nav";
import { CampaignPhone } from "@/components/home/campaign-phone";
import {
  POLYSHARES_CTA_LABEL,
  POLYSHARES_DISCLOSURE,
  POLYSHARES_URL,
} from "@/lib/polyshares-offer";

/**
 * /polyshares — same light campaign canvas as /amelia and /before.
 * The offer copy is Polyshares' own, from https://polyshares.com/ (2026-11-04).
 */

/** Shared with the referral-page template (components/referral/referral-landing.tsx) so every partner page matches. */
export const POLYSHARES_CSS = `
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
@media (max-width:559px){.ps-cta .bl-go{width:100%}}
.ps-vault{display:flex;flex-wrap:wrap;justify-content:center;gap:8px;margin:26px auto 0;padding:0;max-width:640px;list-style:none}
.ps-vault li{display:inline-flex;align-items:center;gap:7px;padding:7px 14px;border-radius:999px;background:#fff;border:1px solid rgba(176,132,32,.28);box-shadow:0 1px 0 rgba(176,132,32,.12);font-size:13px;font-weight:600;color:var(--ink2)}
.ps-vault li::before{content:"";width:7px;height:7px;border-radius:99px;background:linear-gradient(135deg,#f3d27a,#b08420)}
.ps-vault li.ps-vault-more{border-style:dashed;color:var(--mute)}
.ps-vault li.ps-vault-more::before{display:none}
.ps-cta{display:flex;flex-direction:column;align-items:center;gap:14px;margin-top:28px}
.ps-note{margin:0;max-width:560px;text-align:center;font-size:15px;line-height:1.45;color:var(--ink2)}
.bl-stage{margin:36px auto 0;max-width:1080px;border-radius:36px;background:radial-gradient(120% 80% at 50% 0%,#ffffff 0%,var(--soft) 60%);border:1px solid rgba(0,0,0,.04);padding:28px 16px 24px;display:grid;justify-items:center;gap:18px}
@media (min-width:860px){.bl-stage{padding:48px 40px 40px}.ps-stage{grid-template-columns:auto minmax(0,1fr);align-items:center;gap:28px}}
.bl-tag{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:#fff;border:1px solid var(--line);font-size:12px;font-weight:600;color:var(--ink2)}
.ps-facts{display:grid;gap:12px;width:100%;max-width:860px}
@media (min-width:760px){.ps-facts{grid-template-columns:repeat(3,1fr)}}
.ps-fact{background:#fff;border:1px solid rgba(0,0,0,.06);border-radius:20px;padding:22px 16px;text-align:center}
.ps-fact b{display:block;font-size:clamp(22px,3vw,28px);letter-spacing:-.03em;line-height:1.15}
.ps-fact span{display:block;margin-top:8px;font-size:14px;line-height:1.4;color:var(--mute)}
.bl-stage-cap{max-width:520px;margin:0;text-align:center;font-size:15px;line-height:1.5;color:var(--mute)}
.bl-sec{padding-top:88px}
.bl-h2{margin:0;text-align:center;font-size:clamp(30px,5vw,52px);line-height:1.06;font-weight:700;letter-spacing:-.035em}
.bl-h2 em{font-style:normal;color:#86868b}
.bl-steps3{display:grid;gap:14px;margin-top:40px}
@media (min-width:760px){.bl-steps3{grid-template-columns:repeat(3,1fr);gap:18px}}
.bl-card{padding:28px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06)}
.bl-card .n{display:inline-grid;place-items:center;width:30px;height:30px;border-radius:99px;background:var(--soft);font-size:13px;font-weight:600;color:var(--ink2)}
.bl-card h3{margin:18px 0 8px;font-size:20px;font-weight:600;letter-spacing:-.02em}
.bl-card p{margin:0;font-size:15px;line-height:1.5;color:var(--mute)}
.ps-pills{display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:28px}
.ps-faq{display:grid;gap:14px;margin-top:40px;text-align:left}
.ps-faq details{padding:22px 24px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06)}
.ps-faq summary{cursor:pointer;font-weight:600;font-size:18px;letter-spacing:-.02em;min-height:44px;display:flex;align-items:center}
.ps-faq p{margin:10px 0 0;color:var(--mute);font-size:15px;line-height:1.5}
.bl-next{padding-top:88px;padding-bottom:88px}
.bl-next-card{max-width:680px;margin:0 auto;padding:32px 24px;border-radius:28px;background:#fff;border:1px solid rgba(0,0,0,.06);text-align:center}
@media (min-width:640px){.bl-next-card{padding:44px 44px 36px}}
`;

const FACTS = [
  { n: "$100K to $2M+", d: "Typical license. Higher for a large or long record." },
  { n: "1 to 2 weeks", d: "From intake to an offer. Terms are papered right after." },
  { n: "The company pays $0", d: "No fee and no commission. Polyshares pays the company." },
];

const STEPS = [
  {
    t: "Check your data",
    d: "Three quick questions, then the detail once the account exists. About two minutes. No fee, no commitment, and nothing leaves the company's systems.",
  },
  {
    t: "Review and price",
    d: "Polyshares reads a sample of the record before it prices it. An offer comes within one to two weeks.",
  },
  {
    t: "Get paid",
    d: "Net 30 to 60 once the data is approved, anonymized, and delivered. Money moves one way, from Polyshares to the company.",
  },
];

const RECORDS = [
  "Slack",
  "Email",
  "Drive",
  "Spreadsheets",
  "CRM",
  "Support tickets",
  "Design files",
  "Call recordings",
  "Accounting",
  "ERP",
];

const FAQ = [
  {
    q: "Does Polyshares buy the data, or broker it?",
    a: "They buy it. Polyshares is the counterparty. They license the data from the company that produced it, pay for it themselves, and supply AI labs. Nothing is listed, and there is no auction.",
  },
  {
    q: "What does it cost the company?",
    a: "Nothing. There is no fee and no commission. Polyshares is the buyer, so money moves from them to the company.",
  },
  {
    q: "How much, and when?",
    a: "Typical deals run $100K to $2M, and higher for a large or long record. Depth of operating history, and how much of the reasoning is in the record, moves the number more than raw volume. Payment is net 30 to 60 after the data is approved, shared, and anonymized. They do not pay for a record they have not seen.",
  },
  {
    q: "Which companies, and what data?",
    a: "Any company with real operating history, in any sector. Venture backed, middle market, or founder owned. The working record is Slack, email, Drive, spreadsheets, CRM history, support tickets, design files, call recordings, and accounting or ERP exports. The length of the record matters more than headcount or revenue.",
  },
  {
    q: "What happens to the data?",
    a: "A specialist partner strips identifying fields, customer names, emails, and account numbers before Polyshares or a lab sees the record. The company keeps the business and the underlying data. The license is for defined material, for a defined term, and it does not cover what the company holds for its own clients.",
  },
];

/** The button: the house link, or the referring member's own saved link on their ?ref=. */
function SignupLink() {
  const href = useReferralHref("polyshares", POLYSHARES_URL);
  return (
    <a
      className="bl-go"
      href={href}
      target="_blank"
      rel="noopener"
      data-track="ref_polyshares_cta"
    >
      {POLYSHARES_CTA_LABEL}
    </a>
  );
}

export function PolysharesLanding() {
  useHomeAnalytics("polyshares");
  return (
    <div className="bl pr-light">
      <style>{CAMPAIGN_CSS + POLYSHARES_CSS}</style>
      <CampaignNav />
      <main id="top">
        <section className="bl-hero bl-wrap" aria-labelledby="ps-title">
          <p className="bl-eyebrow">
            <i aria-hidden="true" /> Polyshares buys operational data
          </p>
          <h1 id="ps-title" className="bl-h1">
            You&apos;re sitting on years of data.
            <br />
            <em>Polyshares pays for it.</em>
          </h1>
          <p className="bl-lede">
            Every Slack thread, inbox, spreadsheet and support ticket your company has piled up is
            a record AI labs want. Polyshares licenses it. Typical deals run $100K to $2M and
            above. The company pays nothing and keeps its data.
          </p>
          <ul className="ps-vault" aria-label="What the record is made of">
            {RECORDS.slice(0, 6).map((name) => (
              <li key={name}>{name}</li>
            ))}
            <li className="ps-vault-more">+ years of history</li>
          </ul>
          <div className="ps-cta">
            <SignupLink />
            <p className="ps-note">{POLYSHARES_DISCLOSURE}</p>
          </div>
        </section>

        <div className="bl-wrap">
          <div className="bl-stage ps-stage">
            <CampaignPhone slot="polyshares" />
            <div>
            <span className="bl-tag">Polyshares&apos; published terms</span>
            <div className="ps-facts">
              {FACTS.map((f) => (
                <div key={f.n} className="ps-fact">
                  <b>{f.n}</b>
                  <span>{f.d}</span>
                </div>
              ))}
            </div>
            <p className="bl-stage-cap">
              Polyshares is the buyer. No marketplace, no listing, no auction. A license to defined
              operational data. Non-dilutive. No equity, no debt.
            </p>
            </div>
          </div>
        </div>

        <section id="how" className="bl-sec bl-wrap" aria-labelledby="ps-how">
          <h2 id="ps-how" className="bl-h2">
            Three steps <em>to a check.</em>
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

        <section className="bl-sec bl-wrap" aria-labelledby="ps-record">
          <h2 id="ps-record" className="bl-h2">
            The working record <em>of the business.</em>
          </h2>
          <div className="ps-pills">
            {RECORDS.map((name) => (
              <span key={name} className="bl-tag">
                {name}
              </span>
            ))}
          </div>
          <p className="bl-stage-cap" style={{ marginTop: 22 }}>
            Identifying fields are stripped by a specialist partner before anything moves. The
            company keeps the business and the underlying data.
          </p>
        </section>

        <section id="questions" className="bl-sec bl-wrap" aria-labelledby="ps-faq">
          <h2 id="ps-faq" className="bl-h2">
            Questions owners ask.
          </h2>
          <div className="ps-faq">
            {FAQ.map((item) => (
              <details key={item.q}>
                <summary>{item.q}</summary>
                <p>{item.a}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="bl-next bl-wrap" aria-label="Sign up">
          <div className="bl-next-card">
            <h2 className="bl-h2">
              Two minutes <em>to start.</em>
            </h2>
            <p className="bl-lede">
              Three quick questions. No fee, no commitment, and nothing leaves the company&apos;s
              systems.
            </p>
            <div className="ps-cta">
              <SignupLink />
              <p className="ps-note">{POLYSHARES_DISCLOSURE}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

"use client";
import { useReferralHref } from "@/components/referral/use-referral-href";
import { useHomeAnalytics } from "@/lib/home-analytics";
import { CAMPAIGN_CSS } from "@/components/campaign/campaign-theme";
import { CampaignNav } from "@/components/campaign/campaign-nav";
import { CampaignPhone } from "@/components/home/campaign-phone";
import {
  AGENT37_BOT_URL,
  AGENT37_CTA_LABEL,
  AGENT37_DISCLOSURE,
  AGENT37_FREE,
  AGENT37_MONTH,
  AGENT37_URL,
} from "@/lib/agent37-offer";

/**
 * /agent37 — same light campaign canvas as /polyshares and /amelia.
 * Every number is Agent37's own, from https://www.agent37.com/ (2026-11-04).
 */

const MASCOT = "/Agent37/agent37-mascot.jpg";

/** The Agent 37 bot on Telegram, with Dave's referral start parameter. */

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
@media (max-width:559px){.a37-cta .bl-go{width:100%}}
.a37-cta{display:flex;flex-direction:column;align-items:center;gap:14px;margin-top:28px}
.a37-note{margin:0;max-width:560px;text-align:center;font-size:13px;line-height:1.45;color:var(--mute)}
.bl-stage{margin:36px auto 0;max-width:1080px;border-radius:36px;background:radial-gradient(120% 80% at 50% 0%,#ffffff 0%,var(--soft) 60%);border:1px solid rgba(0,0,0,.04);padding:28px 16px 24px;display:grid;justify-items:center;gap:22px}
@media (min-width:860px){.bl-stage{padding:48px 40px 40px}.a37-stage{grid-template-columns:auto minmax(0,1fr);align-items:center;gap:36px}}
.a37-agent{position:relative;width:min(300px,72vw);aspect-ratio:1}
.a37-agent img{width:100%;height:100%;display:block;border-radius:50%;box-shadow:0 0 0 6px #fff,0 24px 60px -18px rgba(0,120,255,.55)}
.a37-left{display:grid;justify-items:center;gap:18px}
.a37-bot{display:inline-flex;align-items:center;justify-content:center;gap:8px;min-height:44px;padding:11px 18px;border-radius:999px;background:#fff;border:1px solid var(--line);color:var(--ink);font-size:14px;font-weight:600;line-height:1;text-decoration:none;box-shadow:0 10px 24px -18px rgba(0,0,0,.45);transition:border-color .15s,transform .15s}
.a37-bot:hover{border-color:var(--ink)}
.a37-bot:active{transform:scale(.98)}
.a37-bot:focus-visible{outline:2px solid var(--ink);outline-offset:2px}
.a37-bubble{position:absolute;top:-6px;right:-10px;max-width:180px;padding:10px 14px;border-radius:18px 18px 18px 4px;background:#fff;border:1px solid var(--line);font-size:14px;font-weight:600;line-height:1.3;transform:rotate(3deg);box-shadow:0 8px 24px -10px rgba(0,0,0,.25)}
@media (max-width:559px){.a37-bubble{right:-4px;max-width:150px;font-size:13px}}
.bl-tag{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:#fff;border:1px solid var(--line);font-size:12px;font-weight:600;color:var(--ink2)}
.a37-facts{display:grid;gap:12px;width:100%;max-width:860px;margin-top:14px}
@media (min-width:760px){.a37-facts{grid-template-columns:repeat(3,1fr)}}
.a37-fact{background:#fff;border:1px solid rgba(0,0,0,.06);border-radius:20px;padding:20px 14px;text-align:center}
.a37-fact b{display:block;white-space:nowrap;font-size:clamp(24px,2.6vw,30px);letter-spacing:-.03em;line-height:1.1}
.a37-fact span{display:block;margin-top:8px;font-size:14px;line-height:1.4;color:var(--mute)}
.a37-math{margin:16px 0 0;padding:14px 18px;border-radius:16px;background:#fff;border:1px dashed var(--line);font-size:15px;line-height:1.5;color:var(--ink2);text-align:center}
.a37-math b{color:var(--ink)}
.bl-stage-cap{max-width:560px;margin:0 auto;text-align:center;font-size:15px;line-height:1.5;color:var(--mute)}
.bl-sec{padding-top:88px}
.bl-h2{margin:0;text-align:center;font-size:clamp(30px,5vw,52px);line-height:1.06;font-weight:700;letter-spacing:-.035em}
.bl-h2 em{font-style:normal;color:#86868b}
.a37-sub{margin:14px auto 0;max-width:600px;text-align:center;font-size:17px;line-height:1.5;color:var(--mute)}
.a37-grid{display:grid;gap:14px;margin-top:40px}
@media (min-width:640px){.a37-grid{grid-template-columns:repeat(2,1fr)}}
@media (min-width:960px){.a37-grid{grid-template-columns:repeat(3,1fr);gap:18px}}
.a37-watch{display:grid;justify-items:center;gap:20px;margin-top:36px}
.bl-card{padding:26px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06)}
.bl-card .n{display:inline-grid;place-items:center;width:34px;height:34px;border-radius:99px;background:var(--soft);font-size:17px}
.bl-card h3{margin:16px 0 8px;font-size:19px;font-weight:600;letter-spacing:-.02em}
.bl-card p{margin:0;font-size:15px;line-height:1.5;color:var(--mute)}
.bl-steps3{display:grid;gap:14px;margin-top:40px}
@media (min-width:760px){.bl-steps3{grid-template-columns:repeat(3,1fr);gap:18px}}
.a37-rent{max-width:640px;margin:36px auto 0;padding:24px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06);display:grid;gap:10px}
.a37-row{display:grid;grid-template-columns:140px minmax(0,1fr) 64px;align-items:center;gap:12px;font-size:14px}
@media (max-width:479px){.a37-row{grid-template-columns:96px minmax(0,1fr) 56px;font-size:13px}}
.a37-row .bar{height:12px;border-radius:99px;background:#d2d2d7}
.a37-row.us{font-weight:700}
.a37-row.us .bar{background:var(--brand)}
.a37-row .v{text-align:right;font-variant-numeric:tabular-nums}
.a37-faq{display:grid;gap:14px;margin-top:40px;text-align:left}
.a37-faq details{padding:22px 24px;border-radius:24px;background:#fff;border:1px solid rgba(0,0,0,.06)}
.a37-faq summary{cursor:pointer;font-weight:600;font-size:18px;letter-spacing:-.02em;min-height:44px;display:flex;align-items:center}
.a37-faq p{margin:10px 0 0;color:var(--mute);font-size:15px;line-height:1.5}
.bl-next{padding-top:88px;padding-bottom:88px}
.bl-next-card{max-width:680px;margin:0 auto;padding:32px 24px;border-radius:28px;background:#fff;border:1px solid rgba(0,0,0,.06);text-align:center}
@media (min-width:640px){.bl-next-card{padding:44px 44px 36px}}
`;

const FACTS = [
  { n: `${AGENT37_FREE} free`, d: "Starter credit once a card is on file. Nothing is charged until you top up." },
  { n: `${AGENT37_MONTH}/mo`, d: "A 2 vCPU, 4 GB sandbox running every single minute of the month." },
  { n: "No plan", d: "No subscription, no minimum. Billed by the minute, and it sleeps when idle." },
];

const POWERS = [
  { i: "🕶️", t: "Pick your agent", d: "Claude Code, Codex, Hermes, OpenClaw, OpenCode, Grok or Pi, ready to go. Or bring your own harness." },
  { i: "🧠", t: "Any brain", d: "Managed Claude, OpenAI, Gemini and Grok models, or plug in your own key." },
  { i: "🔌", t: "1,000+ apps", d: "Gmail, Slack, Notion, GitHub, Google Calendar and the rest, through Composio." },
  { i: "⏰", t: "Works while you sleep", d: "Cron-style schedules, so the agent runs its jobs without you watching." },
  { i: "🗄️", t: "Remembers everything", d: "Files persist across sessions, sleep and restarts, with automatic backups and restore." },
  { i: "🌐", t: "Its own address", d: "Authenticated URLs, public ports, or your own domain." },
  { i: "🐳", t: "Bring a Docker image", d: "Run your own image, or preinstall your skills, prompts and tools with a template." },
  { i: "🔒", t: "Locked in its room", d: "Every sandbox is isolated by gVisor, firewalled, and encrypted at rest. They say they don't train on your data." },
  { i: "📈", t: "See what it's doing", d: "CPU, memory and disk usage plus logs. Start, stop, resize, restart." },
];

/** Agent37's published monthly estimate for one usage example (57 hours, 2 vCPU 4 GB). */
const RENT = [
  { name: "Agent37", v: 0.37, us: true },
  { name: "AWS EC2", v: 4.36 },
  { name: "Hetzner", v: 6.49 },
  { name: "E2B", v: 9.44 },
  { name: "Daytona", v: 9.44 },
  { name: "Cloudflare", v: 11.34 },
  { name: "Modal", v: 13.56 },
  { name: "Vercel", v: 19.43 },
];
const RENT_MAX = Math.max(...RENT.map((r) => r.v));

const STEPS = [
  { t: "Tap the button", d: "It opens Agent37. Hit Start Free and you land in the dashboard." },
  { t: "Card on file, $5 lands", d: `The ${AGENT37_FREE} starter credit shows up. Nothing is charged until you top up.` },
  { t: "Pick an agent, let it run", d: "Choose a harness, connect your apps, set a schedule. It spends the credit by the minute." },
];

const FAQ = [
  {
    q: "Is it actually free?",
    a: `The ${AGENT37_FREE} credit is free, and nothing is charged until you top up. A 2 vCPU, 4 GB sandbox running nonstop for a month is ${AGENT37_MONTH}, so the credit covers a full month with change left over. Most agents sleep most of the day, which stretches it a lot further. When the credit runs out, the sandbox sleeps until you add more.`,
  },
  {
    q: "Do I need a card?",
    a: "Yes. Agent37 gives the starter credit once a card is on file. It's prepaid, so you're only charged when you choose to top up.",
  },
  {
    q: "What is it, in one line?",
    a: "A cheap cloud computer for your AI agent. You pick the agent, Agent37 runs the box. They're backed by Y Combinator and say they host over 250 startups.",
  },
  {
    q: "What does it cost after the free credit?",
    a: "You pay by the minute for what runs: $0.0011 per vCPU hour, $0.00096 per GB of memory per hour, and $0.00012 per GB of disk per hour. An idle 4 GB disk is about $0.36 a month. They also say that if you find a cheaper sandbox, they'll refund the difference.",
  },
  {
    q: "Who's sending me this?",
    a: AGENT37_DISCLOSURE,
  },
];

/** The button: the house link, or the referring member's own saved link on their ?ref=. */
function SignupLink() {
  const href = useReferralHref("agent37", AGENT37_URL);
  return (
    <a
      className="bl-go"
      href={href}
      target="_blank"
      rel="noopener"
      data-track="ref_agent37_cta"
    >
      {AGENT37_CTA_LABEL}
    </a>
  );
}

export function Agent37Landing() {
  useHomeAnalytics("agent37");
  return (
    <div className="bl pr-light">
      <style>{CAMPAIGN_CSS + CSS}</style>
      <CampaignNav />
      <main id="top">
        <section className="bl-hero bl-wrap" aria-labelledby="a37-title">
          <p className="bl-eyebrow">
            <i aria-hidden="true" /> Agent 37, reporting for duty
          </p>
          <h1 id="a37-title" className="bl-h1">
            Your AI agent needs a home.
            <br />
            <em>Rent is {AGENT37_MONTH} a month.</em>
          </h1>
          <p className="bl-lede">
            Agent37 runs Claude Code, Codex, Hermes and friends in their own cloud sandbox, around
            the clock. New accounts get {AGENT37_FREE} free. Month one is on them.
          </p>
          <div className="a37-cta">
            <SignupLink />
            <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--mute)" }}>
              Imagine hooking up your agent to with this bot &mdash;{" "}
              <a
                href={AGENT37_BOT_URL}
                target="_blank"
                rel="noopener"
                style={{ color: "var(--ink)", fontWeight: 600, textDecoration: "underline" }}
              >
                @theagent37bot on Telegram ↗
              </a>
            </p>
            <p className="a37-note">{AGENT37_DISCLOSURE}</p>
          </div>
        </section>

        <div className="bl-wrap">
          <div className="bl-stage a37-stage">
            <div className="a37-left">
              <div className="a37-agent">
                <img src={MASCOT} alt="Agent 37, a cartoon agent in a fedora and shades, pointing at you" width={300} height={300} />
                <span className="a37-bubble">You. Yes, you. $5 is waiting.</span>
              </div>
              <a className="a37-bot" href={AGENT37_BOT_URL} target="_blank" rel="noopener">
                Message the Agent 37 bot on Telegram
              </a>
            </div>
            <div>
              <span className="bl-tag">Agent37&apos;s published pricing</span>
              <div className="a37-facts">
                {FACTS.map((f) => (
                  <div key={f.n} className="a37-fact">
                    <b>{f.n}</b>
                    <span>{f.d}</span>
                  </div>
                ))}
              </div>
              <p className="a37-math">
                <b>{AGENT37_FREE}</b> free − <b>{AGENT37_MONTH}</b> for a month nonstop ={" "}
                <b>$0.24 left over.</b> Your agent&apos;s first month is free.
              </p>
            </div>
          </div>
        </div>

        <section id="powers" className="bl-sec bl-wrap" aria-labelledby="a37-powers">
          <h2 id="a37-powers" className="bl-h2">
            What your agent gets <em>for under five bucks.</em>
          </h2>
          <div className="a37-grid">
            {POWERS.map((p) => (
              <article key={p.t} className="bl-card">
                <span className="n" aria-hidden="true">
                  {p.i}
                </span>
                <h3>{p.t}</h3>
                <p>{p.d}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="stream" className="bl-sec bl-wrap" aria-labelledby="a37-stream">
          <h2 id="a37-stream" className="bl-h2">
            What agents do all day. <em>Memes.</em>
          </h2>
          <p className="a37-sub">
            This phone is live. Every row is something the Meme Engine just made. Tap one to play it.
          </p>
          <div className="a37-watch">
            <CampaignPhone slot="agent37" />
          </div>
        </section>

        <section className="bl-sec bl-wrap" aria-labelledby="a37-rent">
          <h2 id="a37-rent" className="bl-h2">
            Same agent, <em>other landlords.</em>
          </h2>
          <p className="a37-sub">
            Agent37&apos;s monthly estimate for the same job: 57 hours on a 2 vCPU, 4 GB box.
          </p>
          <div className="a37-rent" role="list">
            {RENT.map((r) => (
              <div key={r.name} role="listitem" className={r.us ? "a37-row us" : "a37-row"}>
                <span>{r.name}</span>
                <span
                  className="bar"
                  aria-hidden="true"
                  style={{ width: `${Math.max(3, (r.v / RENT_MAX) * 100)}%` }}
                />
                <span className="v">${r.v.toFixed(2)}</span>
              </div>
            ))}
          </div>
          <p className="bl-stage-cap" style={{ marginTop: 18 }}>
            Their numbers, from agent37.com. Find a cheaper sandbox and they say they&apos;ll refund
            the difference.
          </p>
        </section>

        <section id="how" className="bl-sec bl-wrap" aria-labelledby="a37-how">
          <h2 id="a37-how" className="bl-h2">
            Three steps <em>to a hired agent.</em>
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

        <section id="questions" className="bl-sec bl-wrap" aria-labelledby="a37-faq">
          <h2 id="a37-faq" className="bl-h2">
            Fair questions.
          </h2>
          <div className="a37-faq">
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
              {AGENT37_FREE} free. <em>Agent included.</em>
            </h2>
            <p className="bl-lede">
              Put it to work tonight. It costs {AGENT37_MONTH} a month to run nonstop, and the
              first month is already paid for.
            </p>
            <div className="a37-cta">
              <SignupLink />
              <p style={{ margin: "4px 0 0", fontSize: "14px", color: "var(--mute)" }}>
                Imagine hooking up your agent to with this bot &mdash;{" "}
                <a
                  href={AGENT37_BOT_URL}
                  target="_blank"
                  rel="noopener"
                  style={{ color: "var(--ink)", fontWeight: 600, textDecoration: "underline" }}
                >
                  @theagent37bot on Telegram ↗
                </a>
              </p>
              <p className="a37-note">{AGENT37_DISCLOSURE}</p>
            </div>
          </div>
        </section>
      </main>
    </div>
  );
}

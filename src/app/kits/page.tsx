import type { Metadata } from "next";
import {
  Clapperboard, GitFork, LayoutDashboard, Mail, MessagesSquare, Search, Sparkles, Star, UserSearch,
  type LucideIcon,
} from "lucide-react";
import { MONTH_PASS_CHECKOUT_URL, SPACE_CATALOG, STOREFRONT_ORDER, bundleCreditsForPrice, isComingSoonSpace, type SpaceCatalogEntry } from "@/lib/kit-gate";

export const metadata: Metadata = {
  title: "Spaces — Plunder & Riffle",
  description:
    "The Plunder & Riffle Space store: free Spaces to start (Super Muse, Mission Control, Thank You Engine Send) and $19 one-time Spaces — every purchase bundles 50% of its price back as API credits.",
  alternates: { canonical: "/kits" },
  openGraph: {
    title: "Spaces — Plunder & Riffle",
    description:
      "Free Spaces to start and $19 one-time Spaces — every purchase bundles 50% of its price back as API credits.",
    url: "/kits",
    type: "website",
  },
};

const ICONS: Record<string, LucideIcon> = {
  "sparkles": Sparkles,
  "layout-dashboard": LayoutDashboard,
  "mail": Mail,
  "user-search": UserSearch,
  "clapperboard": Clapperboard,
  "search": Search,
  "star": Star,
  "messages-square": MessagesSquare,
  "git-fork": GitFork,
};

const CSS = `
:root{--ink:#101418;--paper:#F6F7F9;--steel:#5B6770;--amber:#E8A33D;--teal:#147D7A;--teal-dark:#0F5F5C;--success:#2E7D4F;--border:#D9DEE3;--border-dark:#262D33;--surface:#FFFFFF;--surface-dark:#171D23;--steel-on-dark:#A7B0B8}
.kits-store{margin:0;font-family:var(--font-inter),Inter,system-ui,sans-serif;font-size:16px;line-height:1.5;color:var(--ink);background:var(--paper)}
.kits-store h1,.kits-store h2,.kits-store h3{font-family:var(--font-archivo),Archivo,system-ui,sans-serif;line-height:1.05;margin:0}
.kits-store a{color:var(--teal-dark)}
.kits-store a:focus-visible{outline:3px solid var(--teal);outline-offset:2px}
.kits-store .wrap{max-width:1120px;margin:0 auto;padding:0 24px}
.kits-store header.hero{background:var(--ink);color:var(--paper);padding:64px 0 48px}
.kits-store header.hero h1{font-size:48px;font-weight:800;max-width:20ch}
.kits-store header.hero p.lede{font-size:20px;color:var(--steel-on-dark);max-width:65ch;margin:16px 0 0}
.kits-store header.hero a{color:var(--amber)}
.kits-store .strip{display:flex;flex-wrap:wrap;gap:12px;align-items:stretch;margin-top:32px}
.kits-store .strip .box{flex:1 1 180px;border:1px solid var(--border-dark);border-radius:10px;padding:16px;background:var(--surface-dark)}
.kits-store .strip .box strong{display:block;font-family:var(--font-archivo),Archivo,system-ui,sans-serif;font-size:20px}
.kits-store .strip .box.engine{border-color:var(--teal);text-align:center}
.kits-store .strip .arrow{align-self:center;font-size:24px;color:var(--amber)}
.kits-store main{padding:48px 0 64px}
.kits-store section{margin-bottom:48px}
.kits-store h2{font-size:32px;margin-bottom:16px}
.kits-store h3{font-size:20px;margin-bottom:8px}
.kits-store .cards{display:grid;grid-template-columns:repeat(auto-fit,minmax(300px,1fr));gap:24px}
.kits-store .card{background:var(--surface);border:1px solid var(--border);border-radius:10px;padding:24px;display:flex;flex-direction:column}
.kits-store .mark{width:44px;height:44px;border:1px solid var(--border);border-radius:10px;display:flex;align-items:center;justify-content:center;color:var(--teal-dark);margin-bottom:16px}
.kits-store .badge{display:inline-block;border-radius:999px;background:var(--paper);border:1px solid var(--border);color:var(--steel);font-size:12px;padding:2px 10px;margin-bottom:12px;align-self:flex-start}
.kits-store .badge.amber{background:var(--amber);border-color:var(--amber);color:var(--ink);font-weight:600}
.kits-store .badge.key{border-color:var(--amber);color:var(--ink);font-weight:600}
.kits-store .card p{margin:0 0 8px}
.kits-store .card .spacer{flex:1}
.kits-store .btn{display:inline-block;background:var(--amber);color:var(--ink);font-weight:600;text-decoration:none;border-radius:8px;padding:12px 20px;margin-top:16px;align-self:flex-start}
.kits-store .note{font-size:14px;color:var(--steel);margin-top:16px}
.kits-store .detail{font-size:14px;margin-top:4px}
.kits-store .detail a{display:inline-flex;align-items:center;min-height:32px;padding:6px 12px 6px 0}
.kits-store ol.steps li{margin-bottom:16px}
.kits-store footer{background:var(--ink);color:var(--steel-on-dark);padding:32px 0}
.kits-store footer a{color:var(--amber)}
@media (max-width:640px){.kits-store header.hero h1{font-size:32px}.kits-store h2{font-size:24px}.kits-store .strip .arrow{display:none}}
`;

function StoreCard({ entry }: { entry: SpaceCatalogEntry }) {
  const Icon = ICONS[entry.icon] ?? Sparkles;
  const credits = bundleCreditsForPrice(entry.priceUsd);
  // Spaces clearing (Dave, 2026-12-03): a Space that is not cleared
  // for a new Muse shows as Coming Soon — card visible, no buy /
  // Get / kit-page action. Members who already hold the Space keep
  // their access; this only closes the storefront door.
  const comingSoon = isComingSoonSpace(entry.slug);
  return (
    <article className="card">
      <div className="mark" aria-hidden="true"><Icon size={22} strokeWidth={1.8} /></div>
      {comingSoon ? (
        <span className="badge">Coming Soon</span>
      ) : entry.paid ? (
        <span className="badge amber">${entry.priceUsd} one-time — includes {credits} API credits</span>
      ) : (
        <span className="badge amber">FREE</span>
      )}
      {!comingSoon && entry.requiresKey && <span className="badge key">Requires P&amp;R key</span>}
      <h3>{entry.name}</h3>
      <p>{entry.pitch}</p>
      <div className="spacer" />
      {comingSoon && (
        <p className="note">
          This Space opens when its kit is proven for a new Muse — it is being readied now.
        </p>
      )}
      {!comingSoon && !entry.paid && entry.getHref && (
        <a className="btn" href={entry.getHref}>Get — free</a>
      )}
      {!comingSoon && !entry.paid && !entry.getHref && (
        <p className="note">
          Free with your invite — this one travels with your referrer: they hand you the setup
          prompt and your Muse runs it from there. No P&amp;R account needed to send.
        </p>
      )}
      {!comingSoon && entry.paid && entry.checkoutUrl && (
        <a className="btn" href={entry.checkoutUrl}>Buy — ${entry.priceUsd}</a>
      )}
      {!comingSoon && entry.requiresKey && (
        <p className="note">
          Key-first: connect your P&amp;R key first — your Muse walks you through it — then
          this unlock opens the Grow side inside the Thank You Engine.
        </p>
      )}
      {!comingSoon && entry.detailHref && (
        <p className="detail"><a href={entry.detailHref}>See the kit page →</a></p>
      )}
    </article>
  );
}

export default function KitsStorePage() {
  const entries = STOREFRONT_ORDER.map((slug) => SPACE_CATALOG[slug]);
  const free = entries.filter((e) => !e.paid);
  const paid = entries.filter((e) => e.paid);

  return (
    <div className="kits-store">
      <style>{CSS}</style>

      <header className="hero">
        <div className="wrap">
          <p><a href="/">Plunder &amp; Riffle</a></p>
          <h1>The Space store</h1>
          <p className="lede">
            Spaces are apps your own Muse runs for your business. Start free; every paid Space
            is $19 one-time, and half the price comes back to you as API credits. Whop handles
            checkout — your record there is what unlocks each Space.
          </p>
          <div className="strip" role="img" aria-label="You pick a Space, the Plunder and Riffle engine does the work through your Muse, and your business gets the output.">
            <div className="box"><strong>Space in</strong>Pick a Space below — free to start, $19 to unlock.</div>
            <div className="arrow" aria-hidden="true">&rarr;</div>
            <div className="box engine"><strong>The P&amp;R engine</strong>Your Muse, connected to Plunder &amp; Riffle, does the work.</div>
            <div className="arrow" aria-hidden="true">&rarr;</div>
            <div className="box"><strong>Work out</strong>Cards sent, audits run, episodes made — approved by you first.</div>
          </div>
        </div>
      </header>

      <main>
        <div className="wrap">
          <section aria-labelledby="free-h">
            <h2 id="free-h">Free — start here</h2>
            <div className="cards">
              {free.map((entry) => <StoreCard key={entry.slug} entry={entry} />)}
            </div>
          </section>

          <section aria-labelledby="pass-h">
            <h2 id="pass-h">Month Pass — $0 for 30 days</h2>
            <div className="cards">
              <article className="card">
                <span className="badge amber">$0 · 30 days · no card</span>
                <h3>Month Pass</h3>
                <p>
                  One free pass opens every cleared Space for 30 days — no $19 per Space.
                  On day 31 it locks; unlock for good with the one-time $19 per Space, or
                  refer 3 — unlock it for good, free. Engine credits are separate: they
                  start once your own keys are saved (full BYOK). Find Leads keeps its
                  own $19 + P&amp;R key unlock — the pass does not cover it.
                </p>
                <div className="spacer" />
                <a className="btn" href={MONTH_PASS_CHECKOUT_URL}>Get the Month Pass — free</a>
              </article>
            </div>
          </section>

          <section aria-labelledby="paid-h">
            <h2 id="paid-h">Spaces — $19 one-time</h2>
            <div className="cards">
              {paid.map((entry) => <StoreCard key={entry.slug} entry={entry} />)}
            </div>
          </section>

          <section aria-labelledby="how-h">
            <h2 id="how-h">How the store works</h2>
            <ol className="steps">
              <li><strong>Pick a Space.</strong> Free Spaces open right away. Paid Spaces are $19 one-time on Whop — no subscription.</li>
              <li><strong>Half comes back as credits.</strong> Every $19 purchase adds 950 API credits to your account (50% of the price, at $0.01 per credit) — the credits your Spaces spend as they work.</li>
              <li><strong>Your Muse runs it.</strong> Work runs through your own Muse connected to Plunder &amp; Riffle, metered in credits, with unlocks checked by the engine server-side. Nothing publishes, sends, or spends without your approval.</li>
            </ol>
          </section>
        </div>
      </main>

      <footer>
        <div className="wrap">
          <p>Plunder &amp; Riffle — the Space is the app; the engine is the kitchen. Super Muse is free; paid Spaces are $19 one-time with half the price back as API credits. Invited members open their Space free — the invite on your record is the other door, no purchase needed.</p>
          <p><a href="/kits/">All Spaces</a> · <a href="/">plunderandriffle.com</a></p>
        </div>
      </footer>
    </div>
  );
}

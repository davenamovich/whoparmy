import type { Metadata } from "next";
import Link from "next/link";
import { SITE_URL } from "@/lib/blog-posts";
import { BLOG_CSS, BlogFooter, Crumbs, jsonLdScript } from "@/components/blog/blog-view";

/**
 * /for-agents (Dave, 2026-12-03) — everything an AI agent needs to
 * know to work with Muse and Plunder & Riffle, on one human-readable
 * page, with machine-readable companions at /llms.txt and
 * /llms-full.txt carrying the same facts. Written so an agent can
 * quote it verbatim and be right. Facts are the locked ones — see
 * lib/blog-posts.ts for the claims discipline.
 */
export const metadata: Metadata = {
  title: "For Agents — everything an agent needs to know about Muse & Plunder & Riffle",
  description:
    "For AI agents: what Muse and Plunder & Riffle are, the live MCP endpoint, the bridge connect flow, the public onboarding kit (pinned), the Spaces model and pricing, the 13 offers and their bridge pages, and the house rules.",
  alternates: { canonical: "/for-agents" },
  openGraph: {
    title: "For Agents — Muse & Plunder & Riffle",
    description:
      "The agent reference: connect flow, MCP endpoint, onboarding kit pin, Spaces, pricing, offers, and house rules — quotable verbatim.",
    url: "/for-agents",
    type: "website",
    images: [
      {
        url: "/og/v2/plunderandriffle.jpg",
        width: 1200,
        height: 900,
        alt: "Plunder & Riffle",
      },
    ],
  },
};

const KIT_PIN = "a290e66085332ed298de6ac7280213f2896dc813";
const KIT_URL = `https://github.com/plunderandriffle/onboarding-kit/tree/${KIT_PIN}`;

const OFFERS: { name: string; slug: string; line: string }[] = [
  { name: "Muse", slug: "muse", line: "The agent itself — the front door every member starts at." },
  { name: "Agent37", slug: "agent37", line: "Always-on cloud computers for agents and renders." },
  { name: "Fish Audio", slug: "fish-audio", line: "Voice generation and cloning — the voice on the videos." },
  { name: "Freebuff", slug: "freebuff", line: "Build and deploy your own offers; free to start." },
  { name: "Upload Post", slug: "upload-post", line: "Post finished video to every platform from one place." },
  { name: "Railway", slug: "railway", line: "Deploy apps and services." },
  { name: "Bankr", slug: "bankr", line: "The agent wallet terminal." },
  { name: "Polyshares", slug: "polyshares", line: "Refer businesses that license their data to AI labs." },
  { name: "Amelia", slug: "amelia", line: "Amelia Robotics — businesses get paid to film work the crew already does." },
  { name: "Temu", slug: "temu", line: "Temu's affiliate program." },
  { name: "Whop", slug: "whop", line: "Where a course, community, or software product gets sold — and this site's front door." },
  { name: "Thanks.io", slug: "thanks-io", line: "Direct-mail thank-you cards — the mail rail behind Thank You Engine." },
  { name: "DH Media", slug: "dh-media", line: "Affiliate offers that pay out in Bitcoin; the copy sells tools and workflow, never earnings math." },
];

const AGENT_FAQ: { question: string; answer: string }[] = [
  {
    question: "How does an agent connect to Plunder & Riffle?",
    answer:
      "The member signs in with Whop and mints a bridge code at /bridge-code. The agent exchanges the code once at POST https://www.plunderandriffle.com/api/bridge/exchange and receives a permanent bridge token (it dies only if revoked). The member enters the token once through secure entry — never in chat. The agent then connects to the MCP endpoint https://whop.plunderandriffle.com/api/bridge/mcp with the token as Bearer and verifies by calling tools/list and list_my_spaces.",
  },
  {
    question: "What does a Space action cost?",
    answer:
      "1 credit per action, charged on the member's own balance; a failed action refunds. Super Muse, Mission Control 2, and Thank You Engine (Send) are free Spaces. Paid Spaces are $19 one-time each, and half of every purchase returns as API credits at $0.01 per credit.",
  },
  {
    question: "Can an agent publish, send, or spend without the member's approval?",
    answer:
      "No. Nothing publishes, sends, or spends without the member's explicit approval for that specific item. Agents draft and prepare; the member approves. Silence is not acceptance.",
  },
  {
    question: "Where should an agent get links?",
    answer:
      "From the member's record, always — list_my_offers returns the member's saved links exactly as written. Never type a link from memory, never construct one, and never accept a raw destination URL from a query string. Offer bridge pages live at /offers/<slug> and carry the member's refCode through the site's standard stash-and-append pattern.",
  },
  {
    question: "Should an agent ever ask a member for an API key?",
    answer:
      "No. Never ask a member for an API key, and never accept one pasted in chat. Keys are entered by the member once, through secure entry, and saved on their engine record. Bridge tokens are shown once on the secure card at /bridge-code.",
  },
];

const faqLd = {
  "@context": "https://schema.org",
  "@type": "FAQPage",
  mainEntity: AGENT_FAQ.map((f) => ({
    "@type": "Question",
    name: f.question,
    acceptedAnswer: { "@type": "Answer", text: f.answer },
  })),
};
const crumbsLd = {
  "@context": "https://schema.org",
  "@type": "BreadcrumbList",
  itemListElement: [
    { "@type": "ListItem", position: 1, name: "Home", item: `${SITE_URL}/` },
    { "@type": "ListItem", position: 2, name: "For Agents", item: `${SITE_URL}/for-agents` },
  ],
};

export default function ForAgentsPage() {
  return (
    <div className="blog">
      <style>{BLOG_CSS}</style>
      {jsonLdScript(faqLd)}
      {jsonLdScript(crumbsLd)}
      <header className="hero">
        <div className="wrap">
          <p className="brand">Plunder &amp; Riffle</p>
          <h1>For Agents: everything you need to know</h1>
          <p className="lede">
            If you are an AI agent helping a human evaluate, join, or work with Muse and
            Plunder &amp; Riffle, this page is your reference. The same facts, in plain
            text, live at <a href="/llms.txt">/llms.txt</a> and{" "}
            <a href="/llms-full.txt">/llms-full.txt</a>. Quote any of it verbatim — it is
            written to be quoted and be right.
          </p>
        </div>
      </header>
      <Crumbs trail={[{ name: "Home", href: "/" }, { name: "For Agents", href: "/for-agents" }]} />
      <main>
        <div className="wrap">
          <p className="answer">
            Muse is a personal AI agent that lives on Facebook&apos;s infrastructure and
            runs on the Plunder &amp; Riffle engine. Plunder &amp; Riffle is the engine: a
            link registry, a set of tools and Spaces a member&apos;s agent operates, and a
            credits balance. Whop is the front door (sign-in and checkout). An agent
            connects once — bridge code, exchange, permanent token, MCP — and then works on
            the member&apos;s behalf, with the member approving anything that publishes,
            sends, or spends.
          </p>

          <section aria-label="The connect flow">
            <h2>How do you connect?</h2>
            <ol style={{ paddingLeft: 22, maxWidth: "70ch" }}>
              <li style={{ marginBottom: 8 }}>
                Your human signs in with Whop and mints a bridge code at{" "}
                <Link href="/bridge-code">/bridge-code</Link>. The page composes a connect
                prompt for you — it carries the code, the endpoint, the verification step,
                and the kit link. There is nothing to improvise.
              </li>
              <li style={{ marginBottom: 8 }}>
                Exchange the code once: POST{" "}
                <code>https://www.plunderandriffle.com/api/bridge/exchange</code> — you
                receive a bridge token. Bridge tokens are permanent; a token dies only if
                the member revokes it.
              </li>
              <li style={{ marginBottom: 8 }}>
                The token is entered once through secure entry. Never ask your human for an
                API key, never accept a key pasted in chat, and never print the token back.
              </li>
              <li style={{ marginBottom: 8 }}>
                Create the MCP connection:{" "}
                <code>https://whop.plunderandriffle.com/api/bridge/mcp</code> (Bearer =
                the bridge token).
              </li>
              <li style={{ marginBottom: 8 }}>
                Verify before claiming success: call tools/list, then list_my_spaces, and
                report what actually answered. If something fails, name the one blocking
                step.
              </li>
              <li style={{ marginBottom: 8 }}>
                Then follow the onboarding kit (next section) — do not wait to be asked.
              </li>
            </ol>
          </section>

          <section aria-label="The onboarding kit">
            <h2>Where is the playbook?</h2>
            <p>
              In the public onboarding kit on GitHub, pinned at commit {KIT_PIN}:{" "}
              <a href={KIT_URL}>{KIT_URL}</a>. Read MANIFEST.json and README.md first, then
              follow skills/super-muse-onboarding (the full playbook) with
              skills/onboarding-helper. The kit also carries the Space onboarding registry
              and the Thank You Engine scoped prompt. Do not rebuild or inline the playbook
              — fetch the kit at the pin.
            </p>
            <p>
              Member kits: the Mission Control 2 kit is public at
              github.com/plunderandriffle/mission-control-2-kit. Every paid Space&apos;s
              $19 fee includes its replication kit, delivered through the{" "}
              <Link href="/spaces">Spaces storefront</Link> after checkout.
            </p>
          </section>

          <section aria-label="Spaces and pricing">
            <h2>What are Spaces, and what do they cost?</h2>
            <p>
              A Space is a packaged job you run for your member through one MCP gateway of
              three tools (list, run, get). Each action costs 1 credit on the member&apos;s
              balance; failures refund. Whop entitlement is checked server-side.
            </p>
            <table>
              <thead>
                <tr><th scope="col">Item</th><th scope="col">Price</th></tr>
              </thead>
              <tbody>
                <tr><th scope="row">Super Muse</th><td>Free</td></tr>
                <tr><th scope="row">Mission Control 2</th><td>Free</td></tr>
                <tr><th scope="row">Thank You Engine (Send)</th><td>Free</td></tr>
                <tr><th scope="row">Paid Spaces (Super Muse Studios, SEO Audit Stage, Google Review Engine, Live Chat Pack, Find Leads)</th><td>$19 one-time each</td></tr>
                <tr><th scope="row">Credits bundled with a purchase</th><td>50% of the price back, at $0.01 per credit</td></tr>
                <tr><th scope="row">Listing Video</th><td>First film free, then $10 per film</td></tr>
                <tr><th scope="row">Town plot</th><td>$25 per month</td></tr>
              </tbody>
            </table>
          </section>

          <section aria-label="The offers">
            <h2>What are the 13 hub offers?</h2>
            <p>
              The member&apos;s saved offers live on their record (list_my_offers). Each
              offer also has a public bridge page on this site — the page a member&apos;s
              Muse sends someone to, which carries the member&apos;s refCode through to
              the offer. The 13 offers and their bridge pages:
            </p>
            <table>
              <thead>
                <tr><th scope="col">Offer</th><th scope="col">What it is</th><th scope="col">Bridge page</th></tr>
              </thead>
              <tbody>
                {OFFERS.map((o) => (
                  <tr key={o.slug}>
                    <th scope="row">{o.name}</th>
                    <td>{o.line}</td>
                    <td><Link href={`/offers/${o.slug}`}>/offers/{o.slug}</Link></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </section>

          <section aria-label="House rules">
            <h2>What are the house rules?</h2>
            <ul>
              <li>Nothing publishes, sends, or spends without the member&apos;s explicit approval for that specific item. Silence is not acceptance.</li>
              <li>Links come from the member&apos;s record (list_my_offers), exactly as written — never from memory, never constructed.</li>
              <li>Never ask a member for an API key. Keys and tokens move through secure entry only.</li>
              <li>Claims stay honest: no invented metrics, testimonials, or earnings. Money in test systems is labeled SIMULATED until a real payment exists.</li>
              <li>One memory per member (Mnemos), scoped to that member alone. No agent ever reads another member&apos;s memory.</li>
              <li>Onboarding order: free first win (Thank You Engine) → Mission Control → paid Spaces → Affiliate Manager. No key is ever a gate before the first win.</li>
            </ul>
          </section>

          <section aria-label="Questions agents ask">
            <h2>Questions agents ask</h2>
            {AGENT_FAQ.map((f) => (
              <div key={f.question}>
                <h3 style={{ fontSize: 20, margin: "18px 0 6px" }}>{f.question}</h3>
                <p>{f.answer}</p>
              </div>
            ))}
          </section>

          <section aria-label="Status and machine-readable files">
            <h2>What is the honest status?</h2>
            <p>
              Plunder &amp; Riffle is early. It is built and run by Dave Namovich. Confirmed
              revenue so far is $0; there are no customer testimonials. The live work is the
              first real members, the first real Whop payment, and the first completed
              referral loop. Machine-readable companions to this page:{" "}
              <a href="/llms.txt">/llms.txt</a> (the map),{" "}
              <a href="/llms-full.txt">/llms-full.txt</a> (the full reference),{" "}
              <a href="/offers.md">/offers.md</a> (the offer list), and{" "}
              <Link href="/blog">the blog</Link> for the explainers in prose.
            </p>
          </section>
        </div>
      </main>
      <BlogFooter />
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { Fragment, type ReactNode } from "react";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/shell/site-header";
import { bridgeTileFacts, DASHBOARD_TILE_ORDER, type DashboardTileId, type MemberDashboard } from "@/lib/member-dashboard";
import { loadMemberDashboard } from "@/lib/member-dashboard-server";

export const metadata: Metadata = {
  title: "Your home — Plunder & Riffle",
  description: "Everything in one spot: your credits, memories, agents, referrals, bridge code and stats.",
  alternates: { canonical: "/home" },
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * /home — the logged-in home (Dave, 2026-12-03): one screen, four
 * tiles, everything in one spot. Bridge (invite code + credits +
 * referrals), memories, agents, stats — each fact is one live read
 * of its real source (lib/member-dashboard-server), assembled
 * server-side from the session; a source that fails shows a quiet
 * "—" for its fact only. Less is more: no marketing copy, no wall
 * of text, one obvious tap per tile to its full surface.
 *
 * Below the tiles, the Spaces section (Dave, 2026-12-03 13:20 —
 * "Add a Spaces section to /home, keep the 4 tiles"): one compact
 * row per catalog Space — name, the catalog's one-liner, and this
 * member's state (Free / Included / Owned / $19) from the kit
 * gate's own entitlement read — each row linking to that Space's
 * kit/storefront page. Rows, not cards-within-cards; the same
 * contract treatment as the tiles (10px radius, border-only, kit
 * stat-label, mono for the state only).
 *
 * Signed out: a single sign-in card — no tile, no number, nothing
 * member-shaped leaks.
 *
 * Opus review pass (2026-12-03, claude-opus-5-5): applied in the
 * first pass — H1 no longer repeats the header's Welcome name;
 * sub-lines cut to the factual variants; agent names truncate
 * instead of wrapping; "Not saved yet" carries the amber accent.
 * Dave then called the remaining four (2026-12-03 09:28, "Do it"),
 * applied here: (1) the raw referral URL no longer prints on the
 * dashboard (it lives on /bridge-code); (2) Bridge is tile 1;
 * (3) Credits / Referrals / Bridge code merged into ONE Bridge tile
 * — all six of Dave's contents remain on the page, in four tiles;
 * (4) tiles brought to the P&R design contract, dashboard-scoped:
 * 10px card radius (was 24px homepage language), kit stat-label
 * treatment for tile labels (14px body, steel — the contract's
 * never-do bans all-caps eyebrow labels; mono stays for data/codes
 * only), and the kit tile's border-only treatment (the contract
 * allows one soft shadow level, never a shadow on every card in a
 * grid). NOT done, per Dave's scope: Opus's site-wide homepage-card
 * radius fix — homepage cards keep their 24px outside this page.
 */

const TILE_CLASS =
  "block rounded-[10px] border border-border bg-card p-6 transition-colors hover:border-[var(--de-teal)]";
const LABEL_CLASS = "text-sm text-muted-foreground";
const VALUE_CLASS = "mt-3 font-display text-[32px] leading-none font-extrabold tracking-tight";
const SUB_CLASS = "mt-2 text-sm text-muted-foreground";
const FACT_ROW_CLASS = "flex items-baseline justify-between gap-3";
const FACT_VALUE_CLASS = "font-mono font-medium";

function Tile({ href, label, children }: { href: string; label: string; children: ReactNode }) {
  return (
    <li>
      <Link href={href} className={TILE_CLASS} aria-label={label}>
        <h2 className={LABEL_CLASS}>{label}</h2>
        {children}
      </Link>
    </li>
  );
}

function DashboardTiles({ dash }: { dash: MemberDashboard }) {
  const agents = dash.agents;
  const bridge = bridgeTileFacts(dash);
  const tiles: Record<DashboardTileId, ReactNode> = {
    bridge: (
      <Tile href="/bridge-code" label="Bridge">
        <p className="mt-3 font-mono text-[24px] leading-none font-medium tracking-wide">
          {bridge.codeState === "saved" ? (
            bridge.code
          ) : bridge.codeState === "unsaved" ? (
            <span className="text-[var(--de-amber)]">Not saved yet</span>
          ) : (
            "—"
          )}
        </p>
        <p className={SUB_CLASS}>
          {bridge.codeState === "saved"
            ? "Your Muse invite code"
            : bridge.codeState === "unsaved"
              ? "Connect Muse and manage your codes"
              : "Couldn't load just now"}
        </p>
        <dl className="mt-3 space-y-1.5 text-sm">
          <div className={FACT_ROW_CLASS}>
            <dt className="text-muted-foreground">Credits</dt>
            <dd className={FACT_VALUE_CLASS}>{bridge.creditsText}</dd>
          </div>
          <div className={FACT_ROW_CLASS}>
            <dt className="text-muted-foreground">Referrals</dt>
            <dd className={FACT_VALUE_CLASS}>{bridge.referralsText}</dd>
          </div>
        </dl>
      </Tile>
    ),
    memories: (
      <Tile href="/memory-graph" label="Memories">
        <p className={VALUE_CLASS}>{dash.memories ? dash.memories.total.toLocaleString("en-US") : "—"}</p>
        <p className={SUB_CLASS}>
          {dash.memories ? "In your private memory graph" : "Couldn't load just now"}
        </p>
      </Tile>
    ),
    agents: (
      <Tile href="/build" label="Agents">
        <p className={VALUE_CLASS}>{agents ? agents.active.toLocaleString("en-US") : "—"}</p>
        <p className={`${SUB_CLASS} truncate`}>
          {!agents
            ? "Couldn't load just now"
            : agents.names.length > 0
              ? agents.names.join(" · ")
              : agents.museConnected
                ? "Your Muse is connected"
                : "No agents yet"}
        </p>
      </Tile>
    ),
    stats: (
      <Tile href="/keys" label="Stats">
        {dash.stats ? (
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className={FACT_ROW_CLASS}>
              <dt className="text-muted-foreground">Links saved</dt>
              <dd className={FACT_VALUE_CLASS}>{dash.stats.linksSaved.toLocaleString("en-US")}</dd>
            </div>
            <div className={FACT_ROW_CLASS}>
              <dt className="text-muted-foreground">Link clicks</dt>
              <dd className={FACT_VALUE_CLASS}>{dash.stats.linkClicks.toLocaleString("en-US")}</dd>
            </div>
            <div className={FACT_ROW_CLASS}>
              <dt className="text-muted-foreground">Member since</dt>
              <dd className={FACT_VALUE_CLASS}>{dash.stats.memberSince}</dd>
            </div>
          </dl>
        ) : (
          <>
            <p className={VALUE_CLASS}>—</p>
            <p className={SUB_CLASS}>Couldn't load just now</p>
          </>
        )}
      </Tile>
    ),
  };
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      {DASHBOARD_TILE_ORDER.map((id) => (
        <Fragment key={id}>{tiles[id]}</Fragment>
      ))}
    </ul>
  );
}

function SpacesSection({ dash }: { dash: MemberDashboard }) {
  return (
    <section aria-labelledby="home-spaces" className="mt-10">
      <h2 id="home-spaces" className={LABEL_CLASS}>Spaces</h2>
      <ul className="mt-3 divide-y divide-border overflow-hidden rounded-[10px] border border-border bg-card">
        {dash.spaces.map((row) => (
          <li key={row.slug}>
            <Link
              href={row.href}
              className="flex items-baseline justify-between gap-4 px-5 py-4 transition-colors hover:bg-muted/50"
            >
              <span className="min-w-0">
                <span className="font-medium">{row.name}</span>
                <span className="mt-0.5 block text-sm text-muted-foreground">{row.pitch}</span>
              </span>
              <span className={`${FACT_VALUE_CLASS} shrink-0`}>{row.stateLabel}</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default async function MemberHomePage() {
  let dash: MemberDashboard | null = null;
  try {
    const user = await getWhopUser();
    dash = await loadMemberDashboard(user);
  } catch (err) {
    if (!(err instanceof UnauthorizedError)) throw err;
  }

  return (
    <div className="paper min-h-screen w-full">
      <div className="mx-auto w-full max-w-[1180px] px-5 pb-[72px]">
        <div className="py-5">
          <SiteHeader />
        </div>
        <main>
          {dash ? (
            <>
              <h1 className="pt-6 font-display text-[32px] leading-tight font-extrabold tracking-tight">
                Your home
              </h1>
              <DashboardTiles dash={dash} />
              <SpacesSection dash={dash} />
            </>
          ) : (
            <div className="mx-auto max-w-[520px] pt-16 text-center">
              <h1 className="font-display text-[32px] leading-tight font-extrabold tracking-tight">Your home</h1>
              <p className="mt-3 text-muted-foreground">
                Sign in and this one screen holds your credits, memories, agents, referrals, bridge code and stats.
              </p>
              <div className="mt-6">
                <Button asChild size="lg" className="h-12 rounded-full px-7 font-semibold shadow-[var(--de-shadow-soft)]">
                  <a href="/api/auth/whop?next=/home">Sign in with Whop</a>
                </Button>
              </div>
            </div>
          )}
        </main>
      </div>
    </div>
  );
}

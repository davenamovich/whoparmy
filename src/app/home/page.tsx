import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/shell/site-header";
import { creditsLabel, type MemberDashboard } from "@/lib/member-dashboard";
import { loadMemberDashboard } from "@/lib/member-dashboard-server";

export const metadata: Metadata = {
  title: "Your home — Plunder & Riffle",
  description: "Everything in one spot: your credits, memories, agents, referrals, bridge code and stats.",
  alternates: { canonical: "/home" },
};

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * /home — the logged-in home (Dave, 2026-12-03): one screen, six
 * tiles, everything in one spot. Credits, memories, agents,
 * referrals, bridge code, stats — each tile is one live read of its
 * real source (lib/member-dashboard-server), assembled server-side
 * from the session; a source that fails shows a quiet "—" on its
 * tile only. Less is more: no marketing copy, no wall of text, one
 * obvious tap per tile to its full surface.
 *
 * Signed out: a single sign-in card — no tile, no number, nothing
 * member-shaped leaks.
 */

const TILE_CLASS =
  "block rounded-3xl border border-border bg-card p-[22px] shadow-[var(--de-shadow-soft)] transition-colors hover:border-[var(--de-teal)]";
const LABEL_CLASS = "font-mono text-xs font-medium tracking-[0.18em] text-muted-foreground uppercase";
const VALUE_CLASS = "mt-3 font-display text-[32px] leading-none font-extrabold tracking-tight";
const SUB_CLASS = "mt-2 text-sm text-muted-foreground";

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
  const credits = dash.credits;
  const agents = dash.agents;
  return (
    <ul className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      <Tile href="/bridge-code" label="Credits">
        <p className={VALUE_CLASS}>{credits ? creditsLabel(credits.balance) : "—"}</p>
        <p className={SUB_CLASS}>
          {!credits
            ? "Couldn't load just now"
            : !credits.connected
              ? "Connect Muse to spend them"
              : credits.granted > 0
                ? `${credits.granted.toLocaleString("en-US")} granted this cycle`
                : "Your live engine balance"}
        </p>
      </Tile>

      <Tile href="/memory-graph" label="Memories">
        <p className={VALUE_CLASS}>{dash.memories ? dash.memories.total.toLocaleString("en-US") : "—"}</p>
        <p className={SUB_CLASS}>
          {dash.memories ? "What your Muse remembers — see the graph" : "Couldn't load just now"}
        </p>
      </Tile>

      <Tile href="/build" label="Agents">
        <p className={VALUE_CLASS}>{agents ? agents.active.toLocaleString("en-US") : "—"}</p>
        <p className={SUB_CLASS}>
          {!agents
            ? "Couldn't load just now"
            : agents.names.length > 0
              ? agents.names.join(" · ")
              : agents.museConnected
                ? "Your Muse is connected"
                : "No agents yet"}
        </p>
      </Tile>

      <Tile href="/bridge-code" label="Referrals">
        <p className={VALUE_CLASS}>{dash.referrals ? dash.referrals.recruitsCount.toLocaleString("en-US") : "—"}</p>
        <p className={SUB_CLASS}>
          {dash.referrals ? (
            <>
              joined through you · <span className="font-mono text-[13px] break-all">{dash.referrals.link}</span>
            </>
          ) : (
            "Couldn't load just now"
          )}
        </p>
      </Tile>

      <Tile href="/bridge-code" label="Bridge code">
        <p className="mt-3 font-mono text-[24px] leading-none font-medium tracking-wide">
          {dash.inviteCode ? (dash.inviteCode.code ?? "Not saved yet") : "—"}
        </p>
        <p className={SUB_CLASS}>
          {dash.inviteCode?.code ? "Your Muse invite code — connect or manage it" : "Connect Muse and manage your codes"}
        </p>
      </Tile>

      <Tile href="/keys" label="Stats">
        {dash.stats ? (
          <dl className="mt-3 space-y-1.5 text-sm">
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Links saved</dt>
              <dd className="font-mono font-medium">{dash.stats.linksSaved.toLocaleString("en-US")}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Link clicks</dt>
              <dd className="font-mono font-medium">{dash.stats.linkClicks.toLocaleString("en-US")}</dd>
            </div>
            <div className="flex items-baseline justify-between gap-3">
              <dt className="text-muted-foreground">Member since</dt>
              <dd className="font-mono font-medium">{dash.stats.memberSince}</dd>
            </div>
          </dl>
        ) : (
          <>
            <p className={VALUE_CLASS}>—</p>
            <p className={SUB_CLASS}>Couldn't load just now</p>
          </>
        )}
      </Tile>
    </ul>
  );
}

export default async function MemberHomePage() {
  let dash: MemberDashboard | null = null;
  let firstName: string | null = null;
  try {
    const user = await getWhopUser();
    firstName = (user.name?.trim().split(/\s+/)[0] || user.whopUsername?.trim()) ?? null;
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
                {firstName ? `Welcome back, ${firstName}` : "Your home"}
              </h1>
              <DashboardTiles dash={dash} />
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

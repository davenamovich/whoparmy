import { CLEARED_SLUGS, COMING_SOON_SLUGS, SPACE_CATALOG, type SpaceCatalogEntry } from "./kit-gate.ts";

/**
 * ─── Admin-writable Space status (Dave, 2026-12-04) ─────────────
 *
 * The cleared / coming-soon lists in kit-gate.ts are the compile-time
 * DEFAULTS. The operator can override a Space's storefront status
 * from /admin (Spaces tab); overrides live in AppSetting under
 * "space:status:<slug>" as a JSON audit-stamped record
 * ({ status, by, at }) — the same key-value store + override pattern
 * the site gate and stack statuses already use (lib/site-gate,
 * lib/stacks). Resolution is always: override if present, else the
 * kit-gate default. This module is the pure half (parse / resolve /
 * classify); lib/space-status-server.ts does the DB reads + writes.
 */

export type SpaceStatus = "cleared" | "coming-soon";

export interface SpaceStatusOverride {
  status: SpaceStatus;
  /** Operator label that set it (whop username or user id). */
  by: string;
  /** ISO timestamp of the write. */
  at: string;
}

export function spaceStatusKey(slug: string): string {
  return `space:status:${slug}`;
}

/** Parse an AppSetting value into an override. Accepts the JSON audit
 *  record this module writes, or a bare "cleared"/"coming-soon"
 *  string (hand-set rows). Anything else is not an override. */
export function parseSpaceStatusOverride(raw: string | null | undefined): SpaceStatusOverride | null {
  if (!raw) return null;
  const trimmed = raw.trim();
  if (trimmed === "cleared" || trimmed === "coming-soon") {
    return { status: trimmed, by: "(hand-set)", at: "" };
  }
  try {
    const parsed = JSON.parse(trimmed) as { status?: unknown; by?: unknown; at?: unknown };
    if (parsed.status === "cleared" || parsed.status === "coming-soon") {
      return {
        status: parsed.status,
        by: typeof parsed.by === "string" ? parsed.by : "(unknown)",
        at: typeof parsed.at === "string" ? parsed.at : "",
      };
    }
  } catch { /* not JSON — not an override */ }
  return null;
}

/** The compile-time default from the kit-gate lists, or null when the
 *  slug is in neither list (unknown to the storefront gate). */
export function defaultSpaceStatus(slug: string): SpaceStatus | null {
  if (CLEARED_SLUGS.includes(slug)) return "cleared";
  if (COMING_SOON_SLUGS.includes(slug)) return "coming-soon";
  return null;
}

export function resolveSpaceStatus(
  slug: string,
  override: SpaceStatusOverride | null,
): { status: SpaceStatus | null; source: "override" | "default" | "none" } {
  if (override) return { status: override.status, source: "override" };
  const fallback = defaultSpaceStatus(slug);
  return { status: fallback, source: fallback ? "default" : "none" };
}

/** Every slug the storefront gate knows: the catalog in storefront
 *  order, plus the /spaces-page cards that have no catalog entry
 *  (closing-frame, homeowner-quotes — they live in COMING_SOON_SLUGS). */
export const ALL_SPACE_SLUGS: readonly string[] = [
  ...Object.keys(SPACE_CATALOG),
  ...COMING_SOON_SLUGS.filter((slug) => !(slug in SPACE_CATALOG)),
];

export function isKnownSpaceSlug(slug: string): boolean {
  return ALL_SPACE_SLUGS.includes(slug);
}

/**
 * Referral-unlock thresholds may only be set for Whop-gated Spaces:
 * paid, carrying a verified Whop plan, and NOT key-gated. Find Leads
 * is the standing exclusion — its dual gate ($19 purchase AND a P&R
 * bridge record) is unchanged by referrals, so it is never eligible,
 * and neither is any free Space (a threshold on a free Space would be
 * a lock Dave never ordered). Mirrors the gateway rule in kit-gate:
 * referralUnlock ships only on Whop-gated Spaces.
 */
export function isReferralThresholdEligible(entry: SpaceCatalogEntry | undefined): boolean {
  if (!entry) return false;
  return entry.paid && entry.whopPlanId !== null && !entry.requiresKey;
}

/**
 * First-party traffic attribution (PageView rows). Each Space's page
 * paths: its kit/storefront detail paths plus its public page where
 * one exists on this site. Spaces with no page of their own (Find
 * Leads — its traffic is the Thank You Engine / store surfaces) map
 * to no prefixes and honestly report zero.
 */
export const SPACE_TRAFFIC_PATHS: Readonly<Record<string, readonly string[]>> = {
  "thank-you-engine": ["/thankyouengine", "/kits/thank-you-engine"],
  "super-muse": ["/build", "/super-muse"],
  "mission-control-2": ["/kits/mission-control-2"],
  "super-muse-studios": ["/super-muse-studios", "/kits/super-muse-studios"],
  "seo-audit-stage": ["/kits/seo-audit-stage"],
  "google-review-engine": ["/kits/google-review-engine"],
  "live-chat-pack": ["/kits/live-chat-pack"],
  "git-search": ["/gitsearch", "/kits/git-search"],
  "find-leads": [],
  "call-desk": ["/calldesk"],
  "closing-frame": ["/closinggift", "/closing-frame"],
  "homeowner-quotes": ["/vendorquotesaver"],
};

export interface SpaceTrafficSummary {
  /** Views of the /spaces storefront itself. */
  storefrontViews: number;
  /** Views of the /kits index (legacy — the page is being retired to a
   *  redirect to /spaces; its hits are reported, never hidden). */
  kitsIndexViews: number;
  /** Views per Space slug, by the path map above. */
  perSpace: Record<string, number>;
  /** Top external referrer hosts across storefront + Space pages. */
  topReferrers: Array<{ name: string; count: number }>;
  totalViews: number;
}

function pathMatches(path: string, prefix: string): boolean {
  return path === prefix || path.startsWith(prefix.endsWith("/") ? prefix : `${prefix}/`);
}

/** Roll PageView rows up into the Spaces traffic view. A row is
 *  attributed to at most one Space: the longest matching prefix wins,
 *  so /kits/git-search counts for Git Search, not for the /kits index. */
export function summarizeSpaceTraffic(
  rows: Array<{ path: string; referrerHost: string | null }>,
): SpaceTrafficSummary {
  const perSpace: Record<string, number> = Object.fromEntries(ALL_SPACE_SLUGS.map((s) => [s, 0]));
  const prefixes: Array<{ slug: string; prefix: string }> = [];
  for (const [slug, paths] of Object.entries(SPACE_TRAFFIC_PATHS)) {
    for (const prefix of paths) prefixes.push({ slug, prefix });
  }
  prefixes.sort((a, b) => b.prefix.length - a.prefix.length);

  let storefrontViews = 0;
  let kitsIndexViews = 0;
  const referrers = new Map<string, number>();

  for (const row of rows) {
    const isStorefront = pathMatches(row.path, "/spaces");
    if (isStorefront) storefrontViews += 1;
    if (row.path === "/kits" || row.path === "/kits/") kitsIndexViews += 1;
    let attributed = false;
    for (const { slug, prefix } of prefixes) {
      if (pathMatches(row.path, prefix)) {
        perSpace[slug] += 1;
        attributed = true;
        break;
      }
    }
    if ((isStorefront || attributed) && row.referrerHost) {
      referrers.set(row.referrerHost, (referrers.get(row.referrerHost) ?? 0) + 1);
    }
  }

  const topReferrers = [...referrers.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, 10)
    .map(([name, count]) => ({ name, count }));

  return { storefrontViews, kitsIndexViews, perSpace, topReferrers, totalViews: rows.length };
}

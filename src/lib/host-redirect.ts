/**
 * ─── whop subdomain → apex redirect (domain flip, 2026-11-30) ───────
 *
 * plunderandriffle.com is the canonical host now. Page requests that
 * arrive on whop.plunderandriffle.com get a permanent redirect to the
 * same path + query on the apex, so every link already in the wild
 * (member prompts pointing at /bridge-code, shared agent pages, posts)
 * keeps working.
 *
 * /api/* is NEVER redirected: members' Muses call the bridge endpoints
 * (/api/bridge/mcp, key-claim, links sync, …) on whichever host their
 * saved config carries, and a 301 would turn their POSTs into GETs and
 * break them. The API is the same app on both hosts, so machine traffic
 * stays where it is; only human page traffic moves.
 *
 * No imports: this runs in middleware and is unit-tested directly
 * (host-redirect.test.ts), same pattern as lib/gate-paths.ts.
 */

export const LEGACY_HOST = "whop.plunderandriffle.com";
// The app serves on www (IONOS cannot CNAME the apex to Railway, so the
// bare domain redirects to www at the registrar instead — Dave's call,
// 2026-11-30). www is therefore the canonical host everywhere.
export const CANONICAL_HOST = "www.plunderandriffle.com";

/** The apex URL for a legacy-host page request, or null to serve as-is. */
export function apexRedirectUrl(host: string | null, pathname: string, search: string): string | null {
  if (!host) return null;
  // Host headers can carry a port (local dev); compare the bare name.
  if (host.split(":")[0].toLowerCase() !== LEGACY_HOST) return null;
  if (pathname.startsWith("/api/")) return null;
  return `https://${CANONICAL_HOST}${pathname}${search}`;
}

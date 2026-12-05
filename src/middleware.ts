import { NextRequest, NextResponse } from "next/server";
import { apexRedirectUrl } from "@/lib/host-redirect";

/**
 * Two jobs:
 *
 * 1. Stamps the request pathname on a header so the root layout (a server
 *    component, which never sees the URL otherwise) can make per-path
 *    decisions — today: the site gate's /gate whitelist (lib/site-gate.ts).
 *
 * 2. API auth floor (2026-11-18, Codex whole-repo review fix): a request
 *    to a non-public /api/* route with NO session cookie gets a clean 401
 *    here instead of reaching a handler. This is a presence check only —
 *    the cookie is verified for real inside lib/auth (getWhopUser), which
 *    throws UnauthorizedError for missing/invalid/orphaned sessions; the
 *    middleware layer just keeps anonymous traffic from ever resolving to
 *    the old anonymous operator fallback. The fallback itself now exists
 *    only behind ALLOW_OPERATOR_FALLBACK=1 (dev/sandbox), which also
 *    disables this check so local dev keeps working.
 *
 * Public paths are the ones that carry their own credentials: OAuth
 * endpoints, signature-verified webhooks, the bridge's code/bearer
 * endpoints, the cron-secret clip worker, the pair-secret Telegram
 * verify, and read-only public status/teaser/redirect surfaces
 * (including /api/showcase, the public live-generation feed proxy).
 */
const PUBLIC_API_PREFIXES = [
  "/api/auth/",
  "/api/analytics/view",
  "/api/whop/webhook",
  "/api/whop/status",
  // Pack-grant reconciliation (2026-11-23): carries its own credential
  // (x-reconcile-secret vs RECONCILE_SECRET), checked inside the
  // handler — same class as the trends ingest door below; the session
  // floor must not block the hourly cron first.
  "/api/whop/reconcile",
  // Marketplace battery drain (2026-11-24): carries its own credential
  // (x-battery-secret vs MARKETPLACE_BATTERY_SECRET), checked inside
  // the handler — same class as reconcile above.
  "/api/internal/marketplace/battery",
  // Support Desk house API (2026-11-30): carries its own credential
  // (x-support-secret vs SUPPORT_DESK_SECRET), checked inside the
  // handler — same class as the battery drain above.
  "/api/internal/support",
  "/api/bridge/exchange",
  "/api/bridge/mcp",
  // Support Desk MCP (2026-11-30): the formal support connection —
  // bridge-token auth inside the handler (verifyBridgeToken), same
  // class as /api/bridge/mcp; the session floor must not block a
  // member's Muse first.
  "/api/support/mcp",
  // Marketplace submit/status (2026-11-24): bridge-token auth inside
  // the handlers (verifyAnyBridgeToken), same class as /api/bridge/mcp —
  // the session floor must not block a member's Muse first.
  "/api/bridge/marketplace/",
  // /build Step-0 Muse invite (2026-11-24): read-only public teaser
  // in the same class as /api/showcase — it returns only the Muse
  // invite code that applies to the visitor (the house code is printed
  // on the public /muse-invite page; a referrer's code is what they
  // hand out). The handler resolves the signed-in member's referrer
  // itself when a session exists; no member data is served.
  "/api/build-agent/muse-invite",
  // Gift-invite accept (2026-12-02): POST /api/gift/<code>/accept is
  // anonymous by design — the invite code in the URL is the credential
  // (same class as /connect + /api/intake). The handler validates the
  // code and the accept transition itself and serves no member data.
  "/api/gift/",
  "/api/bridge/partners",
  "/api/bridge/rotator/go",
  "/api/clips/worker/",
  "/api/telegram/webhook/",
  "/api/telegram/pair/verify",
  // Attribution Spine A (2026-11-21): the two INTERNAL attribution
  // endpoints carry their own credential (x-pair-secret vs
  // TELEGRAM_PAIR_SECRET, checked inside the handlers — same class
  // as pair verify above). /api/attribution/mine is NOT here: it is
  // a member read and stays behind the session floor.
  "/api/attribution/resolve",
  "/api/attribution/pending-referral",
  // Whop intake (SITE-REDO-SPEC 2026-11-26 §4): POST /api/intake is the
  // logged-out homepage claim — anonymous by design. The handler
  // validates every field itself, serves no member data (no GET), and
  // only stamps userId when a session happens to exist.
  "/api/intake",
  // Closing Gift shop (2026-12-03): POST /api/closing-gift/intake is the
  // logged-out retail order intake — anonymous by design, same class as
  // /api/intake. The handler validates every field itself (style locked
  // to its Whop plan server-side), serves no member data (no GET), and
  // only stamps userId when a session happens to exist.
  "/api/closing-gift/intake",
  // Vendor Quote Saver shop (2026-12-03): POST /api/vendor-quote/intake
  // is the logged-out retail quote-request intake — anonymous by design,
  // same class as /api/closing-gift/intake. The handler validates every
  // field itself, serves no member data (no GET), and only stamps
  // userId when a session happens to exist.
  "/api/vendor-quote/intake",
  // Vendor Quote handoff (2026-12-03, Dave's pick A): POST
  // /api/vendor-quote/handoff/claim + /complete are the drain
  // executor's doors into the intake queue — secret-gated inside the
  // handlers (VENDOR_QUOTE_HANDOFF_SECRET, checked with
  // timingSafeEqual), same class as /api/internal/support. Without
  // the secret they serve nothing.
  "/api/vendor-quote/handoff/claim",
  "/api/vendor-quote/handoff/complete",
  // Closing Frame waitlist (2026-12-03): POST /api/closing-frame/waitlist
  // is the logged-out realtor waiting-list signup on /closinggift —
  // anonymous by design, same class as /api/closing-gift/intake. The
  // handler validates every field itself (name + email, brokerage
  // optional), serves no member data (no GET — the list is never
  // readable through it), and a repeat email returns the existing row.
  "/api/closing-frame/waitlist",
  // Closing Frame render + save (2026-12-03, Dave: "users can render
  // and save their creations"): POST /api/closing-frame/render is the
  // logged-out free-render intake — anonymous by design, same class
  // as /api/closing-gift/intake; it validates every field itself and
  // only stamps userId when a session exists. The creations subtree
  // carries its own access rule inside the handlers (signed-in
  // owner, verified-email match, or the per-creation access token
  // issued at submit); the member list route additionally requires
  // a session inside the handler and 401s without one, and the
  // creations/<id>/save route (2026-12-04 see-first flow) requires
  // a session inside its handler too — the durable save is
  // sign-in only and stamps the saver's userId on the row. The floor
  // must not block the token-holding anonymous visitor first.
  "/api/closing-frame/render",
  "/api/closing-frame/creations",
  // Closing Frame handoff (2026-12-03): POST
  // /api/closing-frame/handoff/claim + /complete are the render
  // drain's doors into the creation queue — secret-gated inside the
  // handlers (CLOSING_FRAME_HANDOFF_SECRET, timingSafeEqual), same
  // class as the vendor-quote handoff above. Without the secret
  // they serve nothing.
  "/api/closing-frame/handoff/claim",
  "/api/closing-frame/handoff/complete",
  // Closing Frame delivery email (2026-12-03): POST
  // /api/closing-frame/handoff/email-claim + /email-complete are
  // the render drain's doors for emailing a finished painting to
  // the visitor who submitted their email with the render —
  // secret-gated inside the handlers (CLOSING_FRAME_HANDOFF_SECRET,
  // timingSafeEqual), same class as the render handoff above.
  // Without the secret they serve nothing.
  "/api/closing-frame/handoff/email-claim",
  "/api/closing-frame/handoff/email-complete",
  // Food Truck AI Factory demo (2026-12-04): POST /api/food-truck/demo
  // is the logged-out free-demo intake on /foodtruck — anonymous by
  // design, same class as /api/closing-frame/render; it validates
  // every field itself and serves no member data. The prefix also
  // covers GET /api/food-truck/demo/status, whose only key is the
  // per-request token issued at submit (checked inside the handler;
  // no token, 404 — the route does not confirm a demo exists).
  "/api/food-truck/demo",
  // Food Truck handoff (2026-12-04): POST
  // /api/food-truck/handoff/claim + /complete + /fail are the Food
  // Truck AI Factory executor's doors into the demo queue —
  // secret-gated inside the handlers (CLOSING_FRAME_HANDOFF_SECRET,
  // timingSafeEqual), same class as the closing-frame handoff above.
  // Without the secret they serve nothing.
  "/api/food-truck/handoff/claim",
  "/api/food-truck/handoff/complete",
  "/api/food-truck/handoff/fail",
  // Food Truck LIVE demo (2026-12-04): /api/food-truck/live/* is
  // the logged-out live demo on /foodtruck — "just let users in."
  // POST /live/session mints the demo session (the loaded demo
  // credentials, shown once); /live/status and /live/meme key on
  // that per-session token alone (checked inside the handlers; no
  // token, 404 — an expired session reads exactly like a bogus
  // one) and the meme lane's 4-per-session limit is enforced
  // server-side at queue time. /live/handoff/claim + /complete +
  // /fail are the executor's doors into the live meme queue —
  // secret-gated inside the handlers (CLOSING_FRAME_HANDOFF_SECRET,
  // timingSafeEqual), same class as the form-demo handoff above.
  // Without the secret they serve nothing. No member data exists
  // anywhere under this prefix — only the house demo truck's rows.
  "/api/food-truck/live",
  // Factory Package (2026-12-04): POST /api/factory/package is the
  // logged-out package intake on /factory — anonymous by design,
  // same class as /api/food-truck/demo; it validates the website
  // URL itself and serves no member data. The prefix also covers
  // GET /api/factory/package/status, whose only key is the
  // per-request token issued at submit (checked inside the handler;
  // no token, 404 — the route does not confirm a package exists).
  "/api/factory/package",
  // Factory Package handoff (2026-12-04): POST
  // /api/factory/handoff/claim + /complete + /fail are the
  // factory-package executor's doors into the package queue, and
  // /unlock is the operator-side purchase-unlock toggle (Dave,
  // 2026-12-04 — the package previews free, buying unlocks it) —
  // all secret-gated inside the handlers
  // (CLOSING_FRAME_HANDOFF_SECRET, timingSafeEqual), same class as
  // the food-truck handoff above. Without the secret they serve
  // nothing.
  "/api/factory/handoff/claim",
  "/api/factory/handoff/complete",
  "/api/factory/handoff/fail",
  "/api/factory/handoff/unlock",
  "/api/factory/handoff/progress",
  "/api/showcase",
  // Whop Army 2.0 public agent profiles (Slice 2, 2026-11-21):
  // read-only directory/profile JSON. Handlers serve ONLY agents the
  // owner marked publicProfile, through the lib/agent-profile.ts
  // serializer — same public class as /api/showcase. The member agent
  // routes (/api/agents, /api/agents/[id]) stay behind the floor.
  "/api/agents/public",
  // Whop Army 2.0 public applications (Slice 3, 2026-11-21):
  // read-only showcase JSON. Handlers serve ONLY applications the
  // owner marked public, through the lib/application.ts serializer.
  // The write routes (/api/apps, /api/apps/[id]) stay behind the
  // floor — except a POST to /api/apps itself, which carries its own
  // credentials (session OR bridge bearer token) and is let through
  // by the method check in middleware() below, like /api/bridge/mcp.
  "/api/apps/public",
  // Whop Army 2.0 public rotator marketplace (Slice 5, 2026-11-21):
  // GET /api/rotator/today is read-only public JSON (public-safe
  // serialization only) and GET /api/rotator/launch is a redirect
  // surface in the same class as /api/bridge/rotator/go — the
  // destination is resolved server-side, never taken from the query.
  // No other routes exist under /api/rotator/.
  "/api/rotator/",
  // The trends ingest route carries its own credential (x-trends-key)
  // and rejects bad keys with 401 inside the handler; the middleware
  // floor must not block it first (2026-11-19: the daily X-trends cron
  // failed with 401 "Sign in required" until this line was added).
  "/api/trends/ingest",
  // Expert Panel runner door (2026-11-19): carries its own key
  // (x-panel-key vs PANEL_RUNNER_KEY), checked inside the handler.
  // The member-facing /api/panel stays behind the session floor.
  "/api/panel/runner",
  // The public game API carries its own credential (the server-held session
  // id); picks are validated server-side and claim minting is server-only, so
  // the auth floor must not block anonymous players (routes reject bad sessions themselves).
  "/api/doors/pickaphone",
  "/api/doors/btcgame",
  // The agent game API is public by design: agents authenticate per-call
  // with their registration secret, reads are public game state, and all
  // reward value is controlled server-side by the pool/agent caps and the
  // claim bridge's single-use nonces (2026-11-19, Slice 1).
  "/api/agentgame",
];

// Same value as SESSION_COOKIE in lib/whop.ts — duplicated because
// middleware (edge) cannot import the server lib.
const SESSION_COOKIE_NAME = "pr_session";

export function middleware(req: NextRequest) {
  const path = req.nextUrl.pathname;
  // Domain flip (2026-11-30): page requests on the legacy whop subdomain
  // 301 to the same path on the apex. /api/* is exempt inside the helper —
  // bridge + webhook machine traffic keeps working on the old host.
  const apexUrl = apexRedirectUrl(req.headers.get("host"), path, req.nextUrl.search);
  if (apexUrl) return NextResponse.redirect(apexUrl, 301);
  // POST /api/apps (Slice 3) authenticates inside the handler —
  // session cookie OR a member's bridge bearer token (prb_…), the
  // same own-credential class as /api/bridge/mcp. Only that exact
  // method+path is let through; /api/apps/[id] writes stay floored.
  const bridgePublishPost = path === "/api/apps" && req.method === "POST";
  // POST /api/bridge/links/sync (Offers-from-MCP, 2026-11-21)
  // authenticates inside the handler with the member's bridge bearer
  // token — the member's own Muse posting their own list_my_offers
  // result. Only that exact method+path; the session-based
  // /api/bridge/links GET/PUT stay behind the floor.
  const bridgeLinkSyncPost = path === "/api/bridge/links/sync" && req.method === "POST";
  // PATCH /api/agents/<id> (Slice 4 addition) authenticates inside
  // the handler the same way — session OR the owner's bridge bearer
  // token, so a member's Muse can manage its own agent's profile.
  // Only that exact method+path shape is let through; every other
  // /api/agents write stays behind the session floor, and the
  // handler itself 401s a bad token / 403s a non-owner.
  const bridgeAgentPatch = /^\/api\/agents\/[^/]+$/.test(path) && req.method === "PATCH";
  // GET /api/agents/mine (agent marketplace, 2026-11-21) — the read
  // half of that PATCH: the owner's Muse lists its own agents' profile
  // fields with the same bearer token. The handler authenticates
  // (session OR bridge token) and 401s anything else.
  const bridgeAgentsMine = path === "/api/agents/mine" && req.method === "GET";
  if (
    path.startsWith("/api/") &&
    process.env.ALLOW_OPERATOR_FALLBACK !== "1" &&
    !bridgePublishPost &&
    !bridgeLinkSyncPost &&
    !bridgeAgentPatch &&
    !bridgeAgentsMine &&
    !PUBLIC_API_PREFIXES.some((p) => path.startsWith(p)) &&
    !req.cookies.get(SESSION_COOKIE_NAME)?.value
  ) {
    return NextResponse.json({ error: "Sign in required" }, { status: 401 });
  }
  const headers = new Headers(req.headers);
  headers.set("x-pathname", path);
  return NextResponse.next({ request: { headers } });
}

export const config = {
  matcher: ["/((?!_next/static|_next/image|favicon.ico|logo.svg).*)"],
};

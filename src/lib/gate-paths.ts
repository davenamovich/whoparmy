/**
 * ─── Site-gate exemptions + the sign-in return path (pure) ──────────
 *
 * While the site gate is ON, every page route redirects non-operators
 * to /gate (app/layout.tsx). A few pages must stay open anyway because
 * they are the hand-off from the BTC Experiment game into a member's
 * agent (Dave, 2026-11-20 — "the funnel is broken at the hand-off"):
 *
 *   /gate          the closed-door page itself
 *   /connect/<c>   the agent link — the code in the URL is the credential
 *   /bridge        the agent hand-off target (?ref=)
 *
 * (The BTC game's /claim and /rotator hand-off pages were retired in
 * the 2026-11-30 lean reset; their exemptions went with them.)
 *
 * /bridge carries its own sign-in: anonymous visitors see a
 * "Connect with Whop" card and no member data, and every API they call
 * is behind the session floor in middleware.ts. Opening the page is not
 * opening the app.
 *
 * The Whop OAuth callback used to always land on "/", which is gated —
 * so a visitor who signed in from /bridge bounced to the closed door.
 * `safeReturnPath` lets /api/auth/whop carry the page the visitor came
 * from through the round trip, restricted to the hand-off pages
 * so it can never become an open redirect.
 *
 * No imports: this runs in the root layout and in route handlers, and
 * is unit-tested directly (gate-paths.test.ts).
 */

/** Pages reachable while the site gate is ON. Exact path or `<path>/…`.
 *  /agents + /agent/{slug} are the Whop Army 2.0 public showcase
 *  (Slice 2): they render only rows the owner marked publicProfile,
 *  through the lib/agent-profile.ts serializer — no member data.
 *  /apps + /apps/{slug} are the Slice 3 applications showcase: same
 *  rule, only rows the owner marked public, through
 *  lib/application.ts — no member data.
 *  /webinar is the THE 95% WINDOW watch + share page (2026-12-01):
 *  a public referral surface in the same class — it renders no member
 *  data; the visitor's own ?ref= is stashed client-side exactly like
 *  the showcase pages. Gating it would break every shared link.
 *  /gift/<code> is the gift-invite accept page (2026-12-02): the code
 *  in the URL is the credential, same class as /connect — it renders
 *  only the invite's tier/amount and included Space (never the key
 *  reference), and accepting only stamps that invite's own record.
 *  /webinars is the Pat's Factory Webinar Lab grid (2026-12-01):
 *  the same public watch class, six films, no member data.
 *  /kits is the Space store + kit pages (2026-12-02): a public
 *  storefront — it renders only the public catalog (names, prices,
 *  checkout links). The gated kit page behind it resolves the signed-in
 *  member's entitlement itself and shows a buy/sign-in state signed-out;
 *  kit files stream only through the session-floored API after the
 *  entitlement check. Gating the store would break every shared link.
 *  The affiliate campaign pages (2026-12-03: /agent37, /amelia, /bankr,
 *  /fishaudio, /freebuff, /polyshares, /railway, /salarium, /dhmedia,
 *  /uploadpost, /tinyfish, /amazon, /memeazon, /whop-start, /offer/<slug>)
 *  are the same public class — marketing surfaces ported from
 *  meme-loop-engine that render no member data; their buttons carry the
 *  house (or the referring member's) affiliate link, resolved by the bot
 *  API exactly as on the source site. Gating them would break every
 *  shared campaign link.
 *  /blog + /for-agents (2026-12-03) are the same public class —
 *  explainers and the agent reference, written to be read by owners,
 *  search crawlers, and AI answer bots; they render no member data.
 *  Gating them would defeat their purpose entirely.
 */
export const GATE_EXEMPT_PATHS = ["/gate", "/connect", "/bridge", "/agents", "/agent", "/apps", "/webinar", "/webinars", "/gift", "/kits", "/blog", "/for-agents", "/agent37", "/amelia", "/bankr", "/fishaudio", "/freebuff", "/polyshares", "/railway", "/salarium", "/dhmedia", "/uploadpost", "/tinyfish", "/amazon", "/memeazon", "/whop-start", "/offer"] as const;

/** Pages a sign-in may return to (a subset of the exempt ones, plus
 *  home). /build (Whop Army 2.0, Slice 4) is a member page, not a
 *  gate hand-off — it is NOT gate-exempt — but a member who signs in
 *  from its Connect card should land back on the flow, not home.
 *  /home (2026-12-03) is the member dashboard and the callback's
 *  default landing — also a member page, not gate-exempt. */
const RETURN_PATHS = new Set(["/", "/bridge", "/build", "/bridge-code", "/home"]);

const MAX_RETURN_LENGTH = 1000;

export function isGateExempt(pathname: string): boolean {
  return GATE_EXEMPT_PATHS.some((p) => pathname === p || pathname.startsWith(`${p}/`));
}

/**
 * The post-sign-in destination, or null when `raw` is not a same-site
 * path to one of the hand-off pages. Keeps the query string (the claim
 * code, the ref) and drops any fragment.
 */
export function safeReturnPath(raw: unknown): string | null {
  if (typeof raw !== "string") return null;
  // No trimming: a value with stray whitespace or control characters
  // did not come from our own sign-in links, so it is refused whole.
  const value = raw;
  if (!value || value.length > MAX_RETURN_LENGTH) return null;
  // Same-site paths only: one leading slash, no scheme-relative "//",
  // no backslash tricks browsers normalize to "//", no control chars.
  if (!value.startsWith("/") || value.startsWith("//")) return null;
  if (/[\\\u0000-\u001f\u007f]/.test(value)) return null;
  let parsed: URL;
  try {
    parsed = new URL(value, "https://return.invalid");
  } catch {
    return null;
  }
  if (parsed.origin !== "https://return.invalid") return null;
  if (!RETURN_PATHS.has(parsed.pathname)) return null;
  return `${parsed.pathname}${parsed.search}`;
}

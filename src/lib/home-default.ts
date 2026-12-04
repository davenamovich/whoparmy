/**
 * Root landing + nav auth decisions (Dave, 2026-12-03 22:04):
 * "/home link be default page for signed in users — have login
 * button in nav bar."
 *
 * Pure decisions, injected inputs — the root page resolves the real
 * session server-side and asks here; the nav components ask here.
 * Kept dependency-free so the node test runner can pin the contract
 * without a session, a database, or a DOM.
 */

/**
 * Where a request for `/` lands. ONLY a real signed session counts:
 * a session cookie that resolves to an existing user row (the first
 * branch of getWhopUser). The anonymous operator fallback is NOT a
 * sign-in — it must never redirect a public visitor, so it is not an
 * input here at all. Anything else renders the public homepage.
 */
export function rootLanding(sessionUserId: string | null, userFound: boolean): "/home" | null {
  return sessionUserId && userFound ? "/home" : null;
}

export interface NavAuthState {
  /** The session read has settled (either way). */
  loaded: boolean;
  /** A REAL signed session resolved — never the anonymous fallback. */
  connected: boolean;
}

/**
 * Which auth affordances the nav shows. Log in is for settled
 * signed-out visitors only (never a flash before the read settles,
 * never for a signed-in member). Home is for signed-in members only.
 * The two never show together.
 */
export function navAuthLinks(state: NavAuthState): { showLogin: boolean; showHome: boolean } {
  return {
    showLogin: state.loaded && !state.connected,
    showHome: state.connected,
  };
}

/** The real Whop sign-in route — the same one every CTA uses. */
export const LOGIN_HREF = "/api/auth/whop";

/** The signed-in default page. */
export const HOME_HREF = "/home";

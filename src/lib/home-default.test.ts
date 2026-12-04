import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import { HOME_HREF, LOGIN_HREF, navAuthLinks, rootLanding } from "./home-default.ts";

/**
 * The /home-default contract (Dave, 2026-12-03 22:04): signed-in
 * users landing on / go to /home; signed-out visitors see the public
 * homepage untouched and get a Log in button in the nav; signed-in
 * members get a Home link instead. The decisions live in
 * lib/home-default.ts so they can be pinned without a session or DOM.
 */

test("signed-out / renders the homepage — no redirect", () => {
  assert.equal(rootLanding(null, false), null);
  // A stale cookie whose user row is gone is signed out too.
  assert.equal(rootLanding("user_missing", false), null);
});

test("signed-in / redirects to /home", () => {
  assert.equal(rootLanding("user_123", true), "/home");
  assert.equal(HOME_HREF, "/home");
});

test("nav shows Log in when signed out (once the session read settles)", () => {
  assert.deepEqual(navAuthLinks({ loaded: true, connected: false }), { showLogin: true, showHome: false });
  // Before the read settles: neither — no flash of the wrong affordance.
  assert.deepEqual(navAuthLinks({ loaded: false, connected: false }), { showLogin: false, showHome: false });
  assert.equal(LOGIN_HREF, "/api/auth/whop");
});

test("nav shows Home when signed in — and never Log in alongside it", () => {
  assert.deepEqual(navAuthLinks({ loaded: true, connected: true }), { showLogin: false, showHome: true });
});

test("the components and the root page are wired to these decisions", () => {
  const chrome = readFileSync(new URL("../components/shell/member-chrome.tsx", import.meta.url), "utf8");
  assert.match(chrome, /navAuthLinks/);
  assert.match(chrome, /HOME_HREF/);
  const root = readFileSync(new URL("../app/page.tsx", import.meta.url), "utf8");
  assert.match(root, /rootLanding/);
  assert.match(root, /redirect\(HOME_HREF\)/);
});

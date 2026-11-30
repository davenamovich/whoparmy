import { test } from "node:test";
import assert from "node:assert/strict";
import { apexRedirectUrl } from "./host-redirect.ts";

test("legacy host page request redirects to the same path + query on apex", () => {
  assert.equal(
    apexRedirectUrl("whop.plunderandriffle.com", "/bridge-code", "?ref=ABC123"),
    "https://www.plunderandriffle.com/bridge-code?ref=ABC123",
  );
  assert.equal(apexRedirectUrl("whop.plunderandriffle.com", "/", ""), "https://www.plunderandriffle.com/");
});

test("API paths are never redirected (bridge + webhook machine traffic)", () => {
  assert.equal(apexRedirectUrl("whop.plunderandriffle.com", "/api/bridge/mcp", ""), null);
  assert.equal(apexRedirectUrl("whop.plunderandriffle.com", "/api/whop/webhook", ""), null);
  assert.equal(apexRedirectUrl("whop.plunderandriffle.com", "/api/auth/whop/callback", "?code=x&state=y"), null);
});

test("www, apex and railway hosts serve as-is", () => {
  assert.equal(apexRedirectUrl("plunderandriffle.com", "/keys", ""), null);
  assert.equal(apexRedirectUrl("www.plunderandriffle.com", "/keys", ""), null);
  assert.equal(apexRedirectUrl("whopparmy-production.up.railway.app", "/keys", ""), null);
  assert.equal(apexRedirectUrl(null, "/keys", ""), null);
});

test("host match ignores case and port", () => {
  assert.equal(
    apexRedirectUrl("WHOP.PlunderAndRiffle.com:443", "/build", ""),
    "https://www.plunderandriffle.com/build",
  );
});

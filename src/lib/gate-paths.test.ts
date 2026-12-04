import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { isGateExempt, safeReturnPath } from "./gate-paths.ts";

describe("isGateExempt", () => {
  it("keeps the hand-off pages open", () => {
    for (const p of ["/gate", "/connect", "/connect/ABCD-1234", "/bridge", "/agents", "/agent/btc-barry", "/apps", "/apps/roofing-lead-finder", "/webinar", "/webinars", "/kits", "/kits/super-muse-studios", "/agent37", "/amelia", "/bankr", "/fishaudio", "/freebuff", "/polyshares", "/railway", "/salarium", "/dhmedia", "/uploadpost", "/tinyfish", "/amazon", "/memeazon", "/whop-start", "/offer", "/offer/temu", "/blog", "/blog/what-is-muse", "/blog/amazon", "/for-agents"]) {
      assert.equal(isGateExempt(p), true, p);
    }
  });

  it("keeps everything else behind the gate", () => {
    // /claim and /rotator were the BTC game hand-off pages; both routes
    // were retired in the 2026-11-30 lean reset, so they gate like
    // everything else now.
    for (const p of ["/", "/admin", "/clips", "/muse-week", "/bridgex", "/claim", "/claims", "/gateway", "/appsx", "/rotator", "/rotatorx", "/r/abc"]) {
      assert.equal(isGateExempt(p), false, p);
    }
  });
});

describe("safeReturnPath", () => {
  it("accepts the hand-off pages and keeps their query", () => {
    assert.equal(safeReturnPath("/bridge?ref=dave"), "/bridge?ref=dave");
    assert.equal(safeReturnPath("/bridge-code"), "/bridge-code");
    assert.equal(safeReturnPath("/bridge-code?from=teaser"), "/bridge-code?from=teaser");
    assert.equal(safeReturnPath("/"), "/");
    assert.equal(safeReturnPath("/home"), "/home");
  });

  it("drops a fragment", () => {
    assert.equal(safeReturnPath("/bridge?ref=x#links"), "/bridge?ref=x");
  });

  it("refuses anything that could leave the site", () => {
    for (const raw of [
      "https://evil.example/claim",
      "//evil.example/claim",
      "/\\evil.example/claim",
      "\\\\evil.example",
      "javascript:alert(1)",
      "/claim\n",
      "claim",
    ]) {
      assert.equal(safeReturnPath(raw), null, JSON.stringify(raw));
    }
  });

  it("refuses pages that are not hand-off pages", () => {
    for (const raw of ["/admin", "/connect/ABCD", "/gate", "/clips?x=1", "/claim?code=W1.abc.def", "/claim/../admin"]) {
      assert.equal(safeReturnPath(raw), null, raw);
    }
  });

  it("refuses non-strings, empties and oversized values", () => {
    assert.equal(safeReturnPath(undefined), null);
    assert.equal(safeReturnPath(42), null);
    assert.equal(safeReturnPath("   "), null);
    assert.equal(safeReturnPath(`/bridge?ref=${"a".repeat(1200)}`), null);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { apiFloorDecision } from "./api-floor.ts";

describe("apiFloorDecision", () => {
  it("allows public API prefixes without a session cookie", () => {
    assert.equal(apiFloorDecision("/api/bridge/mcp", { fallbackAllowed: false, hasSessionCookie: false }), "allow");
  });

  it("blocks a private API path without a session cookie", () => {
    assert.equal(apiFloorDecision("/api/agents", { fallbackAllowed: false, hasSessionCookie: false }), "block");
  });

  it("allows a private API path with a session cookie", () => {
    assert.equal(apiFloorDecision("/api/agents", { fallbackAllowed: false, hasSessionCookie: true }), "allow");
  });

  it("allows every path when operator fallback is enabled", () => {
    assert.equal(apiFloorDecision("/api/agents", { fallbackAllowed: true, hasSessionCookie: false }), "allow");
  });

  it("allows non-API paths", () => {
    assert.equal(apiFloorDecision("/connect/abc", { fallbackAllowed: false, hasSessionCookie: false }), "allow");
  });

  it("does not treat a public prefix in the middle of a path as public", () => {
    assert.equal(apiFloorDecision("/api/x/api/bridge/mcp", { fallbackAllowed: false, hasSessionCookie: false }), "block");
  });
});

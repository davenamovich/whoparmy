import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { parseMemberRotatorPick } from "./rotator-member-core.ts";

describe("parseMemberRotatorPick", () => {
  it("accepts the engine's pick shape and keeps its step as the partner", () => {
    assert.deepEqual(parseMemberRotatorPick({ success: true, pick: { step: "whop", name: "Whop", url: "https://whop.com/@member" } }), {
      url: "https://whop.com/@member",
      partner: "whop",
    });
  });

  it("defaults the partner when the pick carries no step", () => {
    assert.deepEqual(parseMemberRotatorPick({ pick: { url: "https://example.com/x" } }), {
      url: "https://example.com/x",
      partner: "member-rotator",
    });
  });

  it("refuses anything that is not a clean https destination — the door falls back to the house", () => {
    assert.equal(parseMemberRotatorPick(null), null);
    assert.equal(parseMemberRotatorPick({ success: true, pick: null }), null);
    assert.equal(parseMemberRotatorPick({ pick: { url: "http://example.com" } }), null);
    assert.equal(parseMemberRotatorPick({ pick: { url: "https://user:pass@example.com" } }), null);
    assert.equal(parseMemberRotatorPick({ pick: { url: "not a url" } }), null);
    assert.equal(parseMemberRotatorPick({ pick: {} }), null);
    assert.equal(parseMemberRotatorPick("https://example.com"), null);
  });
});

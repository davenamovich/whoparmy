import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { buildEngineGrantBody, parseEngineGrantReply } from "./engine-grant.ts";

describe("engine-grant shaping", () => {
  it("builds a grant body for a Whop pack purchase", () => {
    assert.deepEqual(buildEngineGrantBody("user_123", 2500, "mem_abc"), {
      whopUserId: "user_123",
      amount: 2500,
      externalId: "mem_abc",
    });
  });

  it("refuses grants that cannot name a member, amount or source", () => {
    assert.equal(buildEngineGrantBody("", 100, "x"), null);
    assert.equal(buildEngineGrantBody(null, 100, "x"), null);
    assert.equal(buildEngineGrantBody("user_1", 0, "x"), null);
    assert.equal(buildEngineGrantBody("user_1", 1.5, "x"), null);
    assert.equal(buildEngineGrantBody("user_1", 100, ""), null);
  });

  it("accepts a fresh grant and an already-granted reply", () => {
    assert.deepEqual(parseEngineGrantReply({ ok: true, granted: 2500, credits: 2849 }, 2500), { granted: 2500, credits: 2849 });
    assert.deepEqual(parseEngineGrantReply({ ok: true, granted: 0, credits: 2849 }, 2500), { granted: 0, credits: 2849 });
  });

  it("rejects partial, failed or balance-less replies", () => {
    assert.equal(parseEngineGrantReply({ ok: true, granted: 100, credits: 200 }, 2500), null);
    assert.equal(parseEngineGrantReply({ ok: false, granted: 2500, credits: 200 }, 2500), null);
    assert.equal(parseEngineGrantReply({ ok: true, granted: 2500 }, 2500), null);
    assert.equal(parseEngineGrantReply(null, 2500), null);
  });
});

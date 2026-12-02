import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { bridgeAgentBrief } from "./bridge-agent-brief.ts";

describe("bridgeAgentBrief", () => {
  const brief = bridgeAgentBrief("BRIDGE-123");

  it("gives an agent the code and the exchange/connect endpoints", () => {
    assert.match(brief, /BRIDGE-123/);
    assert.match(brief, /POST https:\/\/www\.plunderandriffle\.com\/api\/bridge\/exchange/);
    assert.match(brief, /\{"code": "BRIDGE-123"\}/);
    assert.match(brief, /https:\/\/www\.plunderandriffle\.com\/api\/bridge\/mcp/);
    assert.match(brief, /https:\/\/www\.plunderandriffle\.com\/bridge-code/);
  });

  it("states the token is permanent until revoked, with no time-lifetime claims", () => {
    assert.match(brief, /PERMANENT/);
    assert.match(brief, /stays live until the member revokes it/);
    assert.doesNotMatch(brief, /7 days/);
    assert.doesNotMatch(brief, /24 hours/);
  });

  it("tells the agent to store the token as the durable credential and never print it", () => {
    assert.match(brief, /MCP connection configuration/);
    assert.match(brief, /durable credential/);
    assert.match(brief, /Never print it in chat or in summaries/);
  });

  it("prescribes the verify sequence before declaring connected", () => {
    const order = ["tools/list", "check_my_unlock", "list_my_offers", "get_brand_default"].map((s) => brief.indexOf(s));
    assert.ok(order.every((i) => i >= 0), "all four verify steps named");
    assert.deepEqual(order, [...order].sort((a, b) => a - b), "verify steps in order");
    assert.match(brief, /A successful exchange alone does not mean you are connected/);
  });

  it("gives the failure paths and forbids asking for any other credential", () => {
    assert.match(brief, /report the error message verbatim, stop, and ask the member for a fresh code/);
    assert.match(brief, /Never retry a spent code/);
    assert.match(brief, /returns 401, the token was revoked or rotated/);
    assert.match(brief, /Never ask the member for an API key \(prl_agent_ or any other\), a password, or any credential besides a fresh bridge code/);
    assert.match(brief, /never ask the member for one/);
  });

  it("keeps the working rules: quote + go, no publish/render at the bridge, read back", () => {
    assert.match(brief, /quote the exact credit cost and wait for the member's "go"/);
    assert.match(brief, /Publishing and MP4 rendering are refused at the bridge/);
    assert.match(brief, /Use only the tools tools\/list returned/);
    assert.match(brief, /Read results back before telling the member something is done/);
  });
});

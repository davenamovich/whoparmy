import assert from "node:assert/strict";
import { test } from "node:test";
import { diagnoseSupport, supportSnapshot, type SupportFacts } from "./support-diagnose.ts";

const HEALTHY: SupportFacts = {
  connected: true,
  botPlan: "free",
  credits: 500,
  scope: "week",
  activeToken: true,
  byok: {
    saved: { links: true, llm: true, giphy: true, fish: true, herenow: true, renderer: true },
    mp4QuoteCredits: 1,
  },
};

test("healthy record: no findings, summary names the saved state", () => {
  const d = diagnoseSupport(HEALTHY);
  assert.equal(d.findings.length, 0);
  assert.match(d.summary, /MP4 quote 1 credits/);
  assert.match(d.text, /reads healthy/);
});

test("unlinked account: member-owned finding, no BYOK guesses", () => {
  const d = diagnoseSupport({ ...HEALTHY, connected: false, byok: null, credits: null });
  assert.equal(d.findings.length, 1);
  assert.equal(d.findings[0].owner, "member");
  assert.match(d.text, /Your member needs to tap/);
});

test("partial BYOK: missing LLM and renderer are agent-owned, quote shown", () => {
  const d = diagnoseSupport({
    ...HEALTHY,
    byok: {
      saved: { links: true, llm: false, giphy: true, fish: true, herenow: false, renderer: false },
      mp4QuoteCredits: 25,
    },
  });
  const titles = d.findings.map((f) => f.title);
  assert.ok(titles.some((t) => t.includes("No LLM key saved")));
  assert.ok(titles.some((t) => t.includes("MP4s quote 25 credits")));
  assert.ok(d.findings.every((f) => f.owner === "agent"));
});

test("read-only problem wording routes to the house", () => {
  const d = diagnoseSupport({ ...HEALTHY, problem: "save_my_key says this API key is read-only (mcp:read)" });
  const f = d.findings.find((x) => x.title === "Key is read-only");
  assert.ok(f);
  assert.equal(f.owner, "house");
  assert.match(d.text, /The house needs to fix/);
});

test("401 wording gives the agent the re-entry fix, never a chat paste", () => {
  const d = diagnoseSupport({ ...HEALTHY, problem: "generation failed with 401 Unauthorized" });
  const f = d.findings.find((x) => x.title === "A saved key is being rejected");
  assert.ok(f);
  assert.equal(f.owner, "agent");
  assert.match(f.detail, /secure entry card/);
  assert.match(f.detail, /Never ask the member to paste a key in chat/);
});

test("direct engine key wording gets the bridge correction", () => {
  const d = diagnoseSupport({ ...HEALTHY, problem: "I connected directly to bot.plunderandriffle.com with an api key" });
  const f = d.findings.find((x) => x.title.startsWith("Wrong door"));
  assert.ok(f);
  assert.match(f.detail, /through the bridge/);
});

test("low balance is member-owned; dead token is member-owned", () => {
  const d = diagnoseSupport({ ...HEALTHY, credits: 3, activeToken: false });
  const owners = Object.fromEntries(d.findings.map((f) => [f.title, f.owner]));
  assert.equal(owners["Balance is low (3 credits)"], "member");
  assert.equal(owners["This connection's token is not live"], "member");
});

test("snapshot carries flags and prices only", () => {
  const snap = supportSnapshot(HEALTHY);
  assert.deepEqual(snap.byok, {
    saved: { links: true, llm: true, giphy: true, fish: true, herenow: true, renderer: true },
    mp4QuoteCredits: 1,
  });
  assert.equal(JSON.stringify(snap).includes("key"), false);
});

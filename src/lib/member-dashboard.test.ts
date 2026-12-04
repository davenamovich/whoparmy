import { test } from "node:test";
import assert from "node:assert/strict";
import {
  assembleMemberDashboard,
  bridgeTileFacts,
  creditsLabel,
  DASHBOARD_TILE_ORDER,
  dashboardScope,
  type MemberDashboardDeps,
} from "./member-dashboard.ts";
import { SPACE_CATALOG, STOREFRONT_ORDER } from "./kit-gate.ts";

/**
 * Assembly tests for the /home dashboard view model: scope comes from
 * the user (never a client parameter), every source degrades on its
 * own, and no number is ever invented — a failed source is a null
 * tile, and the page renders a quiet "—" for it.
 */

const NOW = new Date("2026-12-03T12:00:00Z");
const member = { id: "cm123abc", name: "Pat Member", whopUsername: "pat", createdAt: new Date("2026-11-20T00:00:00Z") };

function goodDeps(overrides: Partial<MemberDashboardDeps> = {}): MemberDashboardDeps {
  return {
    account: async () => ({ connected: true, credits: 407, granted: 100 }),
    memories: async () => ({ total: 5 }),
    agents: async () => [
      { name: "Scout", status: "ACTIVE", expiresAt: null },
      { name: "Old Timer", status: "PAUSED", expiresAt: null },
      { name: "Referral Bot", status: "ACTIVE", expiresAt: new Date("2026-12-01T00:00:00Z") }, // expired grant
      { name: "Maker", status: "ACTIVE", expiresAt: new Date("2027-01-01T00:00:00Z") },
    ],
    referrals: async () => ({ code: "PAT-REF1", link: "https://www.plunderandriffle.com/?ref=PAT-REF1", recruitsCount: 2 }),
    inviteCode: async () => ({ code: "MUSE42" }),
    stats: async () => ({ linksSaved: 9, linkClicks: 13 }),
    spaces: async () => ({
      "super-muse-studios": "invited",
      "seo-audit-stage": "purchased",
      "google-review-engine": "purchase",
      "live-chat-pack": "purchase",
      "git-search": "purchase",
      "call-desk": "purchase",
      "find-leads": "purchase",
    }),
    spaceCatalog: () => ({ entries: SPACE_CATALOG, order: STOREFRONT_ORDER }),
    ...overrides,
  };
}

test("scope: member → member-<User.id>; operator → house scope", () => {
  assert.deepEqual(dashboardScope("cm123abc", false), { person: "member-cm123abc", project: "global" });
  assert.deepEqual(dashboardScope("cm123abc", true), { person: "user", project: "global" });
});

test("creditsLabel: null → dash, -1 → Unlimited, numbers grouped", () => {
  assert.equal(creditsLabel(null), "—");
  assert.equal(creditsLabel(-1), "Unlimited");
  assert.equal(creditsLabel(0), "0");
  assert.equal(creditsLabel(1234567), "1,234,567");
});

test("assembly: all sources live → every tile populated from its source", async () => {
  const seen: { person?: string; project?: string } = {};
  const deps = goodDeps({
    memories: async (person, project) => {
      seen.person = person;
      seen.project = project;
      return { total: 5 };
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  assert.deepEqual(seen, { person: "member-cm123abc", project: "global" });
  assert.deepEqual(dash.credits, { balance: 407, granted: 100, connected: true });
  assert.deepEqual(dash.memories, { total: 5 });
  // Only live agents count: PAUSED and the expired REFERRAL grant are out.
  assert.deepEqual(dash.agents, { active: 2, names: ["Scout", "Maker"], museConnected: true });
  assert.deepEqual(dash.referrals, { code: "PAT-REF1", link: "https://www.plunderandriffle.com/?ref=PAT-REF1", recruitsCount: 2 });
  assert.deepEqual(dash.inviteCode, { code: "MUSE42" });
  assert.deepEqual(dash.stats, { linksSaved: 9, linkClicks: 13, memberSince: "Nov 2026" });
});

test("assembly: one failing source nulls only its own tile", async () => {
  const deps = goodDeps({
    memories: async () => {
      throw new Error("bridge down");
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  assert.equal(dash.memories, null);
  assert.equal(dash.credits?.balance, 407);
  assert.equal(dash.referrals?.recruitsCount, 2);
  assert.equal(dash.stats?.linksSaved, 9);
});

test("assembly: account failure → credits tile null, agents keep their count without a connection claim", async () => {
  const deps = goodDeps({
    account: async () => {
      throw new Error("bot bridge unreachable");
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  assert.equal(dash.credits, null);
  assert.deepEqual(dash.agents, { active: 2, names: ["Scout", "Maker"], museConnected: false });
});

test("assembly: every source down → all tiles null, scope still resolved", async () => {
  const fail = async (): Promise<never> => {
    throw new Error("down");
  };
  const dash = await assembleMemberDashboard(
    member,
    true,
    {
      account: fail, memories: fail, agents: fail, referrals: fail, inviteCode: fail, stats: fail, spaces: fail,
      spaceCatalog: () => ({ entries: SPACE_CATALOG, order: STOREFRONT_ORDER }),
    },
    NOW,
  );
  assert.deepEqual(dash.scope, { person: "user", project: "global" });
  assert.equal(dash.credits, null);
  assert.equal(dash.memories, null);
  assert.equal(dash.agents, null);
  assert.equal(dash.referrals, null);
  assert.equal(dash.inviteCode, null);
  assert.equal(dash.stats, null);
});

test("assembly: a member with nothing yet gets honest zeros, not nulls", async () => {
  const deps = goodDeps({
    account: async () => ({ connected: false, credits: null, granted: 0 }),
    memories: async () => ({ total: 0 }),
    agents: async () => [],
    referrals: async () => ({ code: "NEW-1", link: "https://www.plunderandriffle.com/?ref=NEW-1", recruitsCount: 0 }),
    inviteCode: async () => ({ code: null }),
    stats: async () => ({ linksSaved: 0, linkClicks: 0 }),
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  assert.deepEqual(dash.credits, { balance: null, granted: 0, connected: false });
  assert.deepEqual(dash.memories, { total: 0 });
  assert.deepEqual(dash.agents, { active: 0, names: [], museConnected: false });
  assert.deepEqual(dash.inviteCode, { code: null });
  assert.deepEqual(dash.stats, { linksSaved: 0, linkClicks: 0, memberSince: "Nov 2026" });
});

test("tiles: order is Bridge first, then Memories, Agents, Stats", () => {
  assert.deepEqual([...DASHBOARD_TILE_ORDER], ["bridge", "memories", "agents", "stats"]);
});

test("bridge tile: all three facts present — code hero, credits balance, referral count", async () => {
  const dash = await assembleMemberDashboard(member, false, goodDeps(), NOW);
  assert.deepEqual(bridgeTileFacts(dash), {
    codeState: "saved",
    code: "MUSE42",
    creditsText: "407",
    referralsText: "2 joined",
  });
});

test("bridge tile: no raw referral URL anywhere in the tile facts", async () => {
  const dash = await assembleMemberDashboard(member, false, goodDeps(), NOW);
  // The input slice DOES carry the link (it lives on /bridge-code)…
  assert.equal(dash.referrals?.link, "https://www.plunderandriffle.com/?ref=PAT-REF1");
  // …but nothing the tile renders may contain it, or any URL.
  const rendered = JSON.stringify(bridgeTileFacts(dash));
  assert.ok(!rendered.includes("http"), rendered);
  assert.ok(!rendered.includes("plunderandriffle.com"), rendered);
  assert.ok(!rendered.includes("?ref="), rendered);
});

test("bridge tile: a failed credits source degrades its fact alone", async () => {
  const deps = goodDeps({
    account: async () => {
      throw new Error("bot bridge unreachable");
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  const facts = bridgeTileFacts(dash);
  assert.equal(facts.creditsText, "—");
  assert.equal(facts.code, "MUSE42");
  assert.equal(facts.referralsText, "2 joined");
});

test("bridge tile: a failed referrals source degrades its fact alone", async () => {
  const deps = goodDeps({
    referrals: async () => {
      throw new Error("referrals down");
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  const facts = bridgeTileFacts(dash);
  assert.equal(facts.referralsText, "—");
  assert.equal(facts.code, "MUSE42");
  assert.equal(facts.creditsText, "407");
});

test("bridge tile: a failed invite-code source marks the code unavailable, facts intact", async () => {
  const deps = goodDeps({
    inviteCode: async () => {
      throw new Error("db read failed");
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  const facts = bridgeTileFacts(dash);
  assert.deepEqual(facts, { codeState: "unavailable", code: null, creditsText: "407", referralsText: "2 joined" });
});

test("bridge tile: unsaved code reads as unsaved, not as a failure", async () => {
  const deps = goodDeps({ inviteCode: async () => ({ code: null }) });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  assert.equal(bridgeTileFacts(dash).codeState, "unsaved");
});

test("spaces: rows are the full catalog in storefront order, with catalog names, pitches and pages", async () => {
  const dash = await assembleMemberDashboard(member, false, goodDeps(), NOW);
  assert.deepEqual(
    dash.spaces.map((r) => r.slug),
    [
      "super-muse", "mission-control-2", "thank-you-engine",
      "super-muse-studios", "seo-audit-stage", "google-review-engine", "live-chat-pack", "git-search", "call-desk", "find-leads",
    ],
  );
  for (const row of dash.spaces) {
    assert.equal(row.name, SPACE_CATALOG[row.slug].name);
    assert.equal(row.pitch, SPACE_CATALOG[row.slug].pitch);
    assert.ok(row.pitch.length > 0);
  }
  const bySlug = Object.fromEntries(dash.spaces.map((r) => [r.slug, r]));
  assert.equal(bySlug["super-muse"].href, "/build");
  assert.equal(bySlug["mission-control-2"].href, "/kits/mission-control-2/");
  assert.equal(bySlug["super-muse-studios"].href, "/kits/super-muse-studios/");
  assert.equal(bySlug["git-search"].href, "/kits/git-search/");
  assert.equal(bySlug["call-desk"].href, "/calldesk/");
  assert.equal(bySlug["thank-you-engine"].href, "/spaces");
});

test("spaces: state labels — free shelf Free, invited Included, purchased Owned, the rest the $19 price", async () => {
  const dash = await assembleMemberDashboard(member, false, goodDeps(), NOW);
  const bySlug = Object.fromEntries(dash.spaces.map((r) => [r.slug, r.stateLabel]));
  assert.equal(bySlug["super-muse"], "Free");
  assert.equal(bySlug["mission-control-2"], "Free");
  assert.equal(bySlug["thank-you-engine"], "Free");
  assert.equal(bySlug["super-muse-studios"], "Included");
  assert.equal(bySlug["seo-audit-stage"], "Owned");
  assert.equal(bySlug["google-review-engine"], "$19");
  assert.equal(bySlug["live-chat-pack"], "$19");
  assert.equal(bySlug["git-search"], "$19");
  assert.equal(bySlug["find-leads"], "$19");
});

test("spaces: a member who owns nothing paid reads the price on every paid row", async () => {
  // The server read states every kit-gated Space explicitly — a
  // member with no invite and no plan is "purchase" on all of them.
  const deps = goodDeps({
    spaces: async () => ({
      "super-muse-studios": "purchase",
      "seo-audit-stage": "purchase",
      "google-review-engine": "purchase",
      "live-chat-pack": "purchase",
      "git-search": "purchase",
      "call-desk": "purchase",
      "find-leads": "purchase",
    }),
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  for (const row of dash.spaces) {
    assert.equal(row.stateLabel, SPACE_CATALOG[row.slug].paid ? "$19" : "Free", row.slug);
  }
});

test("spaces: a failed entitlement read degrades paid rows to a dash — free rows and tiles unaffected", async () => {
  const deps = goodDeps({
    spaces: async () => {
      throw new Error("whop unreachable");
    },
  });
  const dash = await assembleMemberDashboard(member, false, deps, NOW);
  for (const row of dash.spaces) {
    assert.equal(row.stateLabel, SPACE_CATALOG[row.slug].paid ? "—" : "Free", row.slug);
  }
  assert.equal(dash.credits?.balance, 407);
  assert.equal(dash.stats?.linksSaved, 9);
});

test("spaces: no raw referral URL anywhere in the rows", async () => {
  const dash = await assembleMemberDashboard(member, false, goodDeps(), NOW);
  const rendered = JSON.stringify(dash.spaces);
  assert.ok(!rendered.includes("?ref="), rendered);
  assert.ok(!rendered.includes("http"), rendered);
});

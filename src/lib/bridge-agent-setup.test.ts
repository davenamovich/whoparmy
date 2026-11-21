import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  MEMBER_AGENT_SOURCE,
  MEMBER_AGENT_TEMPLATE_KEY,
  memberAgentHireData,
  parseSetupBody,
  selectMemberAgent,
  setupMemberAgent,
  type BridgeSetupDb,
  type MemberAgentUpdateData,
  type SetupAgentRow,
  type SetupBody,
} from "./bridge-agent-setup-core.ts";
import { uniqueSlug } from "./agent-profile.ts";

// ─── In-memory fake for the BridgeSetupDb slice ──────────────────

interface FakeLink {
  id: string;
  rotatorId: string;
  engineLinkId: string;
  position: number;
}

class FakeDb implements BridgeSetupDb {
  agents: SetupAgentRow[] = [];
  engineLinks: Array<{ id: string; userId: string }> = [];
  rotators: Array<{ id: string; agentId: string; userId: string }> = [];
  rotatorLinks: FakeLink[] = [];
  wallets: Array<{ id: string; agentId: string }> = [];
  private seq = 0;
  private clock = new Date("2026-11-21T12:00:00Z").getTime();

  private nextId(prefix: string): string {
    this.seq += 1;
    return `${prefix}-${this.seq}`;
  }

  private tick(): Date {
    this.clock += 1000;
    return new Date(this.clock);
  }

  hiredAgent = {
    findMany: async (args: { where: { userId: string; templateKey: string } }) =>
      this.agents.filter(
        (a) => a.userId === args.where.userId && a.templateKey === args.where.templateKey,
      ),
    findFirst: async (args: { where: { slug: string }; select: { id: true } }) => {
      const hit = this.agents.find((a) => a.slug === args.where.slug);
      return hit ? { id: hit.id } : null;
    },
    create: async (args: { data: Parameters<BridgeSetupDb["hiredAgent"]["create"]>[0]["data"] }) => {
      const d = args.data;
      const row: SetupAgentRow = {
        id: this.nextId("agent"),
        userId: d.userId,
        templateKey: d.templateKey,
        name: d.name,
        role: d.role,
        instructions: d.instructions,
        description: d.description,
        slug: d.slug,
        publicProfile: d.publicProfile,
        status: d.status,
        createdAt: this.tick(),
      };
      this.agents.push(row);
      return row;
    },
    update: async (args: { where: { id: string }; data: MemberAgentUpdateData }) => {
      const row = this.agents.find((a) => a.id === args.where.id);
      if (!row) throw new Error("agent not found");
      row.role = args.data.role;
      row.instructions = args.data.instructions;
      row.description = args.data.description;
      row.publicProfile = args.data.publicProfile;
      if (args.data.slug !== undefined) row.slug = args.data.slug;
      return row;
    },
  };

  engineLink = {
    findMany: async (args: { where: { userId: string } }) =>
      this.engineLinks
        .filter((l) => l.userId === args.where.userId)
        .map((l) => ({ id: l.id })),
  };

  agentRotator = {
    upsert: async (args: {
      where: { agentId: string };
      create: { agentId: string; userId: string };
      update: Record<string, never>;
    }) => {
      const existing = this.rotators.find((r) => r.agentId === args.where.agentId);
      if (existing) return existing;
      const row = {
        id: this.nextId("rotator"),
        agentId: args.create.agentId,
        userId: args.create.userId,
      };
      this.rotators.push(row);
      return row;
    },
  };

  agentRotatorLink = {
    findMany: async (args: { where: { rotatorId: string } }) =>
      this.rotatorLinks.filter((l) => l.rotatorId === args.where.rotatorId),
    createMany: async (args: {
      data: Array<{ rotatorId: string; engineLinkId: string; position: number }>;
    }) => {
      for (const d of args.data) {
        this.rotatorLinks.push({ id: this.nextId("rlink"), ...d });
      }
      return { count: args.data.length };
    },
  };

  agentWallet = {
    findMany: async (args: { where: { agentId: string } }) =>
      this.wallets.filter((w) => w.agentId === args.where.agentId),
  };

  // Test helpers (not part of BridgeSetupDb).
  seedEngineLinks(userId: string, ids: string[]) {
    for (const id of ids) this.engineLinks.push({ id, userId });
  }
  seedAgent(row: Partial<SetupAgentRow> & { name: string }): SetupAgentRow {
    const full: SetupAgentRow = {
      id: this.nextId("agent"),
      userId: "user-1",
      templateKey: MEMBER_AGENT_TEMPLATE_KEY,
      role: null,
      instructions: null,
      description: null,
      slug: null,
      publicProfile: false,
      status: "ACTIVE",
      createdAt: this.tick(),
      ...row,
    };
    this.agents.push(full);
    return full;
  }
}

const BODY: SetupBody = {
  name: "Robo Realtor",
  role: "Lead scout for a solo realtor",
  mission: "Find stale listings daily and draft follow-ups for approval.",
  publish: true,
};

function setup(db: FakeDb, body: SetupBody = BODY, userId = "user-1") {
  return setupMemberAgent(db as unknown as BridgeSetupDb, {
    userId,
    tokenBudget: 50_000,
    body,
    // The real uniqueSlug, probed against the fake's rows — the
    // same injection the server half performs against the real db.
    makeSlug: (name) =>
      uniqueSlug(name, async (slug) => db.agents.some((a) => a.slug === slug)),
  });
}

// ─── parseSetupBody ──────────────────────────────────────────────

describe("parseSetupBody — the setup request contract", () => {
  it("accepts a full body and trims the fields", () => {
    const r = parseSetupBody({ name: "  Robo Realtor ", role: " Scout ", mission: " Hunt. ", publish: true });
    assert.deepEqual(r, {
      ok: true,
      value: { name: "Robo Realtor", role: "Scout", mission: "Hunt.", publish: true },
    });
  });

  it("defaults publish to false — listing is an explicit choice", () => {
    const r = parseSetupBody({ name: "A", role: "R", mission: "M" });
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.publish, false);
  });

  it("rejects missing or blank name, role and mission", () => {
    assert.deepEqual(parseSetupBody({ role: "R", mission: "M" }), { ok: false, error: "Name is required." });
    assert.deepEqual(parseSetupBody({ name: "  ", role: "R", mission: "M" }), { ok: false, error: "Name is required." });
    assert.deepEqual(parseSetupBody({ name: "A", mission: "M" }), { ok: false, error: "Role is required." });
    assert.deepEqual(parseSetupBody({ name: "A", role: "R" }), { ok: false, error: "Mission is required." });
    assert.deepEqual(parseSetupBody(null), { ok: false, error: "Invalid setup request." });
    assert.deepEqual(parseSetupBody("nope"), { ok: false, error: "Invalid setup request." });
  });

  it("rejects a non-boolean publish and clamps name/role to the hire clamps", () => {
    assert.deepEqual(parseSetupBody({ name: "A", role: "R", mission: "M", publish: "yes" }), {
      ok: false,
      error: "Publish must be a boolean.",
    });
    const r = parseSetupBody({ name: "n".repeat(80), role: "r".repeat(400), mission: "M" });
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.value.name.length, 60);
      assert.equal(r.value.role.length, 300);
    }
  });
});

// ─── memberAgentHireData ─────────────────────────────────────────

describe("memberAgentHireData — the record a bridge setup creates", () => {
  it("marks the record as the member's own bridge agent", () => {
    const data = memberAgentHireData("user-1", 50_000, BODY, "robo-realtor");
    assert.equal(data.userId, "user-1");
    assert.equal(data.templateKey, MEMBER_AGENT_TEMPLATE_KEY);
    assert.equal(data.templateKey, "member-agent"); // not a catalog/rental key
    assert.equal(data.source, MEMBER_AGENT_SOURCE);
    assert.equal(data.source, "BRIDGE"); // not RENTAL, not REFERRAL, not STACK
    assert.equal(data.tokenBudget, 50_000); // caller's internalBotBudget(plan)
    assert.equal(data.tokensUsed, 0);
    assert.equal(data.status, "ACTIVE");
    assert.equal(data.expiresAt, null); // nothing lapses
    assert.equal(data.toolsJson, null); // tools live in the member's Muse
  });

  it("maps role → role and mission → instructions + clamped description", () => {
    const data = memberAgentHireData("user-1", 1, BODY, "robo-realtor");
    assert.equal(data.role, BODY.role);
    assert.equal(data.instructions, BODY.mission);
    assert.equal(data.description, BODY.mission);
    assert.equal(data.slug, "robo-realtor");
    assert.equal(data.publicProfile, true);
    const long = memberAgentHireData("user-1", 1, { ...BODY, mission: "m".repeat(500) }, "x");
    assert.equal(long.instructions.length, 500); // instructions stay whole
    assert.equal(long.description.length, 200); // description is display-clamped
  });
});

// ─── selectMemberAgent ───────────────────────────────────────────

describe("selectMemberAgent — one agent per member+name", () => {
  const cand = (id: string, name: string, mins: number, templateKey = MEMBER_AGENT_TEMPLATE_KEY) => ({
    id,
    templateKey,
    name,
    createdAt: new Date(Date.UTC(2026, 10, 21, 12, mins)),
  });

  it("matches by name, trimmed and case-insensitive, oldest first", () => {
    const rows = [cand("b", "Robo Realtor", 5), cand("a", "robo realtor", 1), cand("c", "Other", 0)];
    assert.equal(selectMemberAgent(rows, "  ROBO REALTOR ")?.id, "a");
  });

  it("ignores other template keys and returns null when the name is new", () => {
    const rows = [cand("x", "Robo Realtor", 0, "btc-barry"), cand("y", "BTC Barry", 0)];
    assert.equal(selectMemberAgent(rows, "Robo Realtor"), null);
    assert.equal(selectMemberAgent([], "Robo Realtor"), null);
  });
});

// ─── setupMemberAgent ────────────────────────────────────────────

describe("setupMemberAgent — find-or-create with money wiring", () => {
  it("creates + publishes: slug, profile URL, rotator synced from saved links, wallet unbound", async () => {
    const db = new FakeDb();
    db.seedEngineLinks("user-1", ["link-1", "link-2"]);
    const r = await setup(db);
    assert.equal(r.created, true);
    assert.equal(r.published, true);
    assert.equal(r.slug, "robo-realtor");
    assert.equal(r.profileUrl, "/agent/robo-realtor");
    assert.equal(r.rotatorLinks, 2);
    assert.equal(r.wallet, "unbound"); // no address was invented
    assert.equal(db.wallets.length, 0);
    assert.equal(db.agents.length, 1);
    assert.equal(db.rotators.length, 1);
    assert.equal(db.rotators[0].userId, "user-1");
    assert.deepEqual(
      db.rotatorLinks.map((l) => [l.engineLinkId, l.position]),
      [
        ["link-1", 0],
        ["link-2", 1],
      ],
    );
  });

  it("creates privately when publish is false: slug reserved, no profile URL", async () => {
    const db = new FakeDb();
    const r = await setup(db, { ...BODY, publish: false });
    assert.equal(r.created, true);
    assert.equal(r.published, false);
    assert.equal(r.profileUrl, null);
    assert.equal(r.slug, "robo-realtor"); // reserved for the day they publish
    assert.equal(db.agents[0].publicProfile, false);
  });

  it("is idempotent per member+name: repeat refreshes fields, never duplicates", async () => {
    const db = new FakeDb();
    db.seedEngineLinks("user-1", ["link-1", "link-2"]);
    const first = await setup(db);
    const second = await setup(db, {
      ...BODY,
      name: "ROBO REALTOR", // re-typed with different casing
      role: "Updated role",
      mission: "Updated mission.",
    });
    assert.equal(second.created, false);
    assert.equal(second.agentId, first.agentId);
    assert.equal(second.slug, first.slug); // the published URL never moves
    assert.equal(db.agents.length, 1);
    assert.equal(db.agents[0].role, "Updated role");
    assert.equal(db.agents[0].instructions, "Updated mission.");
    assert.equal(second.rotatorLinks, 2); // no duplicate links
    assert.equal(db.rotatorLinks.length, 2);
    assert.equal(db.rotators.length, 1);
  });

  it("picks up newly saved links on a repeat setup, appending after existing positions", async () => {
    const db = new FakeDb();
    db.seedEngineLinks("user-1", ["link-1"]);
    await setup(db);
    db.seedEngineLinks("user-1", ["link-2"]);
    const r = await setup(db);
    assert.equal(r.rotatorLinks, 2);
    assert.deepEqual(
      db.rotatorLinks.map((l) => [l.engineLinkId, l.position]),
      [
        ["link-1", 0],
        ["link-2", 1],
      ],
    );
  });

  it("publishes on a later setup with the same slug when the member opts in", async () => {
    const db = new FakeDb();
    const first = await setup(db, { ...BODY, publish: false });
    const second = await setup(db, { ...BODY, publish: true });
    assert.equal(second.created, false);
    assert.equal(second.published, true);
    assert.equal(second.slug, first.slug);
    assert.equal(second.profileUrl, `/agent/${first.slug}`);
  });

  it("suffixes the slug when another agent already holds the base slug", async () => {
    const db = new FakeDb();
    db.seedAgent({ name: "Someone Else", userId: "user-9", slug: "robo-realtor", templateKey: "custom" });
    const r = await setup(db);
    assert.equal(r.slug, "robo-realtor-2");
    assert.equal(r.profileUrl, "/agent/robo-realtor-2");
  });

  it("works with no saved links: rotator exists with zero links, not an error", async () => {
    const db = new FakeDb();
    const r = await setup(db);
    assert.equal(r.created, true);
    assert.equal(r.rotatorLinks, 0);
    assert.equal(db.rotators.length, 1);
    assert.equal(db.rotatorLinks.length, 0);
  });

  it("reports the wallet bound once a wallet row exists for the agent", async () => {
    const db = new FakeDb();
    const first = await setup(db);
    assert.equal(first.wallet, "unbound");
    db.wallets.push({ id: "wallet-1", agentId: first.agentId });
    const second = await setup(db);
    assert.equal(second.wallet, "bound");
  });

  it("never reuses another member's agent, even with the same name", async () => {
    const db = new FakeDb();
    const mine = await setup(db, BODY, "user-1");
    const theirs = await setup(db, BODY, "user-2");
    assert.equal(theirs.created, true);
    assert.notEqual(theirs.agentId, mine.agentId);
    assert.equal(db.agents.length, 2);
    // user-2's slug had to suffix: user-1 already holds the base slug.
    assert.equal(theirs.slug, "robo-realtor-2");
  });
});

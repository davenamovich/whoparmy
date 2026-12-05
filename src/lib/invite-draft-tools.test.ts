import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  approveInviteDraftWithDeps,
  createInviteDraftWithDeps,
  dropInviteDraftWithDeps,
  INVITE_DRAFT_TOOLS,
  isInviteDraftTool,
  listInviteDraftsWithDeps,
  type InviteDraftToolDeps,
} from "./invite-draft-tools.ts";
import type { GiftInviteRow } from "./gift-invite-core.ts";
import { MAX_PENDING_DRAFTS_PER_MEMBER, type InviteDraftRow } from "./invite-draft-core.ts";
import type { MemberInviteQuotaState } from "./gift-invite-server.ts";

/**
 * The bridge Invite Draft family, exercised through injected deps
 * (no DB, no engine). These tests cover what the bot lane itself
 * owns: drafts never mint, the quota pre-check + pending cap, the
 * operator-only approval, the approval-time re-validation + quota
 * re-check, single-use approval (double-approve no-op), the draft
 * TTL, and drop permissions.
 */

const memberUser = { id: "member-1" } as never;
const operatorUser = { id: "operator-1" } as never;

const eligibleQuota: MemberInviteQuotaState = {
  eligible: true,
  reason: null,
  purchases: 2,
  quota: 20,
  used: 3,
  remaining: 17,
};

const T0 = new Date("2026-12-05T12:00:00.000Z");

function makeStore() {
  const drafts = new Map<string, InviteDraftRow>();
  const invites = new Map<string, GiftInviteRow>();
  let seq = 0;
  return { drafts, invites, nextId: () => `draft-${++seq}`, nextInviteId: () => `inv-${++seq}` };
}

function makeDeps(store: ReturnType<typeof makeStore>, overrides: Partial<InviteDraftToolDeps> = {}) {
  const deps: InviteDraftToolDeps = {
    isOperator: (user) => (user as unknown as { id: string }).id === "operator-1",
    getQuotaState: async () => eligibleQuota,
    getUserById: async (id) => ({ id }) as never,
    createDraft: async (data) => {
      const row: InviteDraftRow = {
        id: store.nextId(),
        ...data,
        dropReason: null,
        giftInviteId: null,
        createdAt: T0,
        updatedAt: T0,
      };
      store.drafts.set(row.id, row);
      return row;
    },
    countPendingDrafts: async (userId) =>
      [...store.drafts.values()].filter((d) => d.requestedById === userId && d.status === "pending_approval").length,
    listDraftsForUser: async (userId) => [...store.drafts.values()].filter((d) => d.requestedById === userId),
    listPendingDrafts: async () => [...store.drafts.values()].filter((d) => d.status === "pending_approval"),
    findDraftById: async (id) => store.drafts.get(id) ?? null,
    updateDraft: async (id, data) => {
      const row = store.drafts.get(id)!;
      Object.assign(row, data, { updatedAt: T0 });
      return row;
    },
    createMemberInvite: async (data) => {
      const row = { id: store.nextInviteId(), ...data, acceptedAt: null, createdAt: T0, updatedAt: T0 } as GiftInviteRow;
      store.invites.set(row.id, row);
      return row;
    },
    createOperatorInvite: async (data) => {
      const row = { id: store.nextInviteId(), ...data, acceptedAt: null, createdAt: T0, updatedAt: T0 } as GiftInviteRow;
      store.invites.set(row.id, row);
      return row;
    },
    findInviteById: async (id) => store.invites.get(id) ?? null,
    updateInvitePersonalVideo: async (id, url) => {
      const row = store.invites.get(id)!;
      row.personalVideoUrl = url;
      return row;
    },
    now: () => T0,
    newCode: () => "gift_testcode123",
    ...overrides,
  };
  return deps;
}

function resultText(r: { content: Array<{ text: string }>; isError?: boolean }): string {
  return r.content.map((c) => c.text).join("\n");
}

describe("tool surface", () => {
  it("exposes exactly the four draft tools — never create_gift_invite", () => {
    assert.deepEqual(
      INVITE_DRAFT_TOOLS.map((t) => t.name).sort(),
      ["approve_invite_draft", "create_invite_draft", "drop_invite_draft", "list_my_invite_drafts"],
    );
    assert.equal(isInviteDraftTool("create_gift_invite"), false);
    assert.equal(isInviteDraftTool("create_invite_draft"), true);
  });
});

describe("create_invite_draft", () => {
  it("queues a member draft and mints NOTHING", async () => {
    const store = makeStore();
    const r = await createInviteDraftWithDeps(makeDeps(store), memberUser, { recipientName: "Sam" });
    assert.equal(r.isError, undefined);
    assert.match(resultText(r), /Draft queued for Dave's approval — nothing is created or sent/);
    assert.equal(store.drafts.size, 1);
    assert.equal(store.invites.size, 0);
  });
  it("refuses a member draft carrying a tier", async () => {
    const store = makeStore();
    const r = await createInviteDraftWithDeps(makeDeps(store), memberUser, { recipientName: "Sam", tier: "1m" });
    assert.equal(r.isError, true);
    assert.equal(store.drafts.size, 0);
  });
  it("refuses the Factory Space on the member lane, queues it on the operator lane", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    const bad = await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Pat", spaceSlug: "realtor-muse-factory" });
    assert.equal(bad.isError, true);
    assert.match(resultText(bad), /can only be gifted by an operator invite/);
    const good = await createInviteDraftWithDeps(deps, operatorUser, {
      recipientName: "Pat",
      spaceSlug: "realtor-muse-factory",
      tier: "1m",
      keyName: "patluck-1m",
      accountLabel: "house",
    });
    assert.equal(good.isError, undefined);
    assert.equal(store.drafts.size, 1);
  });
  it("fails closed on quota at draft time", async () => {
    const store = makeStore();
    const deps = makeDeps(store, { getQuotaState: async () => ({ ...eligibleQuota, eligible: false, reason: "No purchase yet." }) });
    const r = await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    assert.equal(r.isError, true);
    assert.match(resultText(r), /No purchase yet/);
    assert.equal(store.drafts.size, 0);
  });
  it("enforces the 5-pending-draft cap per member; operator exempt", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    for (let i = 0; i < MAX_PENDING_DRAFTS_PER_MEMBER; i++) {
      const r = await createInviteDraftWithDeps(deps, memberUser, { recipientName: `R${i}` });
      assert.equal(r.isError, undefined);
    }
    const sixth = await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sixth" });
    assert.equal(sixth.isError, true);
    assert.match(resultText(sixth), /cap is 5 pending drafts/);
    const op = await createInviteDraftWithDeps(deps, operatorUser, { recipientName: "OpDraft" });
    assert.equal(op.isError, undefined);
  });
});

describe("approve_invite_draft", () => {
  it("is operator-only", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    const id = [...store.drafts.keys()][0];
    const r = await approveInviteDraftWithDeps(deps, memberUser, { draftId: id });
    assert.equal(r.isError, true);
    assert.equal(store.invites.size, 0);
  });
  it("mints once through the member create shape, owned by the requester, 24h from approval", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    const id = [...store.drafts.keys()][0];
    const r = await approveInviteDraftWithDeps(deps, operatorUser, { draftId: id });
    assert.equal(r.isError, undefined);
    assert.match(resultText(r), /gift_testcode123/);
    assert.match(resultText(r), /Forward this note to the recipient yourself/);
    const invite = [...store.invites.values()][0];
    assert.equal(invite.createdById, "member-1");
    assert.equal(invite.tier, "member");
    assert.equal(invite.tokenCap, 0);
    assert.equal(invite.expiresAt!.getTime() - T0.getTime(), 24 * 60 * 60 * 1000);
    const draft = store.drafts.get(id)!;
    assert.equal(draft.status, "approved_minted");
    assert.equal(draft.giftInviteId, invite.id);
  });
  it("double-approve is an idempotent no-op — no second mint", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    const id = [...store.drafts.keys()][0];
    await approveInviteDraftWithDeps(deps, operatorUser, { draftId: id });
    const again = await approveInviteDraftWithDeps(deps, operatorUser, { draftId: id });
    assert.equal(again.isError, undefined);
    assert.match(resultText(again), /already approved_minted — nothing minted by this call/);
    assert.equal(store.invites.size, 1);
  });
  it("quota re-check at approval drops the draft instead of minting", async () => {
    const store = makeStore();
    let quota = eligibleQuota;
    const deps = makeDeps(store, { getQuotaState: async () => quota });
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    const id = [...store.drafts.keys()][0];
    quota = { ...eligibleQuota, remaining: 0, used: 20 };
    const r = await approveInviteDraftWithDeps(deps, operatorUser, { draftId: id });
    assert.equal(r.isError, true);
    assert.match(resultText(r), /quota check and was dropped/);
    assert.equal(store.drafts.get(id)!.status, "dropped");
    assert.equal(store.invites.size, 0);
  });
  it("operator-lane approval mints with the tier cap from GIFT_TIERS", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, operatorUser, {
      recipientName: "Pat",
      tier: "1m",
      keyName: "patluck-1m",
      accountLabel: "house",
      spaceSlug: "realtor-muse-factory",
    });
    const id = [...store.drafts.keys()][0];
    const r = await approveInviteDraftWithDeps(deps, operatorUser, { draftId: id });
    assert.equal(r.isError, undefined);
    const invite = [...store.invites.values()][0];
    assert.equal(invite.tier, "1m");
    assert.equal(invite.tokenCap, 1_000_000);
    assert.equal(invite.spaceSlug, "realtor-muse-factory");
  });
  it("a stale draft can never mint — approval flips it to expired_unapproved", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    const id = [...store.drafts.keys()][0];
    const later = new Date(T0.getTime() + 8 * 24 * 60 * 60 * 1000);
    const depsLater = makeDeps(store, { now: () => later });
    // The stored draft was created at T0 in store-time; simulate its age.
    store.drafts.get(id)!.createdAt = T0;
    const r = await approveInviteDraftWithDeps(depsLater, operatorUser, { draftId: id });
    assert.match(resultText(r), /already expired_unapproved — nothing minted/);
    assert.equal(store.invites.size, 0);
  });
  it("attaches the draft's carried video at mint", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, {
      recipientName: "Sam",
      personalVideoUrl: "https://www.plunderandriffle.com/film.mp4",
    });
    const id = [...store.drafts.keys()][0];
    await approveInviteDraftWithDeps(deps, operatorUser, { draftId: id });
    const invite = [...store.invites.values()][0];
    assert.equal(invite.personalVideoUrl, "https://www.plunderandriffle.com/film.mp4");
  });
});

describe("drop_invite_draft + list", () => {
  it("a member withdraws their own draft but not someone else's; operator drops any", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    await createInviteDraftWithDeps(deps, operatorUser, { recipientName: "Op" });
    const [memberDraftId, opDraftId] = [...store.drafts.keys()];
    const notMine = await dropInviteDraftWithDeps(deps, memberUser, { draftId: opDraftId });
    assert.equal(notMine.isError, true);
    const mine = await dropInviteDraftWithDeps(deps, memberUser, { draftId: memberDraftId });
    assert.equal(mine.isError, undefined);
    assert.equal(store.drafts.get(memberDraftId)!.status, "dropped");
    const byOp = await dropInviteDraftWithDeps(deps, operatorUser, { draftId: opDraftId });
    assert.equal(byOp.isError, undefined);
  });
  it("the operator's list shows the cross-member approval queue", async () => {
    const store = makeStore();
    const deps = makeDeps(store);
    await createInviteDraftWithDeps(deps, memberUser, { recipientName: "Sam" });
    const memberView = await listInviteDraftsWithDeps(deps, memberUser);
    assert.doesNotMatch(resultText(memberView), /Approval queue/);
    const opView = await listInviteDraftsWithDeps(deps, operatorUser);
    assert.match(resultText(opView), /Approval queue \(1 pending\)/);
    assert.match(resultText(opView), /requested by member-1/);
  });
});

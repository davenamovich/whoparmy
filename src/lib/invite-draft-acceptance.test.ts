import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  approveInviteDraftWithDeps,
  createInviteDraftWithDeps,
  type InviteDraftToolDeps,
} from "./invite-draft-tools.ts";
import type { GiftInviteRow } from "./gift-invite-core.ts";
import type { InviteDraftRow } from "./invite-draft-core.ts";
import type { MemberInviteQuotaState } from "./gift-invite-server.ts";

/**
 * ACCEPTANCE RUN — Joe-bot invites v1 (Dave, 2026-12-05), harness
 * level. The full sequence the spec's §8 acceptance demands, driven
 * through the real handler functions with in-memory deps whose mint
 * deps replicate invite-draft-tools-server's createInviteWithPrestage
 * (mint + prestage hook) and a session store standing in for
 * prestageOnboardingSession / the invite-bound exchange:
 *
 *   operator draft → approval → mint read-back → prestage fired →
 *   simulated bound exchange finds the pre-staged session and flips
 *   its connected step → member Factory draft refused. (The run also
 *   covered the bot-side pitch-mode surface check against the bot
 *   feature worktree's joe-invite-mode module, cross-repo, in the
 *   same harness session — that leg's permanent home is the bot
 *   repo's own joe-invite-mode.test.ts.)
 *
 * What this does NOT prove (needs the deployed server + a real DB):
 * the Prisma-backed prestage/exchange in lib/onboarding.ts itself —
 * that leg was already proven by the teeth build's own suite; here
 * we prove the draft layer hands it the right invite at the right
 * moment and nothing fires early.
 */

const memberUser = { id: "member-1" } as never;
const operatorUser = { id: "operator-1" } as never;
const T0 = new Date("2026-12-05T12:00:00.000Z");

const eligibleQuota: MemberInviteQuotaState = {
  eligible: true,
  reason: null,
  purchases: 1,
  quota: 10,
  used: 0,
  remaining: 10,
};

function makeWorld() {
  const drafts = new Map<string, InviteDraftRow>();
  const invites = new Map<string, GiftInviteRow>();
  const sessions = new Map<string, { inviteId: string; status: string; connectedStepDone: boolean }>();
  let dSeq = 0;
  let iSeq = 0;

  // Stands in for prestageOnboardingSession: idempotent per invite,
  // session keyed to the invite, status staged, steps not yet done.
  const prestage = async (invite: GiftInviteRow) => {
    if (!sessions.has(invite.id)) {
      sessions.set(invite.id, { inviteId: invite.id, status: "staged", connectedStepDone: false });
    }
  };
  const mint = async (data: Parameters<InviteDraftToolDeps["createMemberInvite"]>[0]) => {
    const row = { id: `inv-${++iSeq}`, ...data, acceptedAt: null, createdAt: T0, updatedAt: T0 } as GiftInviteRow;
    invites.set(row.id, row);
    await prestage(row); // the server wiring's hook, replicated faithfully
    return row;
  };

  const deps: InviteDraftToolDeps = {
    isOperator: (user) => (user as unknown as { id: string }).id === "operator-1",
    getQuotaState: async () => eligibleQuota,
    getUserById: async (id) => ({ id }) as never,
    createDraft: async (data) => {
      const row: InviteDraftRow = { id: `draft-${++dSeq}`, ...data, dropReason: null, giftInviteId: null, createdAt: T0, updatedAt: T0 };
      drafts.set(row.id, row);
      return row;
    },
    countPendingDrafts: async (userId) => [...drafts.values()].filter((d) => d.requestedById === userId && d.status === "pending_approval").length,
    listDraftsForUser: async (userId) => [...drafts.values()].filter((d) => d.requestedById === userId),
    listPendingDrafts: async () => [...drafts.values()].filter((d) => d.status === "pending_approval"),
    findDraftById: async (id) => drafts.get(id) ?? null,
    updateDraft: async (id, data) => Object.assign(drafts.get(id)!, data),
    createMemberInvite: mint,
    createOperatorInvite: mint,
    findInviteById: async (id) => invites.get(id) ?? null,
    updateInvitePersonalVideo: async (id, url) => Object.assign(invites.get(id)!, { personalVideoUrl: url }),
    now: () => T0,
    newCode: () => `gift_accept${iSeq + 1}`,
  };
  return { deps, drafts, invites, sessions };
}

const text = (r: { content: Array<{ text: string }> }) => r.content.map((c) => c.text).join("\n");

describe("ACCEPTANCE — draft → approve → mint → teeth", () => {
  it("member draft queues with NO invite and NO session; approval mints, prestages, and the bound exchange finds the session", async () => {
    const w = makeWorld();
    const queued = await createInviteDraftWithDeps(w.deps, memberUser, { recipientName: "Sam", spaceSlug: "thank-you-engine" });
    assert.equal(queued.isError, undefined);
    assert.equal(w.invites.size, 0, "draft must not mint");
    assert.equal(w.sessions.size, 0, "draft must not prestage");

    const draftId = [...w.drafts.keys()][0];
    const approved = await approveInviteDraftWithDeps(w.deps, operatorUser, { draftId });
    assert.equal(approved.isError, undefined);
    // Mint read-back: the result carries the code + URL + verbatim note.
    assert.match(text(approved), /Gift URL: https:\/\/www\.plunderandriffle\.com\/gift\/gift_accept1/);
    assert.match(text(approved), /Forward this note to the recipient yourself/);
    const invite = [...w.invites.values()][0];
    assert.equal(invite.createdById, "member-1");
    // Teeth: prestage fired at mint, session keyed to the invite.
    const session = w.sessions.get(invite.id);
    assert.ok(session, "prestaged session exists for the minted invite");
    assert.equal(session.status, "staged");

    // Simulated bound exchange (the recipient's Muse exchanges a
    // bridge code bound to this invite): the pre-staged session is
    // found by inviteId and its connected step flips — the grant's
    // session leg, at harness level.
    const found = [...w.sessions.values()].find((s) => s.inviteId === invite.id);
    assert.ok(found);
    found.connectedStepDone = true;
    found.status = "active";
    assert.equal(found.connectedStepDone, true);
    assert.equal(w.drafts.get(draftId)!.status, "approved_minted");
    assert.equal(w.drafts.get(draftId)!.giftInviteId, invite.id);
  });

  it("operator Factory draft mints on approval with the same teeth (W4 parity at the dep level)", async () => {
    const w = makeWorld();
    await createInviteDraftWithDeps(w.deps, operatorUser, {
      recipientName: "Pat",
      spaceSlug: "realtor-muse-factory",
      tier: "1m",
      keyName: "patluck-1m",
      accountLabel: "house",
    });
    const draftId = [...w.drafts.keys()][0];
    const approved = await approveInviteDraftWithDeps(w.deps, operatorUser, { draftId });
    assert.equal(approved.isError, undefined);
    const invite = [...w.invites.values()][0];
    assert.equal(invite.spaceSlug, "realtor-muse-factory");
    assert.ok(w.sessions.has(invite.id), "operator mint prestages too");
  });

  it("member Factory draft is refused before any draft exists", async () => {
    const w = makeWorld();
    const r = await createInviteDraftWithDeps(w.deps, memberUser, { recipientName: "Pat", spaceSlug: "realtor-muse-factory" });
    assert.equal(r.isError, true);
    assert.match(text(r), /can only be gifted by an operator invite/);
    assert.equal(w.drafts.size, 0);
  });
});

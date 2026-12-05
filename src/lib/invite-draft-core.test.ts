import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  draftToCreatePayload,
  INVITE_DRAFT_TTL_MS,
  isInviteDraftStale,
  resolveInviteDraftLane,
  serializeInviteDraft,
  validateInviteDraftInput,
  type InviteDraftRow,
} from "./invite-draft-core.ts";

/**
 * The draft-layer core: lane resolution + delegation to the shared
 * gift-invite validators, the TTL rule, and the serializer. Payload
 * rules themselves are covered by gift-invite-core.test.ts — here we
 * prove the draft layer delegates (never re-implements) and adds
 * only its own rules: lane authority, the operator-only Space
 * refusal surfacing through the member validator, and the video
 * ride-along validation.
 */

const member = { isOperator: false };
const operator = { isOperator: true };

describe("resolveInviteDraftLane", () => {
  it("defaults to member", () => {
    assert.equal(resolveInviteDraftLane({ recipientName: "Sam" }), "member");
    assert.equal(resolveInviteDraftLane({ recipientName: "Sam", lane: "member" }), "member");
  });
  it("lane:\"operator\" marks the operator lane", () => {
    assert.equal(resolveInviteDraftLane({ lane: "operator" }), "operator");
  });
  it("any tier/key field marks an operator-lane attempt", () => {
    assert.equal(resolveInviteDraftLane({ tier: "1m" }), "operator");
    assert.equal(resolveInviteDraftLane({ keyName: "k" }), "operator");
    assert.equal(resolveInviteDraftLane({ accountLabel: "a" }), "operator");
    assert.equal(resolveInviteDraftLane({ tokenCap: 5 }), "operator");
  });
});

describe("validateInviteDraftInput — member lane", () => {
  it("accepts a plain member draft and defaults the Space", () => {
    const r = validateInviteDraftInput({ recipientName: "Sam" }, member);
    assert.ok(r.ok);
    assert.equal(r.value.lane, "member");
    assert.equal(r.value.spaceSlug, "thank-you-engine");
    assert.equal(r.value.tier, null);
    assert.equal(r.value.keyName, null);
  });
  it("refuses tier fields from a member (operator-lane attempt)", () => {
    const r = validateInviteDraftInput({ recipientName: "Sam", tier: "1m", keyName: "k", accountLabel: "a" }, member);
    assert.ok(!r.ok);
    assert.match(r.error, /operator-only/);
  });
  it("refuses the operator-only Factory Space with the plain reason", () => {
    const r = validateInviteDraftInput({ recipientName: "Sam", spaceSlug: "realtor-muse-factory" }, member);
    assert.ok(!r.ok);
    assert.match(r.error, /can only be gifted by an operator invite/);
  });
  it("refuses a non-invite-ready Space", () => {
    const r = validateInviteDraftInput({ recipientName: "Sam", spaceSlug: "git-search" }, member);
    assert.ok(!r.ok);
    assert.match(r.error, /not open for invites yet/);
  });
});

describe("validateInviteDraftInput — operator lane", () => {
  it("accepts a full operator draft incl. the Factory Space", () => {
    const r = validateInviteDraftInput(
      { recipientName: "Pat", tier: "1m", keyName: "patluck-1m", accountLabel: "house", spaceSlug: "realtor-muse-factory" },
      operator,
    );
    assert.ok(r.ok);
    assert.equal(r.value.lane, "operator");
    assert.equal(r.value.tier, "1m");
    assert.equal(r.value.spaceSlug, "realtor-muse-factory");
  });
  it("requires tier + key reference (delegated validator)", () => {
    const r = validateInviteDraftInput({ recipientName: "Pat", lane: "operator" }, operator);
    assert.ok(!r.ok);
    assert.match(r.error, /Tier must be/);
  });
  it("refuses a raw key value field (delegated validator)", () => {
    const r = validateInviteDraftInput(
      { recipientName: "Pat", tier: "1m", keyName: "k", accountLabel: "a", apiKey: "sk-live" },
      operator,
    );
    assert.ok(!r.ok);
    assert.match(r.error, /never a raw key value/);
  });
});

describe("validateInviteDraftInput — video ride-along", () => {
  it("accepts a hosted MP4 and rejects a non-MP4", () => {
    const ok = validateInviteDraftInput({ recipientName: "Sam", personalVideoUrl: "https://www.plunderandriffle.com/x.mp4" }, member);
    assert.ok(ok.ok);
    assert.equal(ok.value.personalVideoUrl, "https://www.plunderandriffle.com/x.mp4");
    const bad = validateInviteDraftInput({ recipientName: "Sam", personalVideoUrl: "https://example.com/page" }, member);
    assert.ok(!bad.ok);
  });
});

describe("draft TTL + serializer + approval payload", () => {
  const base: InviteDraftRow = {
    id: "d1",
    requestedById: "member-1",
    lane: "member",
    recipientName: "Sam",
    recipientEmail: null,
    tier: null,
    keyName: null,
    accountLabel: null,
    notes: null,
    spaceSlug: "thank-you-engine",
    destinationPath: null,
    personalVideoUrl: null,
    source: "telegram-bot",
    status: "pending_approval",
    dropReason: null,
    giftInviteId: null,
    createdAt: new Date("2026-12-05T00:00:00.000Z"),
    updatedAt: new Date("2026-12-05T00:00:00.000Z"),
  };
  it("a pending draft goes stale exactly at the TTL", () => {
    assert.equal(isInviteDraftStale(base, new Date(base.createdAt.getTime() + INVITE_DRAFT_TTL_MS - 1)), false);
    assert.equal(isInviteDraftStale(base, new Date(base.createdAt.getTime() + INVITE_DRAFT_TTL_MS)), true);
    assert.equal(isInviteDraftStale({ ...base, status: "dropped" }, new Date(base.createdAt.getTime() + INVITE_DRAFT_TTL_MS * 2)), false);
  });
  it("serializes field-by-field with ISO dates", () => {
    const view = serializeInviteDraft(base);
    assert.equal(view.createdAt, "2026-12-05T00:00:00.000Z");
    assert.equal(view.status, "pending_approval");
    assert.equal("code" in view, false);
  });
  it("rebuilds a member payload with no operator fields", () => {
    const p = draftToCreatePayload(base);
    assert.equal(p.recipientName, "Sam");
    assert.equal("tier" in p, false);
  });
  it("rebuilds an operator payload with its tier/key reference", () => {
    const p = draftToCreatePayload({ ...base, lane: "operator", tier: "10m", keyName: "k", accountLabel: "a" });
    assert.equal(p.tier, "10m");
    assert.equal(p.keyName, "k");
  });
});

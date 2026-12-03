import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  createGiftInviteWithDeps,
  GIFT_INVITE_TOOLS,
  isGiftInviteTool,
  listGiftInvitesWithDeps,
  type GiftInviteToolDeps,
} from "./gift-invite-tools.ts";
import type { GiftInviteRow } from "./gift-invite-core.ts";
import type { MemberInviteQuotaState } from "./gift-invite-server.ts";

/**
 * The bridge Gift Invite family, exercised through injected deps (no
 * DB, no engine). Reaching these handlers at all requires a verified
 * bridge token — the bridge route verifies it before dispatch (same
 * gate as the Support Desk family) — so these tests cover what the
 * bridge lane itself owns: the shared member validator's rejections,
 * eligibility fail-closed, the quota gate, the operator bypass, the
 * 24h expiry, and the returned payload shape.
 */

const user = { id: "member-1" } as never;

const eligibleQuota: MemberInviteQuotaState = {
  eligible: true,
  reason: null,
  purchases: 2,
  quota: 20,
  used: 3,
  remaining: 17,
};

function makeDeps(overrides: Partial<GiftInviteToolDeps> = {}) {
  const created: Array<Parameters<GiftInviteToolDeps["createInvite"]>[0]> = [];
  const deps: GiftInviteToolDeps = {
    isOperator: () => false,
    getQuotaState: async () => eligibleQuota,
    createInvite: async (data) => {
      created.push(data);
      return {
        id: "inv-1",
        ...data,
        acceptedAt: null,
        createdAt: data.expiresAt,
        updatedAt: data.expiresAt,
      } as GiftInviteRow;
    },
    listInvites: async () => [],
    now: () => new Date("2026-12-03T06:00:00.000Z"),
    newCode: () => "gift_testcode123",
    ...overrides,
  };
  return { deps, created };
}

function textOf(result: { content: Array<{ text: string }> }): string {
  return result.content.map((c) => c.text).join("\n");
}

describe("bridge gift invite tools — surface", () => {
  it("exposes exactly create_gift_invite + list_my_gift_invites", () => {
    assert.deepEqual(
      GIFT_INVITE_TOOLS.map((t) => t.name),
      ["create_gift_invite", "list_my_gift_invites"],
    );
    assert.equal(isGiftInviteTool("create_gift_invite"), true);
    assert.equal(isGiftInviteTool("list_my_gift_invites"), true);
    assert.equal(isGiftInviteTool("support_report"), false);
    assert.equal(isGiftInviteTool("check_my_unlock"), false);
  });
});

describe("create_gift_invite — member rules", () => {
  it("rejects tier / tokenCap / key fields and creates nothing", async () => {
    const { deps, created } = makeDeps();
    for (const bad of [{ tier: "1m" }, { tokenCap: 1000000 }, { keyName: "k" }, { accountLabel: "a" }]) {
      const res = await createGiftInviteWithDeps(deps, user, { recipientName: "Glen", ...bad });
      assert.equal(res.isError, true, JSON.stringify(bad));
      assert.match(textOf(res), /not accepted on member invites/);
    }
    assert.equal(created.length, 0);
  });

  it("rejects a Space that is not invite-ready", async () => {
    const { deps, created } = makeDeps();
    const res = await createGiftInviteWithDeps(deps, user, { recipientName: "Glen", spaceSlug: "find-leads" });
    assert.equal(res.isError, true);
    assert.match(textOf(res), /not open for invites yet/);
    assert.equal(created.length, 0);
  });

  it("rejects an external destination URL", async () => {
    const { deps, created } = makeDeps();
    const res = await createGiftInviteWithDeps(deps, user, {
      recipientName: "Glen",
      destinationPath: "https://evil.example.com/phish",
    });
    assert.equal(res.isError, true);
    assert.equal(created.length, 0);
  });

  it("requires a recipient name; email is optional", async () => {
    const { deps, created } = makeDeps();
    const noName = await createGiftInviteWithDeps(deps, user, {});
    assert.equal(noName.isError, true);
    assert.match(textOf(noName), /Recipient name is required/);
    const ok = await createGiftInviteWithDeps(deps, user, { recipientName: "Glen" });
    assert.notEqual(ok.isError, true);
    assert.equal(created[0].recipientEmail, null);
  });
});

describe("create_gift_invite — eligibility, quota, operator", () => {
  it("fails closed with the leg-specific reason when ineligible", async () => {
    const reason = "Invites aren't unlocked yet: no Starimg key saved yet — ask your Muse to save your Starimg (LLM) key.";
    const { deps, created } = makeDeps({
      getQuotaState: async () => ({ eligible: false, reason, purchases: 0, quota: 0, used: 0, remaining: 0 }),
    });
    const res = await createGiftInviteWithDeps(deps, user, { recipientName: "Glen" });
    assert.equal(res.isError, true);
    assert.match(textOf(res), /no Starimg key saved yet/);
    assert.equal(created.length, 0);
  });

  it("refuses when the quota is used up", async () => {
    const { deps, created } = makeDeps({
      getQuotaState: async () => ({ eligible: true, reason: null, purchases: 1, quota: 10, used: 10, remaining: 0 }),
    });
    const res = await createGiftInviteWithDeps(deps, user, { recipientName: "Glen" });
    assert.equal(res.isError, true);
    assert.match(textOf(res), /quota is used up/);
    assert.equal(created.length, 0);
  });

  it("operator bypasses eligibility + quota entirely (quota state never read)", async () => {
    let quotaReads = 0;
    const { deps, created } = makeDeps({
      isOperator: () => true,
      getQuotaState: async () => {
        quotaReads += 1;
        return { eligible: false, reason: "nope", purchases: 0, quota: 0, used: 0, remaining: 0 };
      },
    });
    const res = await createGiftInviteWithDeps(deps, user, { recipientName: "Glen" });
    assert.notEqual(res.isError, true);
    assert.equal(created.length, 1);
    assert.equal(quotaReads, 0);
    assert.match(textOf(res), /operator account/);
  });
});

describe("create_gift_invite — created invite shape", () => {
  it("creates a marker-only member invite expiring exactly 24h out and returns code + URL + space + destination + expiry", async () => {
    const { deps, created } = makeDeps();
    const res = await createGiftInviteWithDeps(deps, user, {
      recipientName: "Glen",
      spaceSlug: "super-muse-studios",
      destinationPath: "/",
    });
    assert.notEqual(res.isError, true);
    assert.equal(created.length, 1);
    const row = created[0];
    assert.equal(row.tier, "member");
    assert.equal(row.tokenCap, 0);
    assert.equal(row.keyName, "");
    assert.equal(row.accountLabel, "member-invite");
    assert.equal(row.spaceSlug, "super-muse-studios");
    assert.equal(row.destinationPath, "/");
    assert.equal(row.expiresAt.toISOString(), "2026-12-04T06:00:00.000Z");
    const out = textOf(res);
    assert.match(out, /https:\/\/www\.plunderandriffle\.com\/gift\/gift_testcode123/);
    assert.match(out, /Code: gift_testcode123/);
    assert.match(out, /Expires: 2026-12-04T06:00:00\.000Z/);
    assert.match(out, /Super Muse Studios \(super-muse-studios\)/);
  });

  it("defaults the Space to thank-you-engine when none is picked", async () => {
    const { deps, created } = makeDeps();
    await createGiftInviteWithDeps(deps, user, { recipientName: "Glen" });
    assert.equal(created[0].spaceSlug, "thank-you-engine");
  });
});

describe("list_my_gift_invites", () => {
  it("lists only the caller's invites with quota state and invite-ready Spaces", async () => {
    let listedFor: string | null = null;
    const row = {
      id: "inv-1",
      code: "gift_abc",
      recipientName: "Glen",
      recipientEmail: null,
      tier: "member",
      tokenCap: 0,
      keyName: "",
      accountLabel: "member-invite",
      status: "draft",
      notes: null,
      spaceSlug: "super-muse-studios",
      destinationPath: "/",
      acceptedAt: null,
      expiresAt: new Date("2026-12-04T06:00:00.000Z"),
      createdById: "member-1",
      createdAt: new Date("2026-12-03T06:00:00.000Z"),
      updatedAt: new Date("2026-12-03T06:00:00.000Z"),
    } as GiftInviteRow;
    const { deps } = makeDeps({
      listInvites: async (userId) => {
        listedFor = userId;
        return [row];
      },
    });
    const res = await listGiftInvitesWithDeps(deps, user);
    assert.equal(listedFor, "member-1");
    const out = textOf(res);
    assert.match(out, /gift_abc · for Glen · draft/);
    assert.match(out, /https:\/\/www\.plunderandriffle\.com\/gift\/gift_abc/);
    assert.match(out, /3 used of 20/);
    assert.match(out, /thank-you-engine/);
  });
});

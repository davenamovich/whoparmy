import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GIFT_TIERS,
  giftAcceptRedirect,
  giftInviteNote,
  giftInviteUrl,
  isGiftInviteShowable,
  planGiftInviteAccept,
  serializeGiftInvite,
  spaceDisplayName,
  spaceOutcome,
  validateGiftInviteInput,
  validateGiftInviteStatus,
  type GiftInviteRow,
} from "./gift-invite-core.ts";

const base = {
  recipientName: "Sam Rivera",
  recipientEmail: "Sam@Example.com",
  tier: "10m",
  keyName: "gift-sam-10m",
  accountLabel: "Muse-email Starimg account",
};

describe("validateGiftInviteInput", () => {
  it("accepts a complete invite and derives the cap from the tier", () => {
    const r = validateGiftInviteInput(base);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.tokenCap, 10_000_000);
    assert.equal(r.value.recipientEmail, "sam@example.com");
    assert.equal(r.value.notes, null);
  });

  it("maps the 1m tier to 1,000,000 and allows a missing email", () => {
    const r = validateGiftInviteInput({ ...base, tier: "1m", recipientEmail: undefined });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.tokenCap, GIFT_TIERS["1m"]);
    assert.equal(r.value.recipientEmail, null);
  });

  it("rejects a missing name, bad tier, and missing key reference", () => {
    assert.equal(validateGiftInviteInput({ ...base, recipientName: " " }).ok, false);
    assert.equal(validateGiftInviteInput({ ...base, tier: "5m" }).ok, false);
    assert.equal(validateGiftInviteInput({ ...base, keyName: "" }).ok, false);
    assert.equal(validateGiftInviteInput({ ...base, accountLabel: "" }).ok, false);
  });

  it("rejects an invalid email", () => {
    assert.equal(validateGiftInviteInput({ ...base, recipientEmail: "not-an-email" }).ok, false);
  });

  it("accepts an optional space slug and defaults it to null", () => {
    const withSpace = validateGiftInviteInput({ ...base, spaceSlug: "super-muse-studios" });
    assert.equal(withSpace.ok, true);
    if (withSpace.ok) assert.equal(withSpace.value.spaceSlug, "super-muse-studios");
    const without = validateGiftInviteInput(base);
    assert.equal(without.ok, true);
    if (without.ok) assert.equal(without.value.spaceSlug, null);
    const blank = validateGiftInviteInput({ ...base, spaceSlug: "  " });
    assert.equal(blank.ok, true);
    if (blank.ok) assert.equal(blank.value.spaceSlug, null);
  });

  it("rejects a malformed space slug", () => {
    for (const bad of ["Super Muse", "super_muse", "-leading", "trailing-", "a".repeat(61), "slug/with/slash"]) {
      assert.equal(validateGiftInviteInput({ ...base, spaceSlug: bad }).ok, false, bad);
    }
  });

  it("REJECTS any payload carrying a raw key value field — references only, by design", () => {
    for (const field of ["apiKey", "keyValue", "secret", "rawKey"]) {
      const r = validateGiftInviteInput({ ...base, [field]: "FAKE-KEY-VALUE-FOR-TEST" });
      assert.equal(r.ok, false, `expected rejection for ${field}`);
      if (!r.ok) assert.match(r.error, /never a raw key value/);
    }
  });
});

describe("validateGiftInviteStatus", () => {
  it("accepts the manual lifecycle states", () => {
    for (const s of ["draft", "ready", "accepted", "handed_over", "exhausted", "revoked"]) {
      assert.equal(validateGiftInviteStatus({ status: s }).ok, true, s);
    }
  });
  it("rejects unknown states", () => {
    assert.equal(validateGiftInviteStatus({ status: "sent" }).ok, false);
    assert.equal(validateGiftInviteStatus({}).ok, false);
  });
});

const row: GiftInviteRow = {
  id: "inv_1",
  code: "gift_testcode123",
  recipientName: "Sam Rivera",
  recipientEmail: "sam@example.com",
  tier: "1m",
  tokenCap: 1_000_000,
  keyName: "gift-sam-1m",
  accountLabel: "Muse-email Starimg account",
  status: "draft",
  notes: null,
  spaceSlug: null,
  acceptedAt: null,
  createdById: "op_1",
  createdAt: new Date("2026-11-27T07:00:00Z"),
  updatedAt: new Date("2026-11-27T07:00:00Z"),
};

describe("serializeGiftInvite", () => {
  it("exposes the key REFERENCE (name + account + cap) and nothing else key-like", () => {
    const out = serializeGiftInvite(row) as unknown as Record<string, unknown>;
    assert.equal(out.keyName, "gift-sam-1m");
    assert.equal(out.accountLabel, "Muse-email Starimg account");
    assert.equal(out.tokenCap, 1_000_000);
    for (const k of Object.keys(out)) {
      assert.doesNotMatch(k, /apiKey|keyValue|secret|rawKey/i, `serialized invite must not carry ${k}`);
    }
  });

  it("carries the included free Space slug (and tolerates rows without one)", () => {
    assert.equal(serializeGiftInvite({ ...row, spaceSlug: "super-muse-studios" }).spaceSlug, "super-muse-studios");
    assert.equal(serializeGiftInvite(row).spaceSlug, null);
  });

  it("carries acceptedAt as an ISO string (null until accepted)", () => {
    assert.equal(serializeGiftInvite(row).acceptedAt, null);
    const when = new Date("2026-12-02T20:00:00Z");
    assert.equal(serializeGiftInvite({ ...row, acceptedAt: when }).acceptedAt, "2026-12-02T20:00:00.000Z");
  });
});

describe("giftInviteNote", () => {
  it("is exactly three lines without a Muse code: gift, start-here link, 48-hour instruction", () => {
    const note = giftInviteNote(row);
    const lines = note.split("\n");
    assert.equal(lines.length, 3);
    assert.equal(
      lines[0],
      "Plunder & Riffle gift invite — 1,000,000 Starimg tokens for builds in your Muse — your Muse uses them sparingly.",
    );
    assert.equal(lines[1], "Start here: https://www.plunderandriffle.com/gift/gift_testcode123");
    assert.match(lines[2], /registers your tokens as accepted/);
    assert.match(lines[2], /My Muse code comes with this invite/);
    assert.match(lines[2], /same day you sign up/);
    assert.match(lines[2], /first 48 hours/);
  });

  it("puts the operator's Muse code in the note, alone on its own line, when one is passed", () => {
    const lines = giftInviteNote(row, "TESTCODE1").split("\n");
    assert.equal(lines.length, 4);
    assert.equal(
      lines[2],
      "My Muse code — enter it in the Muse app → Settings → Redeem token the same day you sign up; the window is only 48 hours:",
    );
    assert.equal(lines[3], "TESTCODE1");
    // The code line replaces the comes-with-this-invite line, and no
    // other line changes.
    assert.deepEqual(lines.slice(0, 2), giftInviteNote(row).split("\n").slice(0, 2));
  });

  it("never claims a Space is ready or already granted — access is confirmed at connect", () => {
    const note = giftInviteNote({ ...row, spaceSlug: "super-muse-studios" });
    assert.doesNotMatch(note, /is ready/);
    assert.doesNotMatch(note, /find it in your Spaces/);
    assert.match(note, /Your Muse will confirm your access when you connect/);
  });

  it("carries no key material and no store URLs (those live on the gift page now)", () => {
    const note = giftInviteNote(row);
    assert.doesNotMatch(note, /gift-sam-1m/);
    assert.doesNotMatch(note, /apps\.apple\.com/);
    assert.doesNotMatch(note, /play\.google\.com/);
  });

  it("leads line 1 with the Space + its outcome when the invite carries one — tokens are sparing fuel, not the headline", () => {
    assert.doesNotMatch(giftInviteNote(row), /Your free/);
    const withSpace = giftInviteNote({ ...row, spaceSlug: "super-muse-studios" });
    assert.equal(
      withSpace.split("\n")[0],
      "Your free Super Muse Studios invite — get your first personalized commercial, made for your business, with your own Muse. Your Muse will confirm your access when you connect. 1,000,000 Starimg tokens are included to run this Space — your Muse uses them only for this Space, sparingly, so they go a long way.",
    );
    // Lines after line 1 are unchanged by the Space.
    assert.deepEqual(withSpace.split("\n").slice(1), giftInviteNote(row).split("\n").slice(1));
  });

  it("uses the generic Space-first shape for any other slug", () => {
    const note = giftInviteNote({ ...row, spaceSlug: "seo-audit-stage" });
    assert.equal(
      note.split("\n")[0],
      "Your free Seo Audit Stage invite — your Muse will confirm your access when you connect. 1,000,000 Starimg tokens are included to run this Space — your Muse uses them only for this Space, sparingly, so they go a long way.",
    );
  });

  it("formats the cap with en-US separators", () => {
    assert.match(giftInviteNote({ ...row, tokenCap: 10_000_000 }), /10,000,000 Starimg tokens/);
  });
});

describe("spaceDisplayName + giftInviteUrl", () => {
  it("title-cases a slug", () => {
    assert.equal(spaceDisplayName("super-muse-studios"), "Super Muse Studios");
    assert.equal(spaceDisplayName("seo-audit-stage"), "Seo Audit Stage");
  });

  it("builds the canonical gift URL from the code", () => {
    assert.equal(giftInviteUrl("gift_abc123"), "https://www.plunderandriffle.com/gift/gift_abc123");
  });

  it("knows the Studios outcome and no other (yet)", () => {
    assert.equal(spaceOutcome("super-muse-studios"), "your first personalized commercial, made for your business");
    assert.equal(spaceOutcome("seo-audit-stage"), null);
  });
});

describe("planGiftInviteAccept", () => {
  it("moves draft and ready to accepted and stamps acceptedAt", () => {
    for (const s of ["draft", "ready"]) {
      const plan = planGiftInviteAccept(s, null);
      assert.equal(plan.ok, true, s);
      if (plan.ok) {
        assert.equal(plan.nextStatus, "accepted");
        assert.equal(plan.stampAcceptedAt, true);
      }
    }
  });

  it("is idempotent for an already-accepted invite — the first acceptedAt stands", () => {
    const first = new Date("2026-12-02T20:00:00Z");
    const plan = planGiftInviteAccept("accepted", first);
    assert.equal(plan.ok, true);
    if (plan.ok) {
      assert.equal(plan.nextStatus, null);
      assert.equal(plan.stampAcceptedAt, false);
    }
  });

  it("lets a handed-over invite accept without regressing its status", () => {
    const plan = planGiftInviteAccept("handed_over", null);
    assert.equal(plan.ok, true);
    if (plan.ok) {
      assert.equal(plan.nextStatus, null);
      assert.equal(plan.stampAcceptedAt, true);
    }
    const stamped = planGiftInviteAccept("handed_over", new Date());
    assert.equal(stamped.ok, true);
    if (stamped.ok) assert.equal(stamped.stampAcceptedAt, false);
  });

  it("refuses revoked, exhausted, and unknown statuses", () => {
    for (const s of ["revoked", "exhausted", "sent", ""]) {
      const plan = planGiftInviteAccept(s, null);
      assert.equal(plan.ok, false, s);
      if (!plan.ok) assert.match(plan.error, /isn't active/);
    }
  });
});

describe("giftAcceptRedirect", () => {
  it("sends the recipient to their Muse via /build — never the web quiz (Dave, 2026-12-02 15:56 ET)", () => {
    const target = giftAcceptRedirect("gift_abc123");
    assert.equal(target, "/build?gift=gift_abc123");
    assert.ok(!target.includes("build-quiz"), "gift lane never routes into the web quiz");
  });

  it("encodes the code", () => {
    assert.equal(giftAcceptRedirect("a b/c"), "/build?gift=a%20b%2Fc");
  });
});

describe("isGiftInviteShowable", () => {
  it("shows live invites and dead-ends the rest", () => {
    for (const s of ["draft", "ready", "accepted", "handed_over"]) assert.equal(isGiftInviteShowable(s), true, s);
    for (const s of ["revoked", "exhausted", "bogus"]) assert.equal(isGiftInviteShowable(s), false, s);
  });
});

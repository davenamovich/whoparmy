import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  GIFT_GATE_HINT,
  GIFT_SPACE_STACKS,
  GIFT_TIERS,
  giftAcceptRedirect,
  giftDoorsUnlocked,
  giftSpaceStack,
  giftInviteNote,
  giftInviteUrl,
  inviteExpiresAt,
  inviteQuota,
  isGiftInviteExpired,
  INVITE_READY_SPACES,
  isInviteReadySpace,
  isOperatorOnlyInviteSpace,
  MEMBER_INVITE_READY_SPACES,
  OPERATOR_ONLY_INVITE_SPACES,
  isOfferableSpaceSlug,
  resolveGiftSpace,
  isGiftInviteShowable,
  MEMBER_INVITE_ACCOUNT_LABEL,
  planGiftInviteAccept,
  quotaRemaining,
  serializeGiftInvite,
  spaceDisplayName,
  spaceOutcome,
  TEMP_PAGE_TTL_MS,
  validateDestinationPath,
  validatePersonalVideoUrl,
  validateGiftInviteInput,
  validateGiftInviteStatus,
  validateMemberGiftInviteInput,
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
  it("sends the recipient TO MUSE — the Muse door, never a web flow (Dave, 2026-12-03 00:51 ET)", () => {
    const target = giftAcceptRedirect("gift_abc123");
    assert.equal(target, "https://muse.ai");
    assert.ok(!target.includes("build-quiz"), "gift lane never routes into the web quiz");
    assert.ok(!target.includes("/build"), "accept no longer lands on a web onboarding page");
  });
});

describe("isGiftInviteShowable", () => {
  it("shows live invites and dead-ends the rest", () => {
    for (const s of ["draft", "ready", "accepted", "handed_over"]) assert.equal(isGiftInviteShowable(s), true, s);
    for (const s of ["revoked", "exhausted", "bogus"]) assert.equal(isGiftInviteShowable(s), false, s);
  });
});

describe("temp-page expiry (Dave, 2026-12-03)", () => {
  const created = new Date("2026-12-03T05:00:00Z");
  const expires = inviteExpiresAt(created);

  it("expires exactly 24h after creation", () => {
    assert.equal(TEMP_PAGE_TTL_MS, 24 * 60 * 60 * 1000);
    assert.equal(expires.getTime() - created.getTime(), TEMP_PAGE_TTL_MS);
  });

  it("is showable before expiry and dead-ended at/after it", () => {
    const before = new Date(expires.getTime() - 1);
    assert.equal(isGiftInviteExpired(expires, before), false);
    assert.equal(isGiftInviteShowable("ready", expires, before), true);
    assert.equal(isGiftInviteExpired(expires, expires), true);
    assert.equal(isGiftInviteShowable("ready", expires, expires), false);
    assert.equal(isGiftInviteShowable("accepted", expires, new Date(expires.getTime() + 1000)), false);
  });

  it("treats a legacy null expiresAt as non-expiring", () => {
    const farFuture = new Date("2030-01-01T00:00:00Z");
    assert.equal(isGiftInviteExpired(null, farFuture), false);
    assert.equal(isGiftInviteExpired(undefined, farFuture), false);
    assert.equal(isGiftInviteShowable("ready", null, farFuture), true);
  });

  it("refuses accept for an expired invite with the honest dead-end", () => {
    const plan = planGiftInviteAccept("ready", null, expires, new Date(expires.getTime() + 1));
    assert.equal(plan.ok, false);
    if (!plan.ok) assert.match(plan.error, /isn't active/);
    const okPlan = planGiftInviteAccept("ready", null, expires, new Date(expires.getTime() - 1));
    assert.equal(okPlan.ok, true);
    const legacy = planGiftInviteAccept("ready", null, null, new Date("2030-01-01T00:00:00Z"));
    assert.equal(legacy.ok, true);
  });

  it("serializes expiresAt as an ISO string (null for legacy rows)", () => {
    assert.equal(serializeGiftInvite(row).expiresAt, null);
    assert.equal(serializeGiftInvite({ ...row, expiresAt: expires }).expiresAt, expires.toISOString());
  });

  it("adds an expiry line to the note when the invite carries one", () => {
    const note = giftInviteNote({ ...row, expiresAt: expires });
    assert.match(note, /This invite page expires/);
    assert.match(note, /24 hours after it was created/);
    // Without an expiry (legacy), the note is unchanged.
    assert.doesNotMatch(giftInviteNote(row), /This invite page expires/);
  });
});

describe("member invites — no credits, no keys (Dave, 2026-12-03 00:06 ET correction)", () => {
  it("validateMemberGiftInviteInput accepts a plain invite and defaults the Space to Thank You Engine (Dave, 2026-12-03 00:39 ET)", () => {
    const r = validateMemberGiftInviteInput({ recipientName: "Sam Rivera" });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.spaceSlug, "thank-you-engine");
    assert.equal(r.value.recipientEmail, null);
  });

  it("validateMemberGiftInviteInput REJECTS any tier / cap / key assignment attempt", () => {
    for (const field of ["tier", "tokenCap", "keyName", "accountLabel", "apiKey", "secret"]) {
      const r = validateMemberGiftInviteInput({ recipientName: "Sam", [field]: "x" });
      assert.equal(r.ok, false, field);
      if (!r.ok) assert.match(r.error, /no API credits/);
    }
  });

  it("a 0-cap member invite note claims NO Starimg tokens anywhere", () => {
    const member = { ...row, tier: "member", tokenCap: 0, keyName: "", accountLabel: MEMBER_INVITE_ACCOUNT_LABEL, spaceSlug: "super-muse-studios" };
    const note = giftInviteNote(member, "TESTCODE1");
    assert.doesNotMatch(note, /Starimg tokens are included/);
    assert.doesNotMatch(note, /Starimg tokens for builds/);
    assert.doesNotMatch(note, /0 Starimg tokens/);
    assert.match(note, /Your free Super Muse Studios invite/);
    // The operator path still claims its tokens — unchanged.
    assert.match(giftInviteNote(row), /Starimg tokens/);
  });

  it("a 0-cap invite with no Space also claims no tokens", () => {
    const note = giftInviteNote({ ...row, tokenCap: 0, spaceSlug: null });
    assert.doesNotMatch(note, /Starimg tokens/);
  });
});

describe("the one canonical template — Space slot (Dave, 2026-12-03 00:23 ET)", () => {
  it("resolves the selected Space's name + pitch from the real catalog, never stored copy", () => {
    const v = resolveGiftSpace("seo-audit-stage");
    assert.equal(v.slug, "seo-audit-stage");
    assert.equal(v.name, "SEO Audit Stage"); // catalog casing, not title-case "Seo Audit Stage"
    assert.match(v.pitch ?? "", /SEO audit/);
    assert.equal(v.catalogued, true);
    const studios = resolveGiftSpace("super-muse-studios");
    assert.equal(studios.name, "Super Muse Studios");
    assert.equal(studios.outcome, "your first personalized commercial, made for your business");
  });

  it("defaults an unpicked Space to Thank You Engine (Dave, 2026-12-03 00:39 ET)", () => {
    for (const empty of [null, undefined, "", "  "]) {
      const v = resolveGiftSpace(empty);
      assert.equal(v.slug, "thank-you-engine");
      assert.equal(v.name, "Thank You Engine (Send)");
      assert.equal(v.catalogued, true);
    }
  });

  it("falls back gracefully for an uncatalogued slug (admin-recorded invites never break)", () => {
    const v = resolveGiftSpace("some-custom-space");
    assert.equal(v.catalogued, false);
    assert.equal(v.name, "Some Custom Space");
    assert.equal(v.pitch, null);
    assert.equal(v.inviteVideoUrl, null);
  });

  it("invite-ready v2 gate: TYE's catalog record carries the approved invite film; Studios carries none yet", () => {
    assert.equal(resolveGiftSpace("thank-you-engine").inviteVideoUrl, "/gift/thank-you-engine-invite.mp4");
    assert.equal(resolveGiftSpace("super-muse-studios").inviteVideoUrl, null);
  });

  it("webinar gate (Dave, 2026-12-03 17:21 ET): TYE's record carries the Gratitude Webinar; Studios carries none, so its page renders no webinar row and no Learn more button", () => {
    assert.equal(resolveGiftSpace("thank-you-engine").webinarUrl, "/gift/gratitude-webinar.mp4");
    assert.equal(resolveGiftSpace("super-muse-studios").webinarUrl, null);
    assert.equal(resolveGiftSpace("some-custom-space").webinarUrl, null);
  });

  it("offerable = the kit catalog slugs (paid Spaces + free shelf)", () => {
    for (const s of ["super-muse-studios", "seo-audit-stage", "google-review-engine", "live-chat-pack", "find-leads", "super-muse", "mission-control-2", "thank-you-engine"]) {
      assert.equal(isOfferableSpaceSlug(s), true, s);
    }
    for (const s of ["not-a-space", "super-muse-studios-2", ""]) assert.equal(isOfferableSpaceSlug(s), false, s);
  });

  it("the MEMBER path rejects a well-formed but non-offerable slug; the ADMIN path still accepts it", () => {
    const member = validateMemberGiftInviteInput({ recipientName: "Sam", spaceSlug: "not-a-space" });
    assert.equal(member.ok, false);
    if (!member.ok) assert.match(member.error, /not open for invites yet/);
    const admin = validateGiftInviteInput({ ...base, spaceSlug: "not-a-space" });
    assert.equal(admin.ok, true);
  });

  it("the MEMBER picker is the INVITE-READY allowlist only (Dave, 2026-12-03 00:31 ET, keyless re-audit 00:39 ET) — catalog Spaces that are not invite-ready are rejected too", () => {
    assert.deepEqual([...INVITE_READY_SPACES], ["thank-you-engine", "super-muse-studios", "realtor-muse-factory"]);
    assert.equal(isInviteReadySpace("thank-you-engine"), true);
    assert.equal(isInviteReadySpace("super-muse-studios"), true);
    // Invite-ready since 2026-12-04 — but operator-only, see the tier test below.
    assert.equal(isInviteReadySpace("realtor-muse-factory"), true);
    // Catalog-real but NOT invite-ready (find-leads requires a key by
    // catalog; the paid Spaces run on the recipient's saved keys):
    // rejected for members, fine for admin.
    for (const slug of ["seo-audit-stage", "find-leads", "super-muse", "mission-control-2", "google-review-engine", "live-chat-pack"]) {
      assert.equal(isOfferableSpaceSlug(slug), true, slug);
      assert.equal(isInviteReadySpace(slug), false, slug);
      const r = validateMemberGiftInviteInput({ recipientName: "Sam", spaceSlug: slug });
      assert.equal(r.ok, false, slug);
      if (!r.ok) assert.match(r.error, /not open for invites yet/);
    }
    const ok = validateMemberGiftInviteInput({ recipientName: "Sam", spaceSlug: "super-muse-studios" });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.value.spaceSlug, "super-muse-studios");
  });
});

describe("operator-only invite tier — realtor-muse-factory (Dave, 2026-12-04)", () => {
  it("the Factory is in the ready set AND in the operator-only set — and in no other slug's tier", () => {
    assert.deepEqual([...OPERATOR_ONLY_INVITE_SPACES], ["realtor-muse-factory"]);
    assert.equal(isOperatorOnlyInviteSpace("realtor-muse-factory"), true);
    assert.equal(isOperatorOnlyInviteSpace("thank-you-engine"), false);
    assert.equal(isOperatorOnlyInviteSpace("super-muse-studios"), false);
    assert.equal(isOperatorOnlyInviteSpace("find-leads"), false);
  });

  it("the member-facing ready list NEVER contains the Factory (picker serialization source)", () => {
    assert.deepEqual([...MEMBER_INVITE_READY_SPACES], ["thank-you-engine", "super-muse-studios"]);
    assert.equal(MEMBER_INVITE_READY_SPACES.includes("realtor-muse-factory" as never), false);
  });

  it("ADMIN creation including realtor-muse-factory validates and carries the slug", () => {
    const admin = validateGiftInviteInput({ ...base, spaceSlug: "realtor-muse-factory" });
    assert.equal(admin.ok, true);
    if (admin.ok) assert.equal(admin.value.spaceSlug, "realtor-muse-factory");
  });

  it("MEMBER creation including realtor-muse-factory is refused with the operator-only reason — never the generic not-ready error", () => {
    const member = validateMemberGiftInviteInput({ recipientName: "Sam", spaceSlug: "realtor-muse-factory" });
    assert.equal(member.ok, false);
    if (!member.ok) {
      assert.match(member.error, /only be gifted by an operator invite/);
      assert.match(member.error, /\$999/);
      assert.doesNotMatch(member.error, /not open for invites yet/);
    }
  });

  it("member invites for the existing ready slugs still work, and the default stays Thank You Engine", () => {
    for (const slug of ["thank-you-engine", "super-muse-studios"]) {
      const r = validateMemberGiftInviteInput({ recipientName: "Sam", spaceSlug: slug });
      assert.equal(r.ok, true, slug);
      if (r.ok) assert.equal(r.value.spaceSlug, slug);
    }
    const dflt = validateMemberGiftInviteInput({ recipientName: "Sam" });
    assert.equal(dflt.ok, true);
    if (dflt.ok) assert.equal(dflt.value.spaceSlug, "thank-you-engine");
  });

  it("the Factory's gift-page view resolves honestly: display name from the slug, uncatalogued (no invented pitch/outcome/film)", () => {
    const view = resolveGiftSpace("realtor-muse-factory");
    assert.equal(view.slug, "realtor-muse-factory");
    assert.equal(view.name, "Realtor Muse Factory");
    assert.equal(view.catalogued, false);
    assert.equal(view.pitch, null);
    assert.equal(view.outcome, null);
    assert.equal(view.inviteVideoUrl, null);
  });
});

describe("destination — any P&R page (Dave, 2026-12-03 00:35)", () => {
  it("accepts site-relative paths and full plunderandriffle.com URLs (normalized to path)", () => {
    assert.deepEqual(validateDestinationPath("/kits"), { ok: true, value: "/kits" });
    assert.deepEqual(validateDestinationPath("/kits/super-muse-studios/"), { ok: true, value: "/kits/super-muse-studios/" });
    assert.deepEqual(validateDestinationPath("https://www.plunderandriffle.com/build?x=1"), { ok: true, value: "/build?x=1" });
    assert.deepEqual(validateDestinationPath("https://plunderandriffle.com/webinar"), { ok: true, value: "/webinar" });
  });

  it("treats empty as null (no destination — default flow)", () => {
    assert.deepEqual(validateDestinationPath(""), { ok: true, value: null });
    assert.deepEqual(validateDestinationPath("  "), { ok: true, value: null });
    assert.deepEqual(validateDestinationPath(undefined), { ok: true, value: null });
  });

  it("rejects external hosts, http, protocol-relative, and junk", () => {
    for (const bad of ["https://evil.example.com/kits", "https://www.plunderandriffle.com.evil.com/", "http://www.plunderandriffle.com/kits", "//evil.com/x", "javascript:alert(1)", "kits", "https://sub.plunderandriffle.com/kits"]) {
      assert.equal(validateDestinationPath(bad).ok, false, bad);
    }
  });

  it("both validators carry a valid destination and reject an external one", () => {
    const admin = validateGiftInviteInput({ ...base, destinationPath: "/webinar" });
    assert.equal(admin.ok, true);
    if (admin.ok) assert.equal(admin.value.destinationPath, "/webinar");
    assert.equal(validateGiftInviteInput({ ...base, destinationPath: "https://evil.com/" }).ok, false);
    const member = validateMemberGiftInviteInput({ recipientName: "Sam", destinationPath: "https://www.plunderandriffle.com/kits" });
    assert.equal(member.ok, true);
    if (member.ok) assert.equal(member.value.destinationPath, "/kits");
    assert.equal(validateMemberGiftInviteInput({ recipientName: "Sam", destinationPath: "//evil.com" }).ok, false);
    const none = validateMemberGiftInviteInput({ recipientName: "Sam" });
    assert.equal(none.ok, true);
    if (none.ok) assert.equal(none.value.destinationPath, null);
  });

  it("serializes destinationPath (null when unset)", () => {
    assert.equal(serializeGiftInvite(row).destinationPath, null);
    assert.equal(serializeGiftInvite({ ...row, destinationPath: "/kits" }).destinationPath, "/kits");
  });

  it("the post-accept redirect uses the destination when present, gift code riding along — and re-validates it", () => {
    assert.equal(giftAcceptRedirect("gift_abc123", "/kits"), "/kits?gift=gift_abc123");
    assert.equal(giftAcceptRedirect("gift_abc123", "/build?x=1"), "/build?x=1&gift=gift_abc123");
    assert.equal(giftAcceptRedirect("gift_abc123", null), "https://muse.ai");
    // A tampered row can never become an open redirect.
    assert.equal(giftAcceptRedirect("gift_abc123", "https://evil.com/"), "https://muse.ai");
    assert.equal(giftAcceptRedirect("gift_abc123", "//evil.com"), "https://muse.ai");
  });
});

describe("invite quota math (10 per purchase)", () => {
  it("computes quota and remaining, clamped at zero", () => {
    assert.equal(inviteQuota(0), 0);
    assert.equal(inviteQuota(1), 10);
    assert.equal(inviteQuota(3), 30);
    assert.equal(inviteQuota(-2), 0);
    assert.equal(quotaRemaining(1, 0), 10);
    assert.equal(quotaRemaining(1, 10), 0);
    assert.equal(quotaRemaining(1, 25), 0);
    assert.equal(quotaRemaining(2, 7), 13);
    assert.equal(quotaRemaining(0, 0), 0);
  });
});

describe("validatePersonalVideoUrl", () => {
  it("accepts an MP4 on www.plunderandriffle.com and on the apex host", () => {
    assert.deepEqual(validatePersonalVideoUrl("https://www.plunderandriffle.com/gift/personal-tye-pat-luck.mp4"), {
      ok: true,
      value: "https://www.plunderandriffle.com/gift/personal-tye-pat-luck.mp4",
    });
    assert.equal(validatePersonalVideoUrl("https://plunderandriffle.com/gift/film.mp4").ok, true);
  });

  it("accepts an MP4 on a here.now temp page (extension case-insensitive)", () => {
    assert.equal(validatePersonalVideoUrl("https://whimsy-lantern-p5x5.here.now/film.mp4").ok, true);
    assert.equal(validatePersonalVideoUrl("https://whimsy-lantern-p5x5.here.now/FILM.MP4").ok, true);
  });

  it("rejects http, foreign hosts, non-MP4 paths, and garbage", () => {
    for (const bad of [
      "http://www.plunderandriffle.com/gift/film.mp4",
      "https://evil.example.com/film.mp4",
      "https://www.plunderandriffle.com.evil.com/film.mp4",
      "https://sub.plunderandriffle.com/film.mp4",
      "https://here.now.evil.com/film.mp4",
      "https://www.plunderandriffle.com/gift/film.mov",
      "https://whimsy-lantern-p5x5.here.now/",
      "not a url",
      "",
      "   ",
      42,
      null,
      undefined,
    ]) {
      assert.equal(validatePersonalVideoUrl(bad).ok, false, String(bad));
    }
  });

  it("serializes personalVideoUrl (null when unset)", () => {
    assert.equal(serializeGiftInvite(row).personalVideoUrl, null);
    assert.equal(
      serializeGiftInvite({ ...row, personalVideoUrl: "https://www.plunderandriffle.com/gift/personal-tye-pat-luck.mp4" })
        .personalVideoUrl,
      "https://www.plunderandriffle.com/gift/personal-tye-pat-luck.mp4",
    );
  });
});

describe("giftDoorsUnlocked — the prompt gate (2026-12-05)", () => {
  it("starts locked: neither copied nor acknowledged", () => {
    assert.equal(giftDoorsUnlocked({ promptCopied: false, acknowledged: false }), false);
  });
  it("unlocks when the prompt is copied", () => {
    assert.equal(giftDoorsUnlocked({ promptCopied: true, acknowledged: false }), true);
  });
  it("unlocks on the explicit acknowledgement instead", () => {
    assert.equal(giftDoorsUnlocked({ promptCopied: false, acknowledged: true }), true);
  });
  it("stays unlocked once either has happened", () => {
    assert.equal(giftDoorsUnlocked({ promptCopied: true, acknowledged: true }), true);
  });
  it("carries a hint that names the prompt step", () => {
    assert.match(GIFT_GATE_HINT, /copy your prompt/i);
  });
});

describe("GIFT_SPACE_STACKS — stacks for invites without a public kit git (2026-12-05)", () => {
  const factory = GIFT_SPACE_STACKS["realtor-muse-factory"];
  it("carries the Realtor Muse Factory install path: operator grant, list_my_spaces confirmation, Spaces gateway", () => {
    assert.ok(factory, "factory stack exists");
    assert.equal(factory.spaceName, "Realtor Muse Factory");
    assert.match(factory.install, /grant_space_access/);
    assert.match(factory.install, /list_my_spaces/);
    assert.match(factory.install, /Spaces gateway/);
    assert.match(factory.pageLine, /operator grant/);
  });
  it("names the Factory lanes from its own public page", () => {
    const all = factory.lanes.join("\n");
    for (const lane of ["Listing research", "Leads Activation", "Call Back", "Closing Experience", "Homeowner Quotes", "Grow My Referrals"]) {
      assert.ok(all.includes(lane), `lane named: ${lane}`);
    }
    assert.ok(factory.lanes.length >= 5, "at least five lanes");
  });
  it("never invents a kit git for the Factory (its kit is private/local-only)", () => {
    const serialized = JSON.stringify(factory);
    assert.ok(!serialized.includes("github.com"), "no git URL anywhere in the stack entry");
    assert.ok(!serialized.includes("realtor-muse-factory-kit"), "no kit repo name");
  });
  it("resolves by slug, and only for registered slugs", () => {
    assert.equal(giftSpaceStack("realtor-muse-factory")?.slug, "realtor-muse-factory");
    assert.equal(giftSpaceStack(" realtor-muse-factory ")?.slug, "realtor-muse-factory");
    // thank-you-engine has a public kit git (SPACE_KITS) — no stack entry.
    assert.equal(giftSpaceStack("thank-you-engine"), null);
    assert.equal(giftSpaceStack("no-such-space"), null);
    assert.equal(giftSpaceStack(null), null);
    assert.equal(giftSpaceStack(undefined), null);
    assert.equal(giftSpaceStack(""), null);
  });
});

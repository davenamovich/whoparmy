import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  validateRenderInput,
  publicCreationView,
  sniffImageMime,
  SPACE_STYLE_BY_SITE_STYLE,
  emailDeliveryClaimable,
  emailSendOutcomeUnknown,
  creationDownloadUrl,
  EMAIL_CLAIM_LEASE_MS,
  MAX_EMAIL_ATTEMPTS,
} from "./closing-frame-creation.ts";

const zillow = "https://www.zillow.com/homedetails/876-Old-Course-Ln-Cincinnati-OH-45245/71405530_zpid/";

describe("validateRenderInput", () => {
  it("accepts a Zillow link for each of the four styles, email optional", () => {
    for (const style of ["loose", "ink", "fine", "oil"] as const) {
      const r = validateRenderInput({ listing: zillow, style });
      assert.equal(r.ok, true);
      if (r.ok) {
        assert.equal(r.value.listingUrl, zillow);
        assert.equal(r.value.address, null);
        assert.equal(r.value.style, style);
        assert.equal(r.value.email, null);
      }
    }
  });

  it("prepends https:// to a schemeless listing link", () => {
    const r = validateRenderInput({ listing: "www.zillow.com/homedetails/123", style: "ink" });
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.listingUrl, "https://www.zillow.com/homedetails/123");
  });

  it("takes a plain street address as an address, not a URL", () => {
    const r = validateRenderInput({ listing: "123 Maple Street, Cincinnati, OH", style: "oil" });
    assert.equal(r.ok, true);
    if (r.ok) {
      assert.equal(r.value.address, "123 Maple Street, Cincinnati, OH");
      assert.equal(r.value.listingUrl, null);
    }
  });

  it("lowercases a valid email and rejects a malformed one", () => {
    const good = validateRenderInput({ listing: zillow, style: "ink", email: "  Jenny@Example.COM " });
    assert.equal(good.ok, true);
    if (good.ok) assert.equal(good.value.email, "jenny@example.com");

    const bad = validateRenderInput({ listing: zillow, style: "ink", email: "not-an-email" });
    assert.equal(bad.ok, false);
  });

  it("rejects a missing listing, a too-short address, and an unknown style", () => {
    assert.equal(validateRenderInput({ style: "ink" }).ok, false);
    assert.equal(validateRenderInput({ listing: "1 St", style: "ink" }).ok, false);
    assert.equal(validateRenderInput({ listing: zillow, style: "gouache" }).ok, false);
    assert.equal(validateRenderInput({ listing: "ftp://example.com/x", style: "ink" }).ok, false);
  });
});

describe("SPACE_STYLE_BY_SITE_STYLE", () => {
  it("maps every site style to a distinct Space paint style", () => {
    const mapped = Object.values(SPACE_STYLE_BY_SITE_STYLE);
    assert.equal(mapped.length, 4);
    assert.equal(new Set(mapped).size, 4);
    assert.equal(SPACE_STYLE_BY_SITE_STYLE.ink, "ink-wash");
  });
});

describe("publicCreationView", () => {
  const row = {
    id: "c1",
    createdAt: new Date("2026-12-03T17:00:00Z"),
    listingUrl: zillow,
    address: null,
    style: "ink",
    status: "received",
    pullJobId: null,
    paintJobId: null,
    paintingSize: null,
    error: null,
  };

  it("stages a fresh row as pulling and a paint-queued row as painting", () => {
    assert.equal(publicCreationView(row).stage, "pulling");
    assert.equal(publicCreationView({ ...row, status: "claimed", pullJobId: "7" }).stage, "pulling");
    assert.equal(publicCreationView({ ...row, status: "claimed", pullJobId: "7", paintJobId: "9" }).stage, "painting");
  });

  it("maps done and failed honestly and never leaks save identity", () => {
    const done = publicCreationView({ ...row, status: "done", paintingSize: 12345 });
    assert.equal(done.stage, "done");
    assert.equal(done.hasPainting, true);
    assert.equal(publicCreationView({ ...row, status: "failed", error: "blocked" }).stage, "failed");
    assert.equal(publicCreationView({ ...row, status: "exhausted", error: "blocked" }).stage, "failed");
    assert.equal("email" in done, false);
    assert.equal("accessToken" in done, false);
  });
});

describe("emailDeliveryClaimable", () => {
  const now = new Date("2026-12-03T18:00:00Z");
  const done = {
    status: "done",
    email: "visitor@example.com",
    renderEmailedAt: null,
    renderEmailClaimedAt: null,
    renderEmailAttempts: 0,
  };

  it("claims a done row with an email that was never emailed", () => {
    assert.equal(emailDeliveryClaimable(done, now), true);
  });

  it("never claims a row without an email — nothing is attempted for it", () => {
    assert.equal(emailDeliveryClaimable({ ...done, email: null }, now), false);
  });

  it("never claims a row that is not done, and never re-claims an emailed row", () => {
    assert.equal(emailDeliveryClaimable({ ...done, status: "claimed" }, now), false);
    assert.equal(emailDeliveryClaimable({ ...done, status: "received" }, now), false);
    assert.equal(
      emailDeliveryClaimable({ ...done, renderEmailedAt: new Date("2026-12-03T17:30:00Z") }, now),
      false,
    );
  });

  it("respects the live claim lease and the attempt cap", () => {
    const justClaimed = new Date(now.getTime() - 60_000);
    assert.equal(emailDeliveryClaimable({ ...done, renderEmailClaimedAt: justClaimed }, now), false);
    const leaseExpired = new Date(now.getTime() - EMAIL_CLAIM_LEASE_MS - 1);
    assert.equal(emailDeliveryClaimable({ ...done, renderEmailClaimedAt: leaseExpired }, now), true);
    assert.equal(
      emailDeliveryClaimable({ ...done, renderEmailAttempts: MAX_EMAIL_ATTEMPTS }, now),
      false,
    );
  });
});

describe("emailSendOutcomeUnknown", () => {
  const now = new Date("2026-12-03T18:00:00Z");
  const done = {
    status: "done",
    email: "visitor@example.com",
    renderEmailedAt: null,
    renderEmailClaimedAt: null,
    renderEmailAttempts: 0,
  };

  it("is false for a never-claimed row and for a row whose last attempt errored clean", () => {
    assert.equal(emailSendOutcomeUnknown(done, now), false);
    // An error completion clears the claim stamp, so attempts > 0
    // with no stamp is a known failure — safe to send fresh.
    assert.equal(emailSendOutcomeUnknown({ ...done, renderEmailAttempts: 2 }, now), false);
  });

  it("is true when an earlier claim's lease expired with no completion", () => {
    const stale = new Date(now.getTime() - EMAIL_CLAIM_LEASE_MS - 1);
    assert.equal(emailSendOutcomeUnknown({ ...done, renderEmailClaimedAt: stale }, now), true);
  });

  it("is false while the earlier claim's lease is still live (not claimable at all)", () => {
    const live = new Date(now.getTime() - 60_000);
    assert.equal(emailSendOutcomeUnknown({ ...done, renderEmailClaimedAt: live }, now), false);
  });
});

describe("creationDownloadUrl", () => {
  it("builds the token-gated download link the delivery email carries", () => {
    assert.equal(
      creationDownloadUrl("cmx123", "tok456"),
      "https://www.plunderandriffle.com/api/closing-frame/creations/cmx123/download?token=tok456",
    );
  });
});

describe("sniffImageMime", () => {
  it("recognizes jpeg, png and webp magic and rejects anything else", () => {
    assert.equal(sniffImageMime(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0])), "image/jpeg");
    assert.equal(
      sniffImageMime(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])),
      "image/png",
    );
    assert.equal(
      sniffImageMime(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50])),
      "image/webp",
    );
    assert.equal(sniffImageMime(new Uint8Array([0x25, 0x50, 0x44, 0x46])), null); // a PDF is not a painting
    assert.equal(sniffImageMime(new Uint8Array([])), null);
  });
});

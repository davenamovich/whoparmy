import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateClosingFrameWaitlistInput } from "./closing-frame-waitlist.ts";

const base = {
  name: "Jordan Ellis",
  email: "jordan@ellisrealty.com",
};

describe("validateClosingFrameWaitlistInput", () => {
  it("accepts name + email and normalizes brokerage to null", () => {
    const r = validateClosingFrameWaitlistInput(base);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.name, "Jordan Ellis");
    assert.equal(r.value.email, "jordan@ellisrealty.com");
    assert.equal(r.value.brokerage, null);
  });

  it("lowercases the email — it is the dedupe key", () => {
    const r = validateClosingFrameWaitlistInput({ ...base, email: "  Jordan@EllisRealty.COM " });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.email, "jordan@ellisrealty.com");
  });

  it("keeps the optional brokerage when given, trimmed", () => {
    const r = validateClosingFrameWaitlistInput({ ...base, brokerage: "  Compass / Ellis Group " });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.brokerage, "Compass / Ellis Group");
  });

  it("treats a blank brokerage as absent, not an error", () => {
    const r = validateClosingFrameWaitlistInput({ ...base, brokerage: "   " });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.brokerage, null);
  });

  it("rejects a missing name and a missing or bad email", () => {
    assert.equal(validateClosingFrameWaitlistInput({ ...base, name: " " }).ok, false);
    assert.equal(validateClosingFrameWaitlistInput({ ...base, name: "" }).ok, false);
    assert.equal(validateClosingFrameWaitlistInput({ ...base, email: "" }).ok, false);
    assert.equal(validateClosingFrameWaitlistInput({ ...base, email: "not-an-email" }).ok, false);
    assert.equal(validateClosingFrameWaitlistInput({ ...base, email: "jordan@ellisrealty" }).ok, false);
    assert.equal(validateClosingFrameWaitlistInput({}).ok, false);
  });

  it("rejects over-long fields", () => {
    assert.equal(validateClosingFrameWaitlistInput({ ...base, name: "x".repeat(121) }).ok, false);
    assert.equal(validateClosingFrameWaitlistInput({ ...base, brokerage: "x".repeat(121) }).ok, false);
    assert.equal(
      validateClosingFrameWaitlistInput({ ...base, email: `${"x".repeat(245)}@example.com` }).ok,
      false,
    );
  });
});

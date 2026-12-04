import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateVendorQuoteInput, VENDOR_QUOTE_CATEGORIES } from "./vendor-quote.ts";

const base = {
  homeownerName: "Sam Rivera",
  email: "sam@example.com",
  city: "Cincinnati",
  category: "Painting",
  description: "Interior repaint of a two-story entry and hallway, walls only.",
};

describe("validateVendorQuoteInput", () => {
  it("accepts a valid request and normalizes the optional fields to null", () => {
    const r = validateVendorQuoteInput(base);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.homeownerName, "Sam Rivera");
    assert.equal(r.value.city, "Cincinnati");
    assert.equal(r.value.category, "Painting");
    assert.equal(r.value.phone, null);
    assert.equal(r.value.address, null);
    assert.equal(r.value.giftRef, null);
    assert.equal(r.value.refCode, null);
  });

  it("accepts every category in the list", () => {
    for (const category of VENDOR_QUOTE_CATEGORIES) {
      const r = validateVendorQuoteInput({ ...base, category });
      assert.equal(r.ok, true, category);
    }
  });

  it("rejects an unknown category", () => {
    const r = validateVendorQuoteInput({ ...base, category: "Wizardry" });
    assert.equal(r.ok, false);
  });

  it("rejects a missing name, a bad email, and a missing city", () => {
    assert.equal(validateVendorQuoteInput({ ...base, homeownerName: " " }).ok, false);
    assert.equal(validateVendorQuoteInput({ ...base, email: "not-an-email" }).ok, false);
    assert.equal(validateVendorQuoteInput({ ...base, email: "" }).ok, false);
    assert.equal(validateVendorQuoteInput({ ...base, city: "x" }).ok, false);
    assert.equal(validateVendorQuoteInput({ ...base, city: "" }).ok, false);
  });

  it("rejects a too-short description and an over-long one", () => {
    assert.equal(validateVendorQuoteInput({ ...base, description: "fix it" }).ok, false);
    assert.equal(validateVendorQuoteInput({ ...base, description: "x".repeat(1001) }).ok, false);
  });

  it("keeps the optional fields when they are given, trimmed", () => {
    const r = validateVendorQuoteInput({
      ...base,
      phone: " 513-555-0100 ",
      address: " 12 Oak St ",
      giftRef: "Jenny Barber — closing gift",
    });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.phone, "513-555-0100");
    assert.equal(r.value.address, "12 Oak St");
    assert.equal(r.value.giftRef, "Jenny Barber — closing gift");
  });

  it("rejects an invalid refCode instead of dropping it", () => {
    assert.equal(validateVendorQuoteInput({ ...base, refCode: "!!!" }).ok, false);
  });
});

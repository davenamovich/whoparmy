import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { validateClosingGiftInput, CLOSING_GIFT_PLAN_BY_STYLE } from "./closing-gift.ts";

const listingUrl = "https://www.zillow.com/homedetails/876-Old-Course-Ln-Cincinnati-OH-45245/71405530_zpid/";

const base = {
  listingUrl,
  style: "ink",
  planId: CLOSING_GIFT_PLAN_BY_STYLE.ink,
  familyName: "The Miller Family",
  agentName: "Jenny Barber",
  brokerage: "Allen Tate Realty",
  email: "jenny@example.com",
};

describe("validateClosingGiftInput", () => {
  it("accepts a valid order for each of the four styles with its matching plan", () => {
    for (const style of ["loose", "ink", "fine", "oil"] as const) {
      const r = validateClosingGiftInput({ ...base, style, planId: CLOSING_GIFT_PLAN_BY_STYLE[style] });
      assert.equal(r.ok, true, style);
      if (!r.ok) return;
      assert.equal(r.value.style, style);
      assert.equal(r.value.planId, CLOSING_GIFT_PLAN_BY_STYLE[style]);
      assert.equal(r.value.listingUrl, listingUrl);
      assert.equal(r.value.address, null);
      assert.equal(r.value.note, null);
      assert.equal(r.value.refCode, null);
    }
  });

  it("maps each style to the expected Whop plan id", () => {
    assert.equal(CLOSING_GIFT_PLAN_BY_STYLE.loose, "plan_kKPxAsw7DO5lH");
    assert.equal(CLOSING_GIFT_PLAN_BY_STYLE.ink, "plan_fm05fvZMywVJI");
    assert.equal(CLOSING_GIFT_PLAN_BY_STYLE.fine, "plan_fm05fvZMywVJI");
    assert.equal(CLOSING_GIFT_PLAN_BY_STYLE.oil, "plan_BrAF4oZxCFgnP");
  });

  it("trims surrounding whitespace from the text fields", () => {
    const r = validateClosingGiftInput({ ...base, familyName: "  The Millers  ", agentName: "  Jenny  " });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.familyName, "The Millers");
    assert.equal(r.value.agentName, "Jenny");
  });

  it("accepts an address instead of a listing link", () => {
    const r = validateClosingGiftInput({ ...base, listingUrl: undefined, address: "876 Old Course Ln, Cincinnati, OH 45245" });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.listingUrl, null);
    assert.equal(r.value.address, "876 Old Course Ln, Cincinnati, OH 45245");
  });

  it("rejects an order with neither a listing link nor an address", () => {
    assert.equal(validateClosingGiftInput({ ...base, listingUrl: "", address: "" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, listingUrl: undefined, address: undefined }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, listingUrl: "   ", address: "   " }).ok, false);
  });

  it("rejects a planId that does not match the style tier", () => {
    // loose ($49 plan) submitted with the oil ($119) plan
    assert.equal(validateClosingGiftInput({ ...base, style: "loose", planId: CLOSING_GIFT_PLAN_BY_STYLE.oil }).ok, false);
    // ink ($89 plan) submitted with the loose ($49) plan
    assert.equal(validateClosingGiftInput({ ...base, style: "ink", planId: CLOSING_GIFT_PLAN_BY_STYLE.loose }).ok, false);
    // oil submitted with the $89 plan
    assert.equal(validateClosingGiftInput({ ...base, style: "oil", planId: CLOSING_GIFT_PLAN_BY_STYLE.ink }).ok, false);
    // an unknown plan id outright
    assert.equal(validateClosingGiftInput({ ...base, planId: "plan_made_up" }).ok, false);
    // a missing plan id
    assert.equal(validateClosingGiftInput({ ...base, planId: "" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, planId: undefined }).ok, false);
  });

  it("rejects a bad or missing style", () => {
    assert.equal(validateClosingGiftInput({ ...base, style: "impressionist" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, style: "" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, style: undefined }).ok, false);
  });

  it("rejects a bad listing link", () => {
    assert.equal(validateClosingGiftInput({ ...base, listingUrl: "not a url" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, listingUrl: "ftp://example.com/home" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, listingUrl: "javascript:alert(1)" }).ok, false);
  });

  it("rejects a bad or missing email", () => {
    assert.equal(validateClosingGiftInput({ ...base, email: "not-an-email" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, email: "jenny@" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, email: "@example.com" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, email: "" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, email: undefined }).ok, false);
  });

  it("rejects missing family name, agent name, and brokerage", () => {
    assert.equal(validateClosingGiftInput({ ...base, familyName: "" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, agentName: "" }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, brokerage: "" }).ok, false);
  });

  it("rejects over-long fields", () => {
    assert.equal(validateClosingGiftInput({ ...base, familyName: "x".repeat(121) }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, agentName: "x".repeat(81) }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, brokerage: "x".repeat(121) }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, note: "x".repeat(1001) }).ok, false);
    assert.equal(validateClosingGiftInput({ ...base, address: "x".repeat(301), listingUrl: undefined }).ok, false);
  });

  it("keeps an optional note and uppercases a valid refCode", () => {
    const r = validateClosingGiftInput({ ...base, note: "  Tuck this in the frame.  ", refCode: "dave-1a2b" });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.note, "Tuck this in the frame.");
    assert.equal(r.value.refCode, "DAVE-1A2B");
  });

  it("rejects a malformed refCode", () => {
    assert.equal(validateClosingGiftInput({ ...base, refCode: "bad code!" }).ok, false);
  });
});

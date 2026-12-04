import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  buildCreateRequestInput,
  handoffAttemptsExhausted,
  MAX_HANDOFF_ATTEMPTS,
  NEED_MAX_LENGTH,
} from "./vendor-quote-handoff.ts";

describe("buildCreateRequestInput", () => {
  it("maps city to location and prefixes the category onto the description", () => {
    const input = buildCreateRequestInput({
      city: "Morrisville",
      category: "HVAC",
      description: "Furnace short-cycles and the house never reaches temperature.",
    });
    assert.equal(input.location, "Morrisville");
    assert.equal(input.need, "HVAC: Furnace short-cycles and the house never reaches temperature.");
  });

  it("truncates the need to the Space's 300-char cap, category first", () => {
    const input = buildCreateRequestInput({
      city: "Cincinnati",
      category: "Painting",
      description: "x".repeat(1000),
    });
    assert.equal(input.need.length, NEED_MAX_LENGTH);
    assert.ok(input.need.startsWith("Painting: "));
  });

  it("truncates an over-long city to the Space's 120-char location cap", () => {
    const input = buildCreateRequestInput({
      city: "y".repeat(200),
      category: "Roofing",
      description: "Shingles missing after the storm.",
    });
    assert.equal(input.location.length, 120);
  });

  it("keeps a short need untouched and above the Space's 3-char minimum", () => {
    const input = buildCreateRequestInput({
      city: "Cary",
      category: "Handyman",
      description: "Fix a sticking door.",
    });
    assert.equal(input.need, "Handyman: Fix a sticking door.");
    assert.ok(input.need.length >= 3);
  });
});

describe("handoffAttemptsExhausted", () => {
  it("is false below the cap and true at or above it", () => {
    assert.equal(handoffAttemptsExhausted(0), false);
    assert.equal(handoffAttemptsExhausted(MAX_HANDOFF_ATTEMPTS - 1), false);
    assert.equal(handoffAttemptsExhausted(MAX_HANDOFF_ATTEMPTS), true);
    assert.equal(handoffAttemptsExhausted(MAX_HANDOFF_ATTEMPTS + 2), true);
  });
});

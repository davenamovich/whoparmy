import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  FOOD_TRUCK_FACTORY_PRICE_USD,
  publicDemoView,
  validateDemoInput,
  validateDemoResult,
  type DemoRowShape,
} from "./food-truck-demo.ts";

const base = {
  truckName: "Wicked Kitchen",
  city: "Galveston, TX",
  menuText: "Smash burgers, loaded fries, elote cups",
};

describe("validateDemoInput", () => {
  it("accepts a valid request and normalizes the optional email to null", () => {
    const r = validateDemoInput(base);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.truckName, "Wicked Kitchen");
    assert.equal(r.value.city, "Galveston, TX");
    assert.equal(r.value.email, null);
  });

  it("trims fields and lowercases a given email", () => {
    const r = validateDemoInput({ ...base, truckName: "  Wicked Kitchen  ", email: " Owner@Example.COM " });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.truckName, "Wicked Kitchen");
    assert.equal(r.value.email, "owner@example.com");
  });

  it("rejects a missing truck name, city, or menu text", () => {
    assert.equal(validateDemoInput({ ...base, truckName: " " }).ok, false);
    assert.equal(validateDemoInput({ ...base, truckName: "x" }).ok, false);
    assert.equal(validateDemoInput({ ...base, city: "" }).ok, false);
    assert.equal(validateDemoInput({ ...base, city: "x" }).ok, false);
    assert.equal(validateDemoInput({ ...base, menuText: "" }).ok, false);
    assert.equal(validateDemoInput({ ...base, menuText: "ab" }).ok, false);
  });

  it("rejects over-long fields and a malformed email", () => {
    assert.equal(validateDemoInput({ ...base, truckName: "x".repeat(121) }).ok, false);
    assert.equal(validateDemoInput({ ...base, city: "x".repeat(121) }).ok, false);
    assert.equal(validateDemoInput({ ...base, menuText: "x".repeat(601) }).ok, false);
    assert.equal(validateDemoInput({ ...base, email: "not-an-email" }).ok, false);
    assert.equal(validateDemoInput({ ...base, email: `${"x".repeat(250)}@example.com` }).ok, false);
  });

  it("the Factory price is the $99 Dave set", () => {
    assert.equal(FOOD_TRUCK_FACTORY_PRICE_USD, 99);
  });
});

const goodResult = {
  creative: {
    imageUrl: "https://bot.plunderandriffle.com/m/abc/og-card.jpg",
    previewUrl: "https://bot.plunderandriffle.com/m/abc/",
    caption: "Now find Wicked Kitchen in Galveston today",
    postCopy: "We are on the Seawall until 8 — order ahead.",
    hashtags: "#WickedKitchen",
  },
  zones: [
    { name: "Seawall & Pleasure Pier", heatScore: 92, bestDaypart: "Lunch through evening", bestDays: "Fri–Sun", whyHot: "The island's biggest walk-by crowd." },
    { name: "UTMB Medical District", heatScore: 81 },
  ],
};

describe("validateDemoResult", () => {
  it("accepts a real result and keeps its fields", () => {
    const r = validateDemoResult(goodResult);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.creative.caption, "Now find Wicked Kitchen in Galveston today");
    assert.equal(r.value.zones.length, 2);
    assert.equal(r.value.zones[0].heatScore, 92);
  });

  it("accepts a result with no zones", () => {
    const r = validateDemoResult({ creative: goodResult.creative, zones: [] });
    assert.equal(r.ok, true);
  });

  it("rejects a missing creative, non-http URLs, and an empty caption", () => {
    assert.equal(validateDemoResult({ zones: [] }).ok, false);
    assert.equal(validateDemoResult({ creative: { ...goodResult.creative, imageUrl: "ftp://x/y.png" }, zones: [] }).ok, false);
    assert.equal(validateDemoResult({ creative: { ...goodResult.creative, previewUrl: "not a url" }, zones: [] }).ok, false);
    assert.equal(validateDemoResult({ creative: { ...goodResult.creative, caption: " " }, zones: [] }).ok, false);
  });

  it("rejects out-of-range heat scores and too many zones", () => {
    assert.equal(validateDemoResult({ creative: goodResult.creative, zones: [{ name: "X", heatScore: 101 }] }).ok, false);
    assert.equal(validateDemoResult({ creative: goodResult.creative, zones: [{ name: "X", heatScore: -1 }] }).ok, false);
    assert.equal(validateDemoResult({ creative: goodResult.creative, zones: [{ name: "", heatScore: 50 }] }).ok, false);
    const many = Array.from({ length: 11 }, (_, i) => ({ name: `Zone ${i}`, heatScore: 50 }));
    assert.equal(validateDemoResult({ creative: goodResult.creative, zones: many }).ok, false);
  });
});

function row(overrides: Partial<DemoRowShape>): DemoRowShape {
  return {
    id: "demo_1",
    createdAt: new Date("2026-12-04T17:00:00Z"),
    truckName: "Wicked Kitchen",
    city: "Galveston, TX",
    menuText: "Smash burgers, loaded fries",
    status: "pending",
    resultJson: null,
    error: null,
    completedAt: null,
    ...overrides,
  };
}

describe("publicDemoView", () => {
  it("maps pending to queued and claimed to working, with no result", () => {
    assert.equal(publicDemoView(row({})).stage, "queued");
    const working = publicDemoView(row({ status: "claimed" }));
    assert.equal(working.stage, "working");
    assert.equal(working.creative, null);
  });

  it("maps a completed row to done with its creative and zones parsed out", () => {
    const view = publicDemoView(row({
      status: "completed",
      resultJson: JSON.stringify(goodResult),
      completedAt: new Date("2026-12-04T17:30:00Z"),
    }));
    assert.equal(view.stage, "done");
    assert.equal(view.creative?.previewUrl, "https://bot.plunderandriffle.com/m/abc/");
    assert.equal(view.zones[0].name, "Seawall & Pleasure Pier");
    assert.equal(view.completedAt, "2026-12-04T17:30:00.000Z");
  });

  it("shows the stored error only on a failed row", () => {
    const failed = publicDemoView(row({ status: "failed", error: "The creative engine errored." }));
    assert.equal(failed.stage, "failed");
    assert.equal(failed.error, "The creative engine errored.");
    assert.equal(publicDemoView(row({ error: "stale" })).error, null);
  });

  it("a completed row with an unreadable stored result shows no creative", () => {
    const view = publicDemoView(row({ status: "completed", resultJson: "{not json" }));
    assert.equal(view.creative, null);
    assert.deepEqual(view.zones, []);
  });
});

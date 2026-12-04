import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  DEMO_MEME_LIMIT,
  DEMO_SESSION_TTL_MS,
  DEMO_TRUCK,
  canQueueMeme,
  isSessionExpired,
  memesRemaining,
  publicDemoMemeView,
  publicLiveDemoView,
  sessionExpiresAt,
  validateDemoMemeResult,
  type DemoMemeShape,
  type DemoSessionShape,
} from "./food-truck-live-demo.ts";

describe("demo meme limit", () => {
  it("the house allows exactly 4 memes per session (Dave, 2026-12-04)", () => {
    assert.equal(DEMO_MEME_LIMIT, 4);
  });

  it("counts down from the limit and never below zero", () => {
    assert.equal(memesRemaining(0), 4);
    assert.equal(memesRemaining(1), 3);
    assert.equal(memesRemaining(3), 1);
    assert.equal(memesRemaining(4), 0);
    assert.equal(memesRemaining(7), 0);
    assert.equal(memesRemaining(-2), 4);
  });

  it("allows queueing below the limit and refuses at it", () => {
    assert.equal(canQueueMeme(0), true);
    assert.equal(canQueueMeme(3), true);
    assert.equal(canQueueMeme(4), false);
    assert.equal(canQueueMeme(5), false);
  });
});

describe("demo session expiry", () => {
  it("a session lives exactly 24 hours from creation", () => {
    assert.equal(DEMO_SESSION_TTL_MS, 24 * 60 * 60 * 1000);
    const created = new Date("2026-12-04T15:00:00Z");
    assert.equal(sessionExpiresAt(created).toISOString(), "2026-12-05T15:00:00.000Z");
  });

  it("is live one second before expiry and expired at it", () => {
    const expires = new Date("2026-12-05T15:00:00Z");
    assert.equal(isSessionExpired(expires, new Date("2026-12-05T14:59:59Z")), false);
    assert.equal(isSessionExpired(expires, new Date("2026-12-05T15:00:00Z")), true);
    assert.equal(isSessionExpired(expires, new Date("2026-12-06T15:00:00Z")), true);
  });
});

const goodCreative = {
  imageUrl: "https://bot.plunderandriffle.com/m/xyz/meme.png",
  previewUrl: "https://bot.plunderandriffle.com/m/xyz/",
  caption: "Now find Wicked Kitchen in Galveston today",
  postCopy: "We are on the Seawall until 8 — order ahead.",
  hashtags: "#WickedKitchen",
};

describe("validateDemoMemeResult", () => {
  it("accepts a real creative and keeps its fields", () => {
    const r = validateDemoMemeResult({ creative: goodCreative });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.caption, "Now find Wicked Kitchen in Galveston today");
    assert.equal(r.value.imageUrl, "https://bot.plunderandriffle.com/m/xyz/meme.png");
  });

  it("rejects a missing creative, non-http URLs, and an empty caption", () => {
    assert.equal(validateDemoMemeResult(null).ok, false);
    assert.equal(validateDemoMemeResult({}).ok, false);
    assert.equal(validateDemoMemeResult({ creative: { ...goodCreative, imageUrl: "ftp://x/y.png" } }).ok, false);
    assert.equal(validateDemoMemeResult({ creative: { ...goodCreative, previewUrl: "not a url" } }).ok, false);
    assert.equal(validateDemoMemeResult({ creative: { ...goodCreative, caption: " " } }).ok, false);
  });
});

function meme(overrides: Partial<DemoMemeShape>): DemoMemeShape {
  return {
    id: "meme_1",
    seq: 1,
    status: "pending",
    resultJson: null,
    error: null,
    createdAt: new Date("2026-12-04T18:00:00Z"),
    completedAt: null,
    ...overrides,
  };
}

describe("publicDemoMemeView", () => {
  it("maps pending to queued and claimed to working, with no creative", () => {
    assert.equal(publicDemoMemeView(meme({})).stage, "queued");
    const working = publicDemoMemeView(meme({ status: "claimed" }));
    assert.equal(working.stage, "working");
    assert.equal(working.creative, null);
  });

  it("maps a completed meme to done with its creative parsed out", () => {
    const view = publicDemoMemeView(meme({
      status: "completed",
      resultJson: JSON.stringify({ creative: goodCreative }),
      completedAt: new Date("2026-12-04T18:05:00Z"),
    }));
    assert.equal(view.stage, "done");
    assert.equal(view.creative?.previewUrl, "https://bot.plunderandriffle.com/m/xyz/");
    assert.equal(view.completedAt, "2026-12-04T18:05:00.000Z");
  });

  it("shows the stored error only on a failed meme", () => {
    const failed = publicDemoMemeView(meme({ status: "failed", error: "The creative engine errored." }));
    assert.equal(failed.stage, "failed");
    assert.equal(failed.error, "The creative engine errored.");
    assert.equal(publicDemoMemeView(meme({ error: "stale" })).error, null);
  });
});

describe("publicLiveDemoView", () => {
  const session: DemoSessionShape = {
    id: "sess_1",
    createdAt: new Date("2026-12-04T18:00:00Z"),
    expiresAt: new Date("2026-12-05T18:00:00Z"),
    memesUsed: 2,
  };

  it("carries the demo truck, the count, and the meme list", () => {
    const view = publicLiveDemoView(session, [meme({}), meme({ id: "meme_2", seq: 2, status: "claimed" })]);
    assert.equal(view.truckName, DEMO_TRUCK.truckName);
    assert.equal(view.city, DEMO_TRUCK.city);
    assert.equal(view.limit, 4);
    assert.equal(view.memesUsed, 2);
    assert.equal(view.memesRemaining, 2);
    assert.equal(view.limitReached, false);
    assert.equal(view.memes.length, 2);
    assert.equal(view.expiresAt, "2026-12-05T18:00:00.000Z");
  });

  it("flags the limit as reached when all 4 are used", () => {
    const view = publicLiveDemoView({ ...session, memesUsed: 4 }, []);
    assert.equal(view.memesRemaining, 0);
    assert.equal(view.limitReached, true);
  });
});

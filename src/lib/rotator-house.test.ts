import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  BTC_EXPERIMENT_URL,
  DH_MEDIA_FALLBACK_URL,
  appendRefToGameUrl,
  etDayOfYear,
  houseDestinations,
  pickHouseDestination,
  validRefCode,
} from "./rotator-house.ts";

describe("rotator house destinations (Dave, 2026-11-24)", () => {
  it("the house pool is exactly two destinations: DH Media and the BTC Experiment", () => {
    const pool = houseDestinations();
    assert.equal(pool.length, 2);
    assert.deepEqual(
      pool.map((d) => d.partner),
      ["salarium", "the-btc-experiment"],
    );
    assert.equal(pool[0].url, DH_MEDIA_FALLBACK_URL);
    assert.equal(pool[1].url, BTC_EXPERIMENT_URL);
  });

  it("uses the catalog's current DH Media link when one is supplied", () => {
    assert.equal(houseDestinations("https://dh.media/?affid=Current")[0].url, "https://dh.media/?affid=Current");
    assert.equal(houseDestinations("not a url")[0].url, DH_MEDIA_FALLBACK_URL);
    assert.equal(houseDestinations(null)[0].url, DH_MEDIA_FALLBACK_URL);
  });

  it("alternates deterministically by day-of-year parity", () => {
    assert.equal(pickHouseDestination(1).partner, "salarium");
    assert.equal(pickHouseDestination(2).partner, "the-btc-experiment");
    assert.equal(pickHouseDestination(3).partner, "salarium");
    assert.equal(pickHouseDestination(200).partner, pickHouseDestination(200).partner);
  });

  it("computes the ET day-of-year", () => {
    assert.equal(etDayOfYear(new Date("2026-01-01T12:00:00Z")), 1);
    assert.equal(etDayOfYear(new Date("2026-12-31T12:00:00Z")), 365);
    // 04:30Z on Jan 1 is still Dec 31 in ET.
    assert.equal(etDayOfYear(new Date("2026-01-01T04:30:00Z")), 365);
  });
});

describe("referrer carry-through", () => {
  it("accepts only well-formed ref codes", () => {
    assert.equal(validRefCode("PLUNDERAND-HIDV"), "PLUNDERAND-HIDV");
    assert.equal(validRefCode("has space"), null);
    assert.equal(validRefCode(""), null);
    assert.equal(validRefCode(null), null);
    assert.equal(validRefCode("x".repeat(65)), null);
  });

  it("appends the ref to the BTC game URL only, never overwriting an existing ref", () => {
    assert.equal(
      appendRefToGameUrl(BTC_EXPERIMENT_URL, "CODE1"),
      "https://whop.plunderandriffle.com/play?ref=CODE1",
    );
    assert.equal(appendRefToGameUrl("https://dh.media/?affid=Vesselprotocol", "CODE1"), "https://dh.media/?affid=Vesselprotocol");
    assert.equal(
      appendRefToGameUrl("https://whop.plunderandriffle.com/play?ref= FIRST".replace(" ", ""), "CODE1"),
      "https://whop.plunderandriffle.com/play?ref=FIRST",
    );
    assert.equal(appendRefToGameUrl(BTC_EXPERIMENT_URL, "bad code"), BTC_EXPERIMENT_URL);
  });
});

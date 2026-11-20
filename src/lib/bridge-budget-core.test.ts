import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { applySettlement, canReserve, sweepStaleReservation } from "./bridge-budget-core.ts";

describe("bridge budget core", () => {
  it("sweeps a stale pending reservation", () => {
    const now = Date.parse("2026-11-20T12:16:00Z");
    assert.deepEqual(sweepStaleReservation(8, new Date("2026-11-20T12:00:00Z"), now), { pending: 0, pendingSince: null });
  });

  it("keeps a fresh pending reservation", () => {
    const now = Date.parse("2026-11-20T12:01:00Z");
    const pendingSince = new Date("2026-11-20T12:00:00Z");
    assert.deepEqual(sweepStaleReservation(8, pendingSince, now), { pending: 8, pendingSince });
  });

  it("allows a reservation exactly at budget", () => {
    assert.equal(canReserve({ spent: 4, pending: 3, reserve: 3, budget: 10 }), true);
  });

  it("refuses a reservation one credit over budget", () => {
    assert.equal(canReserve({ spent: 4, pending: 3, reserve: 4, budget: 10 }), false);
  });

  it("floors pending credits at zero during settlement", () => {
    assert.deepEqual(applySettlement({ pendingCredits: 2, spentCredits: 5 }, 7, 0), {
      pendingCredits: 0,
      spentCredits: 5,
      clearPendingSince: true,
    });
  });

  it("adds the settlement amount to spent credits", () => {
    assert.deepEqual(applySettlement({ pendingCredits: 8, spentCredits: 5 }, 3, 4), {
      pendingCredits: 5,
      spentCredits: 9,
      clearPendingSince: false,
    });
  });

  it("clears pendingSince only when pending reaches zero", () => {
    assert.equal(applySettlement({ pendingCredits: 8, spentCredits: 5 }, 8, 1).clearPendingSince, true);
    assert.equal(applySettlement({ pendingCredits: 8, spentCredits: 5 }, 7, 1).clearPendingSince, false);
  });
});

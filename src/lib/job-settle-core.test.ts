import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { computeRefundState } from "./job-settle-core.ts";

describe("computeRefundState", () => {
  it("subtracts the refund and floors tokens used at zero", () => {
    assert.deepEqual(computeRefundState({ tokensUsed: 10, tokenBudget: 100, status: "ACTIVE" }, 15), {
      tokensUsed: 0,
      status: "ACTIVE",
    });
  });

  it("marks a refund landing exactly at the budget as depleted", () => {
    assert.deepEqual(computeRefundState({ tokensUsed: 120, tokenBudget: 100, status: "ACTIVE" }, 20), {
      tokensUsed: 100,
      status: "DEPLETED",
    });
  });

  it("marks a refund below the budget as active", () => {
    assert.deepEqual(computeRefundState({ tokensUsed: 120, tokenBudget: 100, status: "DEPLETED" }, 21), {
      tokensUsed: 99,
      status: "ACTIVE",
    });
  });

  it("keeps paused hires paused regardless of the refunded amount", () => {
    assert.deepEqual(computeRefundState({ tokensUsed: 120, tokenBudget: 100, status: "PAUSED" }, 0), {
      tokensUsed: 120,
      status: "PAUSED",
    });
  });

  it("leaves tokens used unchanged for a zero-cost refund while recomputing status", () => {
    assert.deepEqual(computeRefundState({ tokensUsed: 99, tokenBudget: 100, status: "DEPLETED" }, 0), {
      tokensUsed: 99,
      status: "ACTIVE",
    });
  });
});

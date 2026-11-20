import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { withClaimGuard } from "./job-guard.ts";

describe("withClaimGuard", () => {
  it("returns the function value without settling a successful job", async () => {
    let strandedCalls = 0;
    const value = await withClaimGuard(
      async () => "done",
      async () => {
        strandedCalls += 1;
      },
    );

    assert.equal(value, "done");
    assert.equal(strandedCalls, 0);
  });

  it("logs and settles a failed job without rethrowing", async () => {
    const error = new Error("runner failed");
    const strandedErrors: unknown[] = [];
    const logs: Array<{ message: string; error: unknown }> = [];
    const value = await withClaimGuard(
      async () => {
        throw error;
      },
      async (strandedError) => {
        strandedErrors.push(strandedError);
      },
      (message, loggedError) => {
        logs.push({ message, error: loggedError });
      },
    );

    assert.equal(value, undefined);
    assert.deepEqual(strandedErrors, [error]);
    assert.deepEqual(logs, [{ message: "[agents] claimed job failed before settlement", error }]);
  });

  it("swallows a settlement failure after the original job failure", async () => {
    const value = await withClaimGuard(
      async () => {
        throw new Error("runner failed");
      },
      async () => {
        throw new Error("settlement failed");
      },
      () => {},
    );

    assert.equal(value, undefined);
  });
});

import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { apiError } from "./api-error.ts";

describe("apiError", () => {
  it("passes through unauthorized errors", () => {
    assert.deepEqual(apiError(Object.assign(new Error("Sign in required"), { status: 401 })), { error: "Sign in required", status: 401 });
  });

  it("passes through typed errors with client-safe statuses", () => {
    const error = Object.assign(new Error("safe text"), { status: 402 });
    let logged = false;
    assert.deepEqual(apiError(error, "fallback", { log: () => { logged = true; } }), { error: "safe text", status: 402 });
    assert.equal(logged, false);
  });

  it("logs unexpected errors and returns the fallback", () => {
    const error = new Error("Prisma: table User has no column secret_col");
    const logged: unknown[] = [];
    assert.deepEqual(apiError(error, "Something failed", { log: (value) => logged.push(value) }), { error: "Something failed", status: 500 });
    assert.deepEqual(logged, [error]);
  });

  it("logs non-Error throws", () => {
    const logged: unknown[] = [];
    assert.deepEqual(apiError("boom", "Something failed", { log: (value) => logged.push(value) }), { error: "Something failed", status: 500 });
    assert.deepEqual(logged, ["boom"]);
  });

  it("rejects out-of-range statuses", () => {
    const error = Object.assign(new Error("internal"), { status: 200 });
    const logged: unknown[] = [];
    assert.deepEqual(apiError(error, "Something failed", { log: (value) => logged.push(value) }), { error: "Something failed", status: 500 });
    assert.deepEqual(logged, [error]);
  });
});

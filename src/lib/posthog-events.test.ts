import { test } from "node:test";
import assert from "node:assert/strict";
import { sanitizePostHogEvent } from "./posthog-events.ts";

test("sanitizes event properties with literal allowlists and strips URL query strings", () => {
  assert.deepEqual(
    sanitizePostHogEvent("$pageview", { "$current_url": "/build?email=secret@example.com", email: "secret@example.com", prompt: "private prompt" }),
    { "$current_url": "/build" },
  );
  assert.deepEqual(
    sanitizePostHogEvent("cta_clicked", { cta: "start_agent", path: "/?utm_source=secret", userId: "u1" }),
    { cta: "start_agent", path: "/" },
  );
});

test("allows only the specified literal values and fields for funnel events", () => {
  assert.deepEqual(sanitizePostHogEvent("signin_completed", { method: "whop", email: "a@b.com" }), { method: "whop" });
  assert.deepEqual(sanitizePostHogEvent("signup_completed", { source: "beta", business: "private" }), { source: "beta" });
  assert.deepEqual(sanitizePostHogEvent("research_completed", { duration_bucket: "30-120s", mode: "website", text: "secret" }), { duration_bucket: "30-120s", mode: "website" });
  assert.deepEqual(sanitizePostHogEvent("prompt_copied", { surface: "build", prompt: "secret" }), { surface: "build" });
  assert.deepEqual(sanitizePostHogEvent("agent_connected", { anything: "secret" }), {});
  assert.deepEqual(sanitizePostHogEvent("first_generation", { surface: "clips", name: "private" }), { surface: "clips" });
  assert.deepEqual(sanitizePostHogEvent("unknown", { email: "a@b.com" }), {});
});

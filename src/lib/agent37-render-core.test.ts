import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildRenderAccountBody,
  buildRenderTopUpBody,
  isRenderStarting,
  renderAccountReadiness,
  renderBalanceLine,
  renderRoutingLine,
  renderTestLine,
} from "./agent37-render-core.ts";

/**
 * The render panel core: the account body carries the terms exactly
 * as ticked and exactly one identity (key xor email), readiness
 * follows the bot's terms rule, and every number the panel shows —
 * top-up size, balance — comes from the bot's payload, never from
 * a constant here.
 */

const KEY_FIELDS = { mode: "key" as const, agent37Key: "  sk_live_abc  ", email: "", acceptTerms: true };
const EMAIL_FIELDS = { mode: "email" as const, agent37Key: "", email: "  member@example.com ", acceptTerms: true };

test("buildRenderAccountBody sends the member's own key, trimmed, with the terms as ticked", () => {
  assert.deepEqual(buildRenderAccountBody(KEY_FIELDS), { agent37Key: "sk_live_abc", acceptTerms: true });
});

test("buildRenderAccountBody in email mode sends the email only — never a stray key", () => {
  const body = buildRenderAccountBody({ ...EMAIL_FIELDS, agent37Key: "sk_live_should_not_ride" });
  assert.deepEqual(body, { email: "member@example.com", acceptTerms: true });
});

test("an unticked terms box is carried as false — the bot's refusal is the member's truth", () => {
  assert.deepEqual(buildRenderAccountBody({ ...KEY_FIELDS, acceptTerms: false }), { agent37Key: "sk_live_abc", acceptTerms: false });
});

test("readiness: a key and ticked terms is ready; either missing is not", () => {
  assert.equal(renderAccountReadiness(KEY_FIELDS).ready, true);
  assert.equal(renderAccountReadiness({ ...KEY_FIELDS, acceptTerms: false }).ready, false);
  assert.equal(renderAccountReadiness({ ...KEY_FIELDS, agent37Key: "   " }).ready, false);
});

test("readiness: email mode needs a plausible email and ticked terms", () => {
  assert.equal(renderAccountReadiness(EMAIL_FIELDS).ready, true);
  assert.equal(renderAccountReadiness({ ...EMAIL_FIELDS, email: "not-an-email" }).ready, false);
  assert.equal(renderAccountReadiness({ ...EMAIL_FIELDS, acceptTerms: false }).ready, false);
});

test("buildRenderTopUpBody passes the payload's own minimum through, and invents nothing without one", () => {
  assert.deepEqual(buildRenderTopUpBody(5), { amountUsd: 5 });
  assert.deepEqual(buildRenderTopUpBody(12.5), { amountUsd: 12.5 });
  assert.deepEqual(buildRenderTopUpBody(null), {});
  assert.deepEqual(buildRenderTopUpBody(undefined), {});
  assert.deepEqual(buildRenderTopUpBody(0), {});
});

test("the balance line formats the payload's number and admits it when the number didn't come back", () => {
  assert.equal(renderBalanceLine(12.357), "Your Agent37 wallet holds $12.36.");
  assert.equal(renderBalanceLine(0), "Your Agent37 wallet holds $0.00.");
  assert.match(renderBalanceLine(null), /didn't come back/);
  assert.match(renderBalanceLine(undefined), /didn't come back/);
});

test("routing lines say where MP4s go; 'none' renders no line", () => {
  assert.match(renderRoutingLine("agent37")!, /render on this worker/);
  assert.match(renderRoutingLine("other")!, /different saved worker/);
  assert.equal(renderRoutingLine("none"), null);
});

test("only the record's boot status reads as starting", () => {
  assert.equal(isRenderStarting("starting"), true);
  assert.equal(isRenderStarting("running"), false);
  assert.equal(isRenderStarting(undefined), false);
  assert.equal(isRenderStarting(null), false);
});

test("the test line prefers the bot's own detail, and falls back to its ok flag", () => {
  assert.equal(renderTestLine({ ok: false, detail: "Your /mp4s go to a different render worker you saved." }), "Your /mp4s go to a different render worker you saved.");
  assert.match(renderTestLine({ ok: true }), /It answered/);
  assert.match(renderTestLine({ ok: false }), /didn't answer/);
  assert.match(renderTestLine({}), /didn't answer/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  buildProvisionBody,
  instanceMemoryLine,
  instancePayerLine,
  isProvisioningStatus,
  llmLine,
  provisionReadiness,
  type Agent37Status,
} from "./agent37-panel-core.ts";

/**
 * The panel core: the create body is built the hub panel's way
 * (trimmed, optionals only when set), readiness follows the hub's
 * token + database-URL rules, and there is no model-key field at
 * all — the engine applies the member's saved LLM key (Dave,
 * 2026-12-01), which the panel only reports through llmLine().
 */

const FIELDS = { botToken: "  123456789:AAFakeBotFatherToken  ", agent37Key: "", databaseUrl: "" };

const STATUS = (llm?: Agent37Status["llm"]): Agent37Status => ({
  enabled: true,
  credits: 0,
  ownKey: { saved: false },
  instance: null,
  ...(llm ? { llm } : {}),
});

test("buildProvisionBody trims the token and omits every empty optional", () => {
  assert.deepEqual(buildProvisionBody(FIELDS), { botToken: "123456789:AAFakeBotFatherToken" });
});

test("buildProvisionBody carries the member's own key and database URL when pasted", () => {
  const body = buildProvisionBody({ ...FIELDS, agent37Key: " sk_live_abc ", databaseUrl: " postgres://u:p@h:5432/db " });
  assert.equal(body.agent37Key, "sk_live_abc");
  assert.equal(body.databaseUrl, "postgres://u:p@h:5432/db");
});

test("buildProvisionBody never sends LLM fields — the engine applies the saved key", () => {
  const body = buildProvisionBody(FIELDS);
  assert.equal("llmProvider" in body, false);
  assert.equal("llmKey" in body, false);
});

test("llmLine names the saved provider and its mask, and says nothing needs pasting", () => {
  const line = llmLine(STATUS({ saved: true, provider: "starimg", masked: "starimg-***" }));
  assert.match(line, /^Runs on your saved Starimg key \(••••starimg-\*\*\*\) — it's already on your record, nothing to paste\.$/);
});

test("llmLine uses the display name for every provider the bot can save", () => {
  assert.match(llmLine(STATUS({ saved: true, provider: "cheaperinference" })), /saved Cheaper Inference key/);
  assert.match(llmLine(STATUS({ saved: true, provider: "openai" })), /saved OpenAI key/);
  assert.match(llmLine(STATUS({ saved: true, provider: "openrouter" })), /saved OpenRouter key/);
  assert.match(llmLine(STATUS({ saved: true, provider: "groq" })), /saved Groq key/);
  assert.match(llmLine(STATUS({ saved: true, provider: "omniroute" })), /saved OmniRoute key/);
});

test("llmLine without a saved key points at the key cards above", () => {
  const expected = "No LLM key saved yet — save your Starimg key in the key cards above and this instance will run on it.";
  assert.equal(llmLine(STATUS({ saved: false })), expected);
  assert.equal(llmLine(STATUS()), expected);
  assert.equal(llmLine(null), expected);
});

test("readiness: a plausible token and no database URL is ready (the engine creates the database)", () => {
  assert.deepEqual(provisionReadiness(FIELDS), { ready: true, dbUrlWarning: false });
});

test("readiness: a short token is not ready", () => {
  assert.equal(provisionReadiness({ ...FIELDS, botToken: "short" }).ready, false);
});

test("readiness: a non-Postgres database URL warns and blocks until fixed or cleared", () => {
  const r = provisionReadiness({ ...FIELDS, databaseUrl: "mysql://u:p@h/db" });
  assert.equal(r.ready, false);
  assert.equal(r.dbUrlWarning, true);
  assert.equal(provisionReadiness({ ...FIELDS, databaseUrl: "postgresql://u:p@h/db" }).ready, true);
});

test("only the store's boot status reads as provisioning", () => {
  assert.equal(isProvisioningStatus("starting"), true);
  assert.equal(isProvisioningStatus("running"), false);
  assert.equal(isProvisioningStatus(undefined), false);
});

test("payer lines say who pays, in the hub's words", () => {
  assert.match(instancePayerLine("member"), /your own Agent37 account/);
  assert.match(instancePayerLine("platform"), /platform's account, paid with credits/);
});

test("the memory line follows the bot's mnemos field, in plain words", () => {
  const base = { instanceId: "i1", url: "https://x", status: "running", payer: "member" as const };
  assert.match(instanceMemoryLine({ ...base, mnemos: { person: "member-u1" } }), /Memory is on.*same memory your Muse uses/);
  assert.match(instanceMemoryLine({ ...base, mnemos: null }), /Memory is not attached/);
  assert.match(instanceMemoryLine({ ...base }), /Memory is not attached/);
});

import assert from "node:assert/strict";
import { test } from "node:test";
import {
  AGENT37_LLM_PROVIDERS,
  buildProvisionBody,
  instanceMemoryLine,
  instancePayerLine,
  isProvisioningStatus,
  provisionReadiness,
} from "./agent37-panel-core.ts";

/**
 * The panel core: the six-provider list mirrors the bot's
 * LLM_PROVIDERS, the create body is built the hub panel's way
 * (trimmed, optionals only when set, LLM pair together), and
 * readiness follows the hub's token + database-URL rules.
 */

const FIELDS = { botToken: "  123456789:AAFakeBotFatherToken  ", agent37Key: "", databaseUrl: "", llmProvider: "", llmKey: "" };

test("the provider list is the bot's six, in order", () => {
  assert.deepEqual(
    AGENT37_LLM_PROVIDERS.map((p) => p.id),
    ["groq", "omniroute", "cheaperinference", "openai", "openrouter", "starimg"],
  );
});

test("buildProvisionBody trims the token and omits every empty optional", () => {
  assert.deepEqual(buildProvisionBody(FIELDS), { botToken: "123456789:AAFakeBotFatherToken" });
});

test("buildProvisionBody carries the member's own key and database URL when pasted", () => {
  const body = buildProvisionBody({ ...FIELDS, agent37Key: " sk_live_abc ", databaseUrl: " postgres://u:p@h:5432/db " });
  assert.equal(body.agent37Key, "sk_live_abc");
  assert.equal(body.databaseUrl, "postgres://u:p@h:5432/db");
});

test("the LLM pair is sent only together — provider without key (or key without provider) sends neither", () => {
  assert.equal(buildProvisionBody({ ...FIELDS, llmProvider: "groq" }).llmKey, undefined);
  assert.equal(buildProvisionBody({ ...FIELDS, llmKey: "some-key" }).llmProvider, undefined);
  const both = buildProvisionBody({ ...FIELDS, llmProvider: "starimg", llmKey: " key-9 " });
  assert.equal(both.llmProvider, "starimg");
  assert.equal(both.llmKey, "key-9");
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

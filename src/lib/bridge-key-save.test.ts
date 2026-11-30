import assert from "node:assert/strict";
import { test } from "node:test";
import {
  PASTE_PROVIDERS,
  PROVIDER_SAVED_FLAG,
  keyProgress,
  keySaveResultView,
  validateKeySaveInput,
} from "./bridge-key-save.ts";
import type { BridgeByokView } from "./bridge-byok.ts";

test("every paste provider maps to a real check_my_unlock saved flag", () => {
  assert.deepEqual(PASTE_PROVIDERS, ["starimg", "llm", "giphy", "fishaudio", "herenow", "renderer"]);
  assert.equal(PROVIDER_SAVED_FLAG.starimg, "llm");
  assert.equal(PROVIDER_SAVED_FLAG.llm, "llm");
  assert.equal(PROVIDER_SAVED_FLAG.giphy, "giphy");
  assert.equal(PROVIDER_SAVED_FLAG.fishaudio, "fish");
  assert.equal(PROVIDER_SAVED_FLAG.herenow, "herenow");
  assert.equal(PROVIDER_SAVED_FLAG.renderer, "renderer");
});

test("progress counts five slots — the render worker included", () => {
  assert.deepEqual(keyProgress(VIEW.saved), { done: 2, total: 5 });
});

test("a well-formed save body passes with the value trimmed", () => {
  const r = validateKeySaveInput({ provider: "giphy", value: "  abc123XYZ  " });
  assert.deepEqual(r, { ok: true, provider: "giphy", value: "abc123XYZ" });
});

test("an empty value is refused before any engine call", () => {
  for (const value of ["", "   ", undefined, null, 42]) {
    const r = validateKeySaveInput({ provider: "giphy", value });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /Paste the key first/);
  }
});

test("unknown providers are refused", () => {
  for (const provider of ["links", "railway", "", undefined]) {
    const r = validateKeySaveInput({ provider, value: "abc123" });
    assert.equal(r.ok, false, String(provider));
  }
});

test("the renderer needs BOTH its worker address and its token", () => {
  const noAddress = validateKeySaveInput({ provider: "renderer", value: "record-token-123" });
  assert.equal(noAddress.ok, false);
  if (!noAddress.ok) assert.match(noAddress.error, /worker's address too/);
  const badAddress = validateKeySaveInput({ provider: "renderer", value: "record-token-123", baseUrl: "not a url" });
  assert.equal(badAddress.ok, false);
  const noDot = validateKeySaveInput({ provider: "renderer", value: "record-token-123", baseUrl: "localhost" });
  assert.equal(noDot.ok, false);
  const shortToken = validateKeySaveInput({ provider: "renderer", value: "short", baseUrl: "worker.example.com" });
  assert.equal(shortToken.ok, false);
  if (!shortToken.ok) assert.match(shortToken.error, /RECORD_API_TOKEN/);
});

test("a well-formed renderer pair passes with address + token", () => {
  const r = validateKeySaveInput({ provider: "renderer", value: "record-token-123", baseUrl: " https://worker.example.com " });
  assert.deepEqual(r, { ok: true, provider: "renderer", value: "record-token-123", baseUrl: "https://worker.example.com" });
});

test("a value with inner spaces or absurd length is refused as not-a-key", () => {
  assert.equal(validateKeySaveInput({ provider: "starimg", value: "abc def" }).ok, false);
  assert.equal(validateKeySaveInput({ provider: "starimg", value: "x".repeat(601) }).ok, false);
});

test("non-object bodies are refused", () => {
  assert.equal(validateKeySaveInput(null).ok, false);
  assert.equal(validateKeySaveInput("giphy").ok, false);
});

const VIEW: BridgeByokView = {
  anySaved: true,
  saved: { links: false, llm: false, giphy: true, fish: false, herenow: false, renderer: true },
  ownWorker: true,
  mp4QuoteCredits: 1,
};

test("the result view carries state only — saved flags, quote, justSaved", () => {
  const r = keySaveResultView(VIEW, "giphy");
  assert.deepEqual(r, {
    saved: VIEW.saved,
    anySaved: true,
    ownWorker: true,
    mp4QuoteCredits: 1,
    justSaved: true,
  });
  assert.equal(JSON.stringify(r).includes("abc123"), false);
});

test("justSaved is false when the provider's flag did not land", () => {
  assert.equal(keySaveResultView(VIEW, "starimg").justSaved, false);
});

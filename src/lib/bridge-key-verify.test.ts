import assert from "node:assert/strict";
import { test } from "node:test";
import { verifyProviderKey } from "./bridge-key-verify.ts";

function fakeFetch(status: number, seen?: string[]) {
  return async (url: string) => {
    seen?.push(url.split("?")[0]);
    return { status };
  };
}

test("giphy: a 200 from Giphy's own API means the key answers", async () => {
  const seen: string[] = [];
  assert.equal(await verifyProviderKey("giphy", "k", fakeFetch(200, seen)), "ok");
  assert.deepEqual(seen, ["https://api.giphy.com/v1/gifs/trending"]);
});

test("a 401/403 from the provider means the key itself was refused", async () => {
  assert.equal(await verifyProviderKey("giphy", "k", fakeFetch(401)), "rejected");
  assert.equal(await verifyProviderKey("fishaudio", "k", fakeFetch(403)), "rejected");
  assert.equal(await verifyProviderKey("llm", "k", fakeFetch(401)), "rejected");
});

test("starimg falls back to the backup host when the main host cannot answer", async () => {
  const seen: string[] = [];
  const flaky = async (url: string) => {
    seen.push(new URL(url).host);
    if (url.includes("starimg.ru")) throw new Error("network");
    return { status: 200 };
  };
  assert.equal(await verifyProviderKey("starimg", "k", flaky), "ok");
  assert.deepEqual(seen, ["ai.starimg.ru", "ai.starimg.space"]);
});

test("network failure is unchecked, never a false rejection", async () => {
  const down = async () => { throw new Error("down"); };
  assert.equal(await verifyProviderKey("giphy", "k", down), "unchecked");
  assert.equal(await verifyProviderKey("fishaudio", "k", fakeFetch(500)), "unchecked");
});

test("herenow has no cheap check — always unchecked, no call made", async () => {
  let calls = 0;
  const counting = async () => { calls += 1; return { status: 200 }; };
  assert.equal(await verifyProviderKey("herenow", "k", counting), "unchecked");
  assert.equal(calls, 0);
});

test("renderer is unchecked here — the engine health-checks the worker during its own save", async () => {
  let calls = 0;
  const counting = async () => { calls += 1; return { status: 200 }; };
  assert.equal(await verifyProviderKey("renderer", "k", counting), "unchecked");
  assert.equal(calls, 0);
});

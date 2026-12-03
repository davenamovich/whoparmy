import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildConnectPrompt, ONBOARDING_KIT_URL } from "./connect-prompt.ts";

const PINNED_SHA = "74a72fa11194f82f89f26cac407df9362f0546e4";

function assertDoingPrompt(prompt: string) {
  // Connection how-to: exact live MCP endpoint + Bearer + secure entry.
  assert.ok(prompt.includes("https://whop.plunderandriffle.com/api/bridge/mcp"), "MCP endpoint");
  assert.match(prompt, /Bearer/);
  assert.match(prompt, /secure connector entry/);
  assert.match(prompt, /never print/i);
  // Verify step: tools list (25) + list_my_spaces, report what answered.
  assert.match(prompt, /31 tools/);
  assert.ok(prompt.includes("list_my_spaces"), "verify via list_my_spaces");
  assert.match(prompt, /[Vv]erify/);
  // The git kit: full commit-pinned URL + read MANIFEST/README + follow the kit's skill.
  assert.ok(prompt.includes(PINNED_SHA), "full pinned kit sha");
  assert.ok(prompt.includes(ONBOARDING_KIT_URL), "pinned kit URL");
  assert.match(prompt, /MANIFEST\.json/);
  assert.match(prompt, /README\.md/);
  assert.ok(prompt.includes("super-muse-onboarding"), "follow the kit skill");
  // Then DO: four questions, research, first win, Mission Control.
  assert.match(prompt, /what I sell/);
  assert.match(prompt, /my market/);
  assert.match(prompt, /my goal/);
  assert.match(prompt, /research/i);
  assert.match(prompt, /Mission Control/);
  // The dead ending must never survive.
  assert.ok(!/wait for my yes/i.test(prompt), "no wait-for-my-yes");
  assert.ok(!/tell me what you can do/i.test(prompt), "no tell-me-what-you-can-do");
}

describe("buildConnectPrompt — token variant (bridge-code)", () => {
  const prompt = buildConnectPrompt({ token: "tok_test_123" });
  it("carries the token and every doing step", () => {
    assert.ok(prompt.includes("tok_test_123"));
    assertDoingPrompt(prompt);
  });
  it("defaults the first win to Thank You Engine", () => {
    assert.match(prompt, /first win in Thank You Engine/);
  });
});

describe("buildConnectPrompt — code variant", () => {
  const prompt = buildConnectPrompt({ code: "786B-FBF8-6A8C-CD0B" });
  it("instructs the one-time exchange at the exact endpoint", () => {
    assert.ok(prompt.includes("https://www.plunderandriffle.com/api/bridge/exchange"));
    assert.ok(prompt.includes("786B-FBF8-6A8C-CD0B"));
    assert.match(prompt, /one-time/);
    assertDoingPrompt(prompt);
  });
});

describe("buildConnectPrompt — gift guest variant", () => {
  const prompt = buildConnectPrompt({
    giftCode: "gift_abc123",
    museCode: "S8IQY7",
    spaceName: "Super Muse Studios",
    destinationPath: "/kits",
  });
  it("rides the gift code, the inviter's Muse code, and the named Space", () => {
    assert.ok(prompt.includes("gift_abc123"));
    assert.ok(prompt.includes("S8IQY7"));
    assert.match(prompt, /first win in Super Muse Studios/);
    assert.match(prompt, /plunderandriffle\.com\/kits/);
    assertDoingPrompt(prompt);
  });
  it("walks the guest to /bridge-code for their token", () => {
    assert.ok(prompt.includes("https://www.plunderandriffle.com/bridge-code"));
    assert.match(prompt, /sign in with Whop/i);
  });
  it("defaults the first win to Thank You Engine when no Space is named", () => {
    const p = buildConnectPrompt({ giftCode: "gift_x" });
    assert.match(p, /first win in Thank You Engine/);
  });
});

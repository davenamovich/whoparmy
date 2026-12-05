import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { buildConnectPrompt, ONBOARDING_KIT_URL } from "./connect-prompt.ts";
import { GIFT_SPACE_STACKS } from "./gift-invite-core.ts";
import { SPACE_KITS } from "./space-kits.ts";

const PINNED_SHA = "a290e66085332ed298de6ac7280213f2896dc813";

function assertDoingPrompt(prompt: string) {
  // Connection how-to: exact live MCP endpoint + Bearer + secure entry.
  assert.ok(prompt.includes("https://whop.plunderandriffle.com/api/bridge/mcp"), "MCP endpoint");
  assert.match(prompt, /Bearer/);
  assert.match(prompt, /secure connector entry/);
  assert.match(prompt, /never print/i);
  // Verify step: tools list (25) + list_my_spaces, report what answered.
  assert.match(prompt, /32 tools/);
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

describe("buildConnectPrompt — picked Space kit (bridge-code selector)", () => {
  const mc = SPACE_KITS["mission-control-2"];
  const prompt = buildConnectPrompt({ token: "tok_test_123", spaceKit: mc });
  it("carries the picked Space's name and its pinned kit git", () => {
    assert.ok(prompt.includes("Mission Control 2"), "space name");
    assert.ok(prompt.includes(mc.gitUrl), "pinned space kit URL");
    assert.ok(prompt.includes(mc.commit), "full pinned space kit sha");
    assert.match(prompt, /first win in Mission Control 2/);
    assertDoingPrompt(prompt);
  });
  it("default variant carries no Space kit git and stays unchanged", () => {
    const p = buildConnectPrompt({ token: "tok_test_123" });
    assert.ok(!p.includes("mission-control-2-kit"), "no space kit in default");
    assert.ok(!p.includes("thank-you-engine-kit"), "no space kit in default");
    assert.match(p, /first win in Thank You Engine/);
    assertDoingPrompt(p);
  });
  it("thank-you-engine pick carries its own pinned kit git (scoped, bridge-lite)", () => {
    const tye = SPACE_KITS["thank-you-engine"];
    const p = buildConnectPrompt({ token: "tok_test_123", spaceKit: tye });
    assert.ok(p.includes(tye.gitUrl), "pinned TYE kit URL");
    assert.ok(p.includes(tye.commit), "full pinned TYE kit sha");
    assert.match(p, /first win in Thank You Engine/);
    // The connect steps ride along — the bridge-lite connect is how
    // the new Muse registers the inviter and resolves the signup
    // link per the kit; nothing in the prompt pastes a thanks.io link.
    assert.match(p, /list_my_spaces/);
    assert.ok(!p.includes("dashboard.thanks.io/r/"), "no pasted thanks.io referral link");
    assertDoingPrompt(p);
  });
});

describe("buildConnectPrompt — per-Space gift stack customization (2026-12-05)", () => {
  const tye = SPACE_KITS["thank-you-engine"];
  const factoryStack = GIFT_SPACE_STACKS["realtor-muse-factory"];
  const tyePrompt = buildConnectPrompt({
    giftCode: "gift_tye_test",
    museCode: "S8IQY7",
    spaceName: "Thank You Engine",
    spaceKit: tye,
  });
  const factoryPrompt = buildConnectPrompt({
    giftCode: "gift_factory_test",
    museCode: "S8IQY7",
    spaceName: "Realtor Muse Factory",
    spaceStack: factoryStack,
  });
  it("a thank-you-engine invite's prompt carries its own pinned kit git", () => {
    assert.ok(tyePrompt.includes(tye.gitUrl), "pinned TYE kit URL");
    assert.ok(tyePrompt.includes(tye.commit), "full pinned TYE kit sha");
    assert.match(tyePrompt, /first win in Thank You Engine/);
  });
  it("a realtor-muse-factory invite's prompt carries the Factory stack, not a kit git", () => {
    assert.match(factoryPrompt, /first win in Realtor Muse Factory/);
    assert.match(factoryPrompt, /list_my_spaces/);
    assert.match(factoryPrompt, /grant_space_access/);
    assert.match(factoryPrompt, /Spaces gateway/);
    for (const lane of ["Leads Activation", "Call Back", "Closing Experience", "Homeowner Quotes", "Grow My Referrals"]) {
      assert.ok(factoryPrompt.includes(lane), `factory lane in prompt: ${lane}`);
    }
    // No invented public kit for the Factory — its kit is private.
    assert.ok(!factoryPrompt.includes("realtor-muse-factory-kit"), "no invented factory kit git");
  });
  it("the two prompts are different and slug-correct (neither is the generic prompt)", () => {
    assert.notEqual(tyePrompt, factoryPrompt);
    assert.ok(!tyePrompt.includes("Realtor Muse Factory"), "TYE prompt never names the Factory");
    assert.ok(!factoryPrompt.includes("thank-you-engine-kit"), "Factory prompt never carries the TYE kit");
    assert.ok(!factoryPrompt.includes(tye.gitUrl), "Factory prompt never carries the TYE kit URL");
  });
  it("a gift prompt with neither kit nor stack stays the generic onboarding prompt", () => {
    const generic = buildConnectPrompt({ giftCode: "gift_plain", museCode: "S8IQY7", spaceName: "Super Muse Studios" });
    assert.ok(!generic.includes("thank-you-engine-kit"), "no TYE kit in generic");
    assert.ok(!generic.includes("Grow My Referrals"), "no Factory stack in generic");
    assert.ok(!generic.includes("grant_space_access"), "no Factory grant step in generic");
    assertDoingPrompt(generic);
  });
  it("stack-only input still targets the Factory as the first win", () => {
    const p = buildConnectPrompt({ giftCode: "gift_stack_only", spaceStack: factoryStack });
    assert.match(p, /first win in Realtor Muse Factory/);
  });
});

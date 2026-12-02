import assert from "node:assert/strict";
import { test } from "node:test";
import { BRIDGE_FREE_TOOLS, SAVE_AFFILIATE_LINK_PRESENTATION, bridgeToolAllowedByTables, filterBridgeTools, withBridgeToolPresentations, withMissingBridgeTools } from "./bridge-tool-policy.ts";

const memberUnlockTools = [
  "check_my_unlock",
  "list_my_offers",
  "save_my_offer",
  "delete_my_offer",
  "save_affiliate_link",
  "save_my_key",
  "delete_my_key",
];

test("member unlock and key tools are allowed by the week scope without cost entries", () => {
  const weekCosts = {
    create_demo_pack: 115,
    create_before_pitch: 50,
    generate_ad_creative: 60,
    generate_multilanguage_ads: 60,
  };
  for (const name of memberUnlockTools) {
    assert.equal(bridgeToolAllowedByTables(name, BRIDGE_FREE_TOOLS, weekCosts), true, `${name} should be allowed`);
    assert.equal(Object.hasOwn(weekCosts, name), false, `${name} must not require a cost entry`);
  }
});

test("request_mp4 passes the allowlist as a generating tool and get_mp4_status is free (Dave, 2026-11-30)", () => {
  // muse-bridge.ts carries BRIDGE_GENERATING_COSTS.request_mp4 = 25 (list
  // reserve, settles at the actual charge); this pure layer is what the
  // bridge route enforces, and it is the layer this suite can import.
  const weekCosts = { request_mp4: 25 };
  assert.equal(bridgeToolAllowedByTables("request_mp4", BRIDGE_FREE_TOOLS, weekCosts), true);
  assert.equal(BRIDGE_FREE_TOOLS.has("get_mp4_status"), true);
  assert.equal(bridgeToolAllowedByTables("get_mp4_status", BRIDGE_FREE_TOOLS, weekCosts), true);
  assert.equal(Object.hasOwn(weekCosts, "get_mp4_status"), false, "status polling must not require a cost entry");
  // Publishing stays refused at this layer.
  assert.equal(bridgeToolAllowedByTables("publish_clip", BRIDGE_FREE_TOOLS, weekCosts), false);
  assert.equal(bridgeToolAllowedByTables("post_to_socials", BRIDGE_FREE_TOOLS, weekCosts), false);
});

test("tools/list filtering keeps offered member unlock tools and still refuses publishing", () => {
  const engineTools = [
    ...memberUnlockTools.map((name) => ({ name, description: `${name} description` })),
    { name: "publish_clip" },
    { name: "request_mp4" },
    { description: "malformed tool without a name" },
  ];

  const weekCosts = { create_demo_pack: 115 };
  const filtered = filterBridgeTools(engineTools, (name) => bridgeToolAllowedByTables(name, BRIDGE_FREE_TOOLS, weekCosts));
  assert.deepEqual(filtered.map((tool) => tool.name), memberUnlockTools);
});

test("missing allowed account and demo tools are synthesized with useful schemas", () => {
  const tools = withMissingBridgeTools([{ name: "get_usage" }], ["get_account", "create_demo_pack"]);
  const account = tools.find((tool) => tool.name === "get_account")!;
  const pack = tools.find((tool) => tool.name === "create_demo_pack")!;
  assert.match(String(account.description), /remaining credits, usage and pricing path/);
  assert.deepEqual(account.inputSchema, { type: "object", properties: {}, additionalProperties: false });
  assert.match(String(pack.description), /5 memes, an iMessage, a Top 10 and a slideshow/);
  assert.match(String(pack.description), /115 credits at list.*refunded.*Drafts only/);
  assert.deepEqual(Object.keys((pack.inputSchema as { properties: object }).properties), ["campaign_id", "input", "product", "language"]);
  assert.equal((pack.inputSchema as { additionalProperties: boolean }).additionalProperties, false);
});

test("save_affiliate_link is listed with the self-teaching bridge presentation (Dave, 2026-12-02)", () => {
  // The engine lists the tool with a terse one-liner; the bridge listing
  // must teach a fresh agent the whole contract on its own: catalog vs
  // custom, the step-name rule, the enforced limits, the read-back.
  const engineEntry = { name: "save_affiliate_link", description: "Save the owner's additional affiliate link. Write scope.", inputSchema: { type: "object", properties: {} } };
  const [listed] = withBridgeToolPresentations([engineEntry]);
  const description = String(listed.description);
  assert.match(description, /NOT one of the house catalog offers/);
  assert.match(description, /Use save_my_offer instead/);
  assert.match(description, /step name exactly as list_my_offers returns it/);
  assert.match(description, /first 5 custom links are free/);
  assert.match(description, /each affiliate link can only be used once/);
  assert.match(description, /delete_my_offer/);
  const schema = listed.inputSchema as { properties: Record<string, { description?: string }>; required?: string[]; additionalProperties?: boolean };
  assert.deepEqual(schema.required, ["name", "link"]);
  assert.equal(schema.additionalProperties, false);
  assert.match(schema.properties.name.description ?? "", /2–60 characters/);
  assert.match(schema.properties.link.description ?? "", /exactly as the owner gives it/);

  // Other tools pass through untouched.
  const [other] = withBridgeToolPresentations([{ name: "get_usage", description: "upstream" }]);
  assert.equal(other.description, "upstream");
});

test("save_affiliate_link is synthesized with its presentation when the engine omits it", () => {
  const tools = withMissingBridgeTools([], ["save_affiliate_link"]);
  assert.equal(tools.length, 1);
  assert.equal(tools[0].name, "save_affiliate_link");
  assert.equal(tools[0].description, SAVE_AFFILIATE_LINK_PRESENTATION.description);
  assert.deepEqual(tools[0].inputSchema, SAVE_AFFILIATE_LINK_PRESENTATION.inputSchema);
});

test("present tools are not duplicated and non-allowlisted names are never synthesized", () => {
  const existing = { name: "get_account", description: "upstream" };
  const tools = withMissingBridgeTools([existing], ["get_account", "create_demo_pack"]);
  assert.equal(tools.filter((tool) => tool.name === "get_account").length, 1);
  assert.equal(tools.some((tool) => tool.name === "publish_clip"), false);
});

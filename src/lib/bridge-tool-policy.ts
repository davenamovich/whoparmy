export const BRIDGE_FREE_TOOLS = new Set([
  "research_brand",
  "create_campaign_from_research",
  "get_job_status",
  "get_account",
  "get_usage",
  "get_free_day",
  "claim_free_day",
  "list_ad_options",
  "list_services",
  "check_my_unlock",
  "get_mp4_status",
  "list_my_offers",
  "save_my_offer",
  "delete_my_offer",
  "save_affiliate_link",
  "save_my_key",
  "delete_my_key",
  // Affiliate Manager rotator + first comment (Dave, 2026-12-03):
  // the member's Muse manages their own rotator and first comment
  // by sentence; the writes land in the engine's store, the same one
  // list_my_offers reads, and cost no credits.
  "get_my_rotator",
  "set_my_rotator",
  "get_my_first_comment",
  "set_my_first_comment",
]);

export function filterBridgeTools<T extends { name?: unknown }>(
  tools: T[],
  allowed: (name: string) => boolean,
): T[] {
  return tools.filter((tool) => typeof tool.name === "string" && allowed(tool.name));
}

export interface BridgeListedTool { name?: unknown; description?: unknown; inputSchema?: unknown }

/**
 * Bridge-side presentation for a tool whose engine description is too
 * terse to teach a fresh agent. The bridge only re-labels the LISTING;
 * the call itself still proxies to the engine untouched, so the write
 * lands in the engine's own store — the same store list_my_offers (and
 * the Affiliate Manager view over it) reads.
 *
 * save_affiliate_link (Dave, 2026-12-02): the engine has always had
 * this tool (POST /api/agent/offers/custom → plunder_custom_affiliate_
 * links), but the bridge never allowlisted it, so a member's Muse on
 * the bridge could save catalog offers yet had NO way to save the
 * member's own custom links — even though the engine's list_my_offers
 * description told it to use this very tool. The description below is
 * the cold-start surface: catalog vs custom, the step-name rule, the
 * enforced limits, and the read-back, all in the listing itself.
 */
export const SAVE_AFFILIATE_LINK_PRESENTATION: BridgeListedTool = {
  name: "save_affiliate_link",
  description:
    "Save the owner's OWN additional affiliate link — a free-form link that is NOT one of the house catalog offers — to the owner's record, where it shows in list_my_offers and in their Affiliate Manager. Write scope; free (no credits, no budget). Use save_my_offer instead when the link belongs to a house catalog program: catalog saves take the program's step name exactly as list_my_offers returns it, and if the name given here matches a catalog program this tool refuses and names save_my_offer. Inputs: name — the owner's own label for the link (2–60 characters); link — the full https URL exactly as the owner gives it (never retype, shorten, or rebuild a link from memory); note — optional, 200 characters or fewer. The engine enforces the limits and answers honestly: the first 5 custom links are free and paid links are not open yet, so a 6th distinct link is refused; a link another member has already claimed is refused — each affiliate link can only be used once, so ask the owner for THEIR OWN link. Read-back: the reply carries the saved link's step (custom_<slug of the name>) plus the owner's full offers list. Remove a custom link with delete_my_offer, passing its step or its URL.",
  inputSchema: {
    type: "object",
    properties: {
      name: { type: "string", description: "The owner's own label for this link, 2–60 characters (e.g. \"My print shop\"). The saved step is custom_<slug of this name>." },
      link: { type: "string", description: "The full https URL exactly as the owner gives it — https, a hostname, no username or password, max 2000 characters." },
      note: { type: "string", description: "Optional note about the link, 200 characters or fewer." },
    },
    required: ["name", "link"],
    additionalProperties: false,
  },
};

export const BRIDGE_TOOL_PRESENTATIONS: Record<string, BridgeListedTool> = {
  save_affiliate_link: SAVE_AFFILIATE_LINK_PRESENTATION,
};

/** Re-label listed tools that carry a bridge presentation, in place. */
export function withBridgeToolPresentations<T extends { name?: unknown }>(tools: T[]): Array<T | BridgeListedTool> {
  return tools.map((tool) => {
    const presentation = typeof tool.name === "string" ? BRIDGE_TOOL_PRESENTATIONS[tool.name] : undefined;
    return presentation ? { ...tool, description: presentation.description, inputSchema: presentation.inputSchema } : tool;
  });
}

/** Keep the advertised list aligned with the bridge allowlist even when
 * an upstream engine hides a callable tool from tools/list. */
export function withMissingBridgeTools<T extends { name?: unknown }>(tools: T[], allowedNames: Iterable<string>): Array<T | BridgeListedTool> {
  const present = new Set(tools.map((tool) => tool.name).filter((name): name is string => typeof name === "string"));
  const synthesize = [...new Set(allowedNames)].filter((name) => !present.has(name)).map((name): BridgeListedTool => {
    if (BRIDGE_TOOL_PRESENTATIONS[name]) return BRIDGE_TOOL_PRESENTATIONS[name];
    if (name === "get_account") return { name, description: "Show the member's remaining credits, usage and pricing path through this connection.", inputSchema: { type: "object", properties: {}, additionalProperties: false } };
    if (name === "create_demo_pack") return { name, description: "Create a day of posts for one company: 5 memes, an iMessage, a Top 10 and a slideshow. Costs 115 credits at list; failed pieces are refunded. Drafts only.", inputSchema: { type: "object", properties: { campaign_id: { type: "string" }, input: { type: "string" }, product: { type: "string" }, language: { type: "string" } }, additionalProperties: false } };
    return { name, description: "Plunder & Riffle engine tool, available through the Muse bridge.", inputSchema: { type: "object", properties: {} } };
  });
  return [...tools, ...synthesize];
}

export function bridgeToolAllowedByTables(name: string, freeTools: Set<string>, generatingCosts: Record<string, number>): boolean {
  return freeTools.has(name) || Object.hasOwn(generatingCosts, name);
}

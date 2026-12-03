---
name: plunder-and-riffle
description: Plunder & Riffle content engine for local businesses and creators. Connects your assistant to the P&R MCP in one click so it can research your brand from one URL, run a free /before pack (spoken pitch plus personalized memes) and a 50-check SEO audit, and generate ad creative, memes, funnels, shop packs and short videos on your own credits. Nothing publishes, sends or spends past a quote without your approval. Use when the user installs Plunder & Riffle, asks for a /before pack, an SEO audit, ad creative, memes, a funnel, or content for their business.
---

# Plunder & Riffle

Plunder & Riffle is the engine. Your assistant is the workhouse that runs on it. One install, one connect, and your assistant can research, create and quote real content for your business.

## 1. Connect (one click, once) — the MCP pack procedure

Do this autonomously. The owner's only hands are approving the secure entry card when it appears. Never ask the owner to paste a key into chat, a file, or a form you built.

**Lane 1 — the owner has their own Plunder & Riffle key (durable lane):**

1. Register the connector through your API-access flow with exactly these details — provider `plunder-riffle-mcp`, auth scheme `api_key`, placement `bearer_header`, API hosts `["bot.plunderandriffle.com"]`. The server is `https://bot.plunderandriffle.com/api/mcp` (MCP, Streamable HTTP).
2. The owner enters their own key on the secure entry card you present. The key lives in your secure connection storage only.
3. Prove the connection before creating anything — run the three verification reads in §2.

**Lane 2 — no key yet (bridge start):**

1. Ask the owner for a bridge code from their Whoparmy setup (the one credential they ever handle; it is scoped and expiring, not a key).
2. Exchange it at `https://whop.plunderandriffle.com/api/bridge/exchange` for the bridge token — the bridge connection is permanent (since 2026-12-02): the token lives until revoked, there is no 7-day expiry — and connect through `https://whop.plunderandriffle.com/api/bridge/mcp`. Charges land on the owner's own member record.
3. Prove the connection with the same three reads in §2. When the owner later gets their own key, repeat Lane 1 — brand, offers, and this skill carry over unchanged.

**If a verification read fails:** stop, report the failure plainly in one line, and keep the owner at the connect step. Never retry a spend to test a connection, never fall back to anyone else's key.

## 2. Verify (the connection is done only when all three pass)

- `check_my_unlock` — report the unlock state and the live MP4 quote for the owner's record, one line.
- `list_my_offers` — report how many offer links are saved. Use those links exactly as returned in everything you create, never hand-typed.
- `get_brand_default` — report the saved brand, or "no brand saved yet" (normal before the first run).

## 3. First run (one input)

- Ask for exactly one input: the business website URL. Nothing else is typed in by hand.
- Call `research_brand` on that URL and keep the returned brandProfile and campaign brief.
- Call `save_brand_default` with that brandProfile so later creations use the business's own voice.
- Offer the free first proof: a /before pack from `create_before_pitch` plus findings from `seo_audit`. Quote any cost before a call that spends credits.

## 4. Create

Every creation starts from the saved brand and the owner's own offers from `list_my_offers`.

- `generate_ad_creative` — one ad creative or meme set in the format requested (single meme, carousel, iMessage hybrid, confession, hot take). Returns a preview page.
- `create_before_pitch` — a /before pack for one prospect: spoken pitch plus personalized memes. Poll with `get_job_status`.
- `seo_audit` — a full SEO and AI-search audit of one website, 50 measured checks. Free.
- `create_funnel` — one offer link becomes voiced content whose call to action is that link.
- `create_campaign_from_research` — seed a campaign from brand research. Free.
- `shop` — a product link or description becomes researched, ready-to-post copy.
- `create_news`, `create_ridiculous`, `create_present`, `create_whiteboard_pitch`, `create_best_of`, `create_before_scroll`, `create_infomercial`, `create_followup` — short video and page formats. Each returns a job to poll with `get_job_status`.
- `set_call_page` — put the owner's video inside a phone-call page with their button under it.
- `list_motion_styles` — free discovery of the engine's banked motion styles.
- `request_mp4` — render an MP4 of a preview page, only after a human has approved that preview.

## 5. Unlocks (the owner's own keys, saved on their own record)

- `check_my_unlock` shows which links, provider keys and render worker are saved.
- `save_my_key` / `delete_my_key` — save or remove the owner's own provider keys (LLM, Giphy, Fish Audio, render worker) on their own record only. Keys are entered through secure storage at the moment of the save, never through chat, and are never echoed back.
- `save_my_offer` / `delete_my_offer` / `list_my_offers` — the owner's offer links, the one registry everything reads.
- `save_brand_default` / `get_brand_default` — the owner's default brand voice.
- All five unlocks saved (links, LLM, Giphy, renderer, Fish) = full BYOK rates on the owner's own providers.

## 5b. Free Space of the Day (Lane 2 — bridge connections)

One Space is free every day (Eastern Time day). The free-day tools live on the **bridge** connection (Lane 2), not the bot MCP — they are free and never charge credits.

- **Each session, check:** call `get_free_day` (or read the `freeDay` field on the bridge account view). If a Space is featured today, tell the owner in one line — what's free, and which mode it is — before doing anything else with it.
- **Claim only on the owner's word.** Never claim silently. On their go, call `claim_free_day` with the `date` from your `get_free_day` read (the date guard refuses a claim if the day has flipped — re-read and re-present if that happens). Claiming again returns the same result; one claim per member per Space.
- **The three modes:**
  - **KIT** — a house Space kit is granted to the owner free, kept forever. It lands as a grant on their record; point them at the kit / build prompt the claim returns.
  - **CREDIT** — the owner already owns today's house Space, so the claim becomes a free rotator placement credit instead. It expires at midnight ET seven calendar days after the featured day started. Offer to place it for them through the rotator (the paid rotator placement call with the returned `creditId`, their saved link, and a date they pick).
  - **VISIT** — today's Space is a member's Space doing a Handout: the claim books a visit and their agent may use that Space until midnight ET tonight. The kit is never given; if they want to keep it, it's the seller's normal buy.
- If `get_free_day` returns nothing, there is no featured Space today — say so plainly and move on.

## 6. Costs, stated honestly

- Every user gets 100 free credits a month. Generation calls on your own saved provider keys cost 1 credit each.
- Credit packs cost $0.01 per credit.
- An MP4 render costs 25 credits on house render servers, or 1 credit when your own render worker is saved (check the live quote with `check_my_unlock` — never assume).
- Quote the credit cost before every spend and state it in credits and dollars.

## 7. Approval gates (never skipped)

- Nothing publishes, sends, posts or spends past the quoted amount without the owner's explicit approval for that specific item.
- Previews are free to look at. A render, a post and a send are three separate approvals.
- A demo is not traction and test money is not revenue. Label simulated results as simulated.

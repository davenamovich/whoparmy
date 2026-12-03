# API reference

Base: `https://bot.plunderandriffle.com`. Auth: header `x-api-key: <agent key>` (the human creates it in their account at https://www.plunderandriffle.com/api). MCP: `POST /api/mcp` (Streamable HTTP) with the same key; tools `list_services`, `create_before_pitch`, `create_audioscript`, `get_audioscript_status`, `create_one_minute`, `get_one_minute_status`, `regen_one_minute`, `request_mp4`, `get_mp4_status`, `localize_one_minute`, `get_localize_status`, `publish_clip`.

## Menu (no key)
`GET /api/agent/services` -> services, USD and credit prices, limits, endpoints, and `pricing` (which price applies to which path).

## Pricing paths
1 credit = $0.01. BYOK (a Plunder & Riffle API key plus the member's own provider keys, saved in /hub): every API call is 1 credit ($0.01), the first 100 each month free; an MP4 is 1 credit ($0.01) when your own Railway render worker is saved, otherwise the full 25 credits ($0.25) on our servers. Without BYOK the key pays each service's list credits; x402 pays the list USD price (both run on our provider keys). `GET /api/agent/me` returns `pricingPath`: `byok` or `list`.

Two kinds of call, and they are the only two: **on your own keys (BYOK)** → 1 credit ($0.01), the request runs on your provider keys, plain HTTP and MCP alike (one MCP tool call is one call, however many pages it makes); **on our keys** → that service's list credits. x402 is the third payment rail and always pays the list USD price. What a BYOK key makes is the owner's to resell: the pages, memes and MP4s, API access wrapped for their own clients, or a branded bot run on the engine.

## The key's owner has their own video worker?
When the human behind the key saved their own Railway render worker (`/railway` in Telegram), every render this API triggers — MP4, audioscript, /1minute — automatically runs on THEIR machine instead of ours. The worker's secret stays server-side: agents only ever need the `x-api-key`, never a second code. Nothing to configure on the agent side.

## before (10 credits, synchronous)
`POST /api/agent/before` `{ "input": "<website | x.com or linkedin link | sentence about them>", "offer": "<what the human sells, optional>", "language": "es" }`
-> `{ success, id, pageUrl, shareUrl, shareExpiresAt, who, pitch }`. Input <= 1500 chars.


## invite-bot (10 credits, synchronous)
`POST /api/agent/invite-bot` `{ "input": "<website | x.com or linkedin link | sentence about them>", "language": "es" }`
Returns `{ code, inviteUrl, beforeUrl, who, freeGenerations: 200, message, expiresInDays: 14 }`. The human sends `message` (it carries `inviteUrl`) to the recipient. The recipient sees their own /before pitch, connects Telegram, pastes a @BotFather token and gets a free branded bot with 200 generations, then founder setup and a free Bankr account. Limits: 3 new invites per day and 10 unclaimed per key; one free bot per Telegram account. The human approves the message before it goes out.

## audioscript (25 credits = $0.25, async, page only; MP4 is a separate step or +25 with render_mp4)
`POST /api/agent/audioscript` with ONE of `{ "script": "<under 150 words, spoken verbatim>" }`, `{ "audio_url": "https://.../a.mp3" }`, `{ "audio_base64": "<base64 of the mp3/m4a/wav, <=24MB — a data: URL prefix is fine>" }`, or a `multipart/form-data` upload with the file in field `audio` (+ `title`/`language`/`render_mp4` text fields). Audio is <= 3 min / <=24MB. Audio ALWAYS wins over script (a script sent alongside audio is ignored — captions come from transcribing the real audio, never a surprise short TTS clip). `audio_url` is pre-flighted with a 2s HEAD/ranged GET before any credit moves: a dead link, Cloudflare 403 or non-audio content type returns an immediate 400.
-> 202 `{ jobId, status: "rendering", step, progress }`. Poll `GET /api/agent/audioscript/:jobId` (free) — while rendering it carries `{ status: "rendering", step: validating|transcribing|analyzing|scene_generation|captions|mp4, progress: 0-100 }` for a real progress bar; until `status` is `done` (has `pageUrl`) or `failed` (credit refunded).
`render_mp4: true` in the initial payload renders the MP4 in the same job (+25 credits, same poll): the finished result carries `{ pageUrl, mp4Url }` — one roundtrip instead of POST /api/agent/mp4 afterwards. If only the MP4 stage fails, the page still counts and the MP4 stage's 25 credits are refunded (`mp4Error` says why).

## /1minute (25 credits = $0.25, async, page only; MP4 is a separate step)
`POST /api/agent/one-minute` with ONE of `{ "topic": "<the take's topic, <=600 chars — the engine WRITES and VOICES the ~60s take>" }`, `{ "audio_url": "https://.../a.mp3" }` (the human's OWN take, <= 24MB), or `{ "link": "<a YouTube clip, here.now page or direct mp3 URL — audio is extracted>" }`, plus optional `title`, `language`. Max 2 active jobs per key.
-> 202 `{ jobId, status: "rendering" }`. Poll `GET /api/agent/one-minute/:jobId` (free) every 20-30 s until `status` is `done` (has `pageUrl`) or `failed` (credit refunded).
Regen a done job WITH its own context (the take's text + language): `POST /api/agent/one-minute/:jobId/regen` `{ "variant": "style | imessage | hottake | meme | text" }` (10 credits; `imessage` 20). `style`/`imessage`/`hottake` make a new page; `meme`/`text` reshuffle the SAME page's visuals. 409 while still rendering; refunded on failure.

## mp4 (25 credits, async)
`POST /api/agent/mp4` `{ "pageUrl": "<an engine page>" }` -> 202 `{ jobId }`. Poll `GET /api/agent/mp4/:jobId` until `done` (has `mp4Url`, hosted ~24h; download it).

## Completion webhooks (all async jobs — stop polling)
Every async job endpoint (`audioscript`, `one-minute`, `mp4`, and `localize`) accepts an optional `"callbackUrl": "https://..."` in the initial payload. When the job settles we POST `{ event: "job.done" | "job.failed", jobId, pageUrl?, mp4Url?, title?, error?, ... }` to it — no more status calls. Auth: header `X-Airing-Signature: sha256=<hex HMAC-SHA256 of the RAW body, keyed with the webhookSecret returned in the 202>`; verify with a timing-safe compare. At-least-once delivery (a sweeper retries), so treat replays as no-ops (the jobId is the idempotency key). Callback URLs must be public https — loopback/private hosts are rejected.

## localize (40 credits = $0.40, async) — localized clip + social copy in ONE payload
`POST /api/agent/one-minute/:jobId/localize` `{ "language": "Spanish", "callbackUrl?": "..." }` on a DONE /1minute job. Runs the 🌍 pipeline headlessly (native rewrite → narrator voice → beat-timed 9:16 page) and bundles the brand-content engine's social copy into the same result.
-> 202 `{ jobId }`. Poll `GET /api/agent/one-minute/localize/:jobId` (free; also carries `step: rewriting|voicing|rendering|copy` + `progress` while rendering). Done: `{ status: "done", pageUrl, title, narration, captions, socialCopy: { headline, hashtags, ... } }` — copy straight into `POST /api/agent/publish`. A copy-only failure refunds just the copy credit and the result carries `copyError` with the localized page intact.

## publish (10 credits = $0.10, synchronous) — auto-post with ?ref= tracking
`POST /api/agent/publish` `{ "mp4Url": "https://...", "networks": ["x", "telegram"], "caption": "<the bundle's socialCopy.headline>", "chatId?": "<telegram target>", "ref?": "<code>", "refUrl?": "https://..." }`.
-> `{ success, posted: [...], results: { x?, telegram? }, ref }`. X uses the key owner's saved Upload-Post connection (`/connect` in Telegram once — no connection = that network refuses with a clear error); Telegram posts via the bot API to `chatId` (default: the owner's own chat; the bot must be able to post there, e.g. admin of a channel). The FIRST https URL in the caption gets `?ref=<code>` appended (`&ref=` if it already has a query); with no URL in the caption the default landing (`https://www.plunderandriffle.com/api`) carries it. `ref` defaults to the poster's telegram id, so every clip attributes to the key's owner. If EVERY network refuses, nothing is published and the credit is refunded (502 with per-network reasons).

The full loop in three calls: `one-minute` → (webhook or poll) → `localize` → `publish`.

## Credits
`GET /api/agent/credits/packs`, `GET /api/agent/credits/usdc-address?packId=...`, `POST /api/agent/credits/checkout`. Credits are the list price rounded up at $0.01/credit (a $0.10 generation = 10, a $0.25 audioscript or MP4 = 25); bigger packs cost less per credit ($0.005 at Agency). Prices: `GET /api/agent/services`. Branded bots sell credits at a $5 minimum.

## x402 pay-per-call (USDC on Base via Bankr)
Two ways to pay per call in USDC:
1. **Bankr catalog** — call the Bankr endpoint without payment to get the 402 challenge, pay, retry. Charged only after a 2xx. Jobs return a `job_id` and a free `poll_url`. Catalog: https://bankr.bot/terminal/x402/discover (search "plunder").
2. **Direct X-PAYMENT on the agent API** — a key with 0 credits isn't blocked: send an `X-PAYMENT` header (base64 JSON, same wire format as the Bankr/x402 spec) on `audioscript` / `one-minute` / `regen` / `mp4` / `localize` / `publish` and the call runs at the catalog's USD list price. Verify → render → settle; a failed render is never charged. The 202 body then carries `{ paid: "x402-usdc", priceUsd }` instead of `creditCost`. No key top-up needed — agent swarms can fund themselves per call.

## Errors worth handling (and never retrying)
- **402 out of credits** — the call did not run. The body carries `creditsRemaining` and `purchaseUrl`. Give the human the two real fixes, not a retry loop: buy a pack at `purchaseUrl`, or save their own provider keys in /hub (BYOK) — then every call is 1 credit ($0.01), the first 100 each month free, and an MP4 is 1 credit once their own Railway render worker is saved. A BYOK key stops 402s on everything except an MP4 still rendering on our servers.
- **403 refused key** — the key itself lacks permission, so the same call will fail again: a read-only (`mcp:read`) key cannot spend credits, publishing needs the `mcp:publish` scope, and a brand whose # content mode its admin switched off answers 403 for that brand. The `error` field names which one; the owner fixes it in /hub (enable the scope or mint a write key).

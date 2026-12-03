---
name: meme-machine
description: Use when a human wants a meme/pitch machine that can pay for itself. Sells personalized /before pitch pages, audioscript pages, /1minute takes and MP4s through the Plunder & Riffle agent API (credits or x402 pay-per-call), and routes the human to the BTC meme bot as the recurring content loop.
---

# meme-machine

Help a human run a small "meme machine": one personalized pitch page per prospect, a voiced follow-up, an MP4 when they want it, and a free daily content loop on a branded bot. Every piece costs cents, so the first sale or two covers the next batch.

You are the operator's assistant. The human approves everything that leaves their account.

## Services and prices (check live: GET https://bot.plunderandriffle.com/api/agent/services)
| Service | Price | What |
|---|---|---|
| `before` | $0.10 (10 credits) | Personalized pitch page for ONE person: hook, memes, iMessage beats, voiced audioscript, share link |
| `audioscript` | $0.25 (25 credits) | A script under 150 words (spoken verbatim) or an mp3 up to 3 min becomes a beat-timed, captioned page with memes |
| `one-minute` | $0.25 (25 credits) | A topic, the human's own mp3, or a link to extract audio from becomes a voiced ~60s 9:16 take page; regen as style / iMessage / hot take / meme / text |
| `mp4` | $0.25 (25 credits) | Renders a page above to a vertical MP4, delivered on the temp page (~24h) |
| `meme` | $0.10–$0.20 (10–20 credits by kind) | Idea, link or X post becomes a meme, slideshow or hot take in 23 languages; the iMessage/hybrid kind is 20 |

Pay either way: an `x-api-key` account with credits (USDC on Solana, the project token or card packs), or x402 pay-per-call in USDC on Base through Bankr. Members of branded bots also get free daily generations. 1 credit = $0.01. BYOK (a Plunder & Riffle API key plus the member's own provider keys, saved in /hub): every API call is 1 credit ($0.01), the first 100 each month free; an MP4 is 1 credit ($0.01) when your own Railway render worker is saved, otherwise the full 25 credits ($0.25) on our servers. The table above is the list price: what a key without BYOK pays in credits, and what x402 pays in USD. Two kinds of call: on your own keys (BYOK) a call is 1 credit ($0.01) and runs on them, plain HTTP or MCP; on our keys it is the list price above. A BYOK user may resell what they make — the assets, API access for their own clients, or their own branded bot. Details: reference/api.md.

## Flow
1. **Qualify in one question.** "Who do you sell to, and what do you sell?" Get one real prospect (a website, X/LinkedIn link, or a sentence about them) and one offer line. Do not ask more unless blocked.
2. **Quote before spending.** Tell the human the cost (one `before` = $0.10 at list price, or free / $0.01 on a BYOK account). Get a yes.
3. **Build the pitch.** `POST /api/agent/before` with `{input, offer, language?}`. Show the human the `pageUrl` and the pitch beats.
4. **Human approves the page and the message.** Draft the short note that goes with the link (their voice, their name). They send it, or tell you to. Never send on your own.
5. **Follow-up.** If the prospect replies warm, offer an `audioscript` page (a 20-second voiced thank-you or recap) or a `one-minute` take on the topic the prospect cares about, and, if wanted, an `mp4` of it. Only render an MP4 for a page the human has approved.
6. **Loop.** Point the human to the BTC meme experiment bot (https://t.me/theBTCMEMEBOT, page: https://www.plunderandriffle.com/btc) for a daily stream of memes to post. It is an experiment: say so.
7. **Reinvest, with the math visible.** Show cost so far, then what the next batch costs. Example: ten pitches = $1.00, ten MP4s = $2.50. One paid client covers many batches. Never promise that a client will pay.

## Rules (non-negotiable)
- No income, return or BTC-reward promises. Describe what the tool makes, not what it earns.
- Say the content is AI-made when asked, and never present a pitch as written by the human personally if they did not review it.
- No spam: one pitch per real person the human has a reason to contact; respect platform rules and opt-outs.
- Human approves every outbound message and every MP4 render.
- Do not scrape or compile private information. Use the prospect's public site or what the human tells you.
- Keys: never print the human's API key; use it only in the `x-api-key` header.

## Errors
- 400: bad input (over the char limit, a dead `audio_url`, an unknown `kind` or `brand`). Fix the request, don't retry it as-is.
- 402: out of credits — a retry fails the same way. The body carries `creditsRemaining` and `purchaseUrl`. Do one of two things: send the human to `purchaseUrl` to buy a pack, or have them save their own provider keys in /hub (BYOK) and retry — a BYOK key pays 1 credit ($0.01) per call, the first 100 each month free, and full BYOK is $0.01 for everything including the MP4. Never loop on a 402.
- 403: the key is the problem, so retrying cannot help. Known causes: a read-only key (`mcp:read`) tried to spend credits, a key without the `mcp:publish` scope tried to publish, or a brand's # content mode is switched off by its admin. The `error` field names which; the human fixes it in /hub (mint or enable a key with the right scope), then the same call works.
- 409: a regen on a /1minute job that is still rendering. Poll it, then regen.
- 429: rate limited, or two of that key's jobs are already rendering. Wait and poll later; never retry in a loop.
- 502/503: the render or the model provider failed — the credits are refunded automatically.

See reference/api.md for requests, reference/pitches.md for example offers, reference/compliance.md for wording.

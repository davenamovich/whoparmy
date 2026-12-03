---
name: fxtwitter_post_reader
description: "Read X posts without login — the FxTwitter method: read a public X post's text, author, counts, and media via the FxTwitter and vxTwitter public APIs, with official oEmbed as fallback, when x.com is behind a login wall or domain restriction. Read-only; never like, follow, reply, post, or log in."
---

# Read X posts without login — FxTwitter method

Source: skill cards by @ojigineko_tips (shared by Dave, 2026-11-15). Use when a specific X post URL must be read and x.com is behind a login wall or domain restriction.

## Hard rules
- READ-ONLY. Never like, follow, reply, post, or log in. These methods read public posts only.
- Private or deleted posts cannot be read — say so honestly ("読めない" / "I can't read that one").
- FxTwitter and vxTwitter are unofficial, volunteer-run services; they can be down. If one fails, move to the NEXT method — never repeat a failed method.
- Report counts as "as of fetch time" — they grow slightly on every read.

## Method order (1 → 2 → 3)
### 1. FxTwitter (primary — richest data)
`https://api.fxtwitter.com/<user>/status/<post_id>` (user and post_id come from the post URL)
Returns JSON: full text, author info, likes, reposts, replies, views, media URLs.
- Quote posts: the quoted post's full text is inside `quote` — read it too.
- Videos: media carries a direct mp4 URL and a thumbnail URL.
- Fetch with `curl -sL` and parse the JSON.

### 2. vxTwitter (backup — when FxTwitter is down)
`https://api.vxtwitter.com/<user>/status/<post_id>`
Nearly the same JSON with slightly different field names (text / user_name / likes; quote is `qrt`); NO views field. Numbers can be stale (measured ~1/4 of FxTwitter's in one test) — verify exact numbers against FxTwitter when it matters.

### 3. Official oEmbed (last resort — hardest to block)
`https://publish.twitter.com/oembed?url=<URL-encoded post URL>`
Text and author only; no counts; no direct image URLs (only pic.twitter.com links inside the HTML). Fetch with `curl -sL` (-L is required — it 301-redirects; browser text fetch may fail on domain restrictions).

### 4. Account info (when the question is about a person, not a post)
`https://api.fxtwitter.com/<user>` — follower count, bio, post count, join date.

## Tips
- Photo URLs: append `?name=orig` for the original size.
- Videos: check the thumbnail first to judge content; download the mp4 only when needed.
- A trailing https://t.co/… link in the text is the media link, not body text — don't treat it as content.
- Finding posts by topic (URL unknown) is a different job: see the grok_x_search skill (Grok Build, paid plan only). Division of labor: search = Grok Build, read = FxTwitter.

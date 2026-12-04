---
name: grok_x_search
description: "Search X with Grok Build — find posts by topic or keyword when no URL is known, then read the original with FxTwitter (the fxtwitter_post_reader skill). Search = Grok Build, read = FxTwitter."
---

# Search X with Grok Build — find, then read with FxTwitter

Source: skill cards by @ojigineko_tips (shared by Dave, 2026-11-15). The four FxTwitter methods read posts whose URL is known. This skill is the fifth method: finding posts by topic or keyword when no URL is known. Division of labor: **search = Grok Build, read = FxTwitter** (fxtwitter_post_reader skill). Search to pin the URL, then read the original with FxTwitter — that is the reliable chain.

## Preconditions (Dave's side only)
- Only for a user with a paid Grok plan. Without one, skip — do not install or attempt login.
- Install: if the CLI is missing, the official x.ai installer puts `grok` at `~/.grok/bin/grok`. Inspect the installer's contents before running it.
- Login state: `grok models` — "You are logged in with grok.com" means ready.
- If not logged in: `grok login --device-code`, hand the URL and code to Dave to approve on his own device. NEVER take a password in chat, and NEVER read `~/.grok/auth.json`.
- Install and login proceed only when Dave can handle them at his own terminal.

## Search format
`grok --no-subagents --max-turns 6 --reasoning-effort low -p "<instruction>"`
The instruction MUST include: use x_search only / the topic, names, and period made concrete / a result count limit / return dates, accounts, a summary, and URLs / if nothing matches, answer "not found."

## Cost discipline
Search consumes Dave's Grok subscription quota. Narrow the scope and run it at low frequency — never as a broad or repeated sweep.

## After search
Take the chosen post URL(s) and read them with the fxtwitter_post_reader skill to verify the original text, counts, and media before reporting.

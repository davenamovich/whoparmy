# Git Search — X Search Lane (runner protocol)

Dave's order 2026-11-19: "add x search for Git search ideas." X becomes a second idea source for the Git Search board, alongside the GitHub scan. The lane finds X posts about tools/repos in the board's five focus areas, verifies each post, extracts the repo, and lands it on the board as a candidate with its X provenance — where MAKE IT USEFUL → the swarm works exactly as it does for GitHub finds.

## STANDING LANE — X → Git (Dave, 2026-11-19 evening, confirmed by tap)

This is now the standing way X posts with GitHub repos are run. It replaces chat-per-post.

**Trigger (Dave, 2026-11-19, follow-up): ANY X link Dave drops, in ANY chat, is an automatic order for this lane** — no need to say "run this," name Git Search, or explain. Muse queues it and runs the lane by default. Only exception: if the same message gives that link a different job (e.g. "just read this," "reply to this"), that instruction wins for that link.

**Dave's part — drop-box only:**
- Drop bare X URLs (batch of 5–10 is ideal), or tap "Search X" in Git Search with one narrow topic. No post text, no screenshots, no README, no explanation needed.
- Triage happens in Git Search, not chat: shortlist / dismiss / SEND TO THE SWARM on the card.
- Dave does NOT open a new chat per post. One standing control chat receives verdicts only.

**Muse's part — everything happens outside the control chat:**
- On a drop, immediately move the URLs into `~/workspace/git-search/x-drop-queue.md` and process them there / in a background worker — do not keep repo content in the control conversation.
- Data diet (hard rule): FxTwitter JSON only for the post (text/author/counts/repo link) · GitHub API metadata + README head only for the repo · never clone a repo, never paste a full README/thread/repo into chat · dedupe first against the board + `~/workspace/github-daily/seen.json` before any deeper read.
- Full analysis is written to a file (`~/workspace/vercel-board-swarm/X-ANALYSIS-<post-id>.md` or the Git Search findings file) and landed on the Git Search board via addProjects with X provenance. The file/board card IS the case — state lives there, so a chat reset/compaction loses nothing.
- Control-chat return is one line per item only: `owner/repo — ADOPT-SKILL / TAKE-IDEAS / WORTH WATCHING / SKIP — one-line reason — first step`. Nothing longer unless Dave asks.
- Posts with no concrete repo are not board candidates: one line to the dated memory log as an idea, no card, no swarm.
- No autonomous Grok sweep was authorized in this setup: searches run on Dave's tap/drop, or as ONE topic rotation folded into the existing daily GitHub scan. A recurring Grok cron needs Dave naming the cadence first.
- Nothing installs, runs, publishes, or spends from this lane without Dave's explicit approval for that specific item (standing approval gate applies).

## How a run works
1. **Search = Grok Build** (skill: ~/workspace/custom-skills/grok_x_search/SKILL.md). Command shape:
   `grok --no-subagents --max-turns 6 --reasoning-effort low -p "<instruction>"`
   The instruction must say: use x_search only · the topic made concrete · a result limit (≤10 posts per topic) · return dates, accounts, a one-line summary, and URLs · if nothing matches, answer "not found."
2. **Topics** (the board's five areas, phrased as people post about them): free VPS / self-hosting tools · AI agents & agent frameworks · API gateways / LLM proxies · automation scripts & workflows · practical bots (Telegram/Discord/etc.). Plus the standing stack interests when relevant: MCP servers, AI video tools, Hyperframes/video generation, social posting automation. One topic per grok call; never a broad sweep.
3. **Verify = FxTwitter** (skill: fxtwitter_post_reader). Every candidate post is read at its original URL before anything is recorded — real text, author, counts, and any repo link confirmed from the post itself (or its quoted post). A search summary alone never lands on the board.
4. **Extract the repo.** A candidate needs a concrete GitHub repo (owner/name) from the post, its quoted post, or the post's link. Method/workflow posts with no repo (e.g. a prompting technique) are NOT board candidates — they go to the dated memory log as ideas, not to Git Search.
5. **Dedupe** against every repo already on the board (the addProjects action dedupes; the runner also skips repos in ~/workspace/github-daily/seen.json).
6. **Write back** via the app's addProjects action with the X provenance: source X, post URL, author handle, post date, and the one-line summary as the find note. Facts come only from the verified post + the repo's own page; nothing invented.

## Cost & cadence discipline
- Grok search spends Dave's Grok subscription quota. Narrow topics, low frequency: this lane runs on Dave's tap ("Search X" in the app) or folded into the daily scan as ONE extra topic rotation — never as a repeated sweep.
- If grok answers "not found" for a topic, record the miss and move on; do not rephrase-and-retry the same topic in the same run.

## Precondition (Dave's step)
- The Grok Build CLI must be installed (`~/.grok/bin/grok`) and logged in (`grok models` → "You are logged in with grok.com"). Login is Dave's, on his device (`grok login --device-code`); never take a password in chat, never read ~/.grok/auth.json.
- Until the CLI is ready, the lane's runs fail honestly with "Grok not connected" — the app must show that state, not fake results.

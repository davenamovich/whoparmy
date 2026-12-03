# KEYS — Git Search kit

Names, purposes, routes, and verification calls only. **Never a value.**
Every value enters only through the recipient's own secure entry / the
service's own connect flow — never in chat, never in a file, never in
memory. Derived from the Space's stored replication manifest (4 rows).

| # | Service | Required? | What the Space uses it for | Where the recipient gets their own | Verification call |
|---|---|---|---|---|---|
| 1 | GitHub (OAuth / gh login) | **Required** | Every repo lane: daily scan, query search, git analysis measurement | Connect via Muse's GitHub connector OAuth — no pasted key | A GitHub repository search returns results |
| 2 | xAI (Grok) API key + paid Grok plan/login | Optional — required only for the X Ideas lane | Grok Build `x_search` finds X posts by topic (needs the owner's paid Grok plan/login for the CLI lane) | console.x.ai → API keys; Grok Build CLI login is the owner's own (`grok login --device-code` on their device) | One Grok chat completion / one `x_search` returns; `grok models` reports logged in with grok.com |
| 3 | Starimg (AI STAR) account key | Optional | Cheap LLM seats (DeepSeek / Luna class) for spawned scan/eval tasks | ai.starimg.ru → account → issue a key | One chat completion returns |
| 4 | Agent37 API key | Optional | Only if the owner runs the usefulness reviewer on their own Agent37 instance | agent37.com → sign up → create API key | Instance list returns |

**Also a login, not a key:** the Vercel Board CLI (the MAKE IT USEFUL
swarm posts its lens reviews there) — `vercel` CLI logged in via its
device flow, board access confirmed with a read before the lane is
enabled. If the owner doesn't want the swarm lane, the board still
works with the swarm buttons disabled.

A skipped optional key is recorded as Skipped; the lanes that need it
stay visibly off. Nothing in this kit connects anywhere until the
builder supplies their own keys through the routes above.

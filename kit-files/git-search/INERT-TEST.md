# INERT-TEST — static inert-without-key proof pass (kit v1.0.0, 2026-12-03)

**Scope:** static proof only — the kit's source and instructions were
grepped and read for any path that connects to the Plunder & Riffle
engine, spends, or reads a member record **without the builder's own
keys/entitlement**. A live cold-Muse rebuild is pipeline stage S7,
not this pass; nothing here was executed against a live account.

## What was checked

1. **Credential surface of the source** — grep over `source/` for
   `process.env`, `API_KEY`, `TOKEN`, `SECRET` assignments:
   **zero hits.** The Space source is keyless by construction; no key
   value, env name, or credential placeholder exists anywhere in it.
2. **Every outbound URL in the source** — the complete set is:
   `api.github.com` (public GitHub API: repo facts, README, contents,
   repository search), `api.fxtwitter.com` / `api.vxtwitter.com`
   (public X post reads), `fonts.googleapis.com` (client font CSS),
   and `github.com/<owner>/<repo>` links built from board data. **No
   P&R engine endpoint, no bridge/MCP tool call** (`save_affiliate_link`,
   `list_my_spaces`, `check_my_unlock` — zero hits in the source), **no
   payment or Whop call, no webhook.**
3. **P&R / Mnemos mentions in the source** — they exist only as
   *rubric text*: the Space Potential and stack-eval briefs name house
   assets (P&R MCP, Mnemos, Whop, …) as things a candidate repo could
   plug into, for scoring. Naming an asset in an evaluation rubric is
   not a connection to it; no code path reaches any of them.
4. **Execution model** — all lane work runs through
   `ctx.agent.spawnTask` (15 call sites in
   `source/server/src/actions.ts`): the worker is the **owner's own
   Muse**, acting through the owner's own connectors, writing back
   through the Space's `complete…` actions. The Space itself runs no
   inference and holds no keys.
5. **Data** — `sql/` is structure-only migrations; the kit carries no
   `app.db` and no owner rows. A build from this kit starts with empty
   boards; there is no member record in the kit to read.
6. **Instructions** — README / BUILD-PROMPT / KEYS / SPEC were read for
   any step that connects, spends, or reads a record before the
   builder's own setup: the only P&R connection anywhere in the
   instructions is the README's **on-ramp**, which is post-first-win,
   offered once, and itself requires the member's own bridge code →
   connect → their own keys via secure entry. The plain lane (the
   first win and every evaluation lane) needs no P&R connection at all.

## Doors that exist — and what each one stops for

| Door | What it would do | What it stops for without the builder's own setup |
|---|---|---|
| GitHub lanes (scan, search, git analysis) | Read public GitHub data | The builder's own GitHub OAuth / gh login (KEYS row 1, required) — no house GitHub credential is in the kit |
| X search lane | Find X posts by topic | The builder's own paid Grok plan + Grok login, and their xAI key for the API route (KEYS row 2) |
| Spawned scan/eval tasks on cheap seats | LLM inference for workers | The builder's own Starimg key (KEYS row 3, optional — lanes run on the owner's Muse without it) |
| MAKE IT USEFUL reviewer (Agent37 variant) | Usefulness reviews | The builder's own Agent37 instance + API key (KEYS row 4, optional); the Board-swarm variant stops for the builder's own Vercel Board CLI login |
| Super Muse column (hosted shelf, credits, invites, Affiliate Manager) | Hosted runs + member record | The member's own bridge code + connection + Whop entitlement — server-side gated by the engine, unreachable from this kit's contents |
| Replicate write-back (`completeReplicationKit`) | Records a kit job's URL on the builder's own Space copy | It validates a URL string only — it connects nowhere, spends nothing, and reads no record beyond the builder's own Space database |

**Known stale door, flagged not hidden:** the source's stored
`REPLICATION_BUILD_PROMPT` (`source/server/src/replication.ts`) is the
pre-refresh prompt (31 actions, retired here.now kit model) embedded
verbatim, and `completeReplicationKit` still enforces that older
here.now URL rule. Neither connects to the P&R engine, spends, or reads
a member record — the staleness is a delivery-model mismatch, already
flagged in README.md / SPEC.md, with the kit's refreshed BUILD-PROMPT
as the canonical build text.

## Conclusion

**PASS (static).** Assembled from this kit alone, with no P&R bridge
key and no house credentials, a builder can assemble the Space's
structure and run its lanes only through **their own** Muse, **their
own** connectors, and **their own** keys. Nothing in the kit connects
to the P&R engine, spends credits or money, or reads a member record
on its own — every such door asks for the builder's own
keys/entitlement and stops without them. The live fresh-account
rebuild that would prove this dynamically is S7 and remains
**Unverified** until it runs.

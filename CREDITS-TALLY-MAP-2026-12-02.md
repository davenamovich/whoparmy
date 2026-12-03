# Credits Tally Map — 2026-12-02 (Dave: "one token count and reconcilable")

Audit of every surface that displays or returns a credit/token count for a
member, the exact source each reads, and the fix applied. Builds on
`CREDITS-UNIFICATION-AUDIT-2026-12-01.md` (same folder, parent repo) — that
audit's store map still holds; this one traces the live 349-vs-407 split.

## Canonical ledger (decision)

**The member's engine credit balance: bot `plunder_agent_keys.credits`
(meme-loop-engine `bot/src/lib/agent-keys.ts`), on the key that authenticates
the call.** For a bridge member that is their single derived key
("Whop Content Factory" for Dave's Whop user).

Debit trace (one generation, end to end, from code):
bridge MCP `proxyToolCall` (whoparmy `src/lib/muse-bridge.ts`) reserves the
list cost against the BridgeToken budget, then calls the bot MCP with the
member's derived key → bot `reserveAgentCredits` loops
`consumeAgentCredit(agent.id)` on the authenticating key only
(`agent-keys.ts`) → `plunder_agent_keys.credits` decrements; refunds return
via `addAgentCredits` to the same key; the append-only `api_credit_ledger`
records the movement and holds no balance. Whoparmy holds NO engine balance
of its own — its `BridgeConnection.credits` is a display snapshot of the
bot number, and `User.freeGenBalance` is a separate whoparmy-only
free-generation pool the engine never reads or spends.

## The 349 vs 407 split — root cause (measured live, 2026-12-02)

Same bridge token, same minute: `get_account` returned 349 while
`support_diagnose` returned 407. Both read the same derived key. The
difference is **58 = the "links" slice of the BYOK reward**:
`splitByokReward(500)` across 6 saved-key slots = 83 per slot; the links
slot pays `83 − LINK_SAVE_FREE_GENS (25) = 58`
(`src/lib/byok-reward.ts`, `src/lib/bridge.ts:44`).

Sequence: the member's links were saved onto the bridge record, so
`check_my_unlock` began reporting `links.saved = true`. The next
`getBridgeAccountView` — which `support_diagnose` calls
(`src/lib/support/tools.ts:90`) and /bridge-code renders — runs
`syncByokRewards`, which **grants** that pending 58 onto the engine key
(bot `POST /api/bridge/whop/grant`, idempotent per externalId) and shows
the post-grant 407. `get_account` is a pure read and had shown the
pre-grant 349 moments earlier. Re-measured after the grant landed:
`get_account` = 407, `support_diagnose` = 407, twice in a row. The numbers
reconcile once the grant lands — the defect is that one "read" path
mutates the balance while another doesn't, and the grant was never
written back to the whoparmy snapshot (below).

## Where 325 lives

No surface the agent can read returns 325 today (checked: bridge
`get_account`, `support_diagnose`, `get_usage`, `check_my_unlock`).
The only whoparmy field that produces a 325-scale, member-visible number
is **`User.freeGenBalance`** — the free-generation pool, built from
+25 increments (`LINK_SAVE_FREE_GENS`, `src/lib/bridge.ts:275-281`: the
saver's first link save and their referrer each earn 25; credit packs and
admin/referral grants also land here via `src/lib/credit-grants.ts`).
13 × 25 = 325 is exactly the shape of that pool for Dave (his own first
save + referrer payouts across his recruits, plus any pack/admin grants).
It is displayed as the "Free-gen pool" in admin member-lookup
(`src/lib/member-lookup.ts:65`) and the admin dashboard totals it
(`src/app/admin/page.tsx`). It is NOT engine credits and the engine
cannot spend it. Dave's exact live `freeGenBalance` value is
**Unverified** from the agent environment (whoparmy DB is a
Railway-volume SQLite file; member-lookup needs an operator session) —
confirm in Admin → Member lookup, where it sits beside the engine view.

## Surface map

| Surface | Source it reads | Count type |
|---|---|---|
| Bridge MCP `get_account` (bot) | `plunder_agent_keys.credits` of the derived key, live | **Canonical** |
| Bridge MCP `check_my_unlock` | bot unlock diagnosis on the derived key; MP4 quote only, no balance | Quote, not a count |
| Bridge MCP `get_usage` | bot `api_credit_ledger` sums for the key, per day | Labeled usage sub-count |
| `support_diagnose` / `support_report` snapshot | whoparmy `getBridgeAccountView().credits` = fresh bot whop/key credits, then post-BYOK-grant value | Canonical, but the read can grant (see root cause) |
| /bridge-code + /api/bridge/account | `getBridgeAccountView` (same as above) | Canonical (post-grant) |
| /api/bridge/key-status GET | whoparmy `BridgeConnection.credits` snapshot — written by `getMemberEngineKey` and by charged bridge calls, **was NOT written after BYOK reward grants** | Snapshot of canonical — **fixed in this change** |
| /bridge-code "Your connections" rows | `BridgeToken.spentCredits / budgetCredits` (whoparmy DB) | Connection budget sub-count — relabeled "budget credits" in this change |
| Bridge token mint budget | member's engine-balance snapshot at mint, clamped to 5000 (`mintBridgeToken`) | Budget cap, labeled as budget |
| Bot MCP `get_account` / `/api/agent/me` (house key) | `plunder_agent_keys.credits` of the authenticating key | Canonical **for that key's member record** |
| Telegram /credits, Hub key rows, bot admin directory | per-key `credits` rows | Per-key (admin-correct, no per-person total) |
| Admin grant-credits panel | `User.freeGenBalance`, labeled "free-gen pool" in the UI | Separate pool, labeled |
| Admin member-lookup | BOTH: "Free-gen pool" = `freeGenBalance`, engine view separately | Two labeled numbers |
| Admin users/spend panel | `freeGenBalance` under a "Free-gen pool" header but the cell said "{n} credits" | **Mislabeled — fixed in this change** |
| Admin dashboard totals | sum of `User.freeGenBalance`, captioned "(User.freeGenBalance)" | Separate pool, labeled |
| Mission Control Engine tile (Space) | member's own MCP `get_account` read at build/open; shows "No balance read" when the connection returns none | Canonical via MCP |
| War Room / referrals | `freeGenBalance` | Separate pool |

## Cross-record split (NOT fixed here — Dave's call)

Credits are per key, and one person holds several member records. Dave's:
Telegram member 745596535 keys "Dave" 1,700 + "Super Agent (Joe)" 199 =
1,899; bridge member −3 key "Whop Content Factory" = 407 (was 349);
house member −1 excluded by design (Dec 1 census, audit Phase 3).
Pooling across the bridge↔Telegram records exists in bot branch
`fix/credits-unify-2026-12-01` (member-link, totals conserved 2,248) and
is **not merged** — Dave held the merge ("run the link" is his call).
No read-layer change in whoparmy can sum records the bot itself does
not link, so this change does not pretend to. Within the bridge record
itself (the member-facing onboarding path), there is exactly one key
and one count, and every whoparmy surface now reads or snapshots it.

## Fixes applied (read layer only, whoparmy)

1. `getBridgeAccountView`: a successful BYOK reward grant now also
   persists the post-grant balance to the `BridgeConnection` snapshot,
   so snapshot readers (key-status GET) reconcile with the live view
   and `get_account` instead of lagging one grant behind.
2. Admin users/spend panel: the free-gen pool cell no longer says
   "credits" — it reads "free-gen pool" with the pool named.
3. /bridge-code connection rows: "{spent} of {budget} credits used" →
   "{spent} of {budget} budget credits used on this connection" — the
   token budget is a cap, not the balance.

No balances were migrated or mutated by this change, no pricing changed,
no generation cost changed. The reward-grant-on-view behavior itself
(idempotent, per Dave's 2026-11-24 BYOK reward design) is unchanged —
flagged for Dave below because it makes two same-minute reads differ
until the grant lands.

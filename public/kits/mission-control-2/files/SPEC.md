# Mission Control — Build Spec (kit v1.0.0)

Slug: `mission-control-2` · Space name: "Mission Control" · Kit version: see `VERSION`

**Provenance.** Part II of this file is the exact build spec audited
2026-11-25 line-by-line from the live `mission-control-2` Space — it is
the canonical build spec and it wins over any summary. Part I is the
kit v1.0.0 structural layer Dave ordered on 2026-12-02: the MCP
data-source rule and the Affiliate Manager view. Where Part I states a
data source for a panel, it is naming the read Part II's
personalization step already requires — it adds no second path.

**Read first:** `NEW-MUSE-DIRECTION-v2.md` (front door: canonical-build
ruling, build order, stop-don't-improvise rules), then this file, then
`BUILD-PROMPT.md`.

---

# Part I — Kit structural rules (v1.0.0)

## 1. THE DATA-SOURCE RULE — Mission Control pulls from the MCP (hard requirement)

**Every live value in Mission Control comes through the member's own
P&R MCP connection** — the bridge connection (permanent since the
2026-12-02 bridge ship: the token lives until revoked; there is no
7-day expiry). There is **no second data path**: nothing hard-coded,
nothing scraped from websites, nothing remembered from a previous
session, nothing copied from the example owner. A value with no MCP
source renders the panel's **honest empty state** — never a fabricated
one.

The wiring, panel by panel:

| Panel / value | MCP source (the member's own connection) |
|---|---|
| Unlock rows (all five states) | `check_my_unlock` |
| Engine tile — credits, render rate | `check_my_unlock` + the account/credits read on the same connection |
| Starimg card — key-saved state | `check_my_unlock` (same read as the Unlock LLM row); balance/usage only when the member's own Starimg key's API answers |
| My Links & Rotator — link cards, counts | `list_my_offers` (links used exactly as returned, never hand-typed) |
| Money Lanes — affiliate/rotator status | `list_my_offers` + the member's rotator state on their record |
| Brand / business personalization | `get_brand_default`; Step-1 research via `research_brand` |
| My Army — agent roster, Telegram agent state | the member's real registered agents on their record; Telegram awake state + last `/start` round-trip via `get_my_agent` (provisioning via `provision_my_agent`) |
| Spaces the member holds | `list_my_spaces` |
| Production — gateway-produced pieces and their results | `run_space_action` / `get_space_result` through the gateway; finished pieces from the member's own record |
| Affiliate Manager view (Part I §2) | `get_affiliate_kit` (free, member-scoped); writes only via `save_my_offer` / `save_affiliate_link` |
| Unlock saves / disconnects | `save_my_key` / `delete_my_key` (secure entry only — values never pass through the Space or this kit) |

Two honest exceptions, both *inside* the member's own account, not data
paths around the MCP: the Clip Desk ledger is Mission Control's own
`submissions` table (Part II §6–§7), and dispatch goes by slug into
sibling Spaces in the same account (`clip-desk`, `seo-audit-stage`) —
Spaces call each other by slug, inside the same account only.

**Verification duty:** after building, re-read each panel's values
through the MCP and confirm the board shows the *read* values, not
build-time assumptions (BUILD-PROMPT Step 5, item 5).

## 2. Affiliate Manager — a first-class view in the shell

**Structure (per the canonical sources — read this before building):**
Affiliate Manager is **not a separate Space and not a gateway Space**
— it does not appear in `list_my_spaces` and needs no gateway wiring
to function. It is a **view in the same Super Muse shell as Mission
Control, over the member's own MCP record** — the same way Mission
Control itself works. It unlocks by the member's Whop code (the
pay-it-forward chain: the member's Whop signup saves their affiliate
code, and that unlocks the Manager, a free Space in the shell). A
member only ever sees **their own** Manager: every read goes through
their connection against their record; there is no shared manager to
leak from.

**What the view renders — all from `get_affiliate_kit`** (free,
member-scoped, through the member's own connection):

- **One kit card per saved offer:** offer name + `why`; attribution
  kind (`page-ref` / `invite-code` / `saved-link`); the campaign
  landing-page block when present (URL, button state `yours` vs
  `house` — "house" means the member hasn't saved their link for that
  step yet; the save step is `save_my_offer` for that step — and
  30-day views / visitors / clicks, read live); channel links
  (`links.post` / `dm` / `profile` / `landing`) with copy buttons;
  `posts` (ready copy, no links), `dmScript`, `profileLine`, each with
  a copy button; `media` images when present — when `mediaNote` is
  set, show it as the honest copy-only state, never placeholder art.
  For the Muse offer, the `giveawayHook` line is the card's promo
  strip.
- **Links are never typed or edited in the view.** They are the
  record's own URLs + UTMs and change only through the save tools
  (`save_my_offer`, `save_affiliate_link`). Additional free-form links:
  **first 5 free, then $1/month each** — the Whop billing product for
  paid links is not yet created, so paid links are **not open yet**;
  show that state honestly rather than a dead buy button.
- **Giveaway panel** (from the kit's `giveaway` block): "You hold" —
  each held grant with tier label and cap in weighted tokens; `used`
  renders when tracked, and **null renders as "usage not tracked
  yet", never 0**. "Your recruits get" — the `recruitsGet` line,
  verbatim. When `cabinetWarning` is set, show it as a warning banner
  and do **not** render the recruits-get line as a promise (the
  giveaway is paused / re-verifying).
- **Missing section:** `missing[]` services named, each with its save
  step — never a house link standing in for the member's own.
- **Attribution is three layers — vendor / Whop / P&R refCode —
  never merged; first arrival wins.** The view shows the member's own
  refCode and referral links from their record only.
- **Money honesty:** earnings and lane state come from the member's
  own record; anything simulated is labeled **SIMULATED**, always
  (the same rule as Money Lanes, Part II §4.7).

**Placement:** Money Lanes (Part II §4.7) carries the Manager's status
summary on the home view (affiliate links live · rotator running ·
wallet state). The full Manager view is a first-class view in the
shell, reached from Mission Control, built in the same pass
(BUILD-PROMPT Step 4B) — not a footnote and not a later add-on.

**Population:** onboarding's Unlock 1 reads `list_my_offers`, builds
the starting link set from the member's **own** refCode (house-default
links are marked pending, never passed off as theirs), saves each link
to their record, and reads back — from that moment their Affiliate
Manager has real content: theirs.

---

# Part II — The exact build spec (canonical, verbatim)

# Mission Control — EXACT BUILD SPEC

This is the spec the ready-made prompt was missing. It was audited 2026-11-25 line-by-line from the live Space: slug `mission-control-2`, full-stack (React client + server actions + SQLite via Drizzle), client `App.tsx` 1,126 lines, server `actions.ts` 292 lines, `schema.ts` 39 lines, `theme.css` 84 lines. **Build to this spec, not to a summary of it.** Where this spec and your instincts differ, this spec wins — it is the build Dave approved.

---

## 1. What Mission Control is

Every Plunder & Riffle member gets **their own** Mission Control inside **their own Muse** — it is a module of their setup, not a separate app, not a shared/house surface, never a website they manage. It is the one panel where the member sees and steers their agent army: roster, approvals, production, their saved links and rotator, their unlocks (their own keys on their own engine record), money lanes, their ladder stage, engine credits, and a Clip Desk intake whose Submit **really dispatches** into Clip Desk (and into SEO Audit Stage when the SEO toggle is on).

## 2. Design contract — exact tokens (do not substitute)

P&R navy / gold / teal. Serif display for the brand mark and hero title: `Georgia, 'Times New Roman', serif`. Radius `14px` on cards (`--radius`), `10px` on inputs/buttons/rows. Signature rule under every section heading ("SigRule"): a 34px × 2px gold bar, a 8px gold diamond (rotated square), then a 1px gold line at 35% opacity filling the rest.

| Token | Light | Dark (`prefers-color-scheme: dark`) |
|---|---|---|
| `--bg` | `#edf1f4` | `#060f1a` |
| `--surface` | `#ffffff` | `#0d2136` |
| `--surface-2` | `#f6f8f9` | `#0a1a2c` |
| `--text` | `#10222f` | `#eaf1f6` |
| `--ink-2` | `#3d5568` | `#b8c9d6` |
| `--dim` | `#6b8296` | `#8aa2b5` |
| `--border` | `#d3dde3` | `#1e3a52` |
| `--line-strong` | `#b9c9d3` | `#2b4d6b` |
| `--navy` / `--navy-2` / `--navy-3` | `#0b1d33` / `#12293f` / `#1a3a56` | same |
| `--gold` / `--gold-bright` / `--gold-soft` | `#c9a227` / `#e6c34a` / `#f3e3a1` | same |
| `--teal` / `--teal-bright` | `#0e7c7b` / `#14a39e` | accent `#14a39e` |
| `--green` / `--green-bg` | `#178a4c` / `#e2f4e9` | green-bg `#0f2f22` |
| `--amber` / `--amber-bg` | `#b45309` / `#fdf0d5` | amber-bg `#33240c` |
| `--red` | `#b42318` | same |

Type scale: section H2 = 21px extrabold tight; body 13.5–14.5px; small/meta 12–13px. Page container: max-width 1180px, 20px side padding (14px on phones). Phone tap targets ≥32px (44px on primary controls). Badges are pills with a 7px dot; tones: green, amber, navy (gold-bright text), quiet (surface-2 + border), red. Status dots pulse only on live/working states.

## 3. Page layout — exact order

1. **Hero** (full-bleed navy band, 4px gold bottom border): left = gold `P&R` serif mark in a 56px gold tile + H1 "Plunder & Riffle" (serif, white, 30px) + line "**Mission Control** · Your army, your links, your call." + pill badge `● STAGE 1 · ASSISTED` (gold outline) — the stage text comes from the owner's actual ladder stage. Right = gold button **Review today's output** (anchors to #production) + small line under it with the owner's real count of pieces rendered today/tonight ("3 pieces rendered tonight" in Dave's copy — a new owner with none gets no such line, or an honest "Nothing rendered yet").
2. **Two-column zone** (`xl`: main 1fr + 330px rail; below `xl` the rail comes FIRST — mobile collapse order is hero → approvals → army → clip desk → production):
   - **Main column, in order:** My Army → Clip Desk panel → Production.
   - **Rail:** Approvals (sticky on `lg`+, teal 4px top border).
3. **Full-width stack, in order:** My Links & Rotator → Your Unlocks → Money Lanes + The Ladder (side-by-side pair on `lg`) → Utility row (Engine tile + Starimg card) → Footer line: gold diamond + "Nothing publishes, sends, or spends without your tap. Receipts live on the pieces in Production."

## 4. Sections — exact content rules

### 4.1 My Army
One card per agent the owner actually has, plus one dashed **Build a new agent** card, in a 2-column grid (`lg`). Agent card: 46px initial-mark tile (serif; teal for the content agent, navy-3 for outreach-type, gold/navy-text for BTC Barry-type public agents), name (18px bold), role line, badge row (status badge — Working = green pulsing / Idle = quiet / Live = green — plus `Stage 1 · Assisted` quiet badge with the owner's real stage), an output strip (52×38 gradient thumb + label `Latest output` / `Standing rule` / `Rotator` + the real latest output text), footer row (status dot + status line, and right-aligned `<action> — in your Muse`). Agent actions do NOT happen on the web — the card says so ("Open agent — in your Muse"). Build-a-new-agent card copy: "Tell your Muse the job in plain words — it builds the agent, registers it, and it lands on this roster with its first assignment." Button: "Start with your Muse" → after tap, an inline note: "Open your Muse and describe the job — your new agent will appear here once it's verified live." **A new owner with no agents sees ONLY the build card — never Dave's three agents.**

### 4.2 Clip Desk panel — THE functional panel (build it exactly; see §6–§7)
Heading "Clip Desk" + navy badge "New video". Intro copy (verbatim pattern): "One video link in — Send dispatches it to Clip Desk, where the job is created and its executor starts on submission. The ledger below is the receipt: the real Clip Desk job number when it lands, or the honest reason it didn't. Finished pieces land in Production below; nothing publishes without your tap in Approvals."

Form card fields, in order:
- **Video link** (url input, placeholder "Paste a YouTube, TikTok, Instagram or X video link…"). Live helper line under it: on error, red "Paste the video link first — that's the one input the lane needs." / "That doesn't look like a full link — paste the whole URL."; on recognized host, "Looks like a **YouTube** link — the lane takes it from there." (platform names per §7 detection); otherwise "Paste the link for this video — the lane takes it from there."
- Two-column row: **Who's this for? (optional)** text input (placeholder "Prospect or business name") + **Lane** select with exactly three options: `Your Clips — Best Of` / `Your Clips — /Before piece` / `Sitdown Reaction` (default Best Of).
- **Angle / notes (optional)** textarea, 2 rows, placeholder "The hook, the moment to lead with, anything your Muse should know…"
- **SEO toggle block** (surface-2 box): title "Run SEO audit on submission", copy: "With this on, submitting also queues the 50-check SEO audit in SEO Audit Stage for this video's prospect — it fires the moment you submit, not on the 15-minute drain. Leave it off for a clip-only job." Switch (52×30, teal when on), **default ON**, with a live status line: on = "SEO on — audit runs on submission · 15-min backstop" (teal, bold); off = "SEO off — clip only, no audit queued".
- Submit row: teal button **Send to Clip Desk** ("Dispatching…" while pending) + note "Dispatch starts on submission · the outcome lands in the ledger below". On success the URL/prospect/notes fields clear and the board refreshes.
- **Ledger** ("Sent from Mission Control" + count pill): empty state (dashed box): "Nothing sent yet. Paste a link above and send it — the dispatch result lands here with the real Clip Desk job number." While any row is dispatching: "N dispatching — this list refreshes itself". Each row: video URL as a teal link (new tab), **Retry dispatch** button only on `failed`/`partial` rows, meta line `Platform · Lane label · Prospect · Mon D, H:MM`, status chip (§7), SEO badge (`SEO audit · running on submission` / `SEO audit · queued · 15-min backstop` / `SEO audit requested` / `Clip only`), and the dispatch note when present.
- Loading state: heading + "Loading your dispatch ledger…". Error state: heading + red "The dispatch ledger didn't load — reload the page to try again. Nothing was submitted."

### 4.3 Production
Heading "Production" + sub from the owner's real output (Dave's: "Tonight's renders — posted to Facebook groups, receipts on every piece."). Card grid (`md` 2-col, `xl` 3-col): gradient thumb (132px) with `MP4` tag, play disc, destination label bottom-left; title; footer = status badge + right-aligned receipt line `Receipt · 1 credit` (the owner's real per-piece credit cost — 1 credit with own renderer, 25 on house servers; never invent a receipt). **New owner: honest empty state. Never Dave's three pieces** ("Work Memes — printer & tabs piece", "Restaurant Owners — menu-panic piece", "Wholesome Memes — dog-cheese piece" are Dave's, shown here only so you recognize what NOT to copy).

### 4.4 Approvals rail
Card with count pill. Calm/empty state (the default for a new owner): 52px green ✓ disc, "**Nothing waiting.** Your army brings posts, sends and spends here for your tap — nothing clears itself." When items exist in the owner's real flow they list here for per-item approval. Nothing auto-clears, ever.

### 4.5 My Links & Rotator
Sub: "<N> links saved — the only links your army promotes." where N = the owner's real `list_my_offers` count. Rotator bar (navy): pulsing green dot + "**Rotator running** · <rotator name> — <scope line>" from the owner's real rotator (Dave's is "Barry's Ride — DH Media links only"; a new owner's bar reflects THEIR rotator or an honest not-running state). Link cards grid (2-col → `md` 3 → `xl` 4): green dot + name (truncate) + one-line description — **one card per link returned by `list_my_offers`, using the links exactly as returned, never hand-typed, never Dave's 12** (Muse Invite / Fish Audio / Upload Post / Railway / Bankr / Polyshares / Amelia / Agent37 / Temu / Whop / DH Media / Freebuff are Dave's).

### 4.6 Your Unlocks
Sub: "Your own keys, saved on your engine record — read live every time this opens." Banner when all five are saved: green check + "**All five unlocked** — full BYOK at your 1-credit rate." (Only when true.) Exactly five rows, each: green ✓ disc (or the honest locked state), title, description, status badge, and a **Disconnect** button that expands the honest note: "Disconnect is your tap in your Muse — ask it to remove this save and this row re-reads your record." (Disconnect happens via `delete_my_key` in the owner's Muse, not in the Space.) The five rows:
1. **My links** — "<N> saved · Unlocked"
2. **My LLM key — Starimg** — "Saved · Unlocked"
3. **My Giphy key** — "Saved · Unlocked"
4. **My Agent37 renderer** — "Own render worker · MP4 renders at 1 credit · Unlocked"
5. **My Fish Audio key** — "Saved · Unlocked"
Every row's state comes from the owner's `check_my_unlock` read. **Never hard-code Unlocked.**

### 4.7 Money Lanes
Rows: **Affiliate links** (✓, "<N> saved links, live in your army's hands", Live badge) · **Rotator** (✓, rotator scope line, Running pulsing badge) · **Agent wallet** ($ disc, "Simulation only — no real funds move yet", dashed **SIMULATED** badge — this label stays until real payments exist on the owner's record; never present simulated money as real) · **DH Media** onboarding card (₿ disc, Onboarding badge; rows "BTC payout wallet — Not yet — your Muse gets it from you at the step" and "$10 Launch pack · 100 credits — Not yet"; explainer: "Your Muse creates the account with you watching — your email + your BTC wallet — then clicks the $10 pack and shows you the QR on screen. You scan and send $10 USDT (TRON) from your own wallet, and your 100 credits land. The step itself runs in your Muse.") — include the DH Media card only in the owner's real onboarding state. **Have ready — all optional** box: "~$40 in USDT (TRON) covers the paid steps: DH Media $10 + the Starimg token pack ~$23.68, with a little spare." / "Holding other crypto instead? Your Muse walks you through converting it via ChangeNOW." / "Starting with less is fine — and the LLM can run free on Cheaper Inference instead. Either works." + chips: "Agent37: add a card → $5 compute" · "Giphy: free" · "Fish Audio: $10 lasts about a month".

### 4.8 The Ladder
Three rungs with numbered discs and a connecting line; current rung gets gold fill + navy `Current stage` badge:
1. **Assisted** — "Your army does the work; every post, send and spend waits for your tap in Approvals."
2. **Scheduled** — "Next: arm a schedule inside a budget you set — your army runs it on time, still inside your limits."
3. **Autonomous** — "Your army runs end to end on the rules you've proven at the earlier stages."
The owner's current stage is marked from their real stage (new owners: Stage 1).

### 4.9 Utility row — Engine tile + Starimg card
Grid `lg`: 1fr / 1.6fr. **Engine tile** (surface-2): label `ENGINE`, big line "<credits> **credits · last read <when>**" from the owner's real balance read (Dave's showed "2,754 credits · last read tonight" — never copy the number), sub "100 Points = 1 generation", then **Top up**: three link-buttons to the real Whop credit packs — `1,000 credits · $10` → https://whop.com/checkout/plan_ro5V6OiZJrHid · `2,500 credits · $25` → https://whop.com/checkout/plan_Ldt5UzDhP45JC · `5,000 credits · $50` → https://whop.com/checkout/plan_I7PCObvkA1ZUQ — plus note "Credits land automatically after checkout. The packs go live when the credits product is made visible on Whop." **Starimg card** (gold 4px top border): title "Starimg" + green badge "Key saved ✓" (only when the owner's record says so), copy "Your inference console. Your army runs on your Starimg key through the API — the console itself lives on Starimg's own site.", gold button **Open Starimg ↗** → https://ai.starimg.ru/ in a new tab, note "Starimg opens in its own tab — their site blocks embedding." **There is NO iframe. Never embed Starimg.**

## 5. Personalization — the step the generic prompt skipped

Before first delivery, the recipient's Muse fills EVERY panel from the new owner's own live reads and real state, in this order:
1. Connect P&R MCP on the owner's own key/bridge (plunder-and-riffle skill, Lane 1 or 2). Prove it: `check_my_unlock`, `list_my_offers`, `get_brand_default` — report each in one line.
2. Links & Rotator + Money/Affiliate counts ← `list_my_offers` (exact links as returned).
3. Unlock rows + render rate + Engine credits ← `check_my_unlock` and the account/credits read.
4. My Army ← the owner's real agents (their onboarding agent first). None yet → build card only.
5. Production ← the owner's real finished pieces with real receipts. None yet → honest empty state.
6. Ladder stage, DH Media onboarding state, wallet state (SIMULATED until real) ← the owner's real record.
**Dave's values are the shape, never the content.** Any panel that cannot be read live ships in its honest empty/calm state — never filled with sample data presented as real.

## 6. Server — exact contract

Full-stack Space, slug `mission-control-2`, name "Mission Control". ONE app table `submissions` + `settings` + `replication_kits` (full DDL/columns in SCHEMA.md). Four app actions + the replication trio (full signatures in SCHEMA.md): `getBoard`, `submitClip`, `recordDispatchResult`, `retryDispatch`, `getReplicationManifest`, `queueReplicationKit`, `completeReplicationKit`. The stored replication manifest (this kit's MANIFEST.json) is saved into `settings` at build time, and the header carries the **⧉ Replicate** button (top-right, mobile-visible) whose panel renders only from that manifest.

## 7. Dispatch logic — exact

- **Platform detection** (server on insert; same logic drives the client's helper line): host contains `youtube.com` or is `youtu.be` → YouTube; `tiktok.com` → TikTok; `instagram.com` → Instagram; `x.com`/`twitter.com` → X; `facebook.com`/`fb.watch` → Facebook; URL path (before `?`) ends `.mp4` → Direct MP4; else `""`.
- **submitClip**: validate (URL ≤2000, lane enum, prospect ≤200, notes ≤1000, seoEnabled default false) → insert as `dispatching` → spawn relay (EXECUTOR.md has the verbatim relay assignment) → return `{ id, spawned }`. Spawn failure → row `failed` with the relay-didn't-start note.
- **Status chips**: `dispatching` → amber pulsing "Dispatching…" · `dispatched` → green "In Clip Desk · job #<id>" · `dispatched_seo` → green "In Clip Desk · job #<id> · SEO audit job #<id>" (or "SEO audit queued") · `partial` → amber "Partially dispatched" · `failed` → red "Dispatch failed".
- **Polling**: refetch `getBoard` every 5s only while any submission is `dispatching`.
- **No cron. No other tables. No keys in the Space.**

## 8. Rules (non-negotiable)

- Nothing publishes, sends, or spends without the new owner's explicit approval for that specific item.
- No key values anywhere — manifest, panel, prompt, kit, or Space. Keys enter only via the owner's secure entry, onto their own record.
- No private data from the original: no submission rows, no links, no unlock state, no credits, no agents, no production pieces.
- Money is labeled **SIMULATED** until real payments exist on the owner's record.
- Honest labels only: a panel that doesn't dispatch, read live, or exist yet says so. Overclaiming a dispatch is the exact defect this rebuild exists to fix.
- Sibling Spaces are called by slug (`clip-desk`, `seo-audit-stage`) — if they don't exist in the owner's account yet, build them from their kits first and say so; Mission Control's dispatch honestly failing with Retry is correct behavior until then, faking ids is not.

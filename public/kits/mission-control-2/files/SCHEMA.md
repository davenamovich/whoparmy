# Mission Control — Schema summary + action contract

Source: audited 2026-11-25 from the live `mission-control-2` source (`server/src/schema.ts`, `server/src/actions.ts`). Structure only — no rows, no submissions, no account state travel.

## Schema — ONE real table, plus the replication pair

### `submissions` (the dispatch ledger — the only app table)

| Column | Type | Notes |
|---|---|---|
| `id` | integer PK autoincrement | |
| `video_url` | text, not null | the one input |
| `platform` | text, default `""` | auto-detected server-side from the URL host: YouTube / TikTok / Instagram / X / Facebook / Direct MP4 / `""` |
| `lane` | text enum, not null | `your_clips_bestof` · `your_clips_before` · `sitdown` |
| `prospect_name` | text, nullable | optional "Who's this for?" |
| `notes` | text, nullable | optional angle / notes |
| `seo_enabled` | integer boolean, not null, default false | the SEO toggle |
| `status` | text enum, not null, default `dispatching` | `dispatching` · `dispatched` · `dispatched_seo` · `partial` · `failed` |
| `clip_job_id` | integer, nullable | real Clip Desk job id, written back by the relay only |
| `seo_business_id` | integer, nullable | from `queueAudit` |
| `seo_audit_id` | integer, nullable | from `queueAudit` |
| `seo_job_id` | integer, nullable | from `queueAudit` |
| `seo_dispatched` | integer boolean, nullable | `queueAudit`'s dispatched flag, verbatim |
| `dispatch_note` | text, nullable | the relay's honest 1–2 sentence outcome |
| `created_at` / `updated_at` | integer timestamp_ms | rendered viewer-local |

### `settings` + `replication_kits` (replication standard only)

`settings` = key/value, holding the stored replication manifest. `replication_kits` = kit assembly jobs (status queued/assembling/done/failed, kit download URL, note).

### What is NOT a table

My Army, Approvals, Production, My Links & Rotator, Your Unlocks, Money Lanes, The Ladder, and Engine/Starimg are **rendered panels**, personalized by the owner's Muse from live P&R MCP reads (`list_my_offers`, `check_my_unlock`, `get_brand_default`) and the owner's real agents/production. A copy that invents database tables for them, or seeds them with Dave's values, is wrong.

## Published actions (full contract)

### `getBoard { limit?: int 1..50 = 50 }`
→ `{ submissions: Submission[], counts: { total, dispatching, dispatched, failed } }` — newest first. `dispatched` count includes `dispatched_seo`.

### `submitClip { videoUrl: url ≤2000, lane: enum, prospectName?: ≤200, notes?: ≤1000, seoEnabled: boolean = false }`
→ `{ id, spawned }`. Inserts the row as `dispatching` (platform auto-detected), then **immediately** spawns the dispatch relay (see EXECUTOR.md). If the spawn fails, the row is marked `failed` with the reason in `dispatch_note` and Retry is offered.

### `recordDispatchResult { id, status: dispatched|dispatched_seo|partial|failed, clipJobId?, seoBusinessId?, seoAuditId?, seoJobId?, seoDispatched?, note? ≤2000 }`
→ `{ ok: true }`. The relay's write-back only. Sets exactly the fields above; ids are never invented — a leg that returned no id writes nothing for that leg and explains itself in `note`.

### `retryDispatch { id }`
→ `{ ok: true, spawned }`. No-op if already `dispatching`. Otherwise resets the row to `dispatching`, clears `dispatch_note`, re-spawns the relay. The relay reuses an already-created Clip Desk job for the same video instead of duplicating it.

### Replication trio (house standard)
`getReplicationManifest {}` → the stored manifest · `queueReplicationKit {}` → kit job row · `completeReplicationKit { … }` → write-back of the assembled kit URL/status. Plus a **⧉ Replicate** button, header top-right, mobile-visible, whose panel renders ONLY from the stored manifest.

## Lane mapping (exact)

| Form lane | Clip Desk call |
|---|---|
| Your Clips — Best Of (`your_clips_bestof`) | `addYourClip { sourceUrl, character: "Joe", followFormat: "bestof" }` |
| Your Clips — /Before piece (`your_clips_before`) | `addYourClip { sourceUrl, character: "Joe", followFormat: "before" }` |
| Sitdown Reaction (`sitdown`) | `addSitdownJob { sourceUrl, character: "Joe", mode: "commentary" }` |

SEO on → also `queueAudit { input }` on `seo-audit-stage`, where `input` = the prospect name if given, else a business identified from the video itself — never an invented business/city/URL; if none can be identified, that leg is skipped and the note says exactly that.

# Mission Control — Executor + dispatch definitions

Source: audited 2026-11-25 from the live `mission-control-2` server actions. **There is no cron for this Space.** If a build adds one, or omits the relay below, it is not this build.

## The dispatch relay (the heart of the Space)

`submitClip` does two things in one call: (1) insert the `submissions` row as `dispatching`; (2) **immediately** spawn a relay agent task:

- Mechanism: `ctx.agent.spawnTask(message, { expectsAction: "recordDispatchResult", dedupeKey: "mission-control-submit-<id>" })` — the same cross-Space dispatch mechanism Clip Desk itself uses for its Studio relay. There is NO server-to-server action channel between Spaces; the spawned relay is the channel.
- The relay's assignment (verbatim structure — reproduce it, do not paraphrase it away):
  1. **Clip Desk (always):** invoke, via `artifact.invoke_action`, `addYourClip` on slug `clip-desk` with `{ sourceUrl, character: "Joe", followFormat: "bestof" | "before" }`, or `addSitdownJob` on slug `clip-desk` with `{ sourceUrl, character: "Joe", mode: "commentary" }` for the Sitdown lane. Adding the job IS the dispatch — Clip Desk spawns its own executor on submission. Capture the returned job id.
  2. **SEO Audit (only when the toggle was ON):** invoke `queueAudit` on slug `seo-audit-stage` with `{ input }` = prospect name if given; otherwise a business/creator identified from the video itself (title/channel/description) as `"<business name>, <city>"` or their website URL — ONLY from what the video actually shows. If no business can genuinely be identified, skip this leg and say exactly that in the write-back note. Never invent a business, city, or website. Capture `businessId`, `auditId`, `jobId`, `dispatched` verbatim.
  3. **Write back:** invoke `recordDispatchResult` on slug `mission-control-2` with the ids above and status: `dispatched_seo` = clip created AND audit queued · `dispatched` = clip created, SEO off · `partial` = clip created but SEO leg failed/skipped · `failed` = clip could not be created. Plus `note`: 1–2 honest sentences. Never claim a dispatch that did not return an id.
  4. On a retry, if this exact video URL is already queued in Clip Desk from this submission, reuse that job's id instead of creating a duplicate.
- If the spawn itself throws/fails: the row is updated to `failed` with note `The dispatch relay didn't start (<reason>). Nothing was sent to Clip Desk — tap Retry to dispatch again.`
- The relay works quietly and sends no chat report.

## Client polling

`getBoard` is polled every **5 seconds only while** any visible submission is in `dispatching`; otherwise the board loads on page load and after each submit/retry (query invalidation). No background refresh, no cron.

## Dependencies that must exist in the same Muse account

| Slug | Why | If missing |
|---|---|---|
| `clip-desk` | The dispatch target for every submission | Dispatch honestly fails → row `failed` + Retry. Build Clip Desk from its replication kit first. |
| `seo-audit-stage` | The `queueAudit` target when SEO is on | Clip leg still dispatches; row lands `partial` with an honest note. |

## The known broken pattern (do not replicate it)

The first Mission Control (static, slug `mission-control`) had a Clip Desk panel whose Submit only created a local in-session card and copied a brief, while its labels claimed dispatch had started. Dave rejected that and ordered the full-stack rebuild. **Any copy whose Submit does not insert the ledger row AND spawn this relay is that broken pattern, whatever its labels say.**

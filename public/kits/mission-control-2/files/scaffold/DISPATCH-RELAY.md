# Dispatch Relay — the pattern (Mission Control scaffold)

The verbatim relay definition lives in [`../EXECUTOR.md`](../EXECUTOR.md)
(audited 2026-11-25 from the live `mission-control-2` server actions).
This file is the scaffold-level summary the Day-1 build works from;
where the two differ in wording, EXECUTOR.md wins.

## The pattern

There is **no server-to-server action channel between Spaces** and
**no cron** for Mission Control. Dispatch works like this:

1. A Space action (`submitClip`) writes a **ledger row first**
   (`submissions`, status `dispatching`) — the board is the receipt
   ledger; if it isn't on the board, it didn't happen.
2. The same call **immediately spawns a relay agent task**:
   `ctx.agent.spawnTask(message, { expectsAction: "recordDispatchResult", dedupeKey: "mission-control-submit-<id>" })`.
3. The relay invokes the target Space's action **by slug, same account
   only** (`artifact.invoke_action` → `clip-desk` `addYourClip` /
   `addSitdownJob`; `seo-audit-stage` `queueAudit` when the SEO toggle
   is on), capturing the **real returned job ids**.
4. The relay **writes the ids back** into the ledger row via the
   expecting action (`recordDispatchResult`) with an honest status:
   `dispatched_seo` / `dispatched` / `partial` / `failed`, plus a 1–2
   sentence note. A leg that returned no id writes nothing and explains
   itself in the note.
5. **Retry re-spawns the relay**, reusing an already-created target job
   for the same input instead of duplicating it.
6. The client polls the board read every 5s **only while** a row is
   `dispatching`.

## The rules that make it a pattern, not a hack

- **Ledger first, dispatch second, write-back always.** A Submit that
  only creates a local card is the known broken pattern (rejected
  2026-11-24) — never build it.
- **Ids are never invented.** A dispatch that returned no id did not
  dispatch.
- **Spawn failure is a state, not a silence:** the row goes `failed`
  with the reason and a Retry.
- **The relay works quietly** — no chat report; the board is the report.

# Onboarding Audit — drop-in for every replication kit's BUILD-PROMPT
## Dave's order, 2026-11-27 · Goes in as Step 0 + Step 1, before any build step

The receiving Muse runs this audit FIRST, in the recipient's own Muse, in one
sitting. It answers two questions with evidence, not assumptions: **which skills
does this kit need vs which do I already have**, and **which keys does this kit
need vs which are already connected**. Then it walks the user through only the
gaps, one at a time, with `skip` always allowed.

---

## Step 0 — Skills audit (need vs have)

1. Read the kit manifest's skills list: core (the Space cannot run without them)
   and supporting (better with them; each carries a named fallback).
2. Check what is already here: search the skill catalog (`muse.skill_search`)
   for each named skill and check the local skills library. A skill counts as
   HAVE only when it is discoverable by name — "probably installed" is not a state.
3. Show the user ONE short table before installing anything:

   | Skill | Role | Status |
   |---|---|---|
   | … | core / supporting | Have ✓ / Missing — bundled in kit / Missing — fallback: … |

4. Install the missing bundled skills from the kit's `skills/` folders, then
   re-verify each is discoverable. A core skill that is still not discoverable
   after install is a STOP: report it, do not build around it.
5. A missing supporting skill never blocks: record which fallback will run.

## Step 1 — Keys walkthrough (need vs have, one at a time)

For each row of the kit's KEYS checklist, in required-first order:

1. **Check first, ask second.** Check whether the service is already connected
   (connector status / saved-or-not read-back). Already connected + verified =
   mark Connected ✓ and move on — never re-ask for a key the user already has.
2. **Learn first.** One line on what this key unlocks in THIS Space, in plain
   language, before any ask.
3. **Required or optional, said out loud.** Optional keys are offered, never
   pushed; declining one names what lane stays off, nothing more.
4. **Where they get their own.** The official site + the exact page, from the
   KEYS row — never a search guess, never the original owner's key.
5. **Secure entry only.** The key goes into the secure entry card / the
   service's own connect flow. Never in chat, never in a file, never in memory
   or Mnemos. Before the first key ask, say this once, plainly: where keys are
   stored, that read-back only ever shows saved-or-not, and that they can
   delete a key anytime.
6. **Verify, then move on.** Run the KEYS row's named verification call. Pass =
   Connected ✓. Fail = suspect our side first (storage format, request shape),
   fix and retry once; still failing = mark Unverified with the real error and
   continue — one bad key never blocks the rest of the walkthrough.
7. **Skip is a complete answer.** A skipped key is recorded as Skipped, the
   lanes that need it stay visibly off, and the user is never nagged about it
   again in this onboarding.

## Setup report (ends onboarding, gates the build)

Before Step 2 (the build) starts, give the user the report and wait for their go:

- **Skills:** have / installed now / missing-with-fallback (from the Step 0 table)
- **Keys:** connected + verified / skipped / unverified-with-reason
- **Lanes that will be off** because of a skip or a missing supporting skill
- Anything Unverified, labeled as such — never presented as ready

Rules that bind the whole audit: names and purposes only, never a key value;
nothing publishes, sends, or spends without the new owner's per-item approval;
the audit is Muse's labor — the user's only hands are pasting their own keys
into secure entry and tapping go on the setup report.

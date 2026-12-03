# Mission Control — Acceptance Checklist (receiving Muse runs this, reports every line)

Derived 2026-11-25 from Dave's fresh-account comparison: every line below
is a gap that test actually produced. Report each as PASS / FAIL /
ABSENT-HONEST (built, panel present, dependency missing and named).
A build is not "done" with any FAIL unexplained.

## Identity & layout
- [ ] Slug is exactly `mission-control-2`
- [ ] Layout in the kit's order (hero → approvals → army → clip desk →
      production → links/rotator → remaining panels → quiet Engine tile),
      mobile collapse in the same order, no horizontal scroll
- [ ] Design tokens from the kit SPEC, not an invented palette
- [ ] ⧉ Replicate button in the header; stored manifest reads back
      (`getReplicationManifest` ready) and Download Kit downloads a real zip

## Panels — all present, none dropped for lack of data
- [ ] Hero: business name/mark, ladder-stage badge, one primary next action
- [ ] My Army: real agent cards (name, role, status, ladder, latest output)
      **plus the Build-a-new-agent card**; empty roster = build card only
- [ ] Telegram agent card: bot handle, awake state and last verified
      `/start` round-trip read live via `get_my_agent` — never assumed
      from the onboarding narrative
- [ ] Approvals: count badge, per-item Approve **and** Reject on the card;
      items sourced from the owner's real queues — and if pieces are waiting
      in the Content Engine, they are reflected or the gap is reported by name
- [ ] Production: cards with preview, job state, receipt/cost; failed items
      show the real reason; no pieces yet = honest empty state
- [ ] Clip Desk intake: form (video URL, lane, prospect, notes, SEO toggle)
      **and** a ledger — Submit inserts a row AND spawns the dispatch relay
- [ ] My Links & Rotator: link cards from `list_my_offers` verbatim,
      rotator state, real traffic counts
- [ ] Unlocks: five rows, each live-read state; missing = the one finishing step
- [ ] Engine tile: live balance + Points, quiet placement, **Top up** links
- [ ] Money Lanes: link/rotator/wallet cards, SIMULATED label where applicable
- [ ] The Ladder: current stage per agent, next-stage demo/action
- [ ] Starimg card: key-saved state from the Unlock read, balance if the
      owner's key answers, one Open Starimg link — **no iframe**
- [ ] Settings: pause switch and daily time (from the member spec)

## Dispatch — the machinery, proven not labelled
- [ ] `clip-desk` exists in this account, exact slug, exposes both
      `addYourClip` and `addSitdownJob` (sitdown-only = report it)
- [ ] `seo-audit-stage` exists, exact slug, exposes `queueAudit` —
      or is reported missing by name and SEO submissions land `partial`
- [ ] A test submission writes back a real Clip Desk job id, or fails
      honestly with Retry — never a local-only card, never an invented id

## Personalization
- [ ] No value from the example owner appears anywhere (links, credits,
      agents, production pieces are the new owner's, from live reads)
- [ ] Links are exactly as `list_my_offers` returned them — never hand-typed

---

## Kit v1.0.0 additions (2026-12-02 — Affiliate Manager + MCP data-source rule)

*Added by the git kit (v1.0.0); the checklist above is the canonical
2026-11-25 original, verbatim. Run these lines too and report them the
same way (PASS / FAIL / ABSENT-HONEST).*

## Affiliate Manager
- [ ] The Manager view renders from `get_affiliate_kit` on the owner's
      own connection — kit cards per saved offer, giveaway panel,
      missing[] named with save steps
- [ ] Links in the view are the record's own URLs; they change only via
      `save_my_offer` / `save_affiliate_link` — no typed or edited links
- [ ] Giveaway `used` = null renders "usage not tracked yet", never 0;
      a `cabinetWarning` shows as a banner and suppresses the
      recruits-get line as a promise
- [ ] If the Manager is not yet unlocked (no Whop code saved), the view
      shows its honest locked state with the one unlocking step named

## Data-source rule (SPEC.md Part I §1)
- [ ] Post-build MCP re-read done: every panel's shown values match a
      fresh read (`check_my_unlock`, `list_my_offers`,
      `get_brand_default`, `get_my_agent`, `list_my_spaces`,
      `get_affiliate_kit`) — no build-time assumptions left on the board
- [ ] Spaces list on the board matches `list_my_spaces`; gateway
      results were read via `get_space_result`, not assumed
- [ ] No value anywhere was scraped from a website or hard-coded —
      a value with no MCP source shows the panel's honest empty state

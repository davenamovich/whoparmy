# Codex Brief — PostHog instrumentation for Whoparmy (2026-11-29)

Built from `~/workspace/aider-briefs/CODEX-BRIEF-TEMPLATE.md`. Source decision: `~/workspace/standards/take-ideas-goan999999-2026-11-29.md` (PostHog = adopt, cloud free). Dave tapped "Start with PostHog — prep the instrumentation brief" 2026-11-29. **This brief is the approval item — no build, deploy, or signup happens until Dave approves the build itself.**

## Brief header

- **Objective:** Whoparmy's beta funnel (visit → Whop sign-in → deep research → setup prompt → agent connect → first generation) becomes visible in PostHog — funnel counts plus masked session replay — without sending PostHog any email, name, business URL, research text, or prompt text, and without changing how the site behaves when no PostHog key is configured.
- **Repo / worktree / branch:** `~/workspace/whoparmy/Whoparmy` is DIRTY in place (unrelated in-flight deletions of `src/app/beta/*` in git status) — do NOT build there. Fresh worktree from clean `main` (both remotes: origin = davenamovich/whoparmy, mirror = plunderandriffle/whoparmy, Railway deploys from the mirror), branch `feat/posthog-2026-11-29`. Coordinator commits + pushes both repos + forces Railway `serviceInstanceDeploy` per house pattern.
- **Stack facts (verified in repo 2026-11-29):** Next 16.1 / React 19 / Bun standalone, tests = `node --test "src/**/*.test.ts"`, root layout `src/app/layout.tsx` already mounts the first-party `PageViewBeacon` (pathname-only, DNT-respecting, → `/api/analytics/view`, summarized by `src/lib/analytics.ts` + `src/lib/page-views.ts`). Public env pattern is `NEXT_PUBLIC_*`; secrets are server env on Railway.

## Glossary preface

- **Beacon**: the existing first-party page-view counter. _Avoid_: calling PostHog "the beacon" or replacing it in this build.
- **Funnel event**: one of the 8 named events below, nothing else. _Avoid_: autocapture, custom ad-hoc events.
- **Distinct ID**: the internal Whoparmy user id, and nothing else. _Avoid_: email, Whop username, name as identifiers.

## Design decisions (locked in this brief — no separate confirmation round-trip)

1. **Cloud, US region, free tier.** No self-hosting. Free tier = 1M events/mo, 5k replays; overage drops, never bills (no card on the project).
2. **Libraries:** `posthog-js` (client) + `posthog-node` (server), bundled via npm — NOT the hosted snippet (house builds must not depend on a third-party script fetch at runtime; fonts precedent in layout.tsx).
3. **Keys gate everything.** Client reads `NEXT_PUBLIC_POSTHOG_KEY` / `NEXT_PUBLIC_POSTHOG_HOST` (default `https://us.i.posthog.com`); server reads `POSTHOG_KEY` (same project key) / `POSTHOG_HOST`. Either unset → that side is a silent no-op. The site must build, run, and pass all existing tests with NO keys set. Dave creates the PostHog account/project and sets Railway env as a separate tap; the build ships dark and lights up when the key lands.
4. **Privacy is the spec, not a setting:**
   - `autocapture: false`, `capture_pageview: false` (pageviews captured manually, pathname only, mirroring the beacon; reuse `shouldTrackPageViews` DNT logic from `src/lib/page-views.ts`).
   - `identify()` with the internal user id ONLY, no person properties.
   - Session replay ON with `maskAllInputs: true` and `maskTextSelector` covering prompt / bridge-code / copy blocks (`[data-ph-mask]` attribute added to those components, selector uses it).
   - A property allowlist sanitizer (`src/lib/posthog-events.ts`): every event passes through it; properties are limited to the per-event keys in the table below; anything else is dropped. No URLs with query strings (strip to pathname), no free text anywhere.
5. **Beacon stays.** PostHog is additive; `/api/analytics/view` and the admin summaries are untouched. Dedupe is a later decision with data in hand.
6. **Feature flags / experiments:** SDK present, NO flags wired in v1.

## Event taxonomy (the full v1 list — 8 events)

| Event | Side | Where | Allowed properties |
|---|---|---|---|
| `$pageview` | client | provider on pathname change | `$current_url` as pathname only |
| `cta_clicked` | client | homepage primary CTA ("Start your agent") | `cta: "start_agent"`, `path` |
| `signin_completed` | server | Whop auth callback (`src/app/api/auth/whop/*`) after session established | `method: "whop"` |
| `signup_completed` | server | `src/app/api/beta/route.ts` enrollment success | `source: "beta"` |
| `research_completed` | server | `src/app/api/research/route.ts` + build-agent research route, on success only | `duration_bucket` (`<30s`/`30-120s`/`>120s`), `mode` (route's own mode literal) |
| `prompt_copied` | client | copy button for the setup prompt on /build + beta dashboard surfaces | `surface: "build" \| "beta"` |
| `agent_connected` | server | first successful bridge session/poll for a user with none before | — |
| `first_generation` | server | first credit-spending generation for a user | `surface` (doors/clips literal) |

Funnel this defines in PostHog: $pageview (/) → signin_completed → research_completed → prompt_copied → agent_connected → first_generation.

## Seams

- **Config gate seam** (`src/lib/posthog-events.ts` + client provider): key unset → zero network calls, zero throws. Catches: a build that breaks the site for anyone without the env set. Misses: real PostHog ingestion (live check covers it).
- **Sanitizer seam**: allowlist + pathname stripping. Catches: email/URL/text leaking into properties — the one failure that matters most here. Misses: replay masking (verified live by eye, below).
- **Event-call seam**: route handlers call one `captureServerEvent(userId, event, props)` helper; tests assert the helper is invoked with the literal event names on the success paths only (mock at the helper boundary). Catches: events wired to failure paths. Misses: client click wiring (live check covers it).

## Files in scope / out of scope

- **In:** `package.json` (2 deps), `src/app/layout.tsx` (mount provider beside PageViewBeacon), new `src/lib/posthog-events.ts` + `src/lib/posthog-events.test.ts`, new `src/components/analytics/posthog-provider.tsx`, the route handlers + CTA/copy components named in the table, `[data-ph-mask]` attributes on prompt/bridge-code blocks, `.env.example` if the repo keeps one.
- **Out:** meme-loop-engine / www.plunderandriffle.com (Phase 2, separate brief), the beacon and `/api/analytics/view`, admin pages, any schema change (NO prisma/schema.sql change — this build needs no new columns, so the ADDITIVE_COLUMNS trap does not apply), any copy or design change.

## Test rules (house, from the template)

- Vertical slices: one failing test → one minimal implementation → repeat. No horizontal slicing.
- **Anti-tautological rule:** expected values are independent literals / spec examples (e.g. the sanitizer tests feed literal fixtures containing an email, a full URL with query, and prompt text, and assert the literal cleaned output) — never recomputed by the code's own method.
- Tests through public interfaces only; mock only at system boundaries (the capture helper).
- Refactoring is not part of the loop.

## Completion criteria (verified evidence — fixed before starting)

1. New tests pass; full suite shows no new failures vs the clean-main baseline (record the baseline count first; known pre-existing failures are named, not absorbed).
2. `next build` + typecheck clean.
3. With NO keys set locally: site serves, zero PostHog network calls (devtools/log proof), beacon still fires.
4. After Dave's deploy tap + Railway env set: a real walk (Dave's own sign-in) produces all reachable funnel events in the PostHog project, the event inspector shows NO email / full-URL / text properties on any event, and a session replay of the /build quiz shows inputs masked.
5. Coordinator two-axis review (Standards / Spec, never merged) before the deploy tap is requested.

## Dave's taps, in order

1. Approve this brief → Codex build runs (`codex-starimg`, `-s workspace-write`, stdin closed, gpt-6-luna default).
2. Create PostHog account + project (free, US cloud, no card) and set `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `POSTHOG_KEY`, `POSTHOG_HOST` on the Whoparmy Railway service — or hand Muse the project key via Secure Vault and Muse sets them through the Railway connector.
3. Deploy tap → push both repos, forced Railway deploy, live walk + masking check (criterion 4).

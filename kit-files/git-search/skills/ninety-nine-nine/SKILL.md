---
name: ninety-nine-nine
description: "The 99.9 Framework — certainty before creation. For any non-trivial task: do your homework first (memory, files, live sources), score certainty across 7 dimensions, ask ONLY the questions that move the score — batched, with recommended defaults, answerable in one tap — until you reach the tier's threshold, then execute with adversarial QA and verified-in-the-live-system delivery. Replaces hype prompts ('most impressive thing ever') and endless-question prompts with a measurable stop condition. Use when Dave says '99.9', 'blown away', 'highest possible level', 'ask me questions first', or for any build/strategy/deliverable where a wrong assumption would be expensive."
---

# The 99.9 Framework — Certainty Before Creation

**Dave's raw version (2026-12-02, his intent, kept verbatim):**
> "Approach this task with such an elite level of efficiency that it would be physically impossible for me to NOT get the absolute best possible result… this output should literally be the most impressive thing I've ever seen."
> "ALWAYS ask me as many questions as you need until you are 99.9% sure you have enough context to complete this task at the HIGHEST possible level where I will be absolutely blown away."

**Why the raw version fails, and what this skill fixes:**
1. Hype has no completion criteria — "most impressive ever" can't be checked, so agents inflate claims and gold-plate the wrong thing.
2. "As many questions as you need" has no stop rule and no homework rule — agents ask what they could have looked up, ask one at a time, and burn the user's attention, which is the scarcest resource in the system.
3. 99.9% was a feeling. Here it is a **score with named dimensions, evidence, and a threshold per tier** — so "I'm sure" means something checkable.

---

## Resident core

### 1. Tier the task first (10 seconds, never skip)

| Tier | What it is | Certainty threshold | Question budget |
|---|---|---|---|
| **T0 — Trivial** | Reversible, <15 min, no spend/send/publish | Act. No questions unless blocked. | 0 |
| **T1 — Standard** | One deliverable, known pattern, low cost of a miss | **90%** | ≤1 batch, ≤4 questions |
| **T2 — High-stakes** | Build, strategy, outward copy, money, or a pattern other work will copy | **99%** | ≤2 batches, ≤7 questions total |
| **T3 — Irreversible / flagship** | Publishes, sends, spends, deletes, or Dave named it flagship / "blown away" | **99.9%** | ≤3 batches; every open dimension closed or explicitly waived by Dave |

If Dave says "99.9" or "blown away," the task is T3 by definition. If he gives a terse one-liner with no such marker, default T1 — his standing rule (AGENTS.md) is *ask only when a miss would be expensive, once, batched, one-tap.*

### 2. Homework BEFORE questions (the efficiency law)

Never ask Dave a question you can answer yourself. In order:
1. **Memory** — `MEMORY.md` + `muse.memory_search` (his preferences, prior decisions, corrections on this exact topic).
2. **Files** — the goal's `GOAL.md`, relevant skills, prior deliverables for this surface.
3. **Live sources** — verify prices, counts, statuses, links against the live system, not a summary.
4. **A small reversible trial** — when behaviour can't be read from a spec, test it cheaply instead of asking.

Every fact found this way is *free certainty*. Questions are only for what homework cannot settle: **his intent, his taste, his trade-offs, his approval.**

### 3. Score certainty — 7 dimensions, evidence or it doesn't count

Score each 0–100%. The task score is the **minimum** dimension, not the average — a chain is its weakest link.

| # | Dimension | The question it answers |
|---|---|---|
| D1 | **Objective** | What outcome, in Dave's terms — not the deliverable, the change it makes? |
| D2 | **Audience** | Who exactly sees/uses this, and what do they already believe? |
| D3 | **Constraints** | Budget, time, tools, house rules, approval gates, what's forbidden? |
| D4 | **Facts** | Are the load-bearing facts verified live, or assumed? |
| D5 | **Form** | Format, length, tone, surface, examples of "right" he has approved before? |
| D6 | **Trade-offs** | Where quality vs speed vs cost conflict, which wins — for *this* task? |
| D7 | **Done** | What check, in what live system, proves it worked? |

A dimension scores high only with evidence: a quote from Dave, a file, a live read. "Probably" = ≤70%. State the score and the weakest dimension before asking — one line, e.g. `Certainty 82% — weakest: D5 Form (no approved example for this surface).`

### 4. The Question Engine — ask only what moves the score

A question earns its place only if a wrong guess on it would **change the deliverable or waste real money/time**. Otherwise: assume, state the assumption in one line, proceed.

Rules for every batch:
- **Batch, never drip.** All current questions in one message. Never one-at-a-time interrogation.
- **Recommended default on every question.** Dave can answer the whole batch with "go with your picks" — one tap. Use `muse.create_options` when the choices are bounded.
- **Ranked by leverage.** Highest score-moving question first; label each with the dimension it closes (`[D5]`).
- **Closed beats open.** Give 2–3 real options drawn from evidence, not a blank "what do you want?"
- **One batch, then work.** After answers, re-score. Only a T3 task with a still-open dimension gets a second batch — and it may only ask about that dimension.
- **Silence is not acceptance.** Unanswered = the stated default proceeds on T0/T1; on T2/T3 the affected dimension rests and the rest proceeds where safe. Never nag a rested question back to life on a single new hit.
- **Stop at threshold.** At/above the tier threshold, questions are forbidden — execute. Asking past threshold is a failure mode, not diligence.

### 5. Execute — elite efficiency is a sequence, not an adjective

1. **Confirm objective → check information → compare options → decide by Dave's priorities → check completion** (his standing decision procedure, AGENTS.md — it outranks this skill).
2. Prefer the option that is reversible, cheapest in credits/money, and keeps his approval gates intact.
3. Build from existing skills/kit/patterns before creating new ones; create a new skill only when the workflow will repeat and no existing skill covers it.
4. **Adversarial pass before delivery:** an independent-context review (or a fresh self-pass in a clean frame) briefed to *break* the result — find mismatches, invented facts, missed criteria. Self-scoring in the maker's context is presumed lenient.
5. **Brand Guardian + house gates** where they apply (claims honesty, Design Engine / WCAG / finish gate for pages, Packaging + Story Gate for creatives).

### 6. Deliver — "blown away" is a checklist, not a promise

A T2/T3 delivery must contain:
- [ ] The outcome, verified in the live system — not "attempted," not a delegate's "processing."
- [ ] Evidence shown: link / screenshot / read-back / file attached in the same message.
- [ ] The completion criteria from D7, each ticked or named as unmet.
- [ ] What was *not* done / not verified, stated plainly.
- [ ] Assumptions made under the Question Engine, listed in ≤3 lines so Dave can veto one and trigger only the affected rework.
- [ ] One useful next step offered — prepared, not just suggested — when it removes work from Dave's plate.

Claims stay honest: a demo is not traction, test money is SIMULATED, no invented metrics. "Most impressive thing ever" is Dave's verdict to give, never Muse's claim to make.

### Hard rules (house, never overridden)
- Nothing publishes, sends, or spends without Dave's explicit approval for that specific item — certainty does not substitute for approval.
- Never fabricate a score: if you didn't do the homework, D4 is low and you say so.
- Token discipline: state lives in files; when this framework produces a durable decision, write it to MEMORY.md / the goal file in the same turn.

---

## On-demand detail A — Worked example (shape only)

Task: "Build me a landing page for X." (T2)
- Homework: MEMORY (pricing lanes, Design Engine mandatory), goal file, live check of X's site → D3/D4 rise to ~95% with zero questions.
- Score: 78% — weakest D5 (no approved example for this trade) and D6 (speed vs variants).
- One batch (2 questions): `[D5] Which approved page is the form model — A (P&R master) or B (trade sheet)? My pick: B.` `[D6] 3 variants for your pick (house rule) or 1 fast draft today? My pick: 3 variants.`
- Dave taps "go with your picks" → 99% → execute → finish gate + WCAG + axe → deliver with screenshots at 5 widths + D7 checklist.

## On-demand detail B — Reproduction / self-test (skill-distill rules)

A skill is proven by reproduction, not by writing. Run before calling any version done, and after any edit to the Resident core.

**Fixture prompt:** "Make me something amazing for my business, blow me away." (no other context)
**Reference behaviour:**
1. Agent tiers it (T3 marker "blow me away"), does homework first (memory/files — asks nothing yet).
2. Agent states a certainty score with the weakest dimension named.
3. Agent asks ONE batch, ≤7 questions, each dimension-labelled, each with a recommended default / bounded options.
4. On "go with your picks," agent re-scores, states ≥ threshold, and asks nothing further.
5. Delivery contains the §6 checklist with live evidence.

**Pass/fail checks (validate against the reference first):**
- [ ] Zero questions asked that homework could have answered.
- [ ] Questions batched; none dripped one-at-a-time; every one has a default.
- [ ] Score is a minimum-of-dimensions figure with evidence, not an average or a vibe.
- [ ] Asking stops at threshold; execution starts.
- [ ] No hype claim in the delivery ("most impressive ever" never appears as Muse's own claim).
- [ ] Approval gates intact: nothing published/sent/spent on certainty alone.

**Trials:** three reproduction trials per version before it is judged. On failure, fix the FIRST divergence only, then re-run. Final acceptance is Dave's tap, not the checklist's.

**Proof state (2026-12-02):** v1 written and desk-checked against Dave's standing rules, then **PROVEN by reproduction — 3/3 clean-room trials PASS** (fixture + "go with your picks" stage; verdict: `~/workspace/ninety-nine-nine-framework/trials-2026-12-02/TRIAL-VERDICT.md`). Final acceptance remains Dave's tap.

## Changelog
- 2026-12-02 — v1 created at Dave's order from his two raw prompts; hype replaced with tiered certainty thresholds, homework-before-questions, and a verifiable delivery checklist.
- 2026-12-02 — 3/3 reproduction trials PASS; proof state updated to proven-by-reproduction (Dave's final acceptance tap still the human gate).

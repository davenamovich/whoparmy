---
name: replicate-space
description: "Replicate a Space by kit, never by clone: build a replication kit so the recipient's own Muse rebuilds a fresh copy of the Space in their account, on their keys, with no private data from the original, and never put an actual API key value in a kit."
---

# Replicate a Space

## Know what replication actually is

- Replicate by kit, never by clone, because a Muse Space lives in its owner's environment and there is no one-click clone or import into another person's Muse, a fact verified on 2026-11-21 when Dave picked the replication-kit route for the SMB Lead Magnet Factory.

- Build the kit so the recipient's own Muse rebuilds a fresh copy of the Space in their account, on their keys, with no private data from the original, because a static export carries no saved state and a full-stack Space cannot be published as a working copy.

- Never put an actual API key value in a kit, a skill, a prompt or a file, because the kit lists which keys are needed and where the recipient gets their own, and every value enters only through the recipient's secure entry into their own secure storage.

## Audit the Space before writing anything

- Inspect the Space first with `artifact.list_actions` and `artifact.status`, and read its goal file and build notes when they exist, because the kit must describe the Space as it actually is, not as its name suggests.

- Inventory the Space's surfaces, actions, data model, scheduled refreshes and executor crons, because a replicated Space without its executor is a dead Space whose buttons queue jobs nothing drains, a failure proven by FB Group HQ on 2026-11-22.

- Classify every piece of stored data as structure, seed or private, and carry only structure and clearly public seed data into the kit, because the original owner's rows, leads, members and history never travel.

## Inventory the skills the Space needs

- Search the skill catalog with `muse.skill_search` for each capability the Space uses, and read the closest matching `SKILL.md` files in full, because the kit's skills list must name real skills with real paths, not plausible names.

- Split the skills list into core skills the Space cannot run without and supporting skills that improve a lane, and give each supporting skill a fallback for when the recipient's Muse does not have it.

- Package core skills as loadable folders holding `SKILL.md` plus `skill.yaml`, and write the kit's setup prompt so it installs those skills first and verifies each one is discoverable before building anything, because an app build with specs but no skills to load is incomplete, the gap Dave caught in the Sitdown Studio package on 2026-11-24.

## Inventory the API keys the Space uses

- Derive the key list from the Space's actual connectors and executor lanes, reading each connector doc for its service, host and auth scheme, and never guess a key from a Space's topic.

- Record each key in the kit's KEYS checklist with the service name, what the Space uses it for, whether it is required or optional, where the user gets their own key on the service's official site, what the free tier or starting cost is when verified, and the exact verification call that proves the key works.

- Route every key through secure entry, because the recipient pastes each key into the secure page their Muse shows them, and a key sent in chat, written into a file or baked into the Space is a defect to fix, not a shortcut.

- Keep the Space itself keyless, following the queue and write-back pattern, because the Space queues jobs and the recipient's Muse executes them through its own connectors and writes the results back.

- Use the master registry at `~/workspace/space-replication/KEYS-REGISTRY.md` as the starting list, and include only the rows the audited Space actually uses.

## Assemble the replication kit

- Write the kit as a folder named for the Space, holding a README that explains the kit, a paste-ready BUILD-PROMPT for the recipient's Muse, the skills folders or their install list, the KEYS checklist, the data schema, the executor and cron definitions the Space needs, and a `screenshots/` folder with real captures of the Space (home, main tabs/flows, a result view — no private data) so the rebuild can be matched against the original.

- Write the BUILD-PROMPT in the member-kit setup-prompt pattern, addressed to the recipient's Muse, with ground rules first, one verification per lane, and a closing setup report, because that pattern passed a hand replication proof on 2026-11-20.

- Open every BUILD-PROMPT with the Onboarding Audit (canonical text: `~/workspace/space-replication/herenow-kit-share/ONBOARDING-AUDIT.md`, included verbatim in the kit as ONBOARDING-AUDIT.md) as Step 0 + Step 1, before any build step, because a receiving Muse that builds first and discovers missing skills/keys mid-build dead-ends the new owner (Dave's order, 2026-11-27; the gap the 2026-11-25 onboarding audit proved). Step 0 audits skills need-vs-have: check each manifest skill is actually discoverable, show one have/missing/fallback table, install the missing bundled skills, re-verify, and stop on a core skill that still won't load. Step 1 walks the KEYS checklist one key at a time: check connected-first and never re-ask for a connected key, a Learn-first line per key, required-vs-optional said out loud, where to get their own, secure entry only (never chat/files/memory), the named verification call per key, and `skip` always allowed and recorded as skipped-not-broken. The audit ends with a setup report (skills have/installed/missing, keys connected/skipped/unverified, lanes that stay off) and the build waits for the owner's go.

- State the approval rules inside the prompt, because nothing the replicated system produces publishes, sends or spends without the new owner's approval for that specific item.

- Verify the kit by checking every named skill exists, every named key matches a connector doc, and the prompt names a live verification for each lane, and label anything unverified as Unverified in the README rather than presenting it as ready.

## Wire the Replicate Button

- Add the Replicate Button to the Space header following `~/workspace/space-replication/REPLICATE-BUTTON-SPEC.md`, because every Space carries the same button in the same place so users learn it once.

- Make the button open a Replicate panel that shows the Space's own skills list and KEYS checklist from its stored replication manifest, with a Copy Build Prompt action and a "Give to Muse" action that points at the Space's **git repo and its plunderandriffle.com kit page**, because the user should see exactly what a copy needs before they share or use it, and a kit is handed to a Muse as a link it can open — the kit page is that link, and the repo behind it is the versioned source of truth (Dave's model, 2026-12-02; the here.now kit link and "Download Kit" are both retired for kits).

- Queue full kit generation through the Space's actions and let Muse assemble and write back the finished kit, because the Space holds no keys and runs no inference itself, so the button follows the same queue and write-back rule as every other action in the Space.

## Share the kit by git repo + kit page — the standard model

- Publish the assembled kit as a **git repo under the plunderandriffle org, named `<slug>-kit`**, holding exactly the kit folder's contents, because the repo is the kit's source of truth: versioned, hash-verified, and fetchable by any recipient's Muse at a pinned commit (Dave's model, 2026-12-02; the pipeline that runs this end to end is the `space-to-git-to-whop` skill, S2–S3). here.now kit-page sharing is **retired for kits** — here.now remains the delivery route for videos Muse creates and shares, never for kits.

- Set the repo's visibility by the rule: **public when the kit is inert without a member's own P&R bridge key** (instruction kits qualify — the engine entitlement server-side is the real gate), **private when Dave names it private or the kit carries anything beyond instructions**. Dave's call overrides the default either way.

- Run a **secret scan over every file before the first push** (key shapes, token prefixes, credential assignments, emails, invite-code values, credential-embedded URLs — the pattern set proven on the onboarding-kit publication). Any real hit stops the push: kits carry key *names and routes*, never values. Public is forever; this scan is the irreversible-step check.

- Generate a **MANIFEST.json** (sha256 + byte size per content file) from disk and re-verify it against disk after generation, because the manifest is how drift is detected and a handover that doesn't match its manifest hash doesn't ship. Handovers cite the repo + pinned commit SHA, never a floating branch.

- Deliver the kit through its **kit page on plunderandriffle.com** (`/kits/<slug>/`, wired through the store catalog) — the page is the delivery link a receiving Muse acts on: what the kit rebuilds, the file list, the build order (README first, then BUILD-PROMPT), and the screenshots gallery. Never hand over a bare zip link or a local file path; a page is what a receiving Muse can act on, a bare file gives it no instructions.

- Capture the screenshots live from the actual Space before publishing — home view, each main tab / primary flow, and a result or Library view showing real output — never mockups or faked UI, and with no private data in any shot (no owner rows, leads, member data, or key values). They live in the repo under `screenshots/` and in the kit page's gallery with a plain caption each, because the receiving Muse rebuilds against what it can see. **A kit with no screenshots is not done** (Dave, 2026-11-26).

- When the kit is also for sale, the sale happens on the kit page and the storefront, never on a page the kit controls: the page shows the price and a Buy button carrying the item's actual Whop checkout URL (from the live product read-back, never invented), and the kit files themselves stream only through the entitlement-checked route — purchase or accepted invite opens them, everyone else gets the Buy/Sign-in state. Never call a payment API from a page and never put any payment key on one; Whop is the durable storefront and the entitlement record.

- Verify the share before reporting it live: fetch the kit page (200); from the public side, fetch the repo page and one raw content file anonymously (200 + bytes matching the local original for a public repo; 404 for a private one); re-verify the manifest; fetch every screenshot from the kit page (200 each) and eyeball them for the right Space and no private data; confirm a signed-out fetch of a kit file through the delivery route is refused. On a for-sale kit, also verify the Buy button href is exactly the intended checkout URL and that it loads the right product at the right price. An unfetched URL is a guess, not a delivery.

- Store the replication manifest inside the Space at build time, listing its skills, keys, actions, schema and crons, because a button that has to guess its own Space's needs will invent them.

## Available connectors

- No connector is required by this skill itself. The keys and connectors a kit lists come from the audited Space's own connector docs under `/opt/hatch/connectors/` and `~/workspace/custom-connectors/`.

## Changelog

- 2026-12-02 rewrite (Dave's order, same evening): procedures updated to the current kit model — the "Share the kit" section now publishes to a git repo (plunderandriffle org, `<slug>-kit`; public when inert without a bridge key, private when Dave names it or the kit carries more than instructions) with a secret scan before first push and a sha256 MANIFEST, delivered via the plunderandriffle.com kit page behind the entitlement gate; here.now kit-page sharing retired (here.now remains video-only). The Replicate Button panel now points at the Space's repo + kit page instead of a here.now link. The superseded banner is removed. Audit, skills-inventory, KEYS, and BUILD-PROMPT procedures are unchanged. End-to-end pipeline: the `space-to-git-to-whop` skill.
- 2026-12-02 consistency pass: dated superseded banner added at the top — here.now kit-page sharing retired for kits (private git repo + plunderandriffle.com kit pages); procedures below not yet rewritten.

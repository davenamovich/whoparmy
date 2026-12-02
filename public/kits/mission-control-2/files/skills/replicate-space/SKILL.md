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

- Write the kit as a folder named for the Space, holding a README that explains the kit, a paste-ready BUILD-PROMPT for the recipient's Muse, the skills folders or their install list, the KEYS checklist, the data schema, and the executor and cron definitions the Space needs.

- Write the BUILD-PROMPT in the member-kit setup-prompt pattern, addressed to the recipient's Muse, with ground rules first, one verification per lane, and a closing setup report, because that pattern passed a hand replication proof on 2026-11-20.

- State the approval rules inside the prompt, because nothing the replicated system produces publishes, sends or spends without the new owner's approval for that specific item.

- Verify the kit by checking every named skill exists, every named key matches a connector doc, and the prompt names a live verification for each lane, and label anything unverified as Unverified in the README rather than presenting it as ready.

## Wire the Replicate Button

- Add the Replicate Button to the Space header following `~/workspace/space-replication/REPLICATE-BUTTON-SPEC.md`, because every Space carries the same button in the same place so users learn it once.

- Make the button open a Replicate panel that shows the Space's own skills list and KEYS checklist from its stored replication manifest, with a Copy Build Prompt action and a Download Kit action, because the user should see exactly what a copy needs before they share or use it.

- Queue full kit generation through the Space's actions and let Muse assemble and write back the finished kit, because the Space holds no keys and runs no inference itself, so the button follows the same queue and write-back rule as every other action in the Space.

- Store the replication manifest inside the Space at build time, listing its skills, keys, actions, schema and crons, because a button that has to guess its own Space's needs will invent them.

## Available connectors

- No connector is required by this skill itself. The keys and connectors a kit lists come from the audited Space's own connector docs under `/opt/hatch/connectors/` and `~/workspace/custom-connectors/`.

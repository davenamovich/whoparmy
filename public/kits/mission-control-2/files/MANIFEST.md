# MANIFEST — mission-control-2-kit v1.0.0

Every file in this repo, with its sha256 and a one-line description.
Verify before building: recompute the hashes and compare — a mismatch
stops the build (kit spec, install flow step 2). `MANIFEST.md` itself is
the one file not listed (it cannot hash itself).

| File | Bytes | sha256 | What it is |
|---|---:|---|---|
| `ACCEPTANCE-CHECKLIST.md` | 4659 | `4b7f32338279eb73f38ac1240094be6770725c7e30be8692ee80b36cb6cad836` | Panel-by-panel acceptance checklist (canonical verbatim + marked v1.0.0 additions) |
| `BUILD-PROMPT.md` | 23084 | `e6aad59790e514296cd338629169fb2fb97e848a149ac7f9d85c1deb61dc166f` | The parameterized build prompt — parameters table with exact MCP source tools, build steps, verification |
| `DEPENDENCY-MAP.md` | 3688 | `9c036213e432605672953e7e00aeb9a73f07965f2760a0d9f7bc2c75bcd2a0bf` | Dependencies by slug with honest statuses — what must exist before Mission Control works |
| `EXECUTOR.md` | 3604 | `3dbf8f8666a74e0cf4c64860b3ba91ac3dbc6311b4a4516bb7924eba82e8b3df` | The dispatch relay definition, verbatim — there is no cron for this Space |
| `KEYS.md` | 3169 | `e0d6332959f8315e3d8f48e46dfaf0c2d1c9cc33b6524021754646eaeea768d6` | Keys checklist — names + get-your-own steps only; no key values |
| `MANIFEST.json` | 7570 | `a9186832c5ae04011fddcfa32cc06aae6d2a3de5e9227322e93592190efc8528` | The Space's stored replication manifest (saved into the built Space's settings; the ⧉ Replicate panel renders from it) |
| `NEW-MUSE-DIRECTION-v2.md` | 7427 | `513fdbc257f151b1d7ab557deb99055288fa4c0b57f484a97713915194fd8bd0` | Front-door direction for a receiving Muse — canonical-build ruling, build order, stop-don't-improvise rules |
| `README.md` | 7520 | `c9a4e99d7cbb9f2e58e6b4ab0fde03de73daa2b64cabbd71da854e034cc2f471` | Kit front door — publisher, private access model, the gate, read order, provenance |
| `SCHEMA.md` | 4502 | `a49c456a2b1a0c067e04869fa6f30817a2d258a0188142add6c7820513043347` | submissions table + settings/replication pair + full published-action contract and lane mapping |
| `SPEC.md` | 24771 | `087b95be976479fdc132d271e3b0b1b98968f0be485bfe337da5afcdafa2904f` | Canonical build spec — Part I: MCP data-source rule + Affiliate Manager view; Part II: exact spec (verbatim, audited 2026-11-25) |
| `VERSION` | 6 | `59854984853104df5c353e2f681a15fc7924742f9a2e468c29af248dce45ce03` | Kit version (semver) — 1.0.0 |
| `scaffold/AGENT-SCAFFOLD.md` | 6128 | `875c7be9b8b26d522aa2bdfdea8789abcdc1dbede60d83224fa4269b202d5bd6` | The Day-1 build scaffold — connect, remember, links, gates, board, home base, first demo |
| `scaffold/BOARD-SCAFFOLD.md` | 2505 | `baad39c2199d64c291a4c075de356890d8ce5a8f47d7ece9d0bf8947cb66b02b` | The board (receipt-ledger) model — channels Create / Campaigns / Reviews / Reports, task schema, claim-under-lease |
| `scaffold/DISPATCH-RELAY.md` | 2082 | `a8b0ee2e8a50145c1fa6ee03cf6d4a9e0194e31d68137ce8920f96c4cbcbe562` | The dispatch-relay pattern summary (EXECUTOR.md is the verbatim definition) |
| `scaffold/board.seed.json` | 1716 | `16623351471fe10294fb4a6e84a93c40517a65170d9d2bd67866d511ebfc272e` | The board seed the scaffold provisions from (placeholders filled from the member's own setup) |
| `screenshots/README.md` | 713 | `0e48e8fa79a5113c1c3a2753ccc9309eef03e95f75bbe93bf133423160ea9524` | Screenshots honestly absent at v1.0.0 — why, and what is owed |
| `skills/SKILLS.md` | 2270 | `810d85fd83b9c504ae4b45fdb170a57dffd30ca67dbe98d62546badbf7b362dc` | Skills index for THIS Space's build — names + sources, per-Space rule |
| `skills/plunder-and-riffle/SKILL.md` | 7863 | `08a529d90b4977f1a9e0e05ff9a51452203d367f934dfe46d4b7519d9ac34a03` | Bundled house skill — P&R MCP connect on the member's own key/bridge, verification reads, unlock saves |
| `skills/plunder-and-riffle/skill.yaml` | 431 | `b45e2666cb7cf87d4dca8443c444341f00c5be6826003dad4cdcd6f6a5d3fdcf` | Skill registration metadata for plunder-and-riffle |
| `skills/replicate-space/SKILL.md` | 5714 | `cfd2b8bf9322e7dd8e5b6b85291ca5204d5f4b7d3fb4c39162e0483f1b78369a` | Bundled house skill — the replication method and Replicate Button standard |
| `skills/replicate-space/skill.yaml` | 282 | `ee1d4f4eca74ef6c3a0faf12d9203e8a09e7644fc8b366b6857348b738f3ba79` | Skill registration metadata for replicate-space |

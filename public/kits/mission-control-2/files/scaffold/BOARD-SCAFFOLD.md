# Board Scaffold — auto-provisioned at agent creation (v1)

One board per member, created by their own Muse during the Day-1 build (agent scaffold step 6). The board is where the member watches the agent work: what was proposed, what it cost, what shipped, what it earned. It is provisioned from `board.seed.json` in this folder — the seed is the contract; whatever board surface the member's Muse has (a board app, a shared doc, a task tool) renders the same model.

## The model

- **Board** — one per member/tenant. Separate boards are separate permission domains; a member never sees another member's board.
- **Channels** — `create` (ideas and briefs), `campaigns` (running work), `reviews` (approval queue), `reports` (receipts and results).
- **Tasks** — every unit of agent work is a task with schema-validated fields: `title, channel, kind (video|meme|campaign|report|setup), status (proposed|approved|making|made|posted|reported|blocked), cost_quote_credits, cost_actual_credits, approval (who, when), links[], depends_on[]`.
- **Claim under lease** — an agent claims a task before working it, renews while working, completes or releases. Two agents never work the same task.
- **Actors** — the member (owner, approver), their Muse agent, and any named helpers. Every action lands in an event log with who acted.
- **The rule that matters** — delegation is not assignment: the member stays responsible. Tasks the agent finishes still pass the member's review until their autonomy stage says otherwise in writing.

## Auto-provision flow (runs inside the Day-1 build)

1. After the bridge connect and the read-only account proof succeed, the member's Muse creates the board from the seed, named "<Business> — Content Board".
2. Config values from the Ultimate Prompt (business, destinations, rhythm, limits) fill the seed's placeholders.
3. The seed's three starter tasks land in `create` and `reviews`: connect proof (auto-completed by the build), the Stage-1 demo (Joe clip + matching memes, quoted, awaiting the member's go), and the first weekly plan (proposed).
4. The member gets one link/summary: "Your board is ready — your first demo is waiting in Reviews."
5. If no board surface is available in the member's Muse, the same seed renders as a structured task list in the agent's memory scope. The model does not change; only the rendering does.

## What never goes on the board

Secrets, raw keys, bridge codes, or anything from another member. Costs and links only.

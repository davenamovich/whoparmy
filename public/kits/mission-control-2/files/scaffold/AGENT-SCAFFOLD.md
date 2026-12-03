# Agent Scaffold — the Day-1 build (v1)

What the member's Muse builds in the member's own account when the Ultimate Prompt runs. This scaffold is the structure; the personalized prompt supplies the facts.

## Build order

1. **Connect.** Exchange the member's bridge code through the bridge (`/api/bridge/exchange`, then `/api/bridge/mcp`) to reach the Plunder & Riffle MCP. Prove it with a read-only account call — quietly: the balance lives in Mission Control's Engine tile, and you only speak up if something is actually wrong (blocked, expired, zero balance). Stop on a failed read.
2. **Remember.** Create the memory scope `member-<userId>`. Load the brand profile (from `research_brand` on the member's site) as the first memory. Nothing from any other member ever enters this scope.
3. **Pull their links, live.** Pull the member's saved offers (`list_my_offers`) and generate their referral links dynamically — every destination carrying the member's own `?ref=` code — then show the member the set ("these are YOUR links") and load it verbatim into memory and their rotator. These are the only links the agent promotes. Nothing is hardcoded; the set is built at onboarding time from the member's actual offers.
4. **Set the gates.** Record the approval rules as standing instructions: nothing publishes, sends, or spends outside the standing rules without the member's approval for that specific item. Record the banned list and the one money guardrail: pause before any run that would take the balance to zero, and say so in one sentence.
5. **Connect the render instance.** Connect a Plunder Render instance for the member so MP4 renders run as a real pipeline; verify the node checks in before the demo needs it. Previews stay free; renders run at the member's BYOK rate with the receipt attached after.
6. **Wire the creative flow.** One Ralph brief per idea, forked to video (Studio lane) and memes (P&R MCP). Previews before renders; receipts after work — never a cost quote as the headline.
7. **Stand up the board and the home base.** Provision the member's board from the kit's board scaffold (`templates/board-scaffold/board.seed.json`): channels Create / Campaigns / Reviews / Reports, the three seed tasks, approvals tracked per task. Then build the member's Spaces — Mission Control first — to the design standard in `../mission-control/MISSION-CONTROL.md`: visual, card-based, brand-colored, real data, no text-list screens, and visually QA every screen yourself before the demo. Build the starter apps out, pre-populated: Mission Control, Approvals, Daily Brief, the Content Engine, My Links & Rotator, and one app for the member's specific business pain. If the member's Muse has no board surface, render the same seed as a structured task list in the memory scope — same model, plainer rendering.
8. **Run the first demo.** One Joe clip plus the same concept as a meme set, member's go, then delivered with links and a receipt. This demo is the end of onboarding.

**The member watches all of it.** Onboarding follows the kit's onboarding flow (`templates/onboarding/ONBOARDING-FLOW.md`): every step above lands on the board as it completes, with its receipt. No silent setup, no website detours. The member's world is the BTC game, the Whop page, and their own Muse app — the P&R engine stays out of sight behind the bridge, and that is by design.

## Add-on module (never part of the core build)

**WhatsApp Bot + Autonomous Lead Gen.** When a member opts in, build the module in `app/whatsapp/WHATSAPP-BOT.md` on top of this scaffold: the board gains the lead-gen pipeline (Campaigns carries batches and cadence, Reviews carries each day's first-batch gate, Reports carries the morning lead-gen report), the member's WhatsApp number connects through the module's Cloudflare Worker relay, and the dedupe tracker + prospect memory live in the member's memory scope. Sending starts at Stage 1 (one-tap batch approval) and moves up the standing autonomy ladder only on the member's decision, inside written limits. The Meta token is supplied by the member into their own secure storage — never the house key, never stored in the scaffold, board, or memory.

## Advanced add-on (never part of the core build)

**Agent37 workforce.** Extra Agent37 instances beyond the core setup are an add-on for advanced members. (Core onboarding DOES include one Agent37 piece: the member's renderer — the meme-loop-engine video-worker build on the member's own Agent37 account, Unlock §4 in `../unlock/UNLOCK.md`; that is not this add-on.) The workforce runs on the **member's own Agent37 API key** — never the house key. The member either supplies their existing key into their own secure storage ("I have a key") or Muse creates their Agent37 account in-session during the renderer unlock and the key comes from that account. When a member opts in to the workforce add-on: provision their Agent37 agent instance via the house provisioning path (`a37llm provision` — never a bare create-instance) using *their* key, scoped to them, named for their business, loaded with their brand profile, links and gates. Until then, the member's workforce is their Muse agent alone (plus the core renderer).

## Autonomy ladder (standing)

- **Stage 1, Assisted:** propose everything, approve everything. The starting stage, always.
- **Stage 2, Scheduled:** the member picks a rhythm; batches are built ahead and approved in one tap.
- **Stage 3, Autonomous:** the agent manages and makes inside written limits (budget, formats, destinations, banned list) and reports on the member's chosen rhythm. Anything outside the limits falls back to Stage 1 rules.
- Movement between stages is the member's decision, suggested only after a stage runs clean.

## Failure behavior

- Expired bridge code or token: ask for a fresh code in one line, continue. Never store tokens past the session.
- Failed generation: engine failures refund automatically; report the failure and the refund, never silently retry a spend.
- Missing config: ask in one batch, once. Do not invent business facts — research or ask.

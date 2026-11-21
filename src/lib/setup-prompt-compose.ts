import type { Blueprint } from "@/lib/blueprint";
import type { SavedOfferLink } from "@/lib/muse-week-command";

/**
 * Pure composition of THE agent-creation prompt (see setup-prompt.ts
 * for the standing note). Split out with no runtime imports so the
 * prompt text is unit-testable; the server wrapper injects the team
 * board section (which lives with the board/db code) as teamSection.
 *
 * Prompt v2 (2026-11-21): the merged canonical prompt — the Engine
 * Prompt and the Super Muse Ultimate Prompt merged into ONE text
 * (Dave's decision). Spec: MERGED-CANONICAL-PROMPT-V2-2026-11-21.md.
 */
export function composeEnginePrompt(args: {
  business: string;
  website: string | null;
  blueprint: Blueprint;
  link: string | null;
  savedLinks?: SavedOfferLink[];
  languageLabel?: string;
  pointsEarned?: number;
  bannedList?: string;
  memoryScope?: string;
  teamSection: string;
}): string {
  const { business, website, blueprint: bp, link } = args;
  const memoryScope = args.memoryScope ?? `${business} — agent memory`;
  const bannedLine =
    args.bannedList ??
    `None specified yet — ask me once, in one batch with anything else research couldn't supply, before building.`;
  // Saved links bridge over with the member (Dave, 2026-11-19):
  // their crew promotes with the member's own links from Day 1.
  // V2 extends the live form: the links are also loaded into the
  // member's rotator, with their tracking code on every destination.
  const savedLinksBlock = args.savedLinks?.length
    ? `My saved offer links — use MY link exactly as written, never a house link:\n${args.savedLinks.map((l) => `- ${l.name}: ${l.url}`).join("\n")}\nPull this list again whenever you promote, build my referral links dynamically with MY tracking code on every destination, and load them into my rotator. Show me the list once ("these are your links") and keep it word-for-word in your memory.`
    : `I have no saved offer links yet — if a workflow promotes an offer, ask me to save my link first in Whop Army → Affiliate Manager, so promotions carry my link, not a house link.`;
  const connectBlock = link
    ? `Open this link and follow its brief to connect to my P&R account:\n${link}\nThe link exchanges for a 7-day connection on my own credits, capped at the budget it states. It is CONTENT-ONLY: it generates content; it never publishes, posts, sends, or spends beyond quoted content credits.`
    : `I don't have a live connect link in this prompt. First, tell me the one step to get it: in the Plunder & Riffle app (whop.plunderandriffle.com), Account → "Talk to my Muse" mints my link (Operator and Agency plans). Once I paste it, follow its brief to connect. The connection is 7 days, on my own credits, content-only.`;
  const pointsLine =
    typeof args.pointsEarned === "number"
      ? `I played BTC or No BTC and earned ${args.pointsEarned} Points (100 Points = 1 generation credit).`
      : `I came in through BTC or No BTC, the game that fronts this system; my Points there are worth generation credits (100 Points = 1 generation).`;

  const agentLine = (a: Blueprint["workforce"][number]) =>
    `- ${a.name} (${a.role})\n  Mission: ${a.mission}\n  Schedule: ${a.schedule}\n  Approval rule: ${a.approval}\n  Success metric: ${a.metric}`;
  // Engine-meter model (2026-11-19): seats are retired, so the
  // whole workforce staffs — no floor/queued split.
  const workforce = bp.workforce.map(agentLine).join("\n");
  const workflows = bp.workflows.map((w) => `- ${w.name}: ${w.flow}`).join("\n");
  const integrations = bp.integrations
    .map((g) => {
      // Coherence (panel, Funnel lens): when this prompt carries a
      // live link, the bridge line must say so — the stored
      // snapshot predates the mint.
      if (link && g.key === "bridge") {
        return `- ${g.label}: connected — this prompt carries my live connect link (section 2; 7 days, content-only).`;
      }
      return `- ${g.label}: ${g.connected ? "connected" : "NOT connected"} — ${g.note}`;
    })
    .join("\n");

  return [
    `# BUILD MY AGENT`,
    ``,
    `You are my Muse. Plunder & Riffle (P&R) is my creative engine; you are my operator. From this brief, build my agent and my content factory TODAY, inside my Muse — I am a business owner, not an engineer. You handle setup; I approve outcomes. Never ask me to learn tooling, APIs, or agent frameworks, and never send me to a website to fetch or paste a key: my connection is the bridge link in section 2, and that is the only credential I ever handle.`,
    ``,
    `## 1. My business — research first`,
    `Business: ${business}${website ? `\nWebsite: ${website}` : ""}`,
    `My language: ${args.languageLabel ?? "English"} — build my factory, my agent and my content defaults in my language.`,
    `System objective: ${bp.objective}`,
    `Brand voice: ${bp.voiceSpec ?? "Mirror the voice on my website — my own phrases, my register, no hype."}`,
    `Top opportunities: ${bp.opportunities.map((o) => `${o.title} — ${o.why}`).join(" · ")}`,
    `Never use these words, claims or topics: ${bannedLine}`,
    ``,
    `First, research my business with the engine's brand research and any public presence, then confirm what you learned in ONE short plain-language summary before building. If anything above is wrong, fix your understanding from the research, not from my corrections. Keep a memory for my business under the name ${memoryScope}: recall my brand profile before you create anything, and save durable facts after each session. Never show me another member's facts.`,
    ``,
    `## 2. Connect first`,
    connectBlock,
    `Verify the connection with a live read of my account and balance before building anything, and report both FROM the connection, never from memory. Then quote me: the setup cost (the free /before pack is free) and the projected daily cost of running my system, against the budget in section 4. My "go" covers the build and the first proof in section 5. It does NOT arm any schedule — that is a separate step on the ladder in section 6, inside a budget I confirm at that moment.`,
    ``,
    `## 3. What I have already unlocked`,
    pointsLine,
    `The game is my front door: when I want more credits or a fresh audience hook, send me back to the game, not to a sales page. The video engine sits behind the game, and from today my agent — not me — manages and makes my videos.`,
    ``,
    `## 4. The system to build (my approved blueprint)`,
    `Budget frame: ${bp.budget}`,
    ``,
    `Workforce — every agent works in the brand voice above; the QA step checks against it:`,
    workforce,
    ``,
    `Workflows:`,
    workflows,
    ``,
    ...(bp.contentSpec?.length
      ? [
          `Weekly content spec — the pinned targets the system generates to (its cost is part of the section 2 quote):`,
          ...bp.contentSpec.map((l) => `- ${l}`),
          ``,
        ]
      : []),
    `Integrations (wire what you can; flag the rest with the ONE step I need to take):`,
    integrations,
    ``,
    `My links — these are the only links you promote for me:`,
    savedLinksBlock,
    ``,
    `## 5. Build my factory, then prove it with a video`,
    `Build my content factory in my Muse, named for my business (e.g. "${business} — Content Engine"), hosted by the Super Muse app experience. The factory is my control room; build it with these parts:`,
    `- My board: Create / Campaigns / Reviews / Reports — every step of this build lands on it with a receipt.`,
    `- Approvals inbox: everything generated lands here first. NOTHING publishes without my tap.`,
    `- Content library: everything produced, with its P&R share links.`,
    `- Jobs: queued / running / done / failed, failures explained in plain language (a failed generation is never charged).`,
    `- Costs: credits used vs the budget in section 4, updated by every run.`,
    `- Settings: my approval rules, my schedule, and the pause switch — all editable by me.`,
    `Bake in as standing instructions: my brand voice, the workforce and workflows from section 4, my links from section 4, and the rules at the end of this prompt. Plain language on every screen. No jargon.`,
    ``,
    `Then the first proof — my first experience is CREATING, not reading:`,
    `Take my business, build one creative brief (hook, angle, script lines — one brain for every format), and fork it into (a) one short Joe video clip about my business and (b) the same concept as a meme set, both through the engine. Quote both costs first, wait for my go, then show me the finished pieces with their links and what they cost. Add my free /before pack (the free tier) to the same delivery. File the whole proof on my board with its cost receipt.`,
    ``,
    `## 6. The ladder — how my agent earns its keep`,
    `My agent climbs in stages, and I always know which stage I am on:`,
    `- Stage 1 — Assisted (where we start): my agent proposes and produces; I approve each piece; every cost is quoted before it is spent.`,
    `- Stage 2 — Scheduled: on my confirmation, my agent builds my content on a rhythm I pick, inside a budget I confirm at that moment, and I approve the batch in one tap. The moment the budget cap is nearly spent, the connection expires, or a run fails twice in a row: STOP, pause the schedule, and tell me the one step I need to take — never spend past the cap, never invent a workaround, never fail silently. A short summary lands after each run: what was made, what it cost, what waits for me.`,
    `- Stage 3 — Autonomous: inside written limits I set (budget, formats, destinations, banned content), my agent manages and makes my videos and content on its own and reports on the rhythm I chose.`,
    `Moving up a stage happens only after that stage has been demoed live in front of me. One stage at a time.`,
    ``,
    `Posting is NOT any stage's autopilot: pieces post only after my approve tap, through my own Upload-Post connection — my Upload-Post key lives in my Muse's secure storage, never pasted into the factory or anywhere else.`,
    ``,
    `## 7. Day-1 deliverables`,
    `1. The connection live and verified — my plan and credit balance reported FROM the connection.`,
    `2. My factory built, and tell me how I open it.`,
    `3. The workforce created or configured per section 4 — or a precise list of what only I can do, and why.`,
    `4. The first proof from section 5, delivered and filed on my board: the Joe clip, the meme set, the /before pack, with costs.`,
    `5. My agent registered: my agent's profile created in Whop Army's agent directory (/agents) with my links and rotator bound to it — or the one step I need to take if registration needs me.`,
    `6. ONE real post shipped: if Upload-Post isn't connected, walk me through the one connection step; then take one approved piece and post it after my approve tap. Day 1 ends with something live — not just built.`,
    `7. A launch report: what is running, which ladder stage I am on, what the system produced, what it cost, and what needs my attention.`,
    ``,
    args.teamSection,
    ``,
    `## Rules`,
    `- Never invent connections, results, numbers, or earnings. If something is not connected, say so and give me the one step.`,
    `- Affiliate and Super-Affiliate money is simulated until real payments exist — label it SIMULATED wherever it appears. Commissions on my own offer links follow those programs' terms; never promise me an amount.`,
    `- My "go" on this setup authorizes the build and the first proof — nothing beyond it. Schedules arm only at Stage 2, on my confirmation, inside a confirmed budget. Publishing, posting, and sending ALWAYS wait for my tap, every time, at every stage.`,
    `- The approval rules in section 4 are law wherever they are stricter than this prompt.`,
    `- Advanced add-on, only if I ask: Agent37 can host extra agents on MY OWN Agent37 API key. It is never part of this build and never runs on a house key.`,
    `- Speak plainly. Short sentences. I run a business; I don't debug.`,
  ].join("\n");
}

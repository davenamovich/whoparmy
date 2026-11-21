import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { composeEnginePrompt as composeSetupPrompt } from "./setup-prompt-compose.ts";
import type { Blueprint } from "./blueprint.ts";

const bp: Blueprint = {
  status: "approved",
  objective: "Book more roofing inspections",
  opportunities: [{ title: "Storm season", why: "Demand spikes after storms" }],
  workforce: [
    {
      templateKey: "custom",
      name: "Scout",
      role: "Lead scout",
      mission: "Find commercial roofing opportunities",
      schedule: "Daily 7am",
      approval: "Drafts only — owner approves outreach",
      metric: "Qualified leads per week",
    },
  ],
  workflows: [{ name: "Daily content", flow: "Research → generate → QA → approvals inbox" }],
  integrations: [
    { key: "bridge", label: "P&R bridge", connected: false, note: "mints on demand" },
    { key: "upload-post", label: "Upload-Post", connected: false, note: "not connected" },
  ],
  budget: "805 credits for the week",
  contentSpec: ["5 memes per day on the main offer"],
  voiceSpec: "Plain-spoken, no hype.",
  autonomy: "copilot",
};

const base = {
  business: "Acme Roofing",
  website: "https://acmeroofing.example",
  blueprint: bp,
  languageLabel: "English",
  teamSection: "## 7. Stand up my team board\n(board stub)",
};

const LINK = "https://whop.plunderandriffle.com/connect/CODE1";

describe("composeSetupPrompt — the merged canonical prompt v2 (2026-11-21)", () => {
  it("builds the agent and factory in the member's own Muse, Super Muse-hosted", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /# BUILD MY AGENT/);
    assert.doesNotMatch(p, /BUILD MY AUTONOMOUS CONTENT ENGINE/);
    assert.match(p, /## 5\. Build my factory, then prove it with a video/);
    assert.match(p, /hosted by the Super Muse app experience/);
    assert.match(p, /Acme Roofing — Content Engine/);
    assert.match(p, /My board: Create \/ Campaigns \/ Reviews \/ Reports/);
    assert.match(p, /Approvals inbox/);
    assert.doesNotMatch(p, /local web app/);
    assert.doesNotMatch(p, /agent management UI/i);
  });

  it("opens with the business and research-first, with memory scope and banned list", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /## 1\. My business — research first/);
    assert.ok(p.indexOf("## 1. My business") < p.indexOf("## 2. Connect first"));
    assert.match(p, /research my business with the engine's brand research/);
    // Defaults: memory scope derives from the business; banned list asks once.
    assert.match(p, /under the name Acme Roofing — agent memory/);
    assert.match(p, /Never use these words, claims or topics: None specified yet — ask me once, in one batch/);
    // Supplied values render verbatim.
    const p2 = composeSetupPrompt({
      ...base,
      link: LINK,
      memoryScope: "Acme HQ memory",
      bannedList: "guaranteed results, cheapest in town",
    });
    assert.match(p2, /under the name Acme HQ memory/);
    assert.match(p2, /Never use these words, claims or topics: guaranteed results, cheapest in town/);
  });

  it("connects through the bridge link, verifies live, and narrows the one go", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /https:\/\/whop\.plunderandriffle\.com\/connect\/CODE1/);
    assert.match(p, /Verify the connection with a live read of my account and balance/);
    // The narrowed "go": build + first proof only; schedules arm at Stage 2.
    assert.match(p, /My "go" covers the build and the first proof in section 5/);
    assert.match(p, /It does NOT arm any schedule/);
    assert.doesNotMatch(p, /autopilot GENERATION inside the budget/);
    assert.doesNotMatch(p, /Turn on autopilot generation/);
    assert.match(p, /never spend past the cap/);
  });

  it("without a link, the prompt carries the get-your-link step instead", () => {
    const p = composeSetupPrompt({ ...base, link: null });
    assert.match(p, /I don't have a live connect link in this prompt/);
    assert.match(p, /Operator and Agency plans/);
    // The factory build + ladder sections are present either way.
    assert.match(p, /## 5\. Build my factory, then prove it with a video/);
    assert.match(p, /## 6\. The ladder/);
  });

  it("carries the game and Points — known balance and fallback forms", () => {
    const known = composeSetupPrompt({ ...base, link: LINK, pointsEarned: 350 });
    assert.match(known, /## 3\. What I have already unlocked/);
    assert.match(known, /I played BTC or No BTC and earned 350 Points \(100 Points = 1 generation credit\)/);
    assert.match(known, /The game is my front door/);
    assert.match(known, /send me back to the game, not to a sales page/);
    const fallback = composeSetupPrompt({ ...base, link: LINK });
    assert.match(
      fallback,
      /I came in through BTC or No BTC, the game that fronts this system; my Points there are worth generation credits \(100 Points = 1 generation\)/,
    );
  });

  it("rides the member's saved offer links into the rotator, plus workforce and spec", () => {
    const p = composeSetupPrompt({
      ...base,
      link: null,
      savedLinks: [{ name: "DH Media", url: "https://dh.media/?affid=MEMBER1" }],
    });
    assert.match(p, /My links — these are the only links you promote for me:/);
    assert.match(p, /DH Media: https:\/\/dh\.media\/\?affid=MEMBER1/);
    assert.match(p, /use MY link exactly as written, never a house link/);
    assert.match(p, /load them into my rotator/);
    assert.match(p, /build my referral links dynamically with MY tracking code on every destination/);
    assert.match(p, /Show me the list once \("these are your links"\)/);
    assert.match(p, /Scout \(Lead scout\)/);
    assert.match(p, /5 memes per day on the main offer/);
    // No saved links: the save-your-link-first form.
    const none = composeSetupPrompt({ ...base, link: null });
    assert.match(none, /I have no saved offer links yet/);
    assert.match(none, /Whop Army → Affiliate Manager/);
  });

  it("proves it with a video first — one brief forked into a Joe clip and a meme set", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /my first experience is CREATING, not reading/);
    assert.match(p, /one creative brief \(hook, angle, script lines — one brain for every format\)/);
    assert.match(p, /one short Joe video clip about my business/);
    assert.match(p, /the same concept as a meme set/);
    assert.match(p, /Quote both costs first, wait for my go/);
    assert.match(p, /Add my free \/before pack \(the free tier\)/);
    assert.match(p, /File the whole proof on my board with its cost receipt/);
  });

  it("climbs the ladder in stages; posting is never autopilot", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /Stage 1 — Assisted \(where we start\)/);
    assert.match(p, /Stage 2 — Scheduled: on my confirmation/);
    assert.match(p, /inside a budget I confirm at that moment/);
    assert.match(p, /or a run fails twice in a row: STOP, pause the schedule/);
    assert.match(p, /Stage 3 — Autonomous: inside written limits I set/);
    assert.match(p, /Moving up a stage happens only after that stage has been demoed live in front of me/);
    assert.match(p, /Posting is NOT any stage's autopilot/);
    assert.match(p, /Publishing, posting, and sending ALWAYS wait for my tap, every time, at every stage/);
  });

  it("labels simulated money and confines Agent37 to the Rules add-on line", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /label it SIMULATED wherever it appears/);
    assert.match(p, /never promise me an amount/);
    assert.match(
      p,
      /Advanced add-on, only if I ask: Agent37 can host extra agents on MY OWN Agent37 API key\. It is never part of this build and never runs on a house key\./,
    );
    // Agent37 appears ONLY in that Rules line — nowhere else in the prompt.
    const beforeRules = p.split("## Rules")[0]!;
    assert.doesNotMatch(beforeRules, /Agent37/);
    const rules = p.split("## Rules")[1]!;
    assert.equal(rules.match(/Agent37/g)?.length, 2); // the add-on line names it twice, in one line
    assert.ok(rules.split("\n").filter((l) => l.includes("Agent37")).length === 1);
  });

  it("Day-1 deliverables include agent registration in /agents", () => {
    const p = composeSetupPrompt({ ...base, link: LINK });
    assert.match(p, /## 7\. Day-1 deliverables/);
    assert.match(
      p,
      /5\. My agent registered: my agent's profile created in Whop Army's agent directory \(\/agents\) with my links and rotator bound to it — or the one step I need to take if registration needs me\./,
    );
    assert.match(p, /6\. ONE real post shipped/);
    assert.match(p, /which ladder stage I am on/);
  });

  it("keeps the team board injected after Day-1 and before the Rules", () => {
    const p = composeSetupPrompt({ ...base, link: null });
    assert.match(p, /## 7\. Stand up my team board/);
    assert.ok(p.indexOf("## 7. Day-1 deliverables") < p.indexOf("## 7. Stand up my team board"));
    assert.ok(p.indexOf("## 7. Stand up my team board") < p.indexOf("## Rules"));
  });
});

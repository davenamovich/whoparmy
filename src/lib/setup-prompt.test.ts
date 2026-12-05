import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { composeEnginePrompt, EXPLAINER_VIDEO_URL } from "./setup-prompt-compose.ts";
import { starterFirstResult, type BuildQuizAnswers } from "./build-agent.ts";
import type { Blueprint } from "./blueprint.ts";

const bp: Blueprint = {
  status: "approved", objective: "Book more roofing inspections",
  opportunities: [{ title: "Storm season", why: "Demand spikes after storms" }],
  workforce: [], workflows: [], integrations: [], budget: "805 credits", autonomy: "copilot",
};
const base = { business: "Acme Roofing", website: "https://acme.example", blueprint: bp, teamSection: "", languageLabel: "Spanish", offer: "Roof inspections", audience: "Property managers", firstResult: "Booked inspections", neverDo: "Never promise same-day service" };

describe("composeEnginePrompt v3", () => {
  it("uses the member's business, website, goal, and language", () => {
    const p = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE" });
    for (const value of ["Acme Roofing", "https://acme.example", "Booked inspections", "Spanish", "Roof inspections", "Property managers", "Never promise same-day service"]) assert.ok(p.includes(value), value);
    assert.match(p, /for example Storm season: Demand spikes after storms/);
  });

  it("confirms the Get Muse download + code redemption before Step 0 (ship 05, Dave 2026-12-02)", () => {
    const p = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE" });
    const block = "## Before Step 0 — confirm I got Muse the right way";
    assert.ok(p.includes(block), "Get Muse confirmation block present");
    assert.ok(p.indexOf("## Who I am") < p.indexOf(block), "block sits after Who I am");
    assert.ok(p.indexOf(block) < p.indexOf("## Step 0 — Your Muse email"), "block sits before Step 0");
    assert.match(p, /Settings → Redeem token/);
    assert.match(p, /less than 48 hours ago/);
    assert.match(p, /the entry disappears after 48 hours/);
    assert.match(p, /never promise me a reward amount/);
    assert.match(p, /Never invent a code for me/);
  });

  it("gift invite: block rides after the Get Muse check, before Step 0 (Dave, 2026-12-02)", () => {
    const p = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE", giftCode: "gift_TEST123" });
    const block = "## My gift invite — register it during this setup";
    assert.ok(p.includes(block), "gift block present");
    assert.ok(p.indexOf("## Before Step 0 — confirm I got Muse the right way") < p.indexOf(block), "gift block after the Part B material");
    assert.ok(p.indexOf(block) < p.indexOf("## Step 0 — Your Muse email"), "gift block before Step 0");
    assert.ok(p.includes("code: gift_TEST123"), "the member's own gift code rides in the prompt");
    assert.match(p, /do not send me to a web quiz/);
    assert.match(p, /research my business using your MCP research tools/);
    assert.match(p, /completed on the operator side/);
    assert.match(p, /do not promise it before then/);
    assert.match(p, /only for the gifted Space, and sparingly/);
    assert.doesNotMatch(p, /your Space is ready/i);
  });

  it("no gift invite: the composed prompt is byte-identical to today", () => {
    const plain = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE" });
    const explicitUndef = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE", giftCode: undefined });
    const malformed = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE", giftCode: "bad code!" });
    assert.equal(explicitUndef, plain);
    assert.equal(malformed, plain, "a malformed gift code adds no block");
    assert.ok(!plain.includes("## My gift invite"));
  });

  it("no-website member: Step 1 claims no website research (P0-1)", () => {
    const p = composeEnginePrompt({ ...base, website: null, link: null });
    const step1 = p.slice(p.indexOf("## Step 1"), p.indexOf("## Step 2"));
    assert.match(step1, /no website yet/i);
    assert.match(step1, /Do not claim you researched a website/);
    assert.doesNotMatch(step1, /deep research on my business/);
    assert.doesNotMatch(step1, /the research wins/);
    assert.doesNotMatch(step1, /Research no business website/);
    // Memory save is still asked for — of what was learned, not of "deep research".
    assert.match(step1, /Save what you learned about my business to my own memory/);
  });

  it("no-website mint: the goal slot is quiz-derived even when the account blueprint is another business's", () => {
    // Reproduces the 2026-11-27 live defect: the test account's
    // blueprint objective was the house business's goal, and the mint
    // dropped it into a no-website bakery member's prompt.
    const otherBusinessGoal = "Turn Plunder & Riffle's own website, ideas, and voice into a steady stream of memes and short content that earns signups through its referral links — no views, follower, or income promises attached.";
    const otherBp: Blueprint = { ...bp, objective: otherBusinessGoal };
    const bakeryQuiz: BuildQuizAnswers = {
      promoting: "business",
      audience: "Local customers in Raleigh who want fresh bread, pastries and cakes",
      firstJob: "content",
      cadence: "daily",
      tone: "warm",
      runsOn: "muse",
      neverDo: "Never promise same-day delivery for custom cakes.",
    };
    const p = composeEnginePrompt({
      ...base,
      business: "Test Bakery Raleigh",
      website: null,
      blueprint: otherBp,
      offer: "Test Bakery Raleigh Content Agent — built from its owner's answers",
      audience: bakeryQuiz.audience,
      firstResult: starterFirstResult({
        noWebsite: true,
        brandName: "Test Bakery Raleigh",
        quiz: bakeryQuiz,
        blueprintObjective: otherBp.objective,
      }),
      link: null,
    });
    assert.match(p, /- The one result I want first: Make content — posts, memes and short videos in my voice — that brings Local customers in Raleigh who want fresh bread, pastries and cakes to Test Bakery Raleigh/);
    assert.equal(p.includes(otherBusinessGoal), false, "another business's goal must not appear anywhere in the prompt");
  });

  it("wires Mnemos memory through research, setup capture, and standing rules", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step1 = p.slice(p.indexOf("## Step 1"), p.indexOf("## Step 2"));
    assert.match(step1, /Mnemos memory/);
    const memory = p.slice(p.indexOf("## Step 8 — Your memory"), p.indexOf("## Step 9"));
    assert.match(memory, /recall it first and work from it/i);
    assert.match(memory, /confirmed goals, brand voice, offer and audience, the five unlock states, and my never-use list/i);
    assert.match(memory, /never credentials, keys, codes, or tokens; those live in secure storage, never in memory/i);
    assert.match(p, /Recall before you create: check my memory first, work from what it holds, and capture new durable facts back to it after each session\./);
  });

  it("removes all retired connection and setup procedures from the starter", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    for (const forbidden of ["pru_SHOULD_NOT_APPEAR", "key-claim", "GATE 1", "foundation/confirm", "get_brand_default"]) assert.equal(p.includes(forbidden), false, forbidden);
  });

  it("guides all five unlocks with say-first, drive, save, read-back, and skip", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    for (const [i, item] of ["Your links", "Your thinking key (LLM)", "Giphy", "Your own agent (Agent37)", "Fish Audio"].entries()) {
      const start = p.indexOf(`### ${i + 1}. ${item}`);
      assert.ok(start >= 0, item);
      const end = p.indexOf("\n### ", start + 4);
      const section = p.slice(start, end < 0 ? undefined : end);
      for (const marker of ["Learn first:", "Say first:", "Drive:", "Save:", "Read-back:", "Skip:"]) assert.ok(section.includes(marker), `${item}: ${marker}`);
    }
    assert.match(p, /Five quick setups[\s\S]*about seven taps total/);
    assert.match(p, /one unlock at a time/i);
    assert.match(p, /BotFather/);
  });

  it("defers Giphy by design — no account creation in setup (Dave, 2026-12-05)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const giphy = p.slice(p.indexOf("### 3. Giphy"), p.indexOf("### 4. Your own agent (Agent37)"));
    assert.match(giphy, /house Giphy key and the shared meme library/);
    assert.match(giphy, /Deferred — house key\/library covers you/);
    assert.match(giphy, /graduation step, offered only if the house Giphy key ever hits its limit/);
    assert.doesNotMatch(giphy, /Open developers\.giphy\.com in my browser|drive the dashboard steps/);
    assert.match(giphy, /do NOT create a Giphy account/);
  });

  it("keeps Muse Mail and Gmail in Step 0 and explains LLM key choices plus existing keys", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    assert.match(p, /Muse Mail FIRST/);
    assert.match(p, /1M tokens/);
    assert.match(p, /10M bounty carve/);
    assert.match(p, /Top up in Mission Control/);
    assert.ok(p.indexOf("## Step 0 — Your Muse email") < p.indexOf("## Step 1 — Learn my business"));
    assert.match(p, /## Step 5 — Unlock the Panel \(Opus \+ Fable\)/);
    assert.match(p, /claude-opus-5-5/);
    assert.match(p, /claude-fable-5-2/);
    assert.match(p, /hard critique/);
    assert.match(p, /creative angle/);
    assert.match(p, /Vercel board/);
    assert.match(p, /P&R credits are engine fuel[\s\S]*different from Starimg API tokens[\s\S]*The Panel is NOT a currency/);
    assert.match(p, /Panel calls burn MY tokens at premium-model rates/);
    assert.ok(p.indexOf("## Step 5 — Unlock the Panel (Opus + Fable)") > p.indexOf("## Step 4 — I set up your five keys with you"));
    assert.ok(p.indexOf("## Step 5 — Unlock the Panel (Opus + Fable)") < p.indexOf("## Step 8 — Your memory"));
    assert.ok(p.includes("## Step 11 — Report, then stop"));
    const step0 = p.slice(p.indexOf("## Step 0 — Your Muse email"), p.indexOf("## Step 1 — Learn my business"));
    assert.match(step0, /Ask me what email I want to use/);
    assert.match(step0, /use my Gmail if I'd rather/);
    assert.match(step0, /Whichever I pick is the email you use to create my accounts in this setup/);
    assert.match(p, /address cannot change later/);
    const step4 = p.slice(p.indexOf("## Step 4 — I set up your five keys with you"), p.indexOf("### 1. Your links"));
    assert.ok(step4.indexOf("Secure entry is the secure entry card") < step4.indexOf("Create every account below with the email I chose in Step 0"));
    const llm = p.slice(p.indexOf("### 2. Your thinking key (LLM)"), p.indexOf("### 3. Giphy"));
    assert.match(llm, /OpenAI-compatible/);
    assert.match(llm, /I have a key/);
    for (const provider of ['"llm"', '"starimg"', '"giphy"', '"fishaudio"']) assert.ok(p.includes(provider), provider);
    for (const n of [3, 4, 5]) {
      const start = p.indexOf(`### ${n}. `);
      const end = p.indexOf("\n### ", start + 5);
      assert.match(p.slice(start, end), /I have a key|already have a .*key|already have an Agent37 account/i);
    }
    assert.match(p, /provision_my_agent[\s\S]*get_my_agent[\s\S]*agent's address/);
  });

  it("shows the explainer first in Step 0 only when a URL is supplied", () => {
    assert.equal(EXPLAINER_VIDEO_URL, "");
    const emptyPrompt = composeEnginePrompt({ ...base, link: null });
    assert.doesNotMatch(emptyPrompt, /short explainer video/);

    const videoUrl = "https://muse.example/onboarding-explainer";
    const withVideo = composeEnginePrompt({ ...base, link: null }, videoUrl);
    const step0 = withVideo.slice(withVideo.indexOf("## Step 0 — Your Muse email"), withVideo.indexOf("## Step 1 — Learn my business"));
    assert.ok(step0.indexOf(`short explainer video: ${videoUrl}`) < step0.indexOf("Ask me what email I want to use"));
    assert.match(step0, /everything happens right here in Muse/);
  });

  it("prints resolved walkthrough and Fish Audio links without reordering", () => {
    const fishUrl = "https://fish.audio/?fpr=member";
    const p = composeEnginePrompt({ ...base, link: null, walkthroughOffers: [
      { step: "salarium", name: "DH Media", signupUrl: "https://dh.example/ref", signupSource: "referrer" },
      { step: "fishaudio", name: "Fish Audio", signupUrl: fishUrl, signupSource: "house" },
    ] });
    assert.match(p, /- DH Media: https:\/\/dh\.example\/ref \(your referrer's link\)[\s\S]*- Fish Audio: https:\/\/fish\.audio\/\?fpr=member \(the house link\)/);
    assert.ok(p.includes(`Fish Audio signup link for me: ${fishUrl} (the house link) — use this exact link.`));
  });

  it("uses a bridge-performable Agent37 proof and defines secure entry", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const agent37 = p.slice(p.indexOf("### 4. Your own agent (Agent37)"), p.indexOf("### 5. Fish Audio"));
    assert.match(agent37, /save_my_key \(provider "agent37"\)[\s\S]*provision_my_agent[\s\S]*get_my_agent[\s\S]*address[\s\S]*NOT done[\s\S]*blocking step/i);
    assert.match(agent37, /Open BotFather button/);
    assert.doesNotMatch(agent37, /run a short test render|test render that bills/i);
    assert.match(p, /Secure entry is the secure entry card Muse presents; you type or paste your key on that card only; it goes to secure storage and is never shown back\./);
  });

  it("captures each member's own referral link in the sitting its account is created", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const links = p.slice(p.indexOf("### 1. Your links"), p.indexOf("### 2. Your thinking key"));
    assert.match(links, /Agent37 link is captured at the Agent37 unlock[\s\S]*Fish Audio link at the Fish unlock[\s\S]*DH Media comes later[\s\S]*step "salarium"/);
    const agent37 = p.slice(p.indexOf("### 4. Your own agent (Agent37)"), p.indexOf("### 5. Fish Audio"));
    assert.match(agent37, /account was created in this sitting[\s\S]*save_my_offer \(step "agent37_ref"\)/);
    const fish = p.slice(p.indexOf("### 5. Fish Audio"), p.indexOf("\n## ", p.indexOf("### 5. Fish Audio") + 8));
    assert.match(fish, /account was created in this sitting[\s\S]*save_my_offer \(step "fishaudio"\)/);
  });

  it("puts Unlock 1 through the referrer, own-link, house-link, then paste fallback ladder", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const start = p.indexOf("### 1. Your links");
    const end = p.indexOf("\n### ", start + 8);
    const section = p.slice(start, end);
    assert.match(section, /read this connection's account view and my saved offers/i);
    assert.match(section, /if a referrer is on my record, open with ‘you came in under <referrer>’; never ask who sent me/i);
    assert.match(section, /my own signup\/referral link.*my-refCode/i);
    assert.match(section, /house default signup link.*mark the links pending.*complete this unlock now/i);
    assert.match(section, /last resort after those sources are unavailable/i);
    assert.match(section, /Skip is also a choice/i);
    assert.match(section, /Never search for a signup link or invent a member link/i);
  });

  it("labels connect-page figures when this connection has no balance tool", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step5 = p.slice(p.indexOf("## Step 10 — First proof"), p.indexOf("## Step 11"));
    assert.match(step5, /exact credit cost and balance only when a balance tool is present in THIS connection's tool list/i);
    assert.match(step5, /label any figure from the connect page explicitly as ‘the connect page says/);
    assert.match(step5, /never present page wording as an exact quote/i);
  });

  it("points at the connection brief as truth, bans P&R research, and handles link presence", () => {
    const linked = composeEnginePrompt({ ...base, link: "https://whop.plunderandriffle.com/connect/ONE" });
    assert.match(linked, /My connect link: https:\/\/whop\.plunderandriffle\.com\/connect\/ONE/);
    assert.match(linked, /complete brief[\s\S]*cap, and expiry are the truth/);
    assert.match(linked, /Do NOT research plunderandriffle\.com to learn my business/);
    assert.doesNotMatch(linked, /exchange URL|seven days|credit cap:/i);
    const absent = composeEnginePrompt({ ...base, link: null });
    assert.match(absent, /I don't have a live connect link in this prompt/);
  });

  it("guards P&R websites for non-house members", () => {
    const p = composeEnginePrompt({ ...base, business: "P&R", website: "https://whop.plunderandriffle.com", link: null });
    assert.match(p, /no business website on file yet — ask me for mine in your first message/);
    assert.doesNotMatch(p, /Business: P&R|Website: https:\/\/whop\.plunderandriffle\.com/);
    const house = composeEnginePrompt({ ...base, website: "https://plunderandriffle.com", link: null, houseAccount: true });
    assert.match(house, /https:\/\/plunderandriffle\.com/);
  });

  it("educates before acting: a Learn first line at every unlock", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    for (const n of [1, 2, 3, 4, 5]) {
      const start = p.indexOf(`### ${n}. `);
      const end = p.indexOf("\n### ", start + 5);
      const section = p.slice(start, end < 0 ? p.indexOf("After all five") : end);
      assert.match(section, /Learn first: What this is:/, `unlock ${n}`);
      assert.match(section, /Why you need it:/, `unlock ${n}`);
      assert.match(section, /What happens next:/, `unlock ${n}`);
      assert.ok(section.indexOf("Learn first:") < section.indexOf("Drive:"), `unlock ${n} learns before driving`);
    }
  });

  it("explains credential storage before the first key is ever asked for", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const beat = p.indexOf("## Before any key — how your credentials are stored");
    assert.ok(beat >= 0, "credential beat present");
    assert.ok(beat < p.indexOf("### 1. Your links"), "beat precedes the first unlock");
    assert.ok(beat < p.indexOf("save_my_key"), "beat precedes the first key-save instruction");
    const section = p.slice(beat, p.indexOf("## Step 4"));
    assert.match(section, /secure entry card/);
    assert.match(section, /never into chat, never into a file/);
    assert.match(section, /secure BYOK store/);
    assert.match(section, /not in Mnemos/);
    assert.match(section, /check_my_unlock show only saved or not-saved, never the key itself/);
    assert.match(section, /delete_my_key/);
  });

  it("gets the email decision at Step 0 and repeats it at the unlocks intro", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step0 = p.slice(p.indexOf("## Step 0 — Your Muse email"), p.indexOf("## Step 1 — Learn my business"));
    assert.match(step0, /Decide my email with me FIRST, before you create any account anywhere/);
    assert.match(step0, /Muse Mail setup card/);
    assert.match(step0, /confirm the address once, then use it throughout/);
    assert.match(step0, /my LLM provider, Agent37, Fish Audio, and DH Media \/ my offers/);
    assert.equal(step0.includes("Giphy"), false, "Giphy is not an account this setup creates (Dave, 2026-12-05)");
    const intro = p.slice(p.indexOf("## Step 4 — I set up your five keys with you"), p.indexOf("### 1. Your links"));
    assert.match(intro, /Create every account below with the email I chose in Step 0/);
    assert.match(intro, /that same email for every account in this setup/);
  });

  it("builds Agent Mail into Step 0 on the Muse Mail anchor, personal-email and Gmail alternatives kept", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step0 = p.slice(p.indexOf("## Step 0 — Your Muse email"), p.indexOf("## Step 1 — Learn my business"));
    // Dave's amendment (2026-11-27): Muse Mail is created FIRST and anchors the Agent Mail sign-up.
    const museMailCreate = step0.indexOf("Muse Mail setup card");
    const agentMail = step0.indexOf("Then set up my Agent Mail on that anchor");
    assert.ok(museMailCreate >= 0, "Muse Mail creation present in Step 0");
    assert.ok(agentMail >= 0, "Agent Mail offered in Step 0");
    assert.ok(museMailCreate < agentMail, "Muse Mail is created before the Agent Mail offer");
    assert.ok(agentMail < step0.indexOf("use my Gmail if I'd rather"), "Agent Mail precedes the Gmail alternative");
    // Dave's offer terms, verbatim — no other pricing/limit claims.
    assert.match(step0, /it is free, with 100 emails a day and no credit card/);
    // The documented AgentMail agent sign-up mechanics: the Muse Mail address is the human attached,
    // exact-address yes, and the code lands in Muse Mail where the agent reads it itself.
    assert.match(step0, /AgentMail's agent sign-up/);
    assert.match(step0, /with my Muse Mail address as the human attached to the account/);
    assert.match(step0, /<username>@agentmail\.to/);
    assert.match(step0, /create it only on my yes for that exact address/);
    assert.match(step0, /AgentMail emails a 6-digit code to my Muse Mail/);
    assert.match(step0, /the code lands in my Muse Mail, which I read myself/);
    // The issued key goes to secure storage only; the inbox address is the saved reference.
    assert.match(step0, /capture it straight into secure storage through secure entry/);
    assert.match(step0, /never into chat, a file, my memory, or Mnemos/);
    assert.match(step0, /record only the inbox address in my home base as the reference/);
    // The alternatives and the every-account rule survive the amendment.
    assert.match(step0, /use my Gmail if I'd rather/);
    assert.match(step0, /Whichever I pick is the email you use to create my accounts in this setup/);
  });

  it("Step 0 anchors Agent Mail on Muse Mail, keeps the confirmed-personal-email alternative, and gates on having one inbox (Opus findings 1-2 + Dave's Muse Mail anchor amendment)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step0 = p.slice(p.indexOf("## Step 0 — Your Muse email"), p.indexOf("## Step 1 — Learn my business"));
    // Sequence: Muse Mail creation precedes the Agent Mail offer in the composed text.
    const createIdx = step0.indexOf("First, create my Muse Mail");
    const offerIdx = step0.indexOf("Then set up my Agent Mail on that anchor");
    assert.ok(createIdx >= 0, "Muse Mail creation present in Step 0");
    assert.ok(offerIdx >= 0, "Agent Mail offer present in Step 0");
    assert.ok(createIdx < offerIdx, "Muse Mail is created before Agent Mail is set up");
    // The Agent Mail sign-up names the Muse Mail address as the human email, and its code
    // is routed to Muse Mail, where the agent reads it itself.
    assert.match(step0, /with my Muse Mail address as the human attached to the account/);
    assert.match(step0, /AgentMail emails a 6-digit code to my Muse Mail/);
    assert.match(step0, /the code lands in my Muse Mail, which I read myself/);
    // The existing-personal-email alternative (Opus finding 1) still stands: the email is
    // confirmed readable before it serves as the Agent Mail sign-up's human email.
    assert.match(step0, /If I would rather anchor on an email I already have instead/);
    assert.match(step0, /confirm I can open it and read new mail in it right now/);
    assert.match(step0, /only once it is confirmed does it serve as the human email for the Agent Mail sign-up/);
    // The superseded routing (code to a personal email confirmed before any inbox existed) is gone.
    assert.doesNotMatch(step0, /6-digit code to the personal email I confirmed/);
    assert.doesNotMatch(step0, /with the personal email I just confirmed as the human attached/);
    // Hard gate: the provider is skippable, the inbox is not; no skip-and-create-later wording remains for Step 0.
    assert.match(step0, /hard gate: setup does not move on to any account, purchase, or build until I have ONE working agent inbox/);
    assert.match(step0, /a provider is skippable, the inbox is not/);
    assert.match(step0, /The inbox itself is not skippable/);
    assert.doesNotMatch(step0, /Skip is a choice; setup continues either way/);
    assert.doesNotMatch(step0, /create the address later/);
    // Dave's offer terms still present after the rewrite.
    assert.match(step0, /it is free, with 100 emails a day and no credit card/);
  });

  it("prints the resolved Agent37 signup link inside its own unlock step", () => {
    const a37 = "https://www.agent37.com/?via=member";
    const p = composeEnginePrompt({ ...base, link: null, walkthroughOffers: [
      { step: "agent37_ref", name: "Agent 37", signupUrl: a37, signupSource: "referrer" },
    ] });
    const section = p.slice(p.indexOf("### 4. Your own agent (Agent37)"), p.indexOf("### 5. Fish Audio"));
    assert.ok(section.includes(`Agent37 signup link for me: ${a37} (your referrer's link) — use this exact link if I need an account.`));
    const noOffers = composeEnginePrompt({ ...base, link: null });
    const fallback = noOffers.slice(noOffers.indexOf("### 4. Your own agent (Agent37)"), noOffers.indexOf("### 5. Fish Audio"));
    assert.match(fallback, /Agent37 signup: https:\/\/www\.agent37\.com\/\?via=riffle \(the house link\)/);
  });

  it("numbers the steps without a gap (Step 5 is the Panel, Step 6 is Core Skills)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const order = ["## Step 0", "## Step 1", "## Step 2", "## Step 3", "## Before any key", "## Step 4", "## Step 5 — Unlock the Panel", "## Step 6 — Upgrade my core skills", "## Step 7 — Your free compute + voice lab (Kaggle + TTS setup)", "## Step 8 — Your memory", "## Step 9", "## Step 10", "## Step 11"];
    let last = -1;
    for (const h of order) { const i = p.indexOf(h); assert.ok(i > last, h); last = i; }
  });

  it("adds the Core Skills upgrade step right after the Panel", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    assert.match(p, /## Step 6 — Upgrade my core skills/);
    assert.ok(p.indexOf("## Step 6 — Upgrade my core skills") > p.indexOf("## Step 5 — Unlock the Panel (Opus + Fable)"));
    assert.ok(p.indexOf("## Step 6 — Upgrade my core skills") < p.indexOf("## Step 7 — Your free compute + voice lab (Kaggle + TTS setup)"));
    const step = p.slice(p.indexOf("## Step 6 — Upgrade my core skills"), p.indexOf("## Step 7 — Your free compute + voice lab (Kaggle + TTS setup)"));
    assert.match(step, /space-demo-and-replicate/);
    assert.match(step, /Design Engine contract and kit patterns/);
    assert.match(step, /taste finish gate/);
    assert.match(step, /Skillsync one-click install/);
    assert.match(step, /https:\/\/app\.skillsync\.com\/iammagicdave\/plunder-and-riffle/);
    assert.match(step, /Skills are the install lane; Whop keeps the sales/);
    assert.match(step, /version check yourself — I type nothing/);
    assert.match(step, /never silently mid-task/);
    assert.match(step, /turns a tester into a builder/);
    assert.match(step, /here\.now replication kit/);
  });

  it("adds the Kaggle + TTS step after Core Skills, before Memory (Dave, 2026-11-28)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    assert.match(p, /## Step 7 — Your free compute \+ voice lab \(Kaggle \+ TTS setup\)/);
    assert.ok(p.indexOf("## Step 7 — Your free compute") > p.indexOf("## Step 6 — Upgrade my core skills"));
    assert.ok(p.indexOf("## Step 7 — Your free compute") < p.indexOf("## Step 8 — Your memory"));
    const step = p.slice(p.indexOf("## Step 7 — Your free compute"), p.indexOf("## Step 8 — Your memory"));
    assert.match(step, /Learn first/);
    assert.match(step, /free GPU|GPU.*no cost|lends you a real GPU/);
    assert.match(step, /phone verification/);
    assert.match(step, /secure entry only/);
    assert.match(step, /Never chat, file, echo, or put the token in memory or Mnemos/);
    assert.match(step, /TTS \(text-to-speech\) setup/);
    assert.match(step, /TTS proof:/);
    assert.match(step, /Fish Audio from Step 4 stays my everyday voice/);
    assert.match(step, /never tell me it worked without the file/);
    assert.match(step, /Skip.*always works/);
    // Dave, 2026-11-30: 'I have a key' at the Kaggle box too + a real TTS setup, not just a proof
    assert.match(step, /I have a key/);
    assert.match(step, /already have a Kaggle account/);
    assert.match(step, /already have a Kaggle API token/);
    assert.match(step, /TTS setup:/);
    assert.match(step, /install the open TTS model/);
    assert.match(step, /save the notebook/);
  });

  it("offers 'I have a key' at every box and explains the LLM top-model penny look (Dave, 2026-11-30)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step4 = p.slice(p.indexOf("## Step 4 — I set up your five keys with you"), p.indexOf("## Step 5 — Unlock the Panel"));
    assert.match(step4, /At EVERY box, say my three choices out loud/);
    assert.match(step4, /Never start a signup before I have heard the ‘I have a key’ choice/);
    for (const n of [2, 3, 4, 5]) {
      const start = p.indexOf(`### ${n}. `);
      const end = p.indexOf("\n### ", start + 5);
      assert.match(p.slice(start, end), /I have a key/, `box ${n}`);
    }
    const llm = p.slice(p.indexOf("### 2. Your thinking key (LLM)"), p.indexOf("### 3. Giphy"));
    assert.match(llm, /Fable, Opus, and Codex/);
    assert.match(llm, /quick look costs about a penny/);
    assert.match(llm, /~\$0\.01/);
    assert.match(llm, /top model's eyes on something important is nearly free/);
  });

  it("gives Muse its Starimg operating instructions between the unlocks and the Panel (Dave, 2026-11-30)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    assert.match(p, /## Starimg — instructions for you, Muse/);
    assert.ok(p.indexOf("## Starimg — instructions for you, Muse") > p.indexOf("## Step 4 — I set up your five keys with you"));
    assert.ok(p.indexOf("## Starimg — instructions for you, Muse") < p.indexOf("## Step 5 — Unlock the Panel (Opus + Fable)"));
    const s = p.slice(p.indexOf("## Starimg — instructions for you, Muse"), p.indexOf("## Step 5 — Unlock the Panel"));
    assert.match(s, /https:\/\/ai\.starimg\.ru/);
    assert.match(s, /GET \/v1\/models/);
    assert.match(s, /\/v1\/chat\/completions/);
    assert.match(s, /ai\.starimg\.space/);
    assert.match(s, /provider "starimg" — its own slot, never saved under "llm"/);
    assert.match(s, /Verify before you tell me it works/);
    assert.match(s, /Read the live model list every time/);
    assert.match(s, /20 to 30 seconds is normal/);
    assert.match(s, /billed twice/);
    assert.match(s, /claude-fable-5-2/);
    assert.match(s, /claude-opus-5-5/);
    assert.match(s, /401 or 403/);
    assert.match(s, /never ask me to paste the key in chat/);
    assert.match(s, /I send the USDT myself/);
    assert.match(s, /browser translation/);
  });

  it("loads the design skills in Step 6 and builds the home base kit-first in Step 9 (Dave, 2026-11-30)", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step6 = p.slice(p.indexOf("## Step 6 — Upgrade my core skills"), p.indexOf("## Step 7 — Your free compute"));
    assert.match(step6, /designed Mission Control and a boring one/);
    assert.match(step6, /Design Engine — start from a contract, never a blank canvas/);
    assert.match(step6, /per-business DESIGN\.md you extract from MY brand/);
    assert.match(step6, /preview cards, stat tiles, one obvious next tap, no wall of text/);
    assert.match(step6, /screenshot-checked at 5 widths plus a WCAG accessibility pass/);
    assert.match(step6, /A default-looking, wall-of-text Mission Control is a failed build/);
    assert.match(step6, /never fake an install/);
    const step2 = p.slice(p.indexOf("## Step 2 — Inventory my stack"), p.indexOf("## Step 3 — Connect"));
    assert.match(step2, /check the house kit shelf/);
    assert.match(step2, /Mission Control, the P&R Content Engine, Clip Desk, SEO Audit Stage, Social Media Studio/);
    assert.match(step2, /downloaded and personalized, not re-invented/);
    const step9 = p.slice(p.indexOf("## Step 9 — Build my home base"), p.indexOf("## Step 10 — First proof"));
    assert.match(step9, /Do NOT design my home base from this paragraph/);
    assert.match(step9, /Build it from the Mission Control kit/);
    assert.match(step9, /Replicate panel \(Download Kit\)/);
    assert.match(step9, /follow its BUILD-PROMPT and SPEC/);
    assert.match(step9, /Only if the kit is genuinely unreachable/);
    assert.match(step9, /the Step 11 report says the kit was not used, and why/);
    assert.match(step9, /Creating from scratch is the last resort/);
  });

  it("carries the Support section: bridge-only rule, the formal support MCP connection, and the diagnose-first drill", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    assert.match(p, /## Support — if anything goes wrong/);
    assert.ok(p.indexOf("## Support — if anything goes wrong") > p.indexOf("## Starimg — instructions for you, Muse"));
    assert.ok(p.indexOf("## Support — if anything goes wrong") < p.indexOf("## Step 5 — Unlock the Panel (Opus + Fable)"));
    const s = p.slice(p.indexOf("## Support — if anything goes wrong"), p.indexOf("## Step 5 — Unlock the Panel"));
    assert.match(s, /You never need a raw P&R API key/);
    assert.match(s, /new accounts go through the bridge/);
    assert.match(s, /https:\/\/whop\.plunderandriffle\.com\/api\/support\/mcp/);
    assert.match(s, /the same token this connection already uses, no new key/);
    assert.match(s, /support_diagnose/);
    assert.match(s, /support_report/);
    assert.match(s, /support_reply_check/);
    assert.match(s, /call support_diagnose first/);
    assert.match(s, /never a key value/);
  });

  it("gives Step 1 the honest Mnemos fallback where the save is asked", () => {
    const p = composeEnginePrompt({ ...base, link: null });
    const step1 = p.slice(p.indexOf("## Step 1"), p.indexOf("## Step 2"));
    assert.match(step1, /If no memory connection is available, say so in one line and continue — never fake a save/);
  });

});

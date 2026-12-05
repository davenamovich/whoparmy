import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  FACTORY_PACKAGE_CHECKOUT_URL,
  FACTORY_PACKAGE_PRICE_LABEL,
  FACTORY_STACK,
  LOCKED_TAKEOVER_STEPS,
  MAX_CHALLENGE_CHARS,
  PROGRESS_BANDS,
  isProgressPhase,
  planProgressChange,
  stageForStatus,
  PROFILE_FIELDS,
  buildOnboarding,
  configTableOfContents,
  detectSourceKind,
  normalizePublicUrl,
  opusReviewView,
  placeholderFieldsOf,
  sourceBadgeText,
  planUnlockChange,
  previewDossier,
  promoCodeMatches,
  publicPackageView,
  validateFactoryPackageResult,
  validatePackageInput,
  type FactoryPackageResult,
  type OpusReview,
  type PackageRowShape,
} from "./factory-package.ts";

describe("validatePackageInput", () => {
  it("accepts a bare host and normalizes it to https", () => {
    const r = validatePackageInput({ website: "galvestonislandbrewing.com" });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.website, "https://galvestonislandbrewing.com/");
    assert.equal(r.value.googleBusinessProfile, null);
  });

  it("keeps an explicit http(s) URL and its path", () => {
    const r = validatePackageInput({ website: "http://example.com/menu " });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.website, "http://example.com/menu");
  });

  it("accepts an optional Google Business Profile link under the same rules", () => {
    const r = validatePackageInput({
      website: "https://example.com",
      googleBusinessProfile: "maps.app.goo.gl/abc123",
    });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.googleBusinessProfile, "https://maps.app.goo.gl/abc123");
  });

  it("rejects empty, non-http(s), and dot-less hosts", () => {
    assert.equal(validatePackageInput({ website: "" }).ok, false);
    assert.equal(validatePackageInput({ website: "  " }).ok, false);
    assert.equal(validatePackageInput({}).ok, false);
    assert.equal(validatePackageInput({ website: "ftp://example.com" }).ok, false);
    assert.equal(validatePackageInput({ website: "https://localhost" }).ok, false);
    assert.equal(validatePackageInput({ website: "just some words" }).ok, false);
    assert.equal(
      validatePackageInput({ website: "https://example.com", googleBusinessProfile: "ftp://x.co" }).ok,
      false,
    );
  });

  it("normalizePublicUrl mirrors the same rules", () => {
    assert.equal(normalizePublicUrl("example.com"), "https://example.com/");
    assert.equal(normalizePublicUrl("mailto:a@b.com"), null);
    assert.equal(normalizePublicUrl(42), null);
    assert.equal(normalizePublicUrl(null), null);
  });
});

function validResult(): FactoryPackageResult {
  const profile: Record<string, string | boolean | null> = {};
  const profileSources: Record<string, { kind: "sniper" | "owner" | "placeholder"; ref: string }> = {};
  for (const field of PROFILE_FIELDS) {
    profile[field] = `[not stated on the site — owner to supply]`;
    profileSources[field] = { kind: "placeholder", ref: "not stated on the site — owner to supply" };
  }
  profile.name = "Galveston Island Brewing";
  profileSources.name = { kind: "sniper", ref: "site: homepage header" };
  profile.city = "Galveston, TX";
  profileSources.city = { kind: "sniper", ref: "site: /rentals footer address; Places record" };
  profile.brandColors = "[not stated on the site — owner to supply]";
  profile.brandHashtag = "[not stated on the site — owner to supply]";

  const commands = [
    { slot: "daily_pack", label: "PROMOTE TODAY", generator: "daily_pack" },
    { slot: "viral_creative", label: "MAKE A VIRAL POST", generator: "pr_creative:image" },
    { slot: "find_group_clients", label: "FIND GROUP CLIENTS", generator: "lead_search" },
    { slot: "weekly_plan", label: "BUILD A WEEKLY PLAN", generator: "weekly_plan" },
    { slot: "profit_boost", label: "BOOST MY PROFITS", generator: "profit_analysis" },
    { slot: "new_locations", label: "FIND NEW SPOTS", generator: "new_locations" },
    { slot: "promotion", label: "LAUNCH A PROMOTION", generator: "customer_promotion" },
    { slot: "rush_campaign", label: "FILL MY TAPROOM", generator: "rush_campaign" },
    { slot: "commercial", label: "MAKE A COMMERCIAL", generator: "commercial" },
    { slot: "growth_plan", label: "GROW MY BREWERY", generator: "grow_business" },
  ];
  const crew = [
    { seat: "daily_pack", name: "Taproom Rush", owns: "the daily pack" },
    { seat: "lead_hunter", name: "Event Hunter", owns: "group-client research" },
  ];

  const result: FactoryPackageResult = {
    dossier: {
      businessName: "Galveston Island Brewing",
      website: "https://galvestonislandbrewing.com/",
      city: "Galveston, TX",
      trade: "brewery",
      summary: "A craft brewery in Galveston, TX with a taproom and event rentals.",
      services: ["Taproom", "Event rentals"],
      hours: null,
      phone: "409-740-7000",
      rating: { value: 4.6, reviewCount: 812, source: "Google Business Profile" },
      reviewEvidence: [{ quote: "Great local beer.", source: "Google reviews" }],
      competitors: [{ name: "Beerfoot Beach Bar", note: "Beach bar nearby.", source: "Places" }],
      photos: [{ url: "https://galvestonislandbrewing.com/taproom.jpg", note: "Taproom" }],
      facts: [
        { field: "phone", value: "409-740-7000", status: "verified", source: "site: /rentals" },
        { field: "hours", value: "Not stated", status: "not_verified", source: "site search" },
      ],
      researchNotes: "Hours conflict between site and profile — left not verified.",
    },
    config: {
      profile: profile as FactoryPackageResult["config"]["profile"],
      profileSources: profileSources as FactoryPackageResult["config"]["profileSources"],
      items: [
        { name: "Taproom rental", price: null, category: "Events", description: "", source: "placeholder — site states no price" },
      ],
      commands,
      crew,
    },
    configYaml: "profile:\n  name: \"Galveston Island Brewing\"\n",
    spacePreview: {
      businessName: "Galveston Island Brewing",
      city: "Galveston, TX",
      offeringLine: "Craft beer, taproom, and event rentals in Galveston",
      brandColors: "[not stated on the site — owner to supply]",
      brandHashtag: "[not stated on the site — owner to supply]",
      items: [{ name: "Taproom rental", price: null }],
      commands: commands.map((c) => c.label),
      crew,
      localFacts: [{ label: "Phone", value: "409-740-7000", source: "site: /rentals" }],
    },
    takeoverSteps: [
      "Open the package with your Muse.",
      "Your Muse builds the Space from the config.",
      "Clear the bracketed placeholders with your own facts.",
    ],
    opusReview: null,
    onboarding: null,
    sourceKind: "website",
    challenge: {
      stated: null,
      source: "inferred",
      builtIn:
        "The research points at group business: the taproom takes event-rental inquiries, and a small crew answers them between everything else. FIND GROUP CLIENTS works that pile — researched group leads with drafted outreach, approved one by one before anything sends.",
      commandLabels: ["FIND GROUP CLIENTS"],
    },
    telegram: {
      model: "house-bot-bind",
      botRole:
        "The brewery's front door on the owner's phone: what the owner sends the bot lands in the Space, and drafts and replies come back through the same chat.",
      intake: [
        "Forward an event-rental inquiry that landed in your texts",
        "Send a photo of today's tap list for the daily post",
        "Forward a regular's question you want drafted",
      ],
      notifications: [
        "A follow-up draft is ready for your approval",
        "A customer replied to an outreach thread",
        "Your daily pack is ready in the Vault",
      ],
      bindMethod: "one-time code shown in the Space",
    },
  };
  result.onboarding = buildOnboarding(result.config, "website", result.telegram);
  result.opusReview = {
    model: "claude-opus-5-5",
    reviewedAt: "2026-12-04T19:50:00.000Z",
    score: 82,
    summary: "A well-sourced package; the profile is buildable today, with placeholders where the site is silent.",
    findings: [
      { severity: "medium", area: "hours", note: "Hours are a placeholder — the site never states them." },
      { severity: "low", area: "brand", note: "No brand colors stated on the site." },
    ],
    suggestions: [
      { area: "commands", suggestion: "Lead the grid with the event-rental command — rentals carry the stated prices." },
    ],
    topImprovement: "Supply the taproom hours — the single most valuable missing fact.",
  };
  return result;
}

describe("validateFactoryPackageResult", () => {
  it("accepts a complete, sourced package", () => {
    const r = validateFactoryPackageResult(validResult());
    assert.equal(r.ok, true);
  });

  it("fails when any profile field loses its source record (Fixture 3)", () => {
    const bad = validResult();
    delete (bad.config.profileSources as Record<string, unknown>).hours;
    const r = validateFactoryPackageResult(bad);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /hours/);
  });

  it("fails on an invalid source kind", () => {
    const bad = validResult();
    (bad.config.profileSources as Record<string, { kind: string }>).city.kind = "guessed";
    assert.equal(validateFactoryPackageResult(bad).ok, false);
  });

  it("fails when the preview drifts from the config", () => {
    const bad = validResult();
    bad.spacePreview.commands = [...bad.spacePreview.commands];
    bad.spacePreview.commands[0] = "A DIFFERENT LABEL";
    assert.equal(validateFactoryPackageResult(bad).ok, false);

    const bad2 = validResult();
    bad2.spacePreview.businessName = "Some Other Brewery";
    assert.equal(validateFactoryPackageResult(bad2).ok, false);

    const bad3 = validResult();
    bad3.spacePreview.items = [{ name: "Taproom rental", price: "$500" }];
    assert.equal(validateFactoryPackageResult(bad3).ok, false);
  });

  it("fails on the wrong command count, duplicate slots, and short takeover steps", () => {
    const bad = validResult();
    bad.config.commands = bad.config.commands.slice(0, 9);
    bad.spacePreview.commands = bad.spacePreview.commands.slice(0, 9);
    assert.equal(validateFactoryPackageResult(bad).ok, false);

    const dup = validResult();
    dup.config.commands[1] = { ...dup.config.commands[1], slot: dup.config.commands[0].slot };
    assert.equal(validateFactoryPackageResult(dup).ok, false);

    const steps = validResult();
    steps.takeoverSteps = ["Only one step."];
    assert.equal(validateFactoryPackageResult(steps).ok, false);
  });

  it("fails on an unsourced item and an out-of-range rating", () => {
    const bad = validResult();
    bad.config.items[0].source = "";
    assert.equal(validateFactoryPackageResult(bad).ok, false);

    const bad2 = validResult();
    if (bad2.dossier.rating) bad2.dossier.rating.value = 7;
    assert.equal(validateFactoryPackageResult(bad2).ok, false);
  });
});

describe("publicPackageView", () => {
  const row: PackageRowShape = {
    id: "row1",
    createdAt: new Date("2026-12-04T18:00:00Z"),
    website: "https://galvestonislandbrewing.com/",
    status: "pending",
    resultJson: null,
    error: null,
    completedAt: null,
    unlocked: false,
    unlockedAt: null,
    unlockSource: null,
  };
  const completedRow: PackageRowShape = {
    ...row,
    status: "completed",
    resultJson: JSON.stringify(validResult()),
    completedAt: new Date("2026-12-04T18:30:00Z"),
  };

  it("maps statuses to stages and hides the result until completed", () => {
    assert.equal(publicPackageView(row).stage, "queued");
    assert.equal(publicPackageView({ ...row, status: "claimed" }).stage, "researching");
    const failed = publicPackageView({ ...row, status: "failed", error: "fetch failed" });
    assert.equal(failed.stage, "failed");
    assert.equal(failed.error, "fetch failed");
  });

  it("a completed package is LOCKED by default — preview only, values withheld server-side", () => {
    const done = publicPackageView(completedRow);
    assert.equal(done.stage, "done");
    assert.equal(done.locked, true);
    assert.equal(done.unlock.priceLabel, FACTORY_PACKAGE_PRICE_LABEL);
    assert.equal(done.unlock.checkoutUrl, FACTORY_PACKAGE_CHECKOUT_URL);

    /* the prompt never leaves the server while locked */
    assert.equal(done.configYaml, null);
    assert.equal(done.config, null);

    /* the replica IS the preview — served in full */
    assert.equal(done.spacePreview?.businessName, "Galveston Island Brewing");
    assert.equal(done.spacePreview?.commands.length, 10);

    /* dossier reduced to the showable surface */
    assert.equal(done.dossier?.businessName, "Galveston Island Brewing");
    assert.equal(done.dossier?.city, "Galveston, TX");
    assert.equal(done.dossier?.trade, "brewery");
    assert.equal(done.dossier?.summary, validResult().dossier.summary);
    assert.equal(done.dossier?.rating?.value, 4.6);
    assert.deepEqual(done.dossier?.services, ["Taproom", "Event rentals"]);
    assert.deepEqual(done.dossier?.competitors, [{ name: "Beerfoot Beach Bar", note: "", source: "" }]);
    assert.equal(done.dossier?.phone, null);
    assert.equal(done.dossier?.hours, null);
    assert.deepEqual(done.dossier?.facts, []);
    assert.deepEqual(done.dossier?.reviewEvidence, []);
    assert.deepEqual(done.dossier?.photos, []);
    assert.equal(done.dossier?.researchNotes, "");

    /* real takeover steps are replaced by the generic unlock steps */
    assert.deepEqual(done.takeoverSteps, [...LOCKED_TAKEOVER_STEPS]);
    assert.ok(!done.takeoverSteps.join(" ").includes("builds the Space from the config."));

    /* the config survives only as a table of contents */
    assert.equal(done.configToc?.profileFields.length, 18);
    assert.deepEqual(done.configToc?.items, [{ name: "Taproom rental" }]);
    assert.deepEqual(done.configToc?.commands, validResult().config.commands.map((c) => c.label));
    assert.deepEqual(done.configToc?.crew, ["daily_pack", "lead_hunter"]);
  });

  it("an UNLOCKED package serves the full config, YAML, and real takeover steps", () => {
    const done = publicPackageView({
      ...completedRow,
      unlocked: true,
      unlockedAt: new Date("2026-12-04T19:00:00Z"),
    });
    assert.equal(done.locked, false);
    assert.equal(done.configYaml, validResult().configYaml);
    assert.equal(done.config?.profile.name, "Galveston Island Brewing");
    assert.equal(done.config?.profile.city, "Galveston, TX");
    assert.equal(done.dossier?.phone, "409-740-7000");
    assert.equal(done.dossier?.facts.length, 2);
    assert.deepEqual(done.takeoverSteps, validResult().takeoverSteps);
    assert.equal(done.configToc, null);
    assert.equal(done.spacePreview?.commands.length, 10);
  });

  it("a stored result that no longer validates reads as no result", () => {
    const done = publicPackageView({ ...row, status: "completed", resultJson: "{\"nope\":true}" });
    assert.equal(done.stage, "done");
    assert.equal(done.dossier, null);
  });
});

describe("previewDossier + configTableOfContents (the lock's pure builders)", () => {
  it("previewDossier keeps only the showable surface", () => {
    const preview = previewDossier(validResult().dossier);
    assert.equal(preview.businessName, "Galveston Island Brewing");
    assert.equal(preview.rating?.reviewCount, 812);
    assert.deepEqual(preview.competitors.map((c) => c.name), ["Beerfoot Beach Bar"]);
    assert.equal(preview.phone, null);
    assert.deepEqual(preview.facts, []);
    assert.deepEqual(preview.reviewEvidence, []);
  });

  it("the table of contents carries field NAMES + source KINDS — never values, prices, or refs", () => {
    const toc = configTableOfContents(validResult().config);
    assert.equal(toc.profileFields.length, PROFILE_FIELDS.length);
    const city = toc.profileFields.find((f) => f.field === "city");
    assert.equal(city?.sourceKind, "sniper");
    const hours = toc.profileFields.find((f) => f.field === "hours");
    assert.equal(hours?.sourceKind, "placeholder");
    const serialized = JSON.stringify(toc);
    assert.ok(!serialized.includes("Galveston, TX"), "no profile values in the TOC");
    assert.ok(!serialized.includes("409-740-7000"), "no dossier values in the TOC");
    assert.ok(!serialized.includes("site:"), "no source refs in the TOC");
    assert.ok(!serialized.includes('"price":'), "no price values in the TOC");
    assert.deepEqual(Object.keys(toc.items[0]), ["name"]);
  });
});

describe("planUnlockChange (the unlock door's idempotent toggle)", () => {
  it("unlocking a locked row changes it and stamps unlockedAt", () => {
    assert.deepEqual(planUnlockChange(false, true), {
      alreadyDone: false,
      unlocked: true,
      stampUnlockedAt: true,
    });
  });

  it("re-locking an unlocked row changes it and clears the stamp", () => {
    assert.deepEqual(planUnlockChange(true, false), {
      alreadyDone: false,
      unlocked: false,
      stampUnlockedAt: false,
    });
  });

  it("setting the flag to its current value is alreadyDone both ways", () => {
    assert.deepEqual(planUnlockChange(true, true), {
      alreadyDone: true,
      unlocked: true,
      stampUnlockedAt: false,
    });
    assert.deepEqual(planUnlockChange(false, false), {
      alreadyDone: true,
      unlocked: false,
      stampUnlockedAt: false,
    });
  });
});

describe("opusReview (Addition A — comment/flag/score/suggest only)", () => {
  it("validates a complete review and rounds the score", () => {
    const r = validateFactoryPackageResult(validResult());
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.opusReview?.score, 82);
    assert.equal(r.value.opusReview?.findings.length, 2);
  });

  it("is optional — a package with no review still validates (never blocks on the review)", () => {
    const noReview = validResult();
    noReview.opusReview = null;
    const r = validateFactoryPackageResult(noReview);
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.opusReview, null);
  });

  it("fails on an out-of-range score and an invalid severity", () => {
    const bad = validResult();
    (bad.opusReview as OpusReview).score = 140;
    assert.equal(validateFactoryPackageResult(bad).ok, false);

    const bad2 = validResult();
    (bad2.opusReview as OpusReview).findings[0].severity = "critical" as never;
    assert.equal(validateFactoryPackageResult(bad2).ok, false);
  });

  it("CANNOT mutate the config — the stored config is byte-identical with or without the review", () => {
    const withReview = validResult();
    const configBefore = JSON.stringify(withReview.config);
    const validated = validateFactoryPackageResult(withReview);
    assert.equal(validated.ok, true);
    if (!validated.ok) return;
    assert.equal(JSON.stringify(validated.value.config), configBefore);

    const withoutReview = validResult();
    withoutReview.opusReview = null;
    const validated2 = validateFactoryPackageResult(withoutReview);
    assert.equal(validated2.ok, true);
    if (!validated2.ok) return;
    assert.equal(JSON.stringify(validated2.value.config), configBefore);
  });

  it("the locked view keeps score/summary/topImprovement/count and withholds the lists", () => {
    const review = validResult().opusReview as OpusReview;
    const locked = opusReviewView(review, true);
    assert.equal(locked?.score, 82);
    assert.equal(locked?.summary, review.summary);
    assert.equal(locked?.topImprovement, review.topImprovement);
    assert.equal(locked?.findingsCount, 2);
    assert.equal(locked?.findings, null);
    assert.equal(locked?.suggestions, null);

    const open = opusReviewView(review, false);
    assert.equal(open?.findings?.length, 2);
    assert.equal(open?.suggestions?.length, 1);
    assert.equal(opusReviewView(null, true), null);
  });

  it("the locked page view carries the review's effect layer; the unlocked view carries the lists", () => {
    const base = {
      id: "row1",
      createdAt: new Date("2026-12-04T18:00:00Z"),
      website: "https://galvestonislandbrewing.com/",
      status: "completed",
      resultJson: JSON.stringify(validResult()),
      error: null,
      completedAt: new Date("2026-12-04T18:30:00Z"),
      unlocked: false,
      unlockedAt: null,
    unlockSource: null,
    } satisfies PackageRowShape;
    const locked = publicPackageView(base);
    assert.equal(locked.opusReview?.score, 82);
    assert.equal(locked.opusReview?.findings, null);
    assert.equal(locked.opusReview?.suggestions, null);
    const open = publicPackageView({ ...base, unlocked: true, unlockedAt: new Date() });
    assert.equal(open.opusReview?.findings?.length, 2);
    assert.equal(open.opusReview?.suggestions?.length, 1);
  });
});

describe("onboarding (Addition B — the full delivery, unlocked only)", () => {
  it("buildOnboarding enumerates THIS config's placeholder fields in the placeholder step", () => {
    const result = validResult();
    const onboarding = buildOnboarding(result.config);
    const expected = placeholderFieldsOf(result.config);
    assert.deepEqual(onboarding.placeholderFields, expected);
    assert.ok(expected.length > 0, "fixture config carries placeholders");
    assert.ok(!expected.includes("name") && !expected.includes("city"), "sourced fields are not placeholders");
    const step = onboarding.steps.find((s) => /placeholder/i.test(s.title));
    assert.ok(step, "a placeholder step exists");
    for (const field of expected) assert.ok(step!.body.includes(field), `step enumerates ${field}`);
    assert.equal(onboarding.steps.length, 12);
  });

  it("validates when the onboarding matches the config", () => {
    assert.equal(validateFactoryPackageResult(validResult()).ok, true);
  });

  it("fails when placeholderFields drift from the config, or the step stops enumerating them", () => {
    const bad = validResult();
    bad.onboarding = { ...bad.onboarding!, placeholderFields: ["hours"] };
    assert.equal(validateFactoryPackageResult(bad).ok, false);

    const bad2 = validResult();
    bad2.onboarding = {
      ...bad2.onboarding!,
      steps: bad2.onboarding!.steps.map((s) =>
        /placeholder/i.test(s.title) ? { ...s, body: "Fill in the blanks." } : s,
      ),
    };
    assert.equal(validateFactoryPackageResult(bad2).ok, false);

    const bad3 = validResult();
    bad3.onboarding = {
      ...bad3.onboarding!,
      steps: bad3.onboarding!.steps.filter((s) => !/placeholder/i.test(s.title)),
    };
    assert.equal(validateFactoryPackageResult(bad3).ok, false);
  });

  it("is optional for stored packages that predate it", () => {
    const old = validResult();
    old.onboarding = null;
    assert.equal(validateFactoryPackageResult(old).ok, true);
  });

  it("the locked view shows only the step TITLES as a table of contents; the full onboarding waits for unlock", () => {
    const base = {
      id: "row1",
      createdAt: new Date("2026-12-04T18:00:00Z"),
      website: "https://galvestonislandbrewing.com/",
      status: "completed",
      resultJson: JSON.stringify(validResult()),
      error: null,
      completedAt: new Date("2026-12-04T18:30:00Z"),
      unlocked: false,
      unlockedAt: null,
    unlockSource: null,
    } satisfies PackageRowShape;
    const locked = publicPackageView(base);
    assert.equal(locked.onboarding, null);
    assert.equal(locked.onboardingToc?.length, 12);
    assert.ok(locked.onboardingToc?.some((t) => /placeholder/i.test(t)));
    assert.ok(!JSON.stringify(locked.onboardingToc).includes("bracketed placeholders in your config:"));

    const open = publicPackageView({ ...base, unlocked: true, unlockedAt: new Date() });
    assert.equal(open.onboarding?.steps.length, 12);
    assert.equal(open.onboardingToc, null);
  });
});

describe("the stack + complimentary Space (Addition C)", () => {
  const base = {
    id: "row1",
    createdAt: new Date("2026-12-04T18:00:00Z"),
    website: "https://galvestonislandbrewing.com/",
    status: "completed",
    resultJson: JSON.stringify(validResult()),
    error: null,
    completedAt: new Date("2026-12-04T18:30:00Z"),
    unlocked: false,
    unlockedAt: null,
    unlockSource: null,
  } satisfies PackageRowShape;

  it("the onboarding carries the complimentary Thank You Engine step", () => {
    const onboarding = buildOnboarding(validResult().config);
    const step = onboarding.steps.find((s) => s.title.includes("Thank You Engine"));
    assert.ok(step, "TYE step exists");
    assert.equal(step!.title, "Install your complimentary Space — Thank You Engine");
    assert.match(step!.body, /free lane/);
    assert.equal(validateFactoryPackageResult(validResult()).ok, true);
  });

  it("the stack rides the UNLOCKED payload only — never the locked preview", () => {
    const locked = publicPackageView(base);
    assert.equal(locked.stack, null);
    const open = publicPackageView({ ...base, unlocked: true, unlockedAt: new Date() });
    assert.equal(open.stack?.heading, "Your stack");
    const titles = open.stack?.benefits.map((b) => b.title) ?? [];
    assert.ok(titles.some((t) => t.includes("Opus")), "Opus benefit present");
    assert.ok(titles.some((t) => t.includes("Fable")), "Fable benefit present");
    assert.ok(titles.some((t) => t.includes("Codex")), "Codex benefit present");
    assert.ok(titles.some((t) => /wholesale/i.test(t)), "wholesale tokens benefit present");
    assert.equal(open.stack?.complimentarySpace.name, "Thank You Engine");
  });

  it("the stack copy stays honest — no percentages, no invented prices, no free tokens", () => {
    const text = JSON.stringify(FACTORY_STACK);
    assert.ok(!/\d+\s?%/.test(text), "no savings percentages");
    assert.ok(!/\$\d/.test(text), "no invented prices");
    assert.ok(!/free tokens/i.test(text), "tokens are never claimed free");
    assert.match(text, /wholesale/i);
  });
});

describe("real progress phases (Addition F)", () => {
  it("stageForStatus maps stored statuses, with legacy claimed/working → researching", () => {
    assert.equal(stageForStatus("pending"), "queued");
    assert.equal(stageForStatus("claimed"), "researching");
    assert.equal(stageForStatus("working"), "researching");
    assert.equal(stageForStatus("researching"), "researching");
    assert.equal(stageForStatus("configuring"), "configuring");
    assert.equal(stageForStatus("reviewing"), "reviewing");
    assert.equal(stageForStatus("rendering"), "rendering");
    assert.equal(stageForStatus("completed"), "done");
    assert.equal(stageForStatus("failed"), "failed");
  });

  it("planProgressChange moves forward only — repeats and regressions are no-ops", () => {
    assert.deepEqual(planProgressChange("claimed", "researching"), {
      finished: false, alreadyDone: true, phase: "researching",
    });
    assert.deepEqual(planProgressChange("claimed", "configuring"), {
      finished: false, alreadyDone: false, phase: "configuring",
    });
    assert.deepEqual(planProgressChange("researching", "reviewing"), {
      finished: false, alreadyDone: false, phase: "reviewing",
    });
    assert.deepEqual(planProgressChange("rendering", "configuring"), {
      finished: false, alreadyDone: true, phase: "rendering",
    });
    assert.deepEqual(planProgressChange("reviewing", "reviewing"), {
      finished: false, alreadyDone: true, phase: "reviewing",
    });
  });

  it("a finished row refuses further progress", () => {
    assert.deepEqual(planProgressChange("completed", "rendering"), { finished: true });
    assert.deepEqual(planProgressChange("failed", "researching"), { finished: true });
  });

  it("isProgressPhase accepts exactly the four phases", () => {
    for (const p of ["researching", "configuring", "reviewing", "rendering"]) {
      assert.equal(isProgressPhase(p), true);
    }
    for (const p of ["queued", "done", "working", "", null, undefined, 3]) {
      assert.equal(isProgressPhase(p), false);
    }
  });

  it("the status payload returns the phase for in-flight rows", () => {
    const row = {
      id: "row1",
      createdAt: new Date("2026-12-04T18:00:00Z"),
      website: "https://galvestonislandbrewing.com/",
      status: "reviewing",
      resultJson: null,
      error: null,
      completedAt: null,
      unlocked: false,
      unlockedAt: null,
      unlockSource: null,
    } satisfies PackageRowShape;
    const view = publicPackageView(row);
    assert.equal(view.stage, "reviewing");
    assert.equal(view.phase, "reviewing");
  });

  it("the bar bands are monotonic, start at 5, and only done reaches 100", () => {
    const order = ["queued", "researching", "configuring", "reviewing", "rendering", "done"] as const;
    let lastHigh = 0;
    for (const stage of order) {
      const band = PROGRESS_BANDS[stage];
      assert.ok(band.low >= lastHigh, `${stage} band starts before the previous band ended`);
      assert.ok(band.high >= band.low, `${stage} band is well-formed`);
      if (stage !== "done") assert.ok(band.high < 100, `${stage} never shows 100`);
      lastHigh = band.high;
    }
    assert.equal(PROGRESS_BANDS.queued.low, 5);
    assert.equal(PROGRESS_BANDS.done.low, 100);
  });
});

describe("source kinds (Addition E — website, Facebook, or LinkedIn in)", () => {
  it("detectSourceKind classifies by host + path shape", () => {
    assert.equal(detectSourceKind("https://galvestonislandbrewing.com/"), "website");
    assert.equal(detectSourceKind("https://www.facebook.com/GaidosSeafood"), "facebook");
    assert.equal(detectSourceKind("https://facebook.com/p/IslandFoodTruck"), "facebook");
    assert.equal(detectSourceKind("https://m.facebook.com/SomeTruck"), "facebook");
    assert.equal(detectSourceKind("https://fb.com/SomeTruck"), "facebook");
    assert.equal(detectSourceKind("https://www.linkedin.com/company/gaidos-seafood"), "linkedin");
    assert.equal(detectSourceKind("https://linkedin.com/in/jane-owner"), "linkedin");
  });

  it("rejects shapes that carry no business page", () => {
    assert.equal(detectSourceKind("https://facebook.com/"), null);
    assert.equal(detectSourceKind("https://fb.com"), null);
    assert.equal(detectSourceKind("https://www.linkedin.com/feed/"), null);
    assert.equal(detectSourceKind("https://www.linkedin.com/"), null);
    assert.equal(detectSourceKind("not a url"), null);
  });

  it("intake accepts all three kinds and rejects the bare social roots with the new message", () => {
    const fb = validatePackageInput({ website: "facebook.com/GaidosSeafood" });
    assert.equal(fb.ok, true);
    if (fb.ok) assert.equal(fb.value.sourceKind, "facebook");

    const li = validatePackageInput({ website: "https://www.linkedin.com/company/acme-detailing" });
    assert.equal(li.ok, true);
    if (li.ok) assert.equal(li.value.sourceKind, "linkedin");

    const bad = validatePackageInput({ website: "https://facebook.com/" });
    assert.equal(bad.ok, false);
    if (!bad.ok) assert.equal(bad.error, "Enter a website, Facebook page, or LinkedIn page link.");

    const empty = validatePackageInput({ website: "" });
    assert.equal(empty.ok, false);
    if (!empty.ok) assert.equal(empty.error, "Enter a website, Facebook page, or LinkedIn page link.");
  });

  const PAGE_PH = "[not stated on the page — owner to supply]";
  const SITE_PH = "[not stated on the site — owner to supply]";
  function asKind(result: FactoryPackageResult, kind: "facebook" | "linkedin"): FactoryPackageResult {
    const swapped = JSON.parse(
      JSON.stringify(result).split(SITE_PH).join(PAGE_PH),
    ) as FactoryPackageResult;
    swapped.sourceKind = kind;
    swapped.onboarding = buildOnboarding(swapped.config, kind, swapped.telegram);
    return swapped;
  }

  it("a Facebook package validates with PAGE placeholder wording — and fails with SITE wording", () => {
    const fb = asKind(validResult(), "facebook");
    assert.equal(validateFactoryPackageResult(fb).ok, true);

    const wrong = asKind(validResult(), "facebook");
    wrong.config.profile.goals = SITE_PH;
    const r = validateFactoryPackageResult(wrong);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /wrong placeholder wording/);
  });

  it("a LinkedIn package uses the same page wording; a website package keeps the site wording", () => {
    assert.equal(validateFactoryPackageResult(asKind(validResult(), "linkedin")).ok, true);
    const web = validResult();
    web.config.profile.goals = PAGE_PH;
    assert.equal(validateFactoryPackageResult(web).ok, false);
    // legacy stored results (no sourceKind at all) read as website packages
    const legacy = validResult() as unknown as Record<string, unknown>;
    delete legacy.sourceKind;
    const r = validateFactoryPackageResult(legacy);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.sourceKind, "website");
  });

  it("the view carries the source badge in locked and unlocked states", () => {
    assert.equal(sourceBadgeText("facebook"), "Built from their Facebook page");
    assert.equal(sourceBadgeText("linkedin"), "Built from their LinkedIn page");
    assert.equal(sourceBadgeText("website"), "Built from their website");

    const fbResult = asKind(validResult(), "facebook");
    const base = {
      id: "row1",
      createdAt: new Date("2026-12-04T18:00:00Z"),
      website: "https://www.facebook.com/GaidosSeafood",
      status: "completed",
      resultJson: JSON.stringify(fbResult),
      error: null,
      completedAt: new Date("2026-12-04T18:30:00Z"),
      unlocked: false,
      unlockedAt: null,
      unlockSource: null,
    } satisfies PackageRowShape;
    const locked = publicPackageView(base);
    assert.equal(locked.sourceKind, "facebook");
    assert.equal(locked.sourceBadge, "Built from their Facebook page");
    const open = publicPackageView({ ...base, unlocked: true, unlockedAt: new Date() });
    assert.equal(open.sourceBadge, "Built from their Facebook page");
  });

  it("buildOnboarding speaks of the page, not the site, for social packages", () => {
    const fb = asKind(validResult(), "facebook");
    const step = fb.onboarding?.steps.find((s) => /placeholder/i.test(s.title));
    assert.match(step?.body ?? "", /Your page didn't state these/);
  });
});

describe("promoCodeMatches (Addition D — the visitor promo door's check)", () => {
  it("matches only the exact code", () => {
    assert.equal(promoCodeMatches("TESTCODE", "TESTCODE"), true);
    assert.equal(promoCodeMatches("testcode", "TESTCODE"), false);
    assert.equal(promoCodeMatches("TESTCOD", "TESTCODE"), false);
    assert.equal(promoCodeMatches("TESTCODE!", "TESTCODE"), false);
    assert.equal(promoCodeMatches("", "TESTCODE"), false);
  });

  it("fails closed when the env var is missing or empty — the door is disabled", () => {
    assert.equal(promoCodeMatches("TESTCODE", undefined), false);
    assert.equal(promoCodeMatches("TESTCODE", ""), false);
    assert.equal(promoCodeMatches("", undefined), false);
  });

  it("never matches a non-string submission", () => {
    assert.equal(promoCodeMatches(null, "TESTCODE"), false);
    assert.equal(promoCodeMatches(undefined, "TESTCODE"), false);
    assert.equal(promoCodeMatches(42, "TESTCODE"), false);
    assert.equal(promoCodeMatches({ code: "TESTCODE" }, "TESTCODE"), false);
  });
});

describe("the biggest challenge (Dave, 2026-12-04 — asked at intake, built into the Space)", () => {
  const STATED = "Event inquiries sit unanswered for days, and thank-you notes to hosts never get sent.";

  it("intake trims and stores the challenge; blank or absent reads as null", () => {
    const r = validatePackageInput({ website: "gaidos.com", biggestChallenge: `  ${STATED}  ` });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.biggestChallenge, STATED);

    const blank = validatePackageInput({ website: "gaidos.com", biggestChallenge: "   " });
    assert.equal(blank.ok, true);
    if (blank.ok) assert.equal(blank.value.biggestChallenge, null);

    const absent = validatePackageInput({ website: "gaidos.com" });
    assert.equal(absent.ok, true);
    if (absent.ok) assert.equal(absent.value.biggestChallenge, null);
  });

  it("intake refuses an over-long challenge rather than cutting the visitor's words", () => {
    const r = validatePackageInput({
      website: "gaidos.com",
      biggestChallenge: "x".repeat(MAX_CHALLENGE_CHARS + 1),
    });
    assert.equal(r.ok, false);
    const atCap = validatePackageInput({
      website: "gaidos.com",
      biggestChallenge: "x".repeat(MAX_CHALLENGE_CHARS),
    });
    assert.equal(atCap.ok, true);
  });

  it("the complete door REQUIRES the challenge block — missing is a refusal", () => {
    const noChallenge = validResult() as unknown as Record<string, unknown>;
    delete noChallenge.challenge;
    const r = validateFactoryPackageResult(noChallenge, { requireChallenge: true, storedChallenge: null });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /challenge block/);
  });

  it("packages stored before the block existed still validate without it (no context)", () => {
    const legacy = validResult() as unknown as Record<string, unknown>;
    delete legacy.challenge;
    const r = validateFactoryPackageResult(legacy);
    assert.equal(r.ok, true);
    if (r.ok) assert.equal(r.value.challenge, null);
  });

  it("an owner challenge must echo the row's stored biggestChallenge VERBATIM", () => {
    const owned = validResult();
    owned.challenge = {
      stated: STATED,
      source: "owner",
      builtIn: "ANSWER EVERY EVENT INQUIRY works the pile the owner named.",
      commandLabels: ["FIND GROUP CLIENTS"],
    };
    const ok = validateFactoryPackageResult(owned, { requireChallenge: true, storedChallenge: STATED });
    assert.equal(ok.ok, true);
    if (ok.ok) assert.equal(ok.value.challenge?.stated, STATED);

    const paraphrased = validResult();
    paraphrased.challenge = { ...owned.challenge };
    paraphrased.challenge.stated = "Event inquiries take too long to answer.";
    const r = validateFactoryPackageResult(paraphrased, { requireChallenge: true, storedChallenge: STATED });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /verbatim/);
  });

  it("owner source is refused when the visitor stated nothing, and with no words attached", () => {
    const claimed = validResult();
    claimed.challenge = {
      stated: STATED,
      source: "owner",
      builtIn: "Works the pile.",
      commandLabels: ["FIND GROUP CLIENTS"],
    };
    const r = validateFactoryPackageResult(claimed, { requireChallenge: true, storedChallenge: null });
    assert.equal(r.ok, false);

    const wordless = validResult();
    wordless.challenge = {
      stated: null,
      source: "owner",
      builtIn: "Works the pile.",
      commandLabels: ["FIND GROUP CLIENTS"],
    };
    assert.equal(
      validateFactoryPackageResult(wordless, { requireChallenge: true, storedChallenge: STATED }).ok,
      false,
    );
    assert.equal(validateFactoryPackageResult(wordless).ok, false);
  });

  it("inferred is refused when the visitor DID state a challenge, and when it borrows their voice", () => {
    const fixture = validResult(); // challenge: inferred, stated null
    const r = validateFactoryPackageResult(fixture, { requireChallenge: true, storedChallenge: STATED });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /must be "owner"/);

    const borrowed = validResult();
    borrowed.challenge = {
      stated: "We waste hours on email.",
      source: "inferred",
      builtIn: "Works the pile.",
      commandLabels: ["FIND GROUP CLIENTS"],
    };
    assert.equal(validateFactoryPackageResult(borrowed).ok, false);
  });

  it("the inferred path validates end-to-end when the visitor stated nothing", () => {
    const r = validateFactoryPackageResult(validResult(), { requireChallenge: true, storedChallenge: null });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.challenge?.source, "inferred");
    assert.equal(r.value.challenge?.stated, null);
  });

  it("at least one targeting command must be named, and every name must be a real command", () => {
    const none = validResult();
    none.challenge = { stated: null, source: "inferred", builtIn: "Works the pile.", commandLabels: [] };
    assert.equal(validateFactoryPackageResult(none).ok, false);

    const invented = validResult();
    invented.challenge = {
      stated: null,
      source: "inferred",
      builtIn: "Works the pile.",
      commandLabels: ["ANSWER EVERY EVENT INQUIRY"],
    };
    const r = validateFactoryPackageResult(invented);
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /not one of the config's commands/);

    const noBuiltIn = validResult();
    noBuiltIn.challenge = { stated: null, source: "inferred", builtIn: "", commandLabels: ["FIND GROUP CLIENTS"] };
    assert.equal(validateFactoryPackageResult(noBuiltIn).ok, false);
  });

  it("the challenge block rides the page view IN FULL — locked and unlocked", () => {
    const owned = validResult();
    owned.challenge = {
      stated: STATED,
      source: "owner",
      builtIn: "ANSWER EVERY EVENT INQUIRY works the pile the owner named.",
      commandLabels: ["FIND GROUP CLIENTS"],
    };
    const base = {
      id: "row1",
      createdAt: new Date("2026-12-04T18:00:00Z"),
      website: "https://www.gaidos.com/",
      status: "completed",
      resultJson: JSON.stringify(owned),
      error: null,
      completedAt: new Date("2026-12-04T18:30:00Z"),
      unlocked: false,
      unlockedAt: null,
      unlockSource: null,
    } satisfies PackageRowShape;
    const locked = publicPackageView(base);
    assert.equal(locked.locked, true);
    assert.equal(locked.challenge?.stated, STATED);
    assert.equal(locked.challenge?.source, "owner");
    assert.deepEqual(locked.challenge?.commandLabels, ["FIND GROUP CLIENTS"]);
    /* …while the config itself stays behind the lock */
    assert.equal(locked.config, null);
    assert.equal(locked.configYaml, null);

    const open = publicPackageView({ ...base, unlocked: true, unlockedAt: new Date() });
    assert.equal(open.challenge?.stated, STATED);
    assert.equal(open.challenge?.builtIn, owned.challenge.builtIn);
  });
});

describe("unlock constants", () => {
  it("carry Dave's $99 Package Unlock checkout", () => {
    assert.equal(FACTORY_PACKAGE_CHECKOUT_URL, "https://whop.com/checkout/plan_9eUMaZqz9f8lU");
    assert.equal(FACTORY_PACKAGE_PRICE_LABEL, "$99 one-time");
  });
});

describe("the telegram block (Dave, 2026-12-04 — a bot tied to their Space, package only)", () => {
  it("a complete package carries it and validates at the strict door", () => {
    const r = validateFactoryPackageResult(validResult(), {
      requireChallenge: true,
      requireTelegram: true,
      storedChallenge: null,
    });
    assert.equal(r.ok, true);
    if (!r.ok) return;
    assert.equal(r.value.telegram?.model, "house-bot-bind");
    assert.equal(r.value.telegram?.bindMethod, "one-time code shown in the Space");
    assert.ok((r.value.telegram?.intake.length ?? 0) >= 1);
    assert.ok((r.value.telegram?.notifications.length ?? 0) >= 1);
  });

  it("the complete door REQUIRES the telegram block — missing is a refusal", () => {
    const noTg = validResult() as unknown as Record<string, unknown>;
    delete noTg.telegram;
    const r = validateFactoryPackageResult(noTg, { requireTelegram: true });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /telegram block/);
  });

  it("refuses an empty intake, empty notifications, a wrong model, and a wrong bind method", () => {
    const emptyIntake = validResult();
    emptyIntake.telegram = { ...emptyIntake.telegram!, intake: [] };
    assert.equal(validateFactoryPackageResult(emptyIntake).ok, false);

    const emptyNotes = validResult();
    emptyNotes.telegram = { ...emptyNotes.telegram!, notifications: [] };
    assert.equal(validateFactoryPackageResult(emptyNotes).ok, false);

    const wrongModel = validResult();
    wrongModel.telegram = { ...wrongModel.telegram!, model: "their-own-bot" };
    assert.equal(validateFactoryPackageResult(wrongModel).ok, false);

    const wrongBind = validResult();
    wrongBind.telegram = { ...wrongBind.telegram!, bindMethod: "a link we email you" };
    assert.equal(validateFactoryPackageResult(wrongBind).ok, false);

    const noRole = validResult();
    noRole.telegram = { ...noRole.telegram!, botRole: " " };
    assert.equal(validateFactoryPackageResult(noRole).ok, false);
  });

  it("is optional for stored packages that predate it", () => {
    const old = validResult();
    old.telegram = null;
    assert.equal(validateFactoryPackageResult(old).ok, true);
  });

  it("names no bot handle anywhere in the block — no house bot exists yet", () => {
    const text = JSON.stringify(validResult().telegram);
    assert.ok(!/@\w{3,}/.test(text), "no @handle");
    assert.ok(!/t\.me\//.test(text), "no t.me link");
    assert.ok(!/telegram\.me/.test(text), "no telegram.me link");
  });

  it("buildOnboarding puts the bind step right after Muse Mail, mirroring the block", () => {
    const result = validResult();
    const onboarding = buildOnboarding(result.config, "website", result.telegram);
    assert.equal(onboarding.steps.length, 12);
    const mailIdx = onboarding.steps.findIndex((s) => s.title === "Connect Muse Mail");
    const tgIdx = onboarding.steps.findIndex((s) => s.title === "Bind your Telegram");
    assert.ok(mailIdx >= 0 && tgIdx === mailIdx + 1, "bind step follows Muse Mail");
    assert.equal(onboarding.steps[2].title, "Install your complimentary Space — Thank You Engine");
    const body = onboarding.steps[tgIdx].body;
    for (const item of result.telegram!.intake) {
      assert.ok(body.includes(item), `bind step mirrors intake: ${item}`);
    }
    for (const item of result.telegram!.notifications) {
      assert.ok(body.includes(item), `bind step mirrors notification: ${item}`);
    }
    const firstWin = onboarding.steps.find((s) => /first-win/i.test(s.title));
    assert.ok(firstWin, "first-win step exists");
    assert.ok(
      firstWin!.body.includes(result.config.commands[0].label),
      "first-win step names commands[0]",
    );
  });

  it("the strict door refuses an onboarding that lost the bind step — or the onboarding entirely", () => {
    const noBind = validResult();
    noBind.onboarding = {
      ...noBind.onboarding!,
      steps: noBind.onboarding!.steps.filter((s) => !/telegram/i.test(s.title)),
    };
    const r = validateFactoryPackageResult(noBind, { requireTelegram: true });
    assert.equal(r.ok, false);
    if (!r.ok) assert.match(r.error, /12 steps|Telegram bind step/);

    const noOnboarding = validResult();
    noOnboarding.onboarding = null;
    assert.equal(validateFactoryPackageResult(noOnboarding, { requireTelegram: true }).ok, false);
  });

  it("the locked view carries the delivery copy but not the lists; unlock serves them in full", () => {
    const base = {
      id: "row1",
      createdAt: new Date("2026-12-04T18:00:00Z"),
      website: "https://galvestonislandbrewing.com/",
      status: "completed",
      resultJson: JSON.stringify(validResult()),
      error: null,
      completedAt: new Date("2026-12-04T18:30:00Z"),
      unlocked: false,
      unlockedAt: null,
      unlockSource: null,
    } satisfies PackageRowShape;
    const fixture = validResult();
    const locked = publicPackageView(base);
    assert.equal(locked.telegram?.botRole, fixture.telegram!.botRole);
    assert.equal(locked.telegram?.bindMethod, "one-time code shown in the Space");
    assert.equal(locked.telegram?.intake, null);
    assert.equal(locked.telegram?.notifications, null);

    const open = publicPackageView({ ...base, unlocked: true, unlockedAt: new Date() });
    assert.deepEqual(open.telegram?.intake, fixture.telegram!.intake);
    assert.deepEqual(open.telegram?.notifications, fixture.telegram!.notifications);
  });
});

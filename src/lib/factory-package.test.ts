import { describe, it } from "node:test";
import assert from "node:assert/strict";
import {
  PROFILE_FIELDS,
  normalizePublicUrl,
  publicPackageView,
  validateFactoryPackageResult,
  validatePackageInput,
  type FactoryPackageResult,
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

  return {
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
  };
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
  };

  it("maps statuses to stages and hides the result until completed", () => {
    assert.equal(publicPackageView(row).stage, "queued");
    assert.equal(publicPackageView({ ...row, status: "claimed" }).stage, "working");
    const failed = publicPackageView({ ...row, status: "failed", error: "fetch failed" });
    assert.equal(failed.stage, "failed");
    assert.equal(failed.error, "fetch failed");
  });

  it("serves the validated package once completed", () => {
    const done = publicPackageView({
      ...row,
      status: "completed",
      resultJson: JSON.stringify(validResult()),
      completedAt: new Date("2026-12-04T18:30:00Z"),
    });
    assert.equal(done.stage, "done");
    assert.equal(done.dossier?.businessName, "Galveston Island Brewing");
    assert.equal(done.spacePreview?.commands.length, 10);
    assert.equal(done.takeoverSteps.length, 3);
  });

  it("a stored result that no longer validates reads as no result", () => {
    const done = publicPackageView({ ...row, status: "completed", resultJson: "{\"nope\":true}" });
    assert.equal(done.stage, "done");
    assert.equal(done.dossier, null);
  });
});

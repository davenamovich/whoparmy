import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { SPACE_KIT_OPTIONS, SPACE_KITS } from "./space-kits.ts";

describe("SPACE_KITS — only verified kit gits are offered", () => {
  it("every entry carries a full 40-char pinned commit and a pinned tree URL", () => {
    for (const k of SPACE_KIT_OPTIONS) {
      assert.match(k.commit, /^[0-9a-f]{40}$/, `${k.slug} commit is a full sha`);
      assert.equal(k.gitUrl, `https://github.com/${k.repo}/tree/${k.commit}`);
      assert.ok(k.spaceName.length > 0);
    }
  });
  it("mission-control-2 is pinned to its verified HEAD", () => {
    // Verified live 2026-12-03 via the GitHub API (public repo,
    // MANIFEST.json + README.md at root).
    assert.equal(
      SPACE_KITS["mission-control-2"].commit,
      "55a42eb20310c65354ae63d130479ad7517d3978",
    );
  });
  it("thank-you-engine is pinned to its verified v1.0.2 HEAD", () => {
    // Verified live 2026-12-03 (kit v1.0.2 run: public repo, MANIFEST
    // re-verified 17/17 anonymously at this pin).
    assert.equal(
      SPACE_KITS["thank-you-engine"].commit,
      "64018329e0fcab3cdaa18c970047ded0fb9d63aa",
    );
    assert.equal(SPACE_KITS["thank-you-engine"].repo, "plunderandriffle/thank-you-engine-kit");
  });
  it("call-desk is pinned to its cold-proof-verified v1.0.0 HEAD", () => {
    // Cold proof PASSED 2026-12-04 (fresh clone at this pin:
    // MANIFEST.json re-verified 31/31, fixtures all passed,
    // kit-only build clean, invention log 0).
    assert.equal(
      SPACE_KITS["call-desk"].commit,
      "e293931c7c63b1d923a9f51f927d2cb760fe50d1",
    );
    assert.equal(SPACE_KITS["call-desk"].repo, "plunderandriffle/call-desk-kit");
  });
  it("Spaces without a verified public kit git stay out", () => {
    assert.equal(SPACE_KITS["super-muse-studios"], undefined, "studios kit is private");
  });
});

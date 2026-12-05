import { readFile } from "node:fs/promises";
import { describe, it } from "node:test";
import assert from "node:assert/strict";

describe("Case Game on-site entry", () => {
  it("serves the current game with the same-origin session API path", async () => {
    const html = await readFile("public/play/index.html", "utf8");
    assert.match(html, /THE CASE GAME/);
    assert.match(html, /GAME_API:''/);
    assert.match(html, /apiCall\('\/api\/doors\/btcgame\/session'/);
    assert.doesNotMatch(html, /GAME_API:'https:\/\/whop\.plunderandriffle\.com'/);

  });

  it("carries the prize drawing entry wired to the btcgame entry API, with no BTC framing left on the player surface", async () => {
    const html = await readFile("public/play/index.html", "utf8");
    assert.match(html, /apiCall\('\/api\/doors\/btcgame\/entry'/);
    assert.match(html, /CUSTOM SPACE/);
    assert.match(html, /SUPER MUSE STUDIOS/);
    assert.match(html, /SEO AUDIT STAGE/);
    assert.doesNotMatch(html, /BTC or No BTC|THE BTC EXPERIMENT|Bitcoin/);
  });
});

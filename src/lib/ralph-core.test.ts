import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseRalphReply } from "./ralph-core.ts";

const MENU = ["make_content", "free_audit", "memory", "build_system"] as const;

describe("parseRalphReply", () => {
  it("parses clean JSON", () => {
    assert.deepEqual(parseRalphReply('{"reply":"Hello","actions":["memory"]}', MENU), {
      kind: "parsed", text: "Hello", actions: ["memory"], remember: null,
    });
  });

  it("parses JSON fenced as markdown", () => {
    assert.equal(parseRalphReply('```json\n{"reply":"Hello","actions":[]}\n```', MENU)?.kind, "parsed");
  });

  it("drops unknown actions and caps actions at three", () => {
    const result = parseRalphReply('{"reply":"Hello","actions":["memory","nope","build_system","free_audit","make_content"]}', MENU);
    assert.deepEqual(result && result.kind === "parsed" ? result.actions : [], ["memory", "build_system", "free_audit"]);
  });

  it("continues the model ladder for an empty reply", () => {
    assert.equal(parseRalphReply('{"reply":"  ","actions":["memory"]}', MENU), null);
  });

  it("omits a remember candidate at trimmed length three or less", () => {
    const result = parseRalphReply('{"reply":"Hello","remember":" abc "}', MENU);
    assert.equal(result && result.kind === "parsed" ? result.remember : "unexpected", null);
  });

  it("captures a trimmed remember candidate over three characters", () => {
    const result = parseRalphReply('{"reply":"Hello","remember":"  useful fact  "}', MENU);
    assert.equal(result && result.kind === "parsed" ? result.remember : "unexpected", "useful fact");
  });

  it("slices a long remember candidate to 500 characters", () => {
    const result = parseRalphReply(JSON.stringify({ reply: "Hello", remember: " x ".trim() + "a".repeat(600) }), MENU);
    assert.equal(result && result.kind === "parsed" ? result.remember?.length : 0, 500);
  });

  it("falls back to the first 1200 raw characters on invalid JSON", () => {
    const raw = "x".repeat(1300);
    assert.deepEqual(parseRalphReply(raw, MENU), {
      kind: "fallback", text: raw.slice(0, 1200), actions: ["make_content", "free_audit", "memory"],
    });
  });
});

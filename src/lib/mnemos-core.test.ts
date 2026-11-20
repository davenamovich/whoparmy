import { describe, it } from "node:test";
import assert from "node:assert/strict";
import { parseMnemosToolResult } from "./mnemos-core.ts";

describe("parseMnemosToolResult", () => {
  it("returns null for a tool error even when content has text", () => {
    assert.equal(parseMnemosToolResult({ result: { isError: true, content: [{ text: "Tool failed" }] } }), null);
  });

  it("joins multiple content parts with newlines before trimming", () => {
    assert.equal(
      parseMnemosToolResult({ result: { content: [{ text: "  First" }, { text: "Second  " }] } }),
      "First\nSecond",
    );
  });

  it("returns null when result is missing", () => {
    assert.equal(parseMnemosToolResult({}), null);
  });

  it("returns null when the joined text trims to empty", () => {
    assert.equal(parseMnemosToolResult({ result: { content: [{ text: " \t" }, { text: "\n " }] } }), null);
  });

  it("returns the text of a single part", () => {
    assert.equal(parseMnemosToolResult({ result: { content: [{ text: "A recalled fact" }] } }), "A recalled fact");
  });
});

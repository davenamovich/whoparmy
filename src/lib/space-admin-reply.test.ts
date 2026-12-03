import { test } from "node:test";
import assert from "node:assert/strict";
import { parseToolReply, SpaceAdminError } from "./space-admin-reply.ts";

test("parseToolReply: JSON text content parses to the payload", () => {
  const out = parseToolReply({
    result: { content: [{ type: "text", text: JSON.stringify({ grants: [{ id: "sag_1" }] }) }] },
  });
  assert.deepEqual(out, { grants: [{ id: "sag_1" }] });
});

test("parseToolReply: structuredContent wins over text", () => {
  const out = parseToolReply({
    result: {
      structuredContent: { spaces: ["listing-pull"] },
      content: [{ type: "text", text: "{\"spaces\":[]}" }],
    },
  });
  assert.deepEqual(out, { spaces: ["listing-pull"] });
});

test("parseToolReply: a tool refusal surfaces its own words as a 403", () => {
  assert.throws(
    () =>
      parseToolReply({
        result: {
          isError: true,
          content: [{ type: "text", text: "Admin only: this tool answers only for a platform operator key. Nothing was changed." }],
        },
      }),
    (err: unknown) =>
      err instanceof SpaceAdminError && err.status === 403 && /platform operator key/.test(err.message),
  );
});

test("parseToolReply: transport error is a 502; empty result is a 502", () => {
  assert.throws(
    () => parseToolReply({ error: { code: -32000, message: "boom" } }),
    (err: unknown) => err instanceof SpaceAdminError && err.status === 502 && err.message === "boom",
  );
  assert.throws(
    () => parseToolReply({}),
    (err: unknown) => err instanceof SpaceAdminError && err.status === 502,
  );
});

test("parseToolReply: plain-words success comes back as text, never dropped", () => {
  const out = parseToolReply({ result: { content: [{ type: "text", text: "done" }] } });
  assert.deepEqual(out, { text: "done" });
});

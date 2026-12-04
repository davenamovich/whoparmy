import assert from "node:assert/strict";
import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { registerHooks } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { after, before, test } from "node:test";
import { PrismaClient } from "@prisma/client";

/**
 * Claim-door contract (Dave's speed-to-lead approval, 2026-12-03):
 * the secret-gated claim response carries the row's homeownerName +
 * phone alongside { rowId, need, location } so the intake drain's
 * step 4A can queue a welcome call. phone is the row's real value —
 * null when the homeowner left none, never invented. Everything else
 * about the handoff (atomic claim, duplicate refusal, error path,
 * the secret gate itself) must behave exactly as before.
 */

const folder = mkdtempSync(join(tmpdir(), "whop-vendor-quote-handoff-"));
const file = join(folder, "test.db");
const db = new PrismaClient({ datasourceUrl: `file:${file}` });

Object.assign(globalThis, { vendorQuoteHandoffTestDb: db });
const hooks = registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === "@/lib/db")
      return nextResolve(`data:text/javascript,export const db = globalThis.vendorQuoteHandoffTestDb`, context);
    if (specifier === "server-only") return nextResolve(`data:text/javascript,export {}`, context);
    if (specifier === "@/lib/vendor-quote-handoff")
      return nextResolve(new URL("./vendor-quote-handoff.ts", import.meta.url).href, context);
    if (specifier === "@/lib/vendor-quote-handoff-server")
      return nextResolve(new URL("./vendor-quote-handoff-server.ts", import.meta.url).href, context);
    if (specifier === "next/server") return nextResolve("next/server.js", context);
    return nextResolve(specifier, context);
  },
});

const SECRET = "handoff-secret-fixture";

before(async () => {
  process.env.VENDOR_QUOTE_HANDOFF_SECRET = SECRET;
  const sqlite = new DatabaseSync(file);
  sqlite.exec(readFileSync(new URL("../../prisma/schema.sql", import.meta.url), "utf8"));
  // Production parity: the handoff bookkeeping columns arrive via
  // ADDITIVE_COLUMNS in scripts/apply-schema.ts, not schema.sql.
  sqlite.exec(`
    ALTER TABLE "VendorQuoteRequest" ADD COLUMN "spaceRequestId" TEXT;
    ALTER TABLE "VendorQuoteRequest" ADD COLUMN "handoffStatus" TEXT;
    ALTER TABLE "VendorQuoteRequest" ADD COLUMN "handoffError" TEXT;
    ALTER TABLE "VendorQuoteRequest" ADD COLUMN "handoffAttempts" INTEGER DEFAULT 0;
  `);
  sqlite.close();
  await db.vendorQuoteRequest.create({
    data: {
      id: "row-with-phone",
      createdAt: new Date("2026-12-03T10:00:00Z"),
      homeownerName: "Pat Homeowner",
      email: "pat@example.invalid",
      phone: "+15135550199",
      city: "Cincinnati",
      category: "Roofing",
      description: "Shingles missing after the storm.",
      status: "received",
    },
  });
  await db.vendorQuoteRequest.create({
    data: {
      id: "row-no-phone",
      createdAt: new Date("2026-12-03T11:00:00Z"),
      homeownerName: "Sam NoPhone",
      email: "sam@example.invalid",
      phone: null,
      city: "Dayton",
      category: "HVAC",
      description: "Furnace short-cycles and never reaches temperature.",
      status: "received",
    },
  });
});

after(async () => {
  hooks.deregister();
  await db.$disconnect();
  rmSync(folder, { recursive: true, force: true });
});

async function claimRoute(headers: Record<string, string>) {
  const { NextRequest } = await import("next/server");
  const { POST } = await import("../app/api/vendor-quote/handoff/claim/route.ts");
  return POST(new NextRequest("http://localhost/api/vendor-quote/handoff/claim", { method: "POST", headers }));
}

test("the claim door fails closed without the secret — nothing is claimed", async () => {
  const res = await claimRoute({});
  assert.equal(res.status, 403);
  const row = await db.vendorQuoteRequest.findUnique({ where: { id: "row-with-phone" } });
  assert.equal(row?.handoffAttempts, 0);
  assert.equal(row?.handoffStatus, null);
});

test("the claim response carries homeownerName + phone for a row that has them", async () => {
  const res = await claimRoute({ "x-vendor-quote-handoff": SECRET });
  assert.equal(res.status, 200);
  const body = await res.json();
  assert.equal(body.row.rowId, "row-with-phone");
  assert.equal(body.row.homeownerName, "Pat Homeowner");
  assert.equal(body.row.phone, "+15135550199");
  // The createRequest mapping is unchanged.
  assert.equal(body.row.need, "Roofing: Shingles missing after the storm.");
  assert.equal(body.row.location, "Cincinnati");
});

test("duplicate completion still returns alreadyHandedOff with the original id", async () => {
  const { completeVendorQuoteHandoff } = await import("./vendor-quote-handoff-server.ts");
  const first = await completeVendorQuoteHandoff("row-with-phone", { spaceRequestId: "space-req-a" });
  assert.deepEqual(first, { ok: true, alreadyHandedOff: false, spaceRequestId: "space-req-a", handoffStatus: "handed_off" });
  const dupe = await completeVendorQuoteHandoff("row-with-phone", { spaceRequestId: "space-req-b" });
  assert.deepEqual(dupe, { ok: true, alreadyHandedOff: true, spaceRequestId: "space-req-a", handoffStatus: "handed_off" });
});

test("a row without a phone claims with phone null — never invented", async () => {
  const { claimNextVendorQuoteHandoff } = await import("./vendor-quote-handoff-server.ts");
  const claimed = await claimNextVendorQuoteHandoff();
  assert.equal(claimed?.rowId, "row-no-phone");
  assert.equal(claimed?.homeownerName, "Sam NoPhone");
  assert.equal(claimed?.phone, null);
  assert.equal(claimed?.need, "HVAC: Furnace short-cycles and never reaches temperature.");
  assert.equal(claimed?.location, "Dayton");
});

test("the error completion path is unchanged (failed, row stays received)", async () => {
  const { completeVendorQuoteHandoff } = await import("./vendor-quote-handoff-server.ts");
  const failed = await completeVendorQuoteHandoff("row-no-phone", { error: "space worker overloaded" });
  assert.deepEqual(failed, { ok: true, alreadyHandedOff: false, spaceRequestId: "", handoffStatus: "failed" });
  const row = await db.vendorQuoteRequest.findUnique({ where: { id: "row-no-phone" } });
  assert.equal(row?.status, "received");
  assert.equal(row?.handoffError, "space worker overloaded");
});

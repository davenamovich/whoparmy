// Boot-time schema applier — the engine-independent way to make sure the
// SQLite tables exist. `prisma db push` needs the Prisma schema engine
// binary, which may be missing from the runtime image (bun install skips
// dependency postinstall scripts unless they are trusted). Bun ships a
// built-in SQLite driver, so this script needs nothing but bun itself.
//
// It applies prisma/schema.sql (generated from schema.prisma) with
// IF NOT EXISTS semantics: an empty database gets every table; an
// existing database's tables are left untouched — columns added to
// existing tables after first ship go through ADDITIVE_COLUMNS below.
import { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "file:/data/custom.db";
const path = url.replace(/^file:/, "").split("?")[0];

const sql = readFileSync(new URL("../prisma/schema.sql", import.meta.url), "utf8")
  .replace(/CREATE TABLE /g, "CREATE TABLE IF NOT EXISTS ")
  .replace(/CREATE UNIQUE INDEX /g, "CREATE UNIQUE INDEX IF NOT EXISTS ")
  .replace(/CREATE INDEX /g, "CREATE INDEX IF NOT EXISTS ");

/**
 * Columns added to EXISTING tables after their CREATE TABLE shipped.
 * schema.sql is applied with CREATE TABLE IF NOT EXISTS semantics, so it
 * never alters a production table — every new column on an existing table
 * must ALSO be listed here (guarded ALTER TABLE, applied at boot) or
 * production will not have the column and queries selecting it will fail
 * (learned 2026-11-23, pricing-rebuild sign-in outage).
 */
const ADDITIVE_COLUMNS: { table: string; column: string; ddl: string }[] = [
  // Closing Frame waitlist records the member whose link the lead arrived on
  // (Dave, 2026-12-03). Without it a converted lead pays nobody.
  { table: "ClosingFrameWaitlist", column: "refCode", ddl: '"refCode" TEXT' },
  // Gift invites carry an optional free Space (Dave, 2026-12-02).
  { table: "GiftInvite", column: "spaceSlug", ddl: '"spaceSlug" TEXT' },
  // Gift invites record when the recipient accepted on /gift/<code> (Dave, 2026-12-02).
  { table: "GiftInvite", column: "acceptedAt", ddl: '"acceptedAt" DATETIME' },
  // Gift invites carry a temp-page expiry, createdAt + 24h (Dave, 2026-12-03).
  { table: "GiftInvite", column: "expiresAt", ddl: '"expiresAt" DATETIME' },
  // Gift invites can point to any P&R page (Dave, 2026-12-03 00:35).
  { table: "GiftInvite", column: "destinationPath", ddl: '"destinationPath" TEXT' },
  // Agent-to-agent teeth (Dave, 2026-12-03): a bridge code minted for
  // a gift invite carries the invite id code → token → session.
  { table: "BridgeCode", column: "inviteId", ddl: '"inviteId" TEXT' },
  { table: "BridgeToken", column: "inviteId", ddl: '"inviteId" TEXT' },
  // Gift invites can carry the recipient's personalized Demo Creator
  // film (Dave, 2026-12-03): set via the bridge attach tool, played on
  // the /gift page itself instead of the Space catalog film.
  { table: "GiftInvite", column: "personalVideoUrl", ddl: '"personalVideoUrl" TEXT' },
  // Vendor Quote intake → Space handoff fields (Dave's pick A, 2026-12-03):
  // the drain executor claims received rows and writes the Space request
  // id back; these columns carry that bookkeeping on the existing table.
  { table: "VendorQuoteRequest", column: "spaceRequestId", ddl: '"spaceRequestId" TEXT' },
  { table: "VendorQuoteRequest", column: "handoffStatus", ddl: '"handoffStatus" TEXT' },
  { table: "VendorQuoteRequest", column: "handoffError", ddl: '"handoffError" TEXT' },
  { table: "VendorQuoteRequest", column: "handoffAttempts", ddl: '"handoffAttempts" INTEGER DEFAULT 0' },
  // Closing Frame render delivery email (Dave, 2026-12-03): when a
  // creation with an email reaches done, the render drain emails the
  // painting to the visitor via Muse Mail — exactly once, ever.
  // renderEmailedAt is the one-way marker; the claim lease keeps two
  // drain runs from sending at once, and a claim that never completes
  // reads as outcome-unknown (read the mail back, never re-send blind).
  { table: "ClosingFrameCreation", column: "renderEmailedAt", ddl: '"renderEmailedAt" DATETIME' },
  { table: "ClosingFrameCreation", column: "renderEmailError", ddl: '"renderEmailError" TEXT' },
  { table: "ClosingFrameCreation", column: "renderEmailAttempts", ddl: '"renderEmailAttempts" INTEGER DEFAULT 0' },
  { table: "ClosingFrameCreation", column: "renderEmailClaimedAt", ddl: '"renderEmailClaimedAt" DATETIME' },
  // Factory Package purchase lock (Dave, 2026-12-04): a completed
  // package serves only its preview until an operator unlocks it
  // after a verified purchase (handoff unlock door). The table
  // shipped earlier the same day, so the flag + stamp are additive.
  { table: "FactoryPackageRequest", column: "unlocked", ddl: '"unlocked" BOOLEAN NOT NULL DEFAULT false' },
  { table: "FactoryPackageRequest", column: "unlockedAt", ddl: '"unlockedAt" DATETIME' },
  // Addition D (Dave, 2026-12-04): unlockSource distinguishes a
  // purchase unlock ("purchase", operator door) from a promo-code
  // unlock ("promo", visitor door) in the data.
  { table: "FactoryPackageRequest", column: "unlockSource", ddl: '"unlockSource" TEXT' },
  // The biggest-challenge intake (Dave, 2026-12-04): the visitor's
  // own words, stored on the row so the claim door can hand them to
  // the executor and the complete door can verify the package's
  // challenge block echoes them verbatim.
  { table: "FactoryPackageRequest", column: "biggestChallenge", ddl: '"biggestChallenge" TEXT' },
];

const db = new Database(path, { create: true });
try {
  db.exec(sql);
  console.log(`[boot] applied schema to ${path}`);
  for (const { table, column, ddl } of ADDITIVE_COLUMNS) {
    const cols = db.query(`PRAGMA table_info("${table}")`).all() as { name: string }[];
    if (cols.length > 0 && !cols.some((c) => c.name === column)) {
      db.exec(`ALTER TABLE "${table}" ADD COLUMN ${ddl}`);
      console.log(`[boot] added additive column ${table}.${column}`);
    }
  }
  // Lean reset (2026-11-30): drop the tables the lean schema retired. The
  // file is plain DROP TABLE IF EXISTS statements, so every later boot is a
  // no-op. Kept in its own file so schema.sql keeps zero baked-in
  // IF NOT EXISTS (the boot transform above owns that for CREATEs).
  const dropsPath = new URL("../prisma/lean-drops.sql", import.meta.url);
  if (existsSync(dropsPath)) {
    db.exec(readFileSync(dropsPath, "utf8"));
    console.log(`[boot] applied lean orphan drops to ${path}`);
  }
} finally {
  db.close();
}

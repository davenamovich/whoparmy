// Boot-time schema applier — the engine-independent way to make sure the
// SQLite tables exist. `prisma db push` needs the Prisma schema engine
// binary, which may be missing from the runtime image (bun install skips
// dependency postinstall scripts unless they are trusted). Bun ships a
// built-in SQLite driver, so this script needs nothing but bun itself.
//
// It applies prisma/schema.sql (generated from schema.prisma) with
// IF NOT EXISTS semantics: an empty database gets every table; an
// existing database is left untouched. This release starts with a fresh database; no additive columns are needed.
import { Database } from "bun:sqlite";
import { existsSync, readFileSync } from "node:fs";

const url = process.env.DATABASE_URL ?? "file:/data/custom.db";
const path = url.replace(/^file:/, "").split("?")[0];

const sql = readFileSync(new URL("../prisma/schema.sql", import.meta.url), "utf8")
  .replace(/CREATE TABLE /g, "CREATE TABLE IF NOT EXISTS ")
  .replace(/CREATE UNIQUE INDEX /g, "CREATE UNIQUE INDEX IF NOT EXISTS ")
  .replace(/CREATE INDEX /g, "CREATE INDEX IF NOT EXISTS ");

const db = new Database(path, { create: true });
try {
  db.exec(sql);
  console.log(`[boot] applied schema to ${path}`);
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

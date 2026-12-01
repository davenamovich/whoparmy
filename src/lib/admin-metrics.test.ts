import { test } from "node:test";
import assert from "node:assert/strict";
import {
  dailyPieces,
  grantsSummary,
  perUserRollups,
  piecesByKind,
  piecesSummary,
  settledCreditsSummary,
  topSpenders,
  type GrantRow,
  type JobPieceRow,
  type TokenSpendRow,
} from "./admin-metrics.ts";

const NOW = new Date("2026-12-01T12:00:00.000Z");
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * 60 * 60_000);
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 24 * 60 * 60_000);

test("settled credits: lifetime sums all tokens; windows only count tokens used in the window", () => {
  const tokens: TokenSpendRow[] = [
    { userId: "u1", spentCredits: 100, lastUsedAt: hoursAgo(2) },
    { userId: "u1", spentCredits: 50, lastUsedAt: daysAgo(10) },
    { userId: "u2", spentCredits: 25, lastUsedAt: null },
  ];
  const s = settledCreditsSummary(tokens, NOW);
  assert.equal(s.lifetime, 175);
  assert.equal(s.activeToday, 100);
  assert.equal(s.active7d, 100);
  assert.equal(s.active30d, 150);
});

test("pieces summary counts DONE jobs only, bucketed by creation time", () => {
  const jobs: JobPieceRow[] = [
    { userId: "u1", kind: "MEME", pieces: 3, status: "DONE", createdAt: hoursAgo(1) },
    { userId: "u1", kind: "VIDEO", pieces: 2, status: "DONE", createdAt: daysAgo(20) },
    { userId: "u1", kind: "MEME", pieces: 9, status: "FAILED", createdAt: hoursAgo(1) },
    { userId: "u1", kind: "HOOK", pieces: 4, status: "DONE", createdAt: daysAgo(45) },
  ];
  const s = piecesSummary(jobs, NOW);
  assert.equal(s.today, 3);
  assert.equal(s.d7, 3);
  assert.equal(s.d30, 5);
  assert.equal(s.lifetime, 9);
});

test("pieces by kind groups DONE pieces and sorts by volume", () => {
  const jobs: JobPieceRow[] = [
    { userId: "u1", kind: "MEME", pieces: 3, status: "DONE", createdAt: hoursAgo(1) },
    { userId: "u2", kind: "MEME", pieces: 2, status: "DONE", createdAt: hoursAgo(2) },
    { userId: "u1", kind: "VIDEO", pieces: 7, status: "DONE", createdAt: hoursAgo(3) },
    { userId: "u1", kind: "VIDEO", pieces: 5, status: "QUEUED", createdAt: hoursAgo(3) },
  ];
  assert.deepEqual(piecesByKind(jobs), [
    { kind: "VIDEO", pieces: 7 },
    { kind: "MEME", pieces: 5 },
  ]);
});

test("daily pieces returns one bucket per day, oldest first, DONE only", () => {
  const jobs: JobPieceRow[] = [
    { userId: "u1", kind: "MEME", pieces: 2, status: "DONE", createdAt: hoursAgo(3) },
    { userId: "u1", kind: "MEME", pieces: 4, status: "DONE", createdAt: daysAgo(2) },
  ];
  const daily = dailyPieces(jobs, NOW, 3);
  assert.equal(daily.length, 3);
  assert.equal(daily[0].pieces, 4);
  assert.equal(daily[1].pieces, 0);
  assert.equal(daily[2].pieces, 2);
  assert.ok(daily[0].day < daily[2].day);
});

test("grants summary buckets issuance by creation time", () => {
  const grants: GrantRow[] = [
    { userId: "u1", amount: 500, createdAt: hoursAgo(5) },
    { userId: "u1", amount: 300, createdAt: daysAgo(15) },
    { userId: "u2", amount: 200, createdAt: daysAgo(60) },
  ];
  const s = grantsSummary(grants, NOW);
  assert.equal(s.today, 500);
  assert.equal(s.d7, 500);
  assert.equal(s.d30, 800);
  assert.equal(s.lifetime, 1000);
});

test("per-user rollups: settled, pieces, metered month pieces, grants, last active", () => {
  const users = [
    { id: "u1", updatedAt: daysAgo(90) },
    { id: "u2", updatedAt: hoursAgo(1) },
  ];
  const tokens: TokenSpendRow[] = [{ userId: "u1", spentCredits: 42, lastUsedAt: daysAgo(3) }];
  const jobs: JobPieceRow[] = [
    // Dec 1 local month start is 2026-12-01T00:00 local; NOW is midday UTC on Dec 1,
    // so a job 1h ago is inside the month in UTC-based test math either way.
    { userId: "u1", kind: "MEME", pieces: 5, status: "DONE", createdAt: hoursAgo(1) },
    { userId: "u1", kind: "SCOUT", pieces: 7, status: "DONE", createdAt: hoursAgo(2) },
    { userId: "u1", kind: "VIDEO", pieces: 3, status: "DONE", createdAt: daysAgo(40) },
  ];
  const grants: GrantRow[] = [{ userId: "u1", amount: 125, createdAt: daysAgo(2) }];
  const rollups = perUserRollups(users, tokens, jobs, grants, NOW);
  const r1 = rollups.find((r) => r.userId === "u1")!;
  assert.equal(r1.settledCredits, 42);
  assert.equal(r1.piecesLifetime, 15);
  assert.equal(r1.piecesThisMonth, 5); // SCOUT is not a metered kind; old VIDEO is last month
  assert.equal(r1.grantsIssued, 125);
  assert.equal(r1.lastActive.getTime(), hoursAgo(1).getTime());
  const r2 = rollups.find((r) => r.userId === "u2")!;
  assert.equal(r2.settledCredits, 0);
  assert.equal(r2.lastActive.getTime(), hoursAgo(1).getTime()); // falls back to updatedAt
});

test("top spenders ranks by settled credits, then pieces, and truncates", () => {
  const rollups = perUserRollups(
    [
      { id: "a", updatedAt: NOW },
      { id: "b", updatedAt: NOW },
      { id: "c", updatedAt: NOW },
    ],
    [
      { userId: "a", spentCredits: 10, lastUsedAt: NOW },
      { userId: "b", spentCredits: 10, lastUsedAt: NOW },
      { userId: "c", spentCredits: 99, lastUsedAt: NOW },
    ],
    [{ userId: "b", kind: "MEME", pieces: 50, status: "DONE", createdAt: NOW }],
    [],
    NOW,
  );
  assert.deepEqual(topSpenders(rollups, 2).map((r) => r.userId), ["c", "b"]);
});

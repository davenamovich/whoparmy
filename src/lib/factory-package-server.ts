import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import {
  MAX_PACKAGE_RESULT_JSON_CHARS,
  PACKAGE_CLAIM_LEASE_MS,
  detectSourceKind,
  planProgressChange,
  planUnlockChange,
  validateFactoryPackageResult,
  type NormalizedFactoryPackageInput,
  type PackageSourceKind,
  type ProgressPhase,
} from "@/lib/factory-package";

/**
 * ─── FACTORY PACKAGE — server half ─────────────────────────────────
 *
 * The factory-package executor works the package queue through the
 * secret-gated routes in /api/factory/handoff (the closing-frame
 * pattern, Dave 2026-12-04 — same shape as the food-truck demo
 * doors):
 *
 *   claimNextPackageRequest() — atomically leases the oldest
 *     pending row (or a "claimed" row whose lease expired) to one
 *     executor run. The lease is long (30 min) because a package
 *     run does real work — a Website Sniper deep-research pass
 *     (crawl-first fetch, objective search passes, cross-verify).
 *
 *   completePackageRequest(rowId, result) — the finish: the result
 *     is validated by the pure rules (validateFactoryPackageResult,
 *     which enforces the Factory Template's Fixture 3 — every
 *     config field sourced, the replica preview mirroring the
 *     config), stored as JSON on the row, and the row is marked
 *     completed. Idempotent — completing a completed row returns it
 *     unchanged, the stored package never overwritten.
 *
 *   failPackageRequest(rowId, error) — a real failure marks the
 *     row "failed" with the reason stored, where the page shows it
 *     honestly. A failed row is never silently dropped or re-queued.
 *
 *   setPackageUnlocked(rowId, unlocked) — the purchase lock: a
 *     completed package serves only its preview until this flag is
 *     set (by the operator, after a verified purchase, through the
 *     handoff unlock door). Idempotent both ways.
 *
 * Reads for the page go through findPackageByToken: the per-request
 * token issued at submit is the only key — no token, no row. The
 * package is viewed on the page by token and never emailed.
 */

export async function createPackageRequest(input: NormalizedFactoryPackageInput) {
  const token = randomBytes(24).toString("hex");
  const row = await db.factoryPackageRequest.create({
    data: {
      token,
      website: input.website,
      googleBusinessProfile: input.googleBusinessProfile,
      biggestChallenge: input.biggestChallenge,
      status: "pending",
    },
    select: { id: true, token: true, status: true },
  });
  return row;
}

const VIEW_SELECT = {
  id: true,
  createdAt: true,
  website: true,
  status: true,
  resultJson: true,
  error: true,
  completedAt: true,
  unlocked: true,
  unlockedAt: true,
  unlockSource: true,
} as const;

export async function findPackageByToken(token: string) {
  if (!token) return null;
  return db.factoryPackageRequest.findUnique({ where: { token }, select: VIEW_SELECT });
}

export interface ClaimedPackageRequest {
  rowId: string;
  website: string;
  googleBusinessProfile: string | null;
  sourceKind: PackageSourceKind;
  /** The visitor's biggest challenge in their own words, or null
   *  when they left it blank — the executor builds the package's
   *  challenge block from it (verbatim) or infers, labeled. */
  biggestChallenge: string | null;
}

export async function claimNextPackageRequest(): Promise<ClaimedPackageRequest | null> {
  const leaseCutoff = new Date(Date.now() - PACKAGE_CLAIM_LEASE_MS);
  for (let scan = 0; scan < 5; scan++) {
    const candidate = await db.factoryPackageRequest.findFirst({
      where: {
        OR: [
          { status: "pending" },
          { status: "claimed", claimedAt: { lt: leaseCutoff } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: {
        id: true,
        website: true,
        googleBusinessProfile: true,
        biggestChallenge: true,
        status: true,
        claimedAt: true,
      },
    });
    if (!candidate) return null;

    // Atomic flip: only the caller that still sees the row in the
    // state it read owns the lease.
    const flipped = await db.factoryPackageRequest.updateMany({
      where: { id: candidate.id, status: candidate.status, claimedAt: candidate.claimedAt },
      data: { status: "claimed", claimedAt: new Date() },
    });
    if (flipped.count !== 1) continue; // raced — rescan

    return {
      rowId: candidate.id,
      website: candidate.website,
      googleBusinessProfile: candidate.googleBusinessProfile,
      sourceKind: detectSourceKind(candidate.website) ?? "website",
      biggestChallenge: candidate.biggestChallenge,
    };
  }
  return null;
}

export type CompletePackageResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" | "bad_result"; error?: string };

export async function completePackageRequest(rowId: string, result: unknown): Promise<CompletePackageResult> {
  const row = await db.factoryPackageRequest.findUnique({
    where: { id: rowId },
    select: { id: true, status: true, biggestChallenge: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "completed") {
    // A finished package never changes — duplicate completions
    // return it as it stands, the stored result never overwritten.
    return { ok: true, alreadyDone: true, status: "completed" };
  }

  /* The complete door is the strict door: the challenge block is
     REQUIRED here and checked against this row's stored
     biggestChallenge (an owner-stated challenge echoes the
     visitor's words verbatim; an inferred one is allowed only
     when they stated none), and the telegram block is REQUIRED
     too, with the full 12-step onboarding behind it. */
  const validated = validateFactoryPackageResult(result, {
    requireChallenge: true,
    storedChallenge: row.biggestChallenge,
    requireTelegram: true,
  });
  if (!validated.ok) return { ok: false, reason: "bad_result", error: validated.error };
  const resultJson = JSON.stringify(validated.value);
  if (resultJson.length > MAX_PACKAGE_RESULT_JSON_CHARS) {
    return { ok: false, reason: "bad_result", error: "Result is too large to store." };
  }

  const updated = await db.factoryPackageRequest.updateMany({
    where: { id: rowId, status: { not: "completed" } },
    data: {
      status: "completed",
      resultJson,
      error: null,
      claimedAt: null,
      completedAt: new Date(),
    },
  });
  if (updated.count !== 1) return { ok: true, alreadyDone: true, status: "completed" };
  return { ok: true, alreadyDone: false, status: "completed" };
}

export type SetPackageUnlockedResult =
  | { ok: true; alreadyDone: boolean; unlocked: boolean }
  | { ok: false; reason: "not_found" };

/**
 * The unlock toggle (Dave, 2026-12-04): the operator sets the
 * row's unlocked flag through the secret-gated handoff door after
 * a verified purchase (source "purchase"), and the status view
 * starts serving the full package. The one visitor-facing path is
 * the promo door (Addition D): a code checked server-side against
 * the environment unlocks with source "promo", so test unlocks are
 * distinguishable from real ones in the data. Idempotent both
 * ways — setting the flag to the value it already carries reports
 * alreadyDone and changes nothing (unlockedAt + unlockSource are
 * stamped on unlock, cleared on re-lock).
 */
export async function setPackageUnlocked(
  rowId: string,
  unlocked: boolean,
  source: "purchase" | "promo" = "purchase",
): Promise<SetPackageUnlockedResult> {
  const row = await db.factoryPackageRequest.findUnique({
    where: { id: rowId },
    select: { id: true, unlocked: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  const plan = planUnlockChange(row.unlocked, unlocked);
  if (plan.alreadyDone) return { ok: true, alreadyDone: true, unlocked: plan.unlocked };
  await db.factoryPackageRequest.update({
    where: { id: rowId },
    data: {
      unlocked: plan.unlocked,
      unlockedAt: plan.stampUnlockedAt ? new Date() : null,
      unlockSource: plan.unlocked ? source : null,
    },
  });
  return { ok: true, alreadyDone: false, unlocked: plan.unlocked };
}

export type SetPackageProgressResult =
  | { ok: true; alreadyDone: boolean; phase: ProgressPhase }
  | { ok: false; reason: "not_found" | "finished" };

/**
 * The progress door's write (Addition F): the executor reports
 * its phase as it crosses each one, and the row's status carries
 * it so the page's waiting bar runs on the real phase. Forward
 * only — a stale or repeated report is an alreadyDone no-op; a
 * finished row refuses.
 */
export async function setPackageProgress(rowId: string, phase: ProgressPhase): Promise<SetPackageProgressResult> {
  const row = await db.factoryPackageRequest.findUnique({
    where: { id: rowId },
    select: { id: true, status: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  const plan = planProgressChange(row.status, phase);
  if (plan.finished) return { ok: false, reason: "finished" };
  if (plan.alreadyDone) return { ok: true, alreadyDone: true, phase: plan.phase };
  await db.factoryPackageRequest.update({
    where: { id: rowId },
    data: { status: plan.phase },
  });
  return { ok: true, alreadyDone: false, phase: plan.phase };
}

export type FailPackageResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" };

export async function failPackageRequest(rowId: string, error: string): Promise<FailPackageResult> {
  const row = await db.factoryPackageRequest.findUnique({
    where: { id: rowId },
    select: { id: true, status: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "completed") {
    // A late failure report never un-completes a finished package.
    return { ok: true, alreadyDone: true, status: "completed" };
  }
  await db.factoryPackageRequest.update({
    where: { id: rowId },
    data: { status: "failed", error: error.slice(0, 1000), claimedAt: null },
  });
  return { ok: true, alreadyDone: false, status: "failed" };
}

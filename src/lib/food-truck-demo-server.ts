import "server-only";
import { randomBytes } from "node:crypto";
import { db } from "@/lib/db";
import {
  DEMO_CLAIM_LEASE_MS,
  MAX_RESULT_JSON_CHARS,
  validateDemoResult,
  type NormalizedDemoInput,
} from "@/lib/food-truck-demo";

/**
 * ─── FOOD TRUCK DEMO — server half ──────────────────────────────────
 *
 * The Factory's executor works the demo queue through the
 * secret-gated routes in /api/food-truck/handoff (the closing-frame
 * pattern, Dave 2026-12-04):
 *
 *   claimNextDemoRequest() — atomically leases the oldest pending
 *     row (or a "claimed" row whose lease expired) to one executor
 *     run. The lease is long (30 min) because a demo run does real
 *     work — a Plunder & Riffle generation plus hit-area research.
 *
 *   completeDemoRequest(rowId, result) — the finish: the result is
 *     validated by the pure rules (validateDemoResult), stored as
 *     JSON on the row, and the row is marked completed with its
 *     completion stamp. Idempotent — completing a completed row
 *     returns it unchanged, the stored result never overwritten.
 *
 *   failDemoRequest(rowId, error) — a real failure marks the row
 *     "failed" with the reason stored, where the page shows it
 *     honestly. A failed row is never silently dropped or re-queued.
 *
 * Reads for the page go through findDemoByToken: the per-request
 * token issued at submit is the only key — no token, no row.
 */

export async function createDemoRequest(input: NormalizedDemoInput) {
  const token = randomBytes(24).toString("hex");
  const row = await db.foodTruckDemoRequest.create({
    data: {
      token,
      truckName: input.truckName,
      city: input.city,
      menuText: input.menuText,
      email: input.email,
      status: "pending",
    },
    select: { id: true, token: true, status: true },
  });
  return row;
}

const VIEW_SELECT = {
  id: true,
  createdAt: true,
  truckName: true,
  city: true,
  menuText: true,
  status: true,
  resultJson: true,
  error: true,
  completedAt: true,
} as const;

export async function findDemoByToken(token: string) {
  if (!token) return null;
  return db.foodTruckDemoRequest.findUnique({ where: { token }, select: VIEW_SELECT });
}

export interface ClaimedDemoRequest {
  rowId: string;
  truckName: string;
  city: string;
  menuText: string;
  email: string | null;
}

export async function claimNextDemoRequest(): Promise<ClaimedDemoRequest | null> {
  const leaseCutoff = new Date(Date.now() - DEMO_CLAIM_LEASE_MS);
  for (let scan = 0; scan < 5; scan++) {
    const candidate = await db.foodTruckDemoRequest.findFirst({
      where: {
        OR: [
          { status: "pending" },
          { status: "claimed", claimedAt: { lt: leaseCutoff } },
        ],
      },
      orderBy: { createdAt: "asc" },
      select: { id: true, truckName: true, city: true, menuText: true, email: true, status: true, claimedAt: true },
    });
    if (!candidate) return null;

    // Atomic flip: only the caller that still sees the row in the
    // state it read owns the lease.
    const flipped = await db.foodTruckDemoRequest.updateMany({
      where: { id: candidate.id, status: candidate.status, claimedAt: candidate.claimedAt },
      data: { status: "claimed", claimedAt: new Date() },
    });
    if (flipped.count !== 1) continue; // raced — rescan

    return {
      rowId: candidate.id,
      truckName: candidate.truckName,
      city: candidate.city,
      menuText: candidate.menuText,
      email: candidate.email,
    };
  }
  return null;
}

export type CompleteDemoResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" | "bad_result"; error?: string };

export async function completeDemoRequest(rowId: string, result: unknown): Promise<CompleteDemoResult> {
  const row = await db.foodTruckDemoRequest.findUnique({
    where: { id: rowId },
    select: { id: true, status: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "completed") {
    // A finished demo never changes — duplicate completions return
    // it as it stands, the stored result never overwritten.
    return { ok: true, alreadyDone: true, status: "completed" };
  }

  const validated = validateDemoResult(result);
  if (!validated.ok) return { ok: false, reason: "bad_result", error: validated.error };
  const resultJson = JSON.stringify(validated.value);
  if (resultJson.length > MAX_RESULT_JSON_CHARS) {
    return { ok: false, reason: "bad_result", error: "Result is too large to store." };
  }

  const updated = await db.foodTruckDemoRequest.updateMany({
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

export type FailDemoResult =
  | { ok: true; alreadyDone: boolean; status: string }
  | { ok: false; reason: "not_found" };

export async function failDemoRequest(rowId: string, error: string): Promise<FailDemoResult> {
  const row = await db.foodTruckDemoRequest.findUnique({
    where: { id: rowId },
    select: { id: true, status: true },
  });
  if (!row) return { ok: false, reason: "not_found" };
  if (row.status === "completed") {
    // A late failure report never un-completes a finished demo.
    return { ok: true, alreadyDone: true, status: "completed" };
  }
  await db.foodTruckDemoRequest.update({
    where: { id: rowId },
    data: { status: "failed", error: error.slice(0, 1000), claimedAt: null },
  });
  return { ok: true, alreadyDone: false, status: "failed" };
}

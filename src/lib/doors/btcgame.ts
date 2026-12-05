import "server-only";

import { createHash, randomInt } from "node:crypto";
import { db } from "@/lib/db";
import { mintClaimToken } from "@/lib/claims";
import {
  boardDisplay,
  boardTokens,
  BTCGAME_CASE_COUNT,
  cleanPrizeEntryInput,
  drawBoard,
  gensForTokens,
  isSlot,
  OFFER_MILESTONES,
  offerAt,
  payoutTokens,
  tileById,
  tokensPerGen,
} from "./btcgame-logic";

export class BtcgameError extends Error {
  constructor(public code: string, public status: number = 400) {
    super(code);
  }
}

const fail = (code: string, status = 400): never => {
  throw new BtcgameError(code, status);
};

const processSecret = randomInt(0x7fffffff).toString(16);
const btcgameDb = db as any;

// ─── SQLite adaptation (2026-12-04 restoration) ─────────────────────
// The original game (Nov 2026) stored board state in Prisma Json
// columns. This app's datasource is SQLite, which has no Json type —
// the house convention stores JSON-encoded text in String columns
// (see the *Json fields in schema.prisma). These helpers are the only
// change from the original lib: rows are decoded on read and encoded
// on write; game semantics are untouched.
function parseJson<T>(value: unknown, fallback: T): T {
  if (Array.isArray(value) || (value !== null && typeof value === "object")) return value as T;
  if (typeof value !== "string") return fallback;
  try {
    return JSON.parse(value) as T;
  } catch {
    return fallback;
  }
}

function decodeSession<S extends Record<string, any>>(session: S): S {
  return {
    ...session,
    assignment: parseJson<string[]>(session.assignment, []),
    picks: parseJson<number[]>(session.picks, []),
    perks: parseJson<unknown[]>(session.perks, []),
    offers: parseJson<unknown[]>(session.offers, []),
  };
}

async function readSession(id: string) {
  const row = await btcgameDb.btcgameSession.findUnique({ where: { id } });
  return row ? decodeSession(row) : null;
}

function btcgameSecret(): string {
  // PRODUCTION MUST SET BTCGAME_SECRET or DOORS_SECRET — the fallback keeps
  // dev/test self-consistent without ever logging or returning the value.
  return process.env.BTCGAME_SECRET || process.env.DOORS_SECRET || processSecret;
}

export function commitmentFor(sessionId: string, assignment: string[]): string {
  return createHash("sha256")
    .update(`${sessionId}:${JSON.stringify(assignment)}:${btcgameSecret()}`)
    .digest("hex");
}

async function logEvent(sessionId: string, type: string, payload?: unknown): Promise<void> {
  try {
    await btcgameDb.btcgameEvent.create({
      data: { sessionId, type, payload: payload === undefined ? null : JSON.stringify(payload) },
    });
  } catch (err) {
    console.error("[btcgame] event logging failed", err);
  }
}

function boardReveal(assignment: string[]) {
  return assignment.map((tileId, slot) => {
    const tile = tileById(tileId) ?? fail("board_corrupt", 500);
    return { slot, tileId, type: tile.type, vt: tile.vt, kind: tile.kind };
  });
}

function finishPayload(session: {
  commitmentHash: string;
  assignment: unknown;
  finalTokens: number | null;
  gensAwarded: number;
  claimToken: string | null;
  perks: unknown;
}) {
  const assignment = session.assignment as string[];
  return {
    state: "finished" as const,
    finalTokens: session.finalTokens ?? 0,
    gensAwarded: session.gensAwarded,
    tokensPerGen: tokensPerGen(),
    perks: (session.perks as unknown[]) ?? [],
    claimUrl: session.claimToken
      ? `https://whop.plunderandriffle.com/claim?code=${session.claimToken}`
      : null,
    commitmentHash: session.commitmentHash,
    board: boardReveal(assignment),
  };
}

export async function createBtcgameSession() {
  const assignment = drawBoard((n) => randomInt(n));
  // The commitment needs the final Prisma-generated id, so create first and update second.
  const session = await btcgameDb.btcgameSession.create({
    data: { assignment: JSON.stringify(assignment), commitmentHash: "pending" },
  });
  const commitmentHash = commitmentFor(session.id, assignment);
  await btcgameDb.btcgameSession.update({ where: { id: session.id }, data: { commitmentHash } });
  await logEvent(session.id, "game_start");
  return {
    sessionId: session.id,
    commitmentHash,
    caseCount: BTCGAME_CASE_COUNT,
    tokensPerGen: tokensPerGen(),
    boardTotalTokens: boardTokens(assignment),
    boardTiles: boardDisplay(),
    offers: OFFER_MILESTONES.map((offer) => ({
      afterOpens: offer.afterOpens,
      gens: offer.gens,
      perks: offer.perks,
      tokensValue: offer.gens * tokensPerGen(),
    })),
  };
}

export async function pickBtcgameCase(sessionId: unknown, slot: unknown) {
  if (typeof sessionId !== "string" || !sessionId) fail("invalid_pick");
  if (!isSlot(slot)) fail("invalid_pick");
  const session = await readSession(sessionId as string);
  if (!session) fail("session_not_found", 404);
  if (session.state === "finished") fail("game_finished");
  if (session.state === "offer") fail("offer_pending");

  const pickSlot = slot as number;
  const picks = (session.picks as number[]) ?? [];
  if (picks.includes(pickSlot)) fail("already_picked");
  const assignment = session.assignment as string[];
  const tileId = assignment[pickSlot]!;
  const tile = tileById(tileId) ?? fail("board_corrupt", 500);
  const tokens = tile.vt;
  const newPicks = [...picks, pickSlot];
  const newBanked = session.bankedTokens + tokens;
  const perks = [...((session.perks as unknown[]) ?? [])];
  if (tile.type === "boost" && tile.kind) perks.push({ kind: tile.kind, slot: pickSlot });
  const milestone = offerAt(newPicks.length);
  const nextState = milestone ? "offer" : "playing";
  const pendingOffer = nextState === "offer" && milestone ? milestone.index : null;
  const claim = await btcgameDb.btcgameSession.updateMany({
    where: { id: session.id, version: session.version },
    data: {
      picks: JSON.stringify(newPicks),
      bankedTokens: newBanked,
      perks: JSON.stringify(perks),
      state: nextState,
      pendingOffer,
      version: { increment: 1 },
    },
  });
  if (claim.count !== 1) fail("stale_state");

  await logEvent(session.id, "case_pick", { slot: pickSlot });
  await logEvent(session.id, "reveal", { slot: pickSlot, tileId, type: tile.type, vt: tile.vt, kind: tile.kind });
  if (milestone && nextState === "offer") {
    await logEvent(session.id, "offer_presented", { milestone: milestone.index, gens: milestone.milestone.gens });
  }
  const revealPayload = {
    slot: pickSlot,
    prize: { type: tile.type, vt: tile.vt, kind: tile.kind },
    tileId,
    bankedTokens: newBanked,
    perks,
    picksCount: newPicks.length,
    state: nextState,
    offer: milestone && nextState === "offer"
      ? { index: milestone.index, afterOpens: milestone.milestone.afterOpens, gens: milestone.milestone.gens, perks: milestone.milestone.perks, tokensValue: milestone.milestone.gens * tokensPerGen() }
      : null,
    finished: null as ReturnType<typeof finishPayload> | null,
  };
  if (newPicks.length === BTCGAME_CASE_COUNT) {
    return { ...revealPayload, finished: await finishBtcgameSession(session.id, null) };
  }
  return revealPayload;
}

export async function decideBtcgameOffer(sessionId: unknown, take: unknown) {
  if (typeof sessionId !== "string" || !sessionId || typeof take !== "boolean") fail("invalid_decision");
  const session = await readSession(sessionId as string);
  if (!session) fail("session_not_found", 404);
  if (session.state !== "offer" || session.pendingOffer === null) fail("no_offer_now");
  const milestone = OFFER_MILESTONES[session.pendingOffer];
  if (!milestone) fail("board_corrupt", 500);
  const offers = [...((session.offers as unknown[]) ?? []), { milestone: session.pendingOffer, gens: milestone.gens, decision: take ? "take_it" : "keep_playing" }];
  const claim = await btcgameDb.btcgameSession.updateMany({
    where: { id: session.id, version: session.version },
    data: { offers: JSON.stringify(offers), pendingOffer: null, state: "playing", version: { increment: 1 } },
  });
  if (claim.count !== 1) fail("stale_state");
  await logEvent(session.id, take ? "offer_accepted" : "offer_declined", { milestone: session.pendingOffer, gens: milestone.gens });
  if (take) return { decision: "take_it" as const, finished: await finishBtcgameSession(session.id, milestone.gens) };
  return { decision: "keep_playing" as const, state: "playing" as const, bankedTokens: session.bankedTokens, picksCount: (session.picks as number[]).length, finished: null };
}

export async function finishBtcgameSession(sessionId: string, acceptedOfferGens: number | null) {
  let session = await readSession(sessionId);
  if (!session) fail("session_not_found", 404);
  if (session.state === "finished") return finishPayload(session);
  if (session.state === "offer") fail("offer_pending");
  const finalTokens = payoutTokens(session.bankedTokens, acceptedOfferGens);
  const gens = gensForTokens(finalTokens);
  let token: string | null = null;
  let nonce: string | null = null;
  if (gens >= 1) {
    try {
      token = mintClaimToken({ amount: gens, source: `btcgame:${sessionId}` });
      nonce = JSON.parse(Buffer.from(token.split(".")[1]!, "base64url").toString()).nonce;
    } catch (err) {
      if (err instanceof Error && err.message === "CLAIM_NOT_CONFIGURED") fail("claims_not_configured", 503);
      throw err;
    }
  }
  const result = await db.$transaction(async (tx) => {
    const transactionDb = tx as any;
    return transactionDb.btcgameSession.updateMany({
      where: { id: session.id, state: { not: "finished" }, version: session.version },
      data: { state: "finished", finalTokens, gensAwarded: gens, claimNonce: nonce, claimToken: token, finishedAt: new Date(), version: { increment: 1 } },
    });
  });
  if (result.count !== 1) {
    session = await readSession(sessionId);
    if (session?.state === "finished") return finishPayload(session);
    fail("stale_state");
  }
  session = await readSession(sessionId);
  if (!session) fail("session_not_found", 404);
  await logEvent(session.id, "game_finish", { finalTokens, gensAwarded: gens, acceptedOfferGens });
  if (token) await logEvent(session.id, "claim_minted", { gens });
  return finishPayload(session);
}

/**
 * Prize drawing entry (Muse retheme, 2026-12-05): one entry per
 * FINISHED session. The row is the drawing pool — winners are drawn
 * from these rows by the operator, and the entry is the tracked
 * commitment the prizes are fulfilled against (gift-invite grants for
 * the Space prizes; a build commitment for the custom Space).
 */
export async function enterBtcgamePrizeDrawing(sessionId: unknown, name: unknown, contact: unknown) {
  if (typeof sessionId !== "string" || !sessionId) fail("invalid_entry");
  const cleaned = cleanPrizeEntryInput(name, contact);
  if (!cleaned) fail("invalid_entry");
  const session = await readSession(sessionId as string);
  if (!session) fail("session_not_found", 404);
  if (session.state !== "finished") fail("game_not_finished");
  const existing = await btcgameDb.gamePrizeEntry.findUnique({ where: { sessionId: session.id } });
  if (existing) fail("already_entered", 409);
  let entry: { id: string };
  try {
    entry = await btcgameDb.gamePrizeEntry.create({
      data: { game: "btcgame", sessionId: session.id, name: cleaned.name, contact: cleaned.contact },
    });
  } catch (err) {
    // Unique sessionId: a racing second submit is an already-entered, not a 500.
    if ((err as { code?: string })?.code === "P2002") fail("already_entered", 409);
    throw err;
  }
  await logEvent(session.id, "prize_entry", { entryId: entry.id });
  return { entered: true as const, entryId: entry.id };
}

export async function bankBtcgameSession(sessionId: unknown) {
  if (typeof sessionId !== "string" || !sessionId) fail("session_not_found", 404);
  const session = await readSession(sessionId as string);
  if (!session) fail("session_not_found", 404);
  if (session.state === "offer") fail("offer_pending");
  return finishBtcgameSession(sessionId as string, null);
}

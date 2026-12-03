import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { mnemosCorrect, mnemosFactsResult, mnemosPersonFor, type FactsResult } from "@/lib/mnemos-bridge";

export const runtime = "nodejs";

/**
 * The /bridge-code Memory card's API (Dave, 2026-11-30): the member
 * sees what their agents remember about them — and can correct or
 * forget a fact — served from their OWN Mnemos scope only. The person
 * is derived from the signed-in session server-side; the browser can
 * never name a scope. Reads are recall-only (never the context
 * digest), and writes go through mnemos_correct by engram id.
 *
 * No session → 404, the member-API convention: a signed-out probe
 * learns nothing, not even that this exists.
 */

const ENGRAM_ID = /^engram_[A-Za-z0-9]+$/;
const MAX_CORRECTION = 2000;

export interface MemoryRouteDeps {
  facts: (person: string) => Promise<FactsResult>;
  correct: (person: string, targetId: string, correction: string, action: "update" | "forget") => Promise<boolean>;
}

const defaultDeps: MemoryRouteDeps = { facts: mnemosFactsResult, correct: mnemosCorrect };

export async function handleMemoryGet(userId: string, deps: MemoryRouteDeps = defaultDeps) {
  const result = await deps.facts(mnemosPersonFor(userId));
  if (result.status === "unavailable") {
    return NextResponse.json({ status: "unavailable" }, { status: 200, headers: { "Cache-Control": "no-store" } });
  }
  if (result.status === "empty") {
    return NextResponse.json({ status: "empty", facts: [] }, { headers: { "Cache-Control": "no-store" } });
  }
  return NextResponse.json({ status: "ok", facts: result.facts }, { headers: { "Cache-Control": "no-store" } });
}

export async function handleMemoryPost(userId: string, body: unknown, deps: MemoryRouteDeps = defaultDeps) {
  const b = (body ?? {}) as { action?: unknown; id?: unknown; text?: unknown };
  const id = typeof b.id === "string" ? b.id : "";
  if (!ENGRAM_ID.test(id)) {
    return NextResponse.json({ error: "That memory id is not valid." }, { status: 400 });
  }
  const person = mnemosPersonFor(userId);
  if (b.action === "forget") {
    const ok = await deps.correct(person, id, "Forgotten at the member's request from their agent page.", "forget");
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Memory could not be reached to forget that. Try again." }, { status: 502 });
  }
  if (b.action === "correct") {
    const text = typeof b.text === "string" ? b.text.trim() : "";
    if (!text || text.length > MAX_CORRECTION) {
      return NextResponse.json({ error: "Write the corrected memory in your own words (up to 2000 characters)." }, { status: 400 });
    }
    const ok = await deps.correct(person, id, text, "update");
    return ok
      ? NextResponse.json({ ok: true })
      : NextResponse.json({ error: "Memory could not be reached to save that. Try again." }, { status: 502 });
  }
  return NextResponse.json({ error: "Unknown action." }, { status: 400 });
}

export async function GET() {
  try {
    const user = await getWhopUser();
    return handleMemoryGet(user.id);
  } catch (error) {
    if (error instanceof UnauthorizedError) return NextResponse.json({ error: "Not found" }, { status: 404 });
    throw error;
  }
}

export async function POST(request: Request) {
  try {
    const user = await getWhopUser();
    const body = await request.json().catch(() => null);
    return handleMemoryPost(user.id, body);
  } catch (error) {
    if (error instanceof UnauthorizedError) return NextResponse.json({ error: "Not found" }, { status: 404 });
    throw error;
  }
}

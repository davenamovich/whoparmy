import { NextResponse } from "next/server";
import { getWhopUser, UnauthorizedError } from "@/lib/auth";
import { BridgeError, getMemberByok, getMemberEngineKey, saveMemberProviderKey } from "@/lib/muse-bridge";
import { getBridgeState } from "@/lib/bridge";
import { keySaveResultView, validateKeySaveInput, type PasteProvider } from "@/lib/bridge-key-save";
import type { KeyVerifyResult } from "@/lib/bridge-key-verify";
import type { BridgeByokView } from "@/lib/bridge-byok";
import type { User } from "@prisma/client";

export const runtime = "nodejs";

/**
 * The member keys page's API (Dave, 2026-11-30).
 *
 * GET  → the signed-in member's BYOK state from their own engine
 *        record (saved/not-saved per unlock + the live MP4 quote).
 * POST → save one pasted provider key on that record. The body is
 *        validated BEFORE any engine call (an empty value is refused
 *        here — that is the exact failure the agent route kept
 *        hitting), the session must be the record owner (getWhopUser;
 *        the member's derived key is fetched for THEIR Whop id only),
 *        and the response carries only the re-read state — the key
 *        value never appears in a response, a log, or this app's DB.
 *
 * The handler cores are exported with injectable deps so the route
 * tests exercise the floor + validation without a session or engine
 * (same pattern as /api/whop/reconcile).
 */

export interface KeysDeps {
  getUser: () => Promise<User>;
  getState: (user: User) => Promise<BridgeByokView | null>;
  save: (user: User, provider: PasteProvider, value: string, baseUrl?: string) => Promise<{ byok: BridgeByokView; verified: KeyVerifyResult } | null>;
  /** Resolved signup links (referrer first, house fallback) by paste
   *  provider, for providers that have a catalog step — Fish + Agent37. */
  getSignups: (user: User) => Promise<Partial<Record<PasteProvider, { url: string; source: string }>>>;
}

const realDeps: KeysDeps = {
  getUser: () => getWhopUser(),
  getState: async (user) => {
    const member = await getMemberEngineKey(user, { fresh: true });
    return getMemberByok(member.key);
  },
  save: (user, provider, value, baseUrl) => saveMemberProviderKey(user, provider, value, baseUrl),
  getSignups: async (user) => {
    try {
      const state = await getBridgeState(user.id);
      const signups: Partial<Record<PasteProvider, { url: string; source: string }>> = {};
      const fish = state.partners.find((p) => p.key === "fishaudio");
      if (fish?.signupUrl) signups.fishaudio = { url: fish.signupUrl, source: fish.signupSource ?? "house" };
      const agent37 = state.partners.find((p) => p.key === "agent37_ref");
      if (agent37?.signupUrl) signups.renderer = { url: agent37.signupUrl, source: agent37.signupSource ?? "house" };
      return signups;
    } catch {
      return {};
    }
  },
};

function json(body: Record<string, unknown>, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  });
}

function errorStatus(err: unknown): number {
  if (err instanceof UnauthorizedError) return 401;
  if (err instanceof BridgeError) return err.status;
  return 500;
}

export async function handleKeysGet(deps: KeysDeps): Promise<Response> {
  try {
    const user = await deps.getUser();
    const byok = await deps.getState(user);
    if (!byok) {
      return json({ error: "Could not read your key state from the engine. Try again in a moment." }, 502);
    }
    const signups = await deps.getSignups(user).catch(() => ({}));
    return json({ saved: byok.saved, anySaved: byok.anySaved, ownWorker: byok.ownWorker, mp4QuoteCredits: byok.mp4QuoteCredits, signups });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Could not read your key state" }, errorStatus(err));
  }
}

export async function handleKeysPost(body: unknown, deps: KeysDeps): Promise<Response> {
  const input = validateKeySaveInput(body);
  if (!input.ok) {
    return json({ error: input.error }, 400);
  }
  try {
    const user = await deps.getUser();
    const result = await deps.save(user, input.provider, input.value, input.baseUrl);
    if (!result) {
      return json(
        { error: "The engine did not save that key. Check it is pasted exactly as the provider shows it, then try again." },
        502,
      );
    }
    const view = keySaveResultView(result.byok, input.provider, result.verified);
    if (!view.justSaved) {
      return json(
        { error: "The save went out but the read-back does not show it on your record yet. Wait a moment and check the page again.", ...view },
        502,
      );
    }
    if (result.verified === "rejected") {
      return json({
        ...view,
        warning: "Saved — but the key didn't answer when we checked it live. It may be mistyped or not active yet; paste it again exactly as the provider shows it.",
      });
    }
    return json({ ...view });
  } catch (err) {
    return json({ error: err instanceof Error ? err.message : "Could not save that key" }, errorStatus(err));
  }
}

export async function GET() {
  const res = await handleKeysGet(realDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

export async function POST(req: Request) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "That request was not readable. Nothing was saved." }, { status: 400 });
  }
  const res = await handleKeysPost(body, realDeps);
  return new NextResponse(res.body, { status: res.status, headers: res.headers });
}

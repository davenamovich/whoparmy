/**
 * Whop-side member keys page — the save core (Dave, 2026-11-30).
 *
 * Why this exists: a bridge member's agent cannot save provider keys
 * to the engine for them. A key entered on the agent's secure card is
 * write-only in the agent's vault, so the agent's save_my_key call
 * goes out with an empty value and the engine answers "Paste the key
 * first." (that error fires only on empty arrival). The engine's own
 * /hub keys page is not reachable for bridge members either (/hub is
 * Privy sign-in or a bot-signed token; bridge members have neither).
 *
 * So the member pastes each key here, in their browser, signed in with
 * Whop. The value travels browser → this app's server → the engine's
 * save_my_key with the member's own derived key. It is never logged,
 * never stored in this app's DB, and never echoed in any response —
 * this module shapes only provider metadata and saved/not-saved state.
 *
 * Pure functions, no I/O — testable in the repo's node:test style. The
 * engine call itself lives in muse-bridge.ts (saveMemberProviderKey).
 */

import type { BridgeByokView } from "./bridge-byok";

/** Providers a member can paste on /keys, in page order. "renderer"
 *  is the Agent37 render worker (Dave, 2026-11-30 — added by his order
 *  after the page first shipped with the worker as status-only): the
 *  engine's save_my_key routes it to founder-worker connectWorker,
 *  which takes the worker's public address as base_url and its
 *  RECORD_API_TOKEN as the value, health-checks the worker live, and
 *  only then saves it — that save is what drops MP4s to 1 credit. */
export const PASTE_PROVIDERS = ["starimg", "llm", "giphy", "fishaudio", "herenow", "renderer"] as const;
export type PasteProvider = (typeof PASTE_PROVIDERS)[number];

/** The check_my_unlock saved flag each paste provider lands on. */
export const PROVIDER_SAVED_FLAG: Record<PasteProvider, "llm" | "giphy" | "fish" | "herenow" | "renderer"> = {
  starimg: "llm",
  llm: "llm",
  giphy: "giphy",
  fishaudio: "fish",
  herenow: "herenow",
  renderer: "renderer",
};

/** The five key slots the page counts progress over (LLM is one slot,
 *  filled by either its Starimg or its Cheaper Inference key). */
export const KEY_SLOTS = ["llm", "giphy", "fish", "herenow", "renderer"] as const;

export interface PasteProviderSpec {
  provider: PasteProvider;
  label: string;
  /** One plain line: what the key is for. */
  blurb: string;
  /** One line on what it costs. */
  costLine: string;
  /**
   * The get-the-key destination, resolved the way the setup prompt
   * resolves signup links: a member-specific (referrer) link when the
   * server supplies one for this provider, else this house fallback.
   * Only destinations named in house sources — never invented.
   */
  signupUrl: string | null;
  signupLabel: string;
  placeholder: string;
  /** Renderer only: the second field — the worker's public address,
   *  sent to the engine as base_url alongside the token value. */
  addressPlaceholder?: string;
}

export const PASTE_PROVIDER_SPECS: PasteProviderSpec[] = [
  {
    provider: "starimg",
    label: "Starimg — LLM key (paid upgrade)",
    blurb: "Powers the writing and thinking behind your content — the pass to the top models.",
    costLine: "Paid upgrade: the cheap token pack is about $23.68 via plati.market, paid in USDT from your own wallet.",
    signupUrl: "https://plati.market/itm/api-claude-fable-5-2-5-1-opus-5-5-sonnet-5-5-auto-delivery-1m-1b/6047499",
    signupLabel: "Get a Starimg key",
    placeholder: "Paste your Starimg key",
  },
  {
    provider: "llm",
    label: "Cheaper Inference — LLM key (free route)",
    blurb: "The same LLM slot, on the free route — a real working endpoint with a free tier.",
    costLine: "Free route: free tier and freebies at api.cheaperinference.com.",
    signupUrl: "https://api.cheaperinference.com",
    signupLabel: "Get a Cheaper Inference key",
    placeholder: "Paste your Cheaper Inference key",
  },
  {
    provider: "giphy",
    label: "Giphy",
    blurb: "Pulls the animated GIFs inside your slideshows and ads.",
    costLine: "Free — the beta key costs nothing.",
    signupUrl: "https://developers.giphy.com/",
    signupLabel: "Get a Giphy key",
    placeholder: "Paste your Giphy API key",
  },
  {
    provider: "fishaudio",
    label: "Fish Audio",
    blurb: "Narrates your videos in your voice.",
    costLine: "Free tier to start.",
    signupUrl: "https://fish.audio/?fpr=oneminute",
    signupLabel: "Get a Fish Audio key",
    placeholder: "Paste your Fish Audio key",
  },
  {
    provider: "herenow",
    label: "here.now",
    blurb: "Publishes the share pages your content is delivered on.",
    costLine: "From your own here.now account.",
    signupUrl: null,
    signupLabel: "Get a here.now key",
    placeholder: "Paste your here.now key",
  },
  {
    provider: "renderer",
    label: "Agent37 — render worker",
    blurb: "Your own MP4 renderer, already running on your Agent37 account. Connect it here and your MP4s render on your worker instead of house servers. The engine checks the worker answers before it saves anything.",
    costLine: "This is the save that drops MP4s from 25 credits to 1. Your own Agent37 account — connecting a worker that's already running costs nothing extra.",
    signupUrl: "https://www.agent37.com/?via=riffle",
    signupLabel: "Get Agent37",
    placeholder: "Paste your worker's RECORD_API_TOKEN",
    addressPlaceholder: "Paste your worker's address — its public URL from Agent37",
  },
];

const MAX_KEY_LENGTH = 600;

export type KeySaveInput =
  | { ok: true; provider: PasteProvider; value: string; baseUrl?: string }
  | { ok: false; error: string };

/**
 * Validate a keys-page save body BEFORE any engine call. The value is
 * trimmed (a pasted key never carries meaningful surrounding space)
 * and is returned only inside this result for the server-side engine
 * call — callers must never put it in a response or a log.
 */
export function validateKeySaveInput(body: unknown): KeySaveInput {
  if (typeof body !== "object" || body === null) {
    return { ok: false, error: "Choose a key to save first." };
  }
  const provider = (body as { provider?: unknown }).provider;
  if (typeof provider !== "string" || !(PASTE_PROVIDERS as readonly string[]).includes(provider)) {
    return { ok: false, error: "That isn't one of the keys this page can save." };
  }
  const raw = (body as { value?: unknown }).value;
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) {
    return { ok: false, error: "Paste the key first — the box was empty, so nothing was sent." };
  }
  if (value.length > MAX_KEY_LENGTH || /\s/.test(value)) {
    return { ok: false, error: "That doesn't look like a real key — paste it exactly as the provider shows it." };
  }
  if (provider === "renderer") {
    // The renderer save needs BOTH parts (engine connectWorker: the
    // worker's public address as base_url + its RECORD_API_TOKEN as
    // the value, minimum 8 chars, no spaces). Mirror that shape here
    // so a half-filled card is refused before any engine call; the
    // engine re-validates and health-checks for real.
    const baseUrl = typeof (body as { baseUrl?: unknown }).baseUrl === "string" ? ((body as { baseUrl: string }).baseUrl).trim() : "";
    if (!baseUrl) {
      return { ok: false, error: "Paste your worker's address too — the render worker needs both its address and its token." };
    }
    const host = baseUrl.replace(/^https?:\/\//i, "").split("/")[0] ?? "";
    if (baseUrl.length > 300 || /\s/.test(baseUrl) || !host.includes(".")) {
      return { ok: false, error: "That doesn't look like your worker's address — paste its public URL exactly as Agent37 shows it." };
    }
    if (value.length < 8) {
      return { ok: false, error: "That token looks short — paste the RECORD_API_TOKEN from your worker's settings." };
    }
    return { ok: true, provider: "renderer", value, baseUrl };
  }
  return { ok: true, provider: provider as PasteProvider, value };
}

/** The only shape the keys page/API ever returns: state, never values. */
export interface KeySaveResultView {
  saved: BridgeByokView["saved"];
  anySaved: boolean;
  ownWorker: boolean;
  mp4QuoteCredits: number | null;
  /** True when this save landed on the member's record. */
  justSaved: boolean;
  /**
   * Verify-on-save result for the just-saved key: "ok" the provider
   * answered with it, "rejected" the provider refused it, "unchecked"
   * no check could run. Set only on save responses.
   */
  verified?: "ok" | "rejected" | "unchecked";
}

export function keySaveResultView(
  byok: BridgeByokView,
  provider: PasteProvider,
  verified?: "ok" | "rejected" | "unchecked",
): KeySaveResultView {
  return {
    saved: byok.saved,
    anySaved: byok.anySaved,
    ownWorker: byok.ownWorker,
    mp4QuoteCredits: byok.mp4QuoteCredits,
    justSaved: byok.saved[PROVIDER_SAVED_FLAG[provider]] === true,
    ...(verified ? { verified } : {}),
  };
}

/** Progress over the paste slots, e.g. "2 of 4 saved". */
export function keyProgress(saved: BridgeByokView["saved"]): { done: number; total: number } {
  return { done: KEY_SLOTS.filter((slot) => saved[slot]).length, total: KEY_SLOTS.length };
}

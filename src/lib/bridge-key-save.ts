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

/** Providers a member can paste on /keys, in page order. */
export const PASTE_PROVIDERS = ["starimg", "llm", "giphy", "fishaudio", "herenow"] as const;
export type PasteProvider = (typeof PASTE_PROVIDERS)[number];

/** The check_my_unlock saved flag each paste provider lands on. */
export const PROVIDER_SAVED_FLAG: Record<PasteProvider, "llm" | "giphy" | "fish" | "herenow"> = {
  starimg: "llm",
  llm: "llm",
  giphy: "giphy",
  fishaudio: "fish",
  herenow: "herenow",
};

/** The four key slots the page counts progress over (LLM is one slot,
 *  filled by either its Starimg or its Cheaper Inference key). */
export const KEY_SLOTS = ["llm", "giphy", "fish", "herenow"] as const;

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
];

const MAX_KEY_LENGTH = 600;

export type KeySaveInput =
  | { ok: true; provider: PasteProvider; value: string }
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

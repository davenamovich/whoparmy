/**
 * Verify-on-save for the member keys page (Dave, 2026-11-30).
 *
 * A saved-but-dead key must not pass silently: after the engine saves
 * a pasted key, the server makes ONE cheap live call to the provider
 * with that key before the page says it works.
 *   ok        — the provider answered with the key (2xx)
 *   rejected  — the provider refused the key itself (401/403)
 *   unchecked — anything else (network, timeout, odd status): the
 *               save still stands; the page just doesn't claim a check
 *
 * The value is used only inside these provider calls — never logged,
 * never returned. Fetch is injectable for tests.
 */

import type { PasteProvider } from "./bridge-key-save";

export type KeyVerifyResult = "ok" | "rejected" | "unchecked";

type FetchFn = (url: string, init: { headers: Record<string, string>; signal: AbortSignal }) => Promise<{ status: number }>;

const TIMEOUT_MS = 10_000;

async function probe(fetchFn: FetchFn, url: string, headers: Record<string, string>): Promise<KeyVerifyResult> {
  try {
    const res = await fetchFn(url, { headers, signal: AbortSignal.timeout(TIMEOUT_MS) });
    if (res.status >= 200 && res.status < 300) return "ok";
    if (res.status === 401 || res.status === 403) return "rejected";
    return "unchecked";
  } catch {
    return "unchecked";
  }
}

export async function verifyProviderKey(
  provider: PasteProvider,
  value: string,
  fetchFn: FetchFn = fetch as FetchFn,
): Promise<KeyVerifyResult> {
  switch (provider) {
    case "giphy":
      // One trending call — the key rides to Giphy's own API only.
      return probe(fetchFn, `https://api.giphy.com/v1/gifs/trending?limit=1&api_key=${encodeURIComponent(value)}`, {});
    case "starimg": {
      // Main host, then the documented backup host.
      const main = await probe(fetchFn, "https://ai.starimg.ru/v1/models", { Authorization: "Bearer " + value });
      if (main !== "unchecked") return main;
      return probe(fetchFn, "https://ai.starimg.space/v1/models", { Authorization: "Bearer " + value });
    }
    case "llm":
      return probe(fetchFn, "https://api.cheaperinference.com/v1/models", { Authorization: "Bearer " + value });
    case "fishaudio":
      return probe(fetchFn, "https://api.fish.audio/model?page_size=1&page_number=1", { Authorization: "Bearer " + value });
    case "herenow":
      // No cheap account check exists for here.now — the save stands
      // on the engine read-back alone.
      return "unchecked";
    case "renderer":
      // The engine itself health-checks the worker during the save
      // (connectWorker calls its /health with the token and only then
      // saves), so a landed renderer save was already verified by the
      // engine. No second probe from here — this probe doesn't carry
      // the worker's address anyway.
      return "unchecked";
  }
}

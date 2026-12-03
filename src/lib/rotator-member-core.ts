/**
 * ─── MEMBER ROTATOR DOOR — pure core ───────────────────────────────
 *
 * The response-shape half of the per-member rotator resolution, kept
 * import-free so it is unit-testable without a database or the
 * engine. The server half (lib/rotator-member.ts) resolves a refCode
 * to its owner, fetches the owner's derived engine key, and asks the
 * engine for the owner's next rotator pick; this module decides what
 * counts as a usable pick.
 *
 * A pick is usable only when it is an https URL with a hostname and
 * no embedded credentials — the same bar the engine sets for saved
 * affiliate links. Anything else (an error body, a missing pick, a
 * non-https URL) means "no member destination": the door falls back
 * to the house resolution, unchanged.
 */

export interface MemberRotatorPick {
  url: string;
  /** The saved link's step on the owner's engine record — the click's partner attribution. */
  partner: string;
}

export function parseMemberRotatorPick(json: unknown): MemberRotatorPick | null {
  if (!json || typeof json !== "object") return null;
  const pick = (json as { pick?: unknown }).pick;
  if (!pick || typeof pick !== "object") return null;
  const { url, step } = pick as { url?: unknown; step?: unknown };
  if (typeof url !== "string" || !url) return null;
  try {
    const u = new URL(url);
    if (u.protocol !== "https:" || !u.hostname || u.username || u.password) return null;
  } catch {
    return null;
  }
  return { url, partner: typeof step === "string" && step ? step : "member-rotator" };
}

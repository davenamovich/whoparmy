/**
 * ─── SPACE KIT GITS (Dave, 2026-12-03 01:47 ET) ────────────────
 * The /bridge-code Space selector offers ONLY Spaces with a real,
 * public kit git whose pinned commit was verified live (GitHub
 * read-back) before wiring. A Space whose kit cannot be verified
 * is left out — never invent a repo URL or a pin.
 *
 * Verified live 2026-12-03 via the GitHub API:
 * - mission-control-2 → plunderandriffle/mission-control-2-kit
 *   (PUBLIC, v1.1.0, MANIFEST.md re-verified 26/26 anonymously at
 *   the pinned commit below; the kit carries the full six-skill
 *   Mission Control run set in skills/ — kits are the member skill
 *   distribution channel, Skillsync not load-bearing, Dave
 *   2026-12-03). Catalog record: kit-gate SPACE_CATALOG
 *   "mission-control-2" / "Mission Control 2".
 * - thank-you-engine → plunderandriffle/thank-you-engine-kit
 *   (PUBLIC, v1.0.2, MANIFEST.json re-verified 17/17 anonymously at
 *   the pinned commit below; kit run report KIT-V101-RUN-2026-12-03;
 *   v1.0.0 @ a9bc898 wired 2026-12-03, pin bumped to v1.0.1
 *   (5922751) then v1.0.2 the same day).
 *   Catalog record: "thank-you-engine" / "Thank You Engine" —
 *   one-liner "Send thank-yous to your own customers — Muse does
 *   all the work". Depth scoped, bridge-lite (Dave, 2026-12-03
 *   09:55 ET): the kit at the pin is the source of truth for its
 *   signup flow — the inviter's thanks.io link is resolved via the
 *   bridge after the connect, never pasted or hardcoded. The
 *   selector's default (nothing picked) is unchanged: Thank You
 *   Engine via the onboarding kit; picking Thank You Engine here
 *   adds its own kit git to the prompt alongside it.
 * - call-desk → plunderandriffle/call-desk-kit
 *   (PUBLIC, v1.0.0, MANIFEST.json re-verified 31/31 from a fresh
 *   clone at the pinned commit below; cold proof PASSED 2026-12-04
 *   — fixtures all passed, kit-only build clean, invention log 0;
 *   proof run in the main chat with Dave present). Catalog record:
 *   kit-gate SPACE_CATALOG "call-desk" / "Call Desk".
 *
 * Left OUT, with reasons:
 * - Super Muse Studios — plunderandriffle/super-muse-studios-kit
 *   is PRIVATE, so a member's Muse cannot fetch it.
 * - Every other Space — no kit git on record.
 */

export interface SpaceKit {
  /** SPACE_CATALOG slug. */
  slug: string;
  /** The Space's catalog name — the prompt's setup target. */
  spaceName: string;
  /** "owner/repo" of the kit git. */
  repo: string;
  /** Full pinned commit SHA (never a branch or "latest"). */
  commit: string;
  /** Commit-pinned tree URL the prompt points the member's Muse at. */
  gitUrl: string;
}

function kit(slug: string, spaceName: string, repo: string, commit: string): SpaceKit {
  return { slug, spaceName, repo, commit, gitUrl: `https://github.com/${repo}/tree/${commit}` };
}

export const SPACE_KITS: Record<string, SpaceKit> = {
  "mission-control-2": kit(
    "mission-control-2",
    "Mission Control 2",
    "plunderandriffle/mission-control-2-kit",
    "766d90cd0c934dbabc025947987d661e8b0a06a1",
  ),
  "thank-you-engine": kit(
    "thank-you-engine",
    "Thank You Engine",
    "plunderandriffle/thank-you-engine-kit",
    "64018329e0fcab3cdaa18c970047ded0fb9d63aa",
  ),
  "call-desk": kit(
    "call-desk",
    "Call Desk",
    "plunderandriffle/call-desk-kit",
    "e293931c7c63b1d923a9f51f927d2cb760fe50d1",
  ),
};

/** The /bridge-code selector's options, in display order. */
export const SPACE_KIT_OPTIONS: readonly SpaceKit[] = Object.values(SPACE_KITS);

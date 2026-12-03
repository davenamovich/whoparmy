/**
 * ─── SPACE KIT GITS (Dave, 2026-12-03 01:47 ET) ────────────────
 * The /bridge-code Space selector offers ONLY Spaces with a real,
 * public kit git whose pinned commit was verified live (GitHub
 * read-back) before wiring. A Space whose kit cannot be verified
 * is left out — never invent a repo URL or a pin.
 *
 * Verified live 2026-12-03 via the GitHub API:
 * - mission-control-2 → plunderandriffle/mission-control-2-kit
 *   (PUBLIC, MANIFEST.json + README.md at repo root, HEAD pinned
 *   below). Catalog record: kit-gate SPACE_CATALOG
 *   "mission-control-2" / "Mission Control 2".
 *
 * Left OUT, with reasons:
 * - Thank You Engine — no verified standalone kit repo; its setup
 *   rides the onboarding kit (the connect prompt's default step).
 *   (The public "Gratitude-" repo carries no README or description
 *   and cannot be verified as the TYE kit.)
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
    "964b41f3a35fd511964751de94656fe6a9b15588",
  ),
};

/** The /bridge-code selector's options, in display order. */
export const SPACE_KIT_OPTIONS: readonly SpaceKit[] = Object.values(SPACE_KITS);

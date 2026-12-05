/**
 * btcgame-logic.ts — PURE "BTC or No BTC" game math. No DB, no I/O: the
 * public anonymous game can be tested independently of its session machine.
 * Mirrors pickaphone-logic.ts.
 *
 * The game currency is Vault Tokens (Dave locked 2026-11-18). Conversion is
 * 23 tokens = 1 free generation (DOORS_CREDITS_PER_GEN env override, default
 * 23 — same semantics as tokensPerGen in ./pickaphone-logic.ts). Rewards pay
 * out as free generations through the existing claim bridge, never as engine
 * credits and never as Bitcoin.
 *
 * Board: 26 cases = 22 Vault Token tiles (1,444 VT total) + 4 AGENT BOOST
 * tiles (2 Rotator Placement, 2 Meme Campaign; VT value 0, recorded on the
 * session as perks when revealed — fulfillment wiring is a follow-up).
 * The player's own case never pays VT: its reveal is the experiment twist,
 * which lives in the client copy, not in this math.
 */

export type BtcBoostKind = "rotator" | "meme";

export interface BtcTile {
  id: string;
  type: "vt" | "boost";
  /** Vault Tokens this tile banks when revealed (0 for boosts). */
  vt: number;
  kind: BtcBoostKind | null;
}

function vtTile(vt: number, instance: number): BtcTile {
  return { id: `vt-${vt}-${instance}`, type: "vt", vt, kind: null };
}

function boostTile(kind: BtcBoostKind, instance: number): BtcTile {
  return { id: `boost-${kind}-${instance}`, type: "boost", vt: 0, kind };
}

/** The full published board composition: 22 VT tiles + 4 boosts = 26 cases. */
export const BOARD_TILES: readonly BtcTile[] = [
  vtTile(1, 1), vtTile(1, 2), vtTile(1, 3), vtTile(1, 4),
  vtTile(5, 1), vtTile(5, 2), vtTile(5, 3), vtTile(5, 4),
  vtTile(10, 1), vtTile(10, 2),
  vtTile(25, 1), vtTile(25, 2),
  vtTile(50, 1), vtTile(50, 2),
  vtTile(75, 1), vtTile(75, 2),
  vtTile(100, 1), vtTile(100, 2),
  vtTile(150, 1),
  vtTile(200, 1),
  vtTile(250, 1),
  vtTile(300, 1),
  boostTile("rotator", 1), boostTile("rotator", 2),
  boostTile("meme", 1), boostTile("meme", 2),
];

export const BTCGAME_CASE_COUNT = 26;

export const BOARD_TOTAL_TOKENS = BOARD_TILES.reduce((sum, tile) => sum + tile.vt, 0);

const TILES_BY_ID = new Map(BOARD_TILES.map((tile) => [tile.id, tile]));

export const tileById = (id: string): BtcTile | undefined => TILES_BY_ID.get(id);

/** Display-safe board composition (no slot mapping) — published on the page. */
export function boardDisplay(): Array<{ type: "vt" | "boost"; vt: number; kind: BtcBoostKind | null }> {
  return BOARD_TILES.map((tile) => ({ type: tile.type, vt: tile.vt, kind: tile.kind }));
}

export interface BtcOfferMilestone {
  afterOpens: number;
  gens: number;
  perks: string[];
}

// Predetermined and transparent — the same table is published on the game
// page; offers are upgrades (banked tokens are never at risk; taking an offer
// pays max(banked, offer value). Milestones align with the client's rounds:
// 5 opens (round 1), +4 = 9 (round 2), +3 = 12 (round 3).
export const OFFER_MILESTONES: readonly BtcOfferMilestone[] = [
  { afterOpens: 5, gens: 2, perks: [] },
  { afterOpens: 9, gens: 5, perks: [] },
  { afterOpens: 12, gens: 9, perks: [] },
];

export function tokensPerGen(): number {
  const value = Number(process.env.DOORS_CREDITS_PER_GEN);
  return Number.isFinite(value) && value > 0 ? Math.floor(value) : 23;
}

export const gensForTokens = (tokens: number): number => Math.max(0, Math.floor(tokens / tokensPerGen()));

export function offerAt(opensCompleted: number): { index: number; milestone: BtcOfferMilestone } | null {
  const index = OFFER_MILESTONES.findIndex((milestone) => milestone.afterOpens === opensCompleted);
  return index === -1 ? null : { index, milestone: OFFER_MILESTONES[index]! };
}

export function payoutTokens(bankedTokens: number, acceptedOfferGens: number | null): number {
  return acceptedOfferGens === null ? bankedTokens : Math.max(bankedTokens, acceptedOfferGens * tokensPerGen());
}

/** Fisher-Yates shuffle of the full 26-tile board using the injected rand. */
export function drawBoard(rand: (n: number) => number): string[] {
  const drawn = BOARD_TILES.map((tile) => tile.id);
  for (let i = drawn.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [drawn[i], drawn[j]] = [drawn[j]!, drawn[i]!];
  }
  return drawn;
}

export function boardTokens(assignment: readonly string[]): number {
  return assignment.reduce((total, id) => {
    const tile = tileById(id);
    if (!tile) throw new Error("unknown tile");
    return total + tile.vt;
  }, 0);
}

export const isSlot = (v: unknown): v is number =>
  Number.isInteger(v) && (v as number) >= 0 && (v as number) < BTCGAME_CASE_COUNT;

/**
 * ─── Prize drawing (Muse retheme, Dave 2026-12-05) ─────────────────
 * Every finished game may enter the Space drawing once. The ladder is
 * fixed and published on the page: the first name drawn wins a custom
 * Space built with the winner; the next two each win one of the named
 * store Spaces below (live $19 catalog entries, granted free via the
 * gift-invite rails). Slugs must stay in step with SPACE_CATALOG —
 * btcgame-logic.test.ts pins them against the catalog so a prize can
 * never point at a Space that is not actually sold in the store.
 */
export const PRIZE_CUSTOM_SPACE = "custom-space";

export interface PrizeSpace {
  slug: string;
  name: string;
}

export const PRIZE_SPACES: readonly PrizeSpace[] = [
  { slug: "super-muse-studios", name: "Super Muse Studios" },
  { slug: "seo-audit-stage", name: "SEO Audit Stage" },
];

export const prizeForDrawPosition = (position: number): string | null =>
  position === 0 ? PRIZE_CUSTOM_SPACE : position >= 1 && position <= PRIZE_SPACES.length ? `space:${PRIZE_SPACES[position - 1]!.slug}` : null;

/**
 * Clean a drawing entry's two fields. The intake is deliberately the
 * house minimum: a name and ONE contact channel (email, phone, or a
 * social/Telegram handle) the winner can actually be reached at.
 * Returns null for anything unusable — the route maps that to a 400,
 * never a stored junk row.
 */
export function cleanPrizeEntryInput(name: unknown, contact: unknown): { name: string; contact: string } | null {
  if (typeof name !== "string" || typeof contact !== "string") return null;
  const cleanName = name.replace(/\s+/g, " ").trim();
  const cleanContact = contact.replace(/\s+/g, " ").trim();
  if (cleanName.length < 1 || cleanName.length > 80) return null;
  if (cleanContact.length < 3 || cleanContact.length > 120) return null;
  // A contact channel must be minimally reachable: an email shape, a
  // phone shape, or an @handle. Anything else cannot be contacted.
  const looksReachable =
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanContact) ||
    /^\+?[\d][\d\s().-]{5,}$/.test(cleanContact) ||
    /^@[\w.-]{2,}$/.test(cleanContact);
  if (!looksReachable) return null;
  return { name: cleanName, contact: cleanContact };
}

import "server-only";
import { db } from "@/lib/db";
import { grantReferralBot } from "@/lib/bot-grants";
import { resolveMuseInviteCode, resolveSignup, type SignupSource } from "@/lib/bridge-signup";
import {
  SEED_CATALOG,
  extractAffiliateRef,
  migratePartnerKey,
  verifyLinkHost,
  type CatalogPartner,
} from "@/lib/offer-catalog";
import { getOfferCatalog } from "@/lib/offer-catalog-server";

/**
 * ─── THE BRIDGE — build your own engine, step one ────────────────────
 *
 * Dave's direction (2026-11-17): members arrive from meme-loop-engine
 * (the P&R bot / hub / Telegram) and land on a simple bridge page —
 * modeled on his Global Content Factory page — where they save THEIR
 * OWN referral links for the ecosystem partners. Saving your links is
 * the start of building your own engine: your stack, your links, your
 * commissions on every tool in it.
 *
 * The first save is also the free-generation trigger (Dave, same day:
 * "users get free generations after new users save their links"): the
 * new user's REFERRER earns LINK_SAVE_FREE_GENS free generations,
 * paid instantly. One grant per new user, ever — the linksSavedAt
 * timestamp is the idempotency anchor. (The grant used to ride on
 * referral conversion; Dave moved it here. Commissions keep their own
 * trigger and eligibility gates — see lib/referrals.ts.)
 *
 * Dave extended it the same day (the trial run-out offer): the SAVER
 * also earns LINK_SAVE_FREE_GENS on that first save — "additional
 * credits if they sign up and save their unique affiliate links."
 * Both sides of one verified first save earn 25; still exactly once
 * per member, ever, anchored on the same linksSavedAt flip.
 *
 * And the referrer's incentive grew a bot (Dave, later the same day):
 * the same first save grants the REFERRER a Meme Smith for 24 hours
 * with real job action behind it (lib/bot-grants.ts) — the +25
 * generations are its fuel once the plan meter is spent.
 */

export const LINK_SAVE_FREE_GENS = 25;

export interface BridgePartner {
  /** Canonical key = the P&R MCP `step` ("muse" for the local extra). */
  key: string;
  name: string;
  blurb: string;
  /** Dave's own link, shown as the placeholder example. */
  example: string;
  /** "mcp" = served from list_my_offers; "local" = Whop Army extra. */
  source: "mcp" | "local";
  /** True when the house P&R account has no link saved for the step. */
  missing: boolean;
  pageSlug: string | null;
}

/**
 * The catalog is served from the P&R MCP (lib/offer-catalog-server.ts);
 * BRIDGE_PARTNERS remains only as the synchronous seed view of it for
 * the rare pure consumer. Everything member-facing goes through
 * getOfferCatalog() so names/links track the P&R record.
 */
export const BRIDGE_PARTNERS: BridgePartner[] = SEED_CATALOG.map((p: CatalogPartner) => ({ ...p }));

export interface BridgePartnerState extends BridgePartner {
  url: string;
  /**
   * The sign-up destination for this offer on this member's page
   * (Dave, 2026-11-19): the member's REFERRER's saved link for the
   * offer, populated so a new member signs up under the member who
   * sent them; the house example only when the referrer has none.
   * Null when neither side has a real URL (text placeholders).
   */
  signupUrl: string | null;
  signupSource: SignupSource | null;
  /** Whose link signupUrl is, when the source is the referrer. */
  signupOwnerId: string | null;
  /**
   * The bare Muse invite CODE for the "muse" partner only (Dave,
   * 2026-11-24): the referrer's saved muse value normalized to its
   * code, house example as fallback — the /build Step-0 card shows it
   * click-to-copy, because the engine now stores codes, not links,
   * and signupUrl (URL-only) can carry neither form. Null for every
   * other partner, and null when neither side's value carries a code.
   */
  inviteCode: string | null;
  inviteCodeSource: SignupSource | null;
}

export interface BridgeState {
  partners: BridgePartnerState[];
  linksSavedAt: string | null;
  hasReferrer: boolean;
  /** Display label for the member who sent this member, if any. */
  referrerLabel: string | null;
  freeGensPerLinkSave: number;
}

export async function getBridgeState(userId: string): Promise<BridgeState> {
  const [user, links, catalog] = await Promise.all([
    db.user.findUnique({ where: { id: userId }, select: { linksSavedAt: true, referredById: true } }),
    db.engineLink.findMany({ where: { userId }, select: { partner: true, url: true } }),
    getOfferCatalog(),
  ]);
  // The referrer's own saved links populate the sign-up buttons.
  let referrerLabel: string | null = null;
  const referrerByPartner = new Map<string, string>();
  if (user?.referredById) {
    const [referrer, referrerLinks] = await Promise.all([
      db.user.findUnique({
        where: { id: user.referredById },
        select: { whopUsername: true, name: true },
      }),
      db.engineLink.findMany({
        where: { userId: user.referredById },
        select: { partner: true, url: true },
      }),
    ]);
    referrerLabel = referrer?.whopUsername ?? referrer?.name ?? "your referrer";
    for (const l of referrerLinks) referrerByPartner.set(l.partner, l.url);
  }
  const byPartner = new Map(links.map((l) => [l.partner, l.url]));
  return {
    partners: catalog.map((p) => {
      const signup = resolveSignup(p.example, referrerByPartner.get(p.key));
      const invite = p.key === "muse" ? resolveMuseInviteCode(p.example, referrerByPartner.get(p.key)) : null;
      return {
        ...p,
        url: byPartner.get(p.key) ?? "",
        signupUrl: signup.signupUrl,
        signupSource: signup.signupSource,
        signupOwnerId: signup.signupSource === "referrer" ? (user?.referredById ?? null) : null,
        inviteCode: invite?.code ?? null,
        inviteCodeSource: invite?.source ?? null,
      };
    }),
    linksSavedAt: user?.linksSavedAt?.toISOString() ?? null,
    hasReferrer: Boolean(user?.referredById),
    referrerLabel,
    freeGensPerLinkSave: LINK_SAVE_FREE_GENS,
  };
}

/**
 * The Muse invite code for a visitor who has no member record yet
 * (Dave, 2026-11-24): the /build Step-0 card is shown before sign-in,
 * so the referrer is identified by the ?ref= attribution code (the
 * referrer's User.refCode) instead of a referredById row. Referrer's
 * saved muse value first, house example as fallback — the same
 * resolution a signed-in member gets from getBridgeState above.
 */
export async function getMuseInviteForRef(
  refCode?: string | null,
): Promise<{ code: string | null; source: SignupSource | null }> {
  const catalog = await getOfferCatalog();
  const muse = catalog.find((p) => p.key === "muse");
  let referrerValue: string | null = null;
  const code = refCode?.trim();
  if (code) {
    const referrer = await db.user.findUnique({ where: { refCode: code }, select: { id: true } });
    if (referrer) {
      const link = await db.engineLink.findUnique({
        where: { userId_partner: { userId: referrer.id, partner: "muse" } },
        select: { url: true },
      });
      referrerValue = link?.url ?? null;
    }
  }
  return resolveMuseInviteCode(muse?.example ?? "", referrerValue);
}

/**
 * The member's OWN Muse invite code (Dave, 2026-12-03): the gift
 * temp page carries the INVITER's own code — the value on their OWN
 * engineLink muse row, normalized to a bare code — with the house
 * catalog example as fallback. This is deliberately NOT
 * getBridgeState's partners[].inviteCode (that is the REFERRER's code
 * for a signed-in member) and NOT getMuseInviteForRef (referrer by
 * refCode). Source "own" means the inviter's own saved value resolved.
 */
export async function getOwnMuseInviteCode(
  userId: string,
): Promise<{ code: string | null; source: "own" | "house" | null }> {
  const [catalog, link] = await Promise.all([
    getOfferCatalog(),
    db.engineLink.findUnique({
      where: { userId_partner: { userId, partner: "muse" } },
      select: { url: true },
    }),
  ]);
  const muse = catalog.find((p) => p.key === "muse");
  const resolved = resolveMuseInviteCode(muse?.example ?? "", link?.url ?? null);
  if (!resolved.code) return { code: null, source: null };
  return { code: resolved.code, source: resolved.source === "referrer" ? "own" : "house" };
}

export async function getSavedOfferLinks(userId: string): Promise<{ name: string; url: string }[]> {
  const [links, catalog] = await Promise.all([
    db.engineLink.findMany({ where: { userId }, select: { partner: true, url: true } }),
    getOfferCatalog(),
  ]);
  const nameFor = new Map(catalog.map((p) => [p.key, p.name]));
  return links
    .filter((l) => l.url?.trim())
    .map((l) => ({ name: nameFor.get(migratePartnerKey(l.partner)) ?? l.partner, url: l.url }));
}

export type SaveBridgeResult =
  | {
      ok: true;
      firstSave: boolean;
      referrerPaid: boolean;
      referrerBotGranted: boolean;
      saverPaid: boolean;
      state: BridgeState;
    }
  | { ok: false; error: string };

/**
 * THE first-save flip — the single idempotency anchor for the
 * free-generation reward (LINK_SAVE_FREE_GENS to the saver AND to
 * their referrer, once per member ever). Claim the flip
 * CONDITIONALLY, in one transaction with both balance grants: two
 * concurrent saves used to both read linksSavedAt as null and pay out
 * twice. Only the save whose claim lands pays anyone.
 *
 * Every save surface routes through here (agent-to-agent teeth,
 * 2026-12-03): the bridge links page (saveBridgeLinks), the
 * offers sync, and engine-side saves observed by the bridge proxy
 * (noteEngineLinkSave). One anchor, every surface — before this, an
 * MCP save_affiliate_link landed in the ENGINE's store only and
 * silently never paid anyone.
 */
export async function claimFirstLinkSave(
  userId: string,
  referredById: string | null,
): Promise<{ firstSave: boolean; saverPaid: boolean; referrerPaid: boolean; referrerBotGranted: boolean }> {
  const claimed = await db.$transaction(async (tx) => {
    const flip = await tx.user.updateMany({
      where: { id: userId, linksSavedAt: null },
      data: { linksSavedAt: new Date(), freeGenBalance: { increment: LINK_SAVE_FREE_GENS } },
    });
    if (flip.count !== 1) return false;
    if (referredById) {
      await tx.user.update({
        where: { id: referredById },
        data: { freeGenBalance: { increment: LINK_SAVE_FREE_GENS } },
      });
    }
    return true;
  });
  if (!claimed) return { firstSave: false, saverPaid: false, referrerPaid: false, referrerBotGranted: false };
  let referrerBotGranted = false;
  if (referredById) {
    // Dave, 2026-11-17: the referrer also gets a bot for 24 hours,
    // with real action behind it — the +25 generations above are
    // its fuel. A grant failure must never fail the link save.
    try {
      referrerBotGranted = Boolean(await grantReferralBot(referredById));
    } catch {
      referrerBotGranted = false;
    }
  }
  return { firstSave: true, saverPaid: true, referrerPaid: Boolean(referredById), referrerBotGranted };
}

/**
 * An ENGINE-side link save (save_affiliate_link / save_my_offer
 * through the bridge proxy, or the offers sync) is a real first save:
 * the engine's reply is the read-back. Flip the same linksSavedAt
 * anchor the web path flips, so agent-driven saves pay the saver and
 * their referrer exactly like page saves do. No-op when the anchor
 * already flipped.
 */
export async function noteEngineLinkSave(
  userId: string,
): Promise<{ firstSave: boolean; saverPaid: boolean; referrerPaid: boolean }> {
  const me = await db.user.findUnique({
    where: { id: userId },
    select: { linksSavedAt: true, referredById: true },
  });
  if (!me || me.linksSavedAt) return { firstSave: false, saverPaid: false, referrerPaid: false };
  const paid = await claimFirstLinkSave(userId, me.referredById);
  return { firstSave: paid.firstSave, saverPaid: paid.saverPaid, referrerPaid: paid.referrerPaid };
}

/**
 * Upsert the member's partner links. Empty string clears a link.
 * The first save that leaves at least one link in place flips
 * linksSavedAt and pays the referrer's free generations — exactly
 * once per member, ever.
 */
export async function saveBridgeLinks(
  userId: string,
  entries: Record<string, unknown>,
): Promise<SaveBridgeResult> {
  const catalog = await getOfferCatalog();
  const catalogByKey = new Map(catalog.map((p) => [p.key, p]));
  const clean = new Map<string, string>();
  for (const [rawKey, raw] of Object.entries(entries)) {
    // Legacy invented keys (fish-audio, dh-media…) migrate to the MCP
    // step on the way in, so a stale UI can never write an old key.
    const key = migratePartnerKey(rawKey);
    const entry = catalogByKey.get(key);
    if (!entry) return { ok: false, error: `Unknown partner: ${rawKey}` };
    if (typeof raw !== "string") return { ok: false, error: `Link for ${key} must be text.` };
    const url = raw.trim();
    if (url) {
      let parsed: URL;
      try {
        parsed = new URL(url);
      } catch {
        return { ok: false, error: `That doesn't look like a link: ${url.slice(0, 60)}` };
      }
      if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
        return { ok: false, error: "Links must start with https://" };
      }
      if (url.length > 500) return { ok: false, error: "That link is too long." };
      // Host verification (Offers-from-MCP, 2026-11-21): a saved link
      // must live on the same host as its P&R record, so the saved
      // link provably IS a link for that offer. Local extras and
      // host-less records are exempt (see verifyLinkHost).
      const verdict = verifyLinkHost(entry, url);
      if (!verdict.ok) {
        return {
          ok: false,
          error: `This link doesn't look like a ${entry.name} link — it should be on ${verdict.expectedHost}.`,
        };
      }
    }
    clean.set(key, url);
  }

  for (const [partner, url] of clean) {
    if (url) {
      const externalRef = extractAffiliateRef(partner, url);
      await db.engineLink.upsert({
        where: { userId_partner: { userId, partner } },
        create: { userId, partner, url, source: "manual", externalRef },
        update: { url, source: "manual", externalRef },
      });
    } else {
      await db.engineLink.deleteMany({ where: { userId, partner } });
    }
  }

  const me = await db.user.findUnique({
    where: { id: userId },
    select: { linksSavedAt: true, referredById: true },
  });
  let firstSave = false;
  let referrerPaid = false;
  let referrerBotGranted = false;
  let saverPaid = false;
  if (me && !me.linksSavedAt) {
    const remaining = await db.engineLink.count({ where: { userId } });
    if (remaining > 0) {
      const paid = await claimFirstLinkSave(userId, me.referredById);
      firstSave = paid.firstSave;
      saverPaid = paid.saverPaid;
      referrerPaid = paid.referrerPaid;
      referrerBotGranted = paid.referrerBotGranted;
    }
  }

  return {
    ok: true,
    firstSave,
    referrerPaid,
    referrerBotGranted,
    saverPaid,
    state: await getBridgeState(userId),
  };
}

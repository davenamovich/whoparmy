/**
 * Gift-lane invites (Dave, 2026-11-27) — pure validation + serialization
 * for the admin-only Starimg token gift invites (1M / 10M tiers).
 *
 * KEY STORAGE DECISION (the question Dave flagged): an invite records
 * WHICH Starimg key serves it by REFERENCE ONLY — the cabinet sub-key
 * NAME + the account label + the cap. There is deliberately NO field
 * anywhere in this system for a raw key value: the value lives in the
 * Starimg cabinet / secure storage, and at handover it goes straight
 * into the recipient's own bridge save_my_key via secure entry. Any
 * create payload that tries to smuggle a raw key field in is rejected.
 *
 * NOT LAUNCHED: invites are operator-created records/drafts only.
 * Nothing here sends, emails, or grants anything.
 */

import { SPACE_CATALOG } from "./kit-gate.ts";

export const GIFT_TIERS = {
  "1m": 1_000_000,
  "10m": 10_000_000,
} as const;
export type GiftTier = keyof typeof GIFT_TIERS;

export const GIFT_INVITE_STATUSES = ["draft", "ready", "accepted", "handed_over", "exhausted", "revoked"] as const;
export type GiftInviteStatus = (typeof GIFT_INVITE_STATUSES)[number];

/** Temp-page lifetime (Dave, 2026-12-03): every invite's public
 *  /gift/<code> page expires 24 hours after the invite is created.
 *  Expired, revoked, exhausted, and unknown codes all get the same
 *  honest dead-end, and accept refuses expired invites. */
export const TEMP_PAGE_TTL_MS = 24 * 60 * 60 * 1000;

/** The expiry instant for an invite created at `createdAt`. */
export function inviteExpiresAt(createdAt: Date): Date {
  return new Date(createdAt.getTime() + TEMP_PAGE_TTL_MS);
}

/** True when an invite with this expiresAt is past its temp-page life
 *  at `now`. A null/undefined expiresAt is a LEGACY row (created before
 *  the 24h rule shipped, 2026-12-03) and is treated as non-expiring —
 *  those invites were handed out without an expiry promise. */
export function isGiftInviteExpired(
  expiresAt: Date | string | null | undefined,
  now: Date = new Date(),
): boolean {
  if (!expiresAt) return false;
  const t = expiresAt instanceof Date ? expiresAt.getTime() : new Date(expiresAt).getTime();
  if (!Number.isFinite(t)) return false;
  return now.getTime() >= t;
}

/** Member-invite quota (Dave, 2026-12-03): each purchase gets 10
 *  invites. The quota is for INVITES, never for credits — member
 *  invites carry no tokens (Dave's 2026-12-03 00:06 ET correction). */
export const INVITES_PER_PURCHASE = 10;

export function inviteQuota(purchases: number): number {
  const p = Number.isFinite(purchases) ? Math.max(0, Math.trunc(purchases)) : 0;
  return p * INVITES_PER_PURCHASE;
}

/** Slots left: quota minus invites already used. Revoked invites are
 *  excluded from `usedCount` by the caller (revoking frees a slot,
 *  mirroring a Starimg sub-key revocation freeing its slot). */
export function quotaRemaining(purchases: number, usedCount: number): number {
  const used = Number.isFinite(usedCount) ? Math.max(0, Math.trunc(usedCount)) : 0;
  return Math.max(0, inviteQuota(purchases) - used);
}

/** Member-created invites (Dave, 2026-12-03 00:06 ET correction):
 *  members can invite, they cannot give out API credits. A member
 *  invite carries NO tokens and NO Starimg key assignment — these
 *  markers make that unmistakable on the record. Token-tier gifts
 *  (1M/10M, reference-only key name + account label) remain an
 *  OPERATOR-only capability via the admin lane. */
export const MEMBER_INVITE_TIER = "member";
export const MEMBER_INVITE_KEY_NAME = "";
export const MEMBER_INVITE_ACCOUNT_LABEL = "member-invite";

/** Fields that must never appear in a create/update payload — raw secrets
 *  are never stored on an invite record, by design. */
const FORBIDDEN_KEY_FIELDS = ["apiKey", "api_key", "keyValue", "key_value", "secret", "rawKey", "token_value"];

export interface GiftInviteInput {
  recipientName: string;
  recipientEmail: string | null;
  tier: GiftTier;
  tokenCap: number;
  keyName: string;
  accountLabel: string;
  notes: string | null;
  /** Optional Space this invite includes free access to (Dave, 2026-12-02).
   *  The invite only RECORDS and communicates it — the entitlement itself
   *  lands at handover when Muse runs the engine's grant_space_access. */
  spaceSlug: string | null;
  /** Optional P&R page this invite points to (Dave, 2026-12-03 00:35):
   *  a site-relative path, normalized by validateDestinationPath. This
   *  is SEPARATE from the included-Space grant — inviting someone TO a
   *  page grants nothing by itself. */
  destinationPath: string | null;
}

/**
 * Destination validation (Dave, 2026-12-03 00:35): an invite can point
 * to ANY Plunder & Riffle page. Accepts a site-relative path ("/kits")
 * or a full https://www.plunderandriffle.com URL (apex host accepted,
 * normalized down to its path). Everything else — external hosts,
 * http, protocol-relative "//", non-URL junk — is rejected. Empty
 * input is null (no destination: today's default flow).
 */
export function validateDestinationPath(
  raw: unknown,
): { ok: true; value: string | null } | { ok: false; error: string } {
  const value = typeof raw === "string" ? raw.trim() : "";
  if (!value) return { ok: true, value: null };
  if (value.length > 300) return { ok: false, error: "Destination is too long (max 300)." };
  if (value.startsWith("/")) {
    if (value.startsWith("//")) return { ok: false, error: "Destination must be a Plunder & Riffle page — protocol-relative URLs are not accepted." };
    if (/[\s\\]/.test(value)) return { ok: false, error: "Destination path looks invalid." };
    return { ok: true, value };
  }
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: "Destination must be a site path starting with / or a full plunderandriffle.com URL." };
  }
  const host = url.hostname.toLowerCase().replace(/^www\./, "");
  if (url.protocol !== "https:" || host !== "plunderandriffle.com") {
    return { ok: false, error: "Destination must be a Plunder & Riffle page — external sites are not accepted." };
  }
  return { ok: true, value: `${url.pathname}${url.search}` || "/" };
}

/**
 * Personalized-video validation (Dave, 2026-12-03): a Demo Creator
 * film made for THIS invite's recipient plays on the invite page
 * itself. The film must be an https MP4 hosted on our own site
 * (plunderandriffle.com, apex or www) or on a here.now temp page (the
 * house video-delivery route) — anything else (http, a foreign host,
 * a non-MP4 path, junk) is rejected, so an invite can never be pointed
 * at someone else's media.
 */
export function validatePersonalVideoUrl(
  raw: unknown,
): { ok: true; value: string } | { ok: false; error: string } {
  if (typeof raw !== "string" || !raw.trim()) {
    return { ok: false, error: "Video URL is required." };
  }
  const value = raw.trim();
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return { ok: false, error: "Video URL must be a valid https URL." };
  }
  if (url.protocol !== "https:") {
    return { ok: false, error: "Video URL must be https." };
  }
  const host = url.hostname.toLowerCase();
  const ownHost = host === "www.plunderandriffle.com" || host === "plunderandriffle.com";
  if (!ownHost && !host.endsWith(".here.now")) {
    return { ok: false, error: "Video must be hosted on plunderandriffle.com or a here.now temp page." };
  }
  if (!url.pathname.toLowerCase().endsWith(".mp4")) {
    return { ok: false, error: "Video URL must point to an .mp4 file." };
  }
  return { ok: true, value };
}

/** A plausible Space slug: lowercase letters/numbers joined by hyphens. */
const SPACE_SLUG_RE = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

/** Official Muse download links (verified live 2026-12-02). */
export const MUSE_APP_STORE_URL = "https://apps.apple.com/us/app/muse-from-meta/id6760173601";
export const MUSE_GOOGLE_PLAY_URL = "https://play.google.com/store/apps/details?id=com.facebook.aura";

export type ValidationResult = { ok: true; value: GiftInviteInput } | { ok: false; error: string };

function str(v: unknown): string {
  return typeof v === "string" ? v.trim() : "";
}

export function validateGiftInviteInput(body: unknown): ValidationResult {
  if (!body || typeof body !== "object") return { ok: false, error: "Body must be an object." };
  const b = body as Record<string, unknown>;

  for (const f of FORBIDDEN_KEY_FIELDS) {
    if (f in b) {
      return {
        ok: false,
        error: `Field "${f}" is not accepted — invites store the Starimg sub-key NAME and account label only, never a raw key value.`,
      };
    }
  }

  const recipientName = str(b.recipientName);
  if (!recipientName) return { ok: false, error: "Recipient name is required." };
  if (recipientName.length > 80) return { ok: false, error: "Recipient name is too long (max 80)." };

  let recipientEmail: string | null = null;
  const emailRaw = str(b.recipientEmail);
  if (emailRaw) {
    if (emailRaw.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      return { ok: false, error: "Recipient email looks invalid." };
    }
    recipientEmail = emailRaw.toLowerCase();
  }

  const tier = str(b.tier) as GiftTier;
  if (!(tier in GIFT_TIERS)) return { ok: false, error: 'Tier must be "1m" or "10m".' };

  const keyName = str(b.keyName);
  if (!keyName) return { ok: false, error: "Starimg sub-key name is required (the cabinet key's name — reference only, never its value)." };
  if (keyName.length > 60) return { ok: false, error: "Sub-key name is too long (max 60)." };

  const accountLabel = str(b.accountLabel);
  if (!accountLabel) return { ok: false, error: "Account label is required (which Starimg account the sub-key lives on)." };
  if (accountLabel.length > 80) return { ok: false, error: "Account label is too long (max 80)." };

  const notes = str(b.notes);
  if (notes.length > 500) return { ok: false, error: "Notes are too long (max 500)." };

  let spaceSlug: string | null = null;
  const spaceRaw = str(b.spaceSlug);
  if (spaceRaw) {
    if (spaceRaw.length > 60 || !SPACE_SLUG_RE.test(spaceRaw)) {
      return { ok: false, error: "Space slug must be lowercase letters, numbers, and hyphens (max 60)." };
    }
    spaceSlug = spaceRaw;
  }

  const destination = validateDestinationPath(b.destinationPath);
  if (!destination.ok) return { ok: false, error: destination.error };

  return {
    ok: true,
    value: {
      recipientName,
      recipientEmail,
      tier,
      tokenCap: GIFT_TIERS[tier],
      keyName,
      accountLabel,
      notes: notes || null,
      spaceSlug,
      destinationPath: destination.value,
    },
  };
}

/** Fields a MEMBER create payload must never carry (Dave, 2026-12-03
 *  00:06 ET): members cannot set a tier, a token cap, or any key
 *  assignment — member invites carry no credits at all. */
const MEMBER_FORBIDDEN_FIELDS = ["tier", "tokenCap", "token_cap", "keyName", "key_name", "accountLabel", "account_label", ...FORBIDDEN_KEY_FIELDS];

export interface MemberGiftInviteInput {
  recipientName: string;
  recipientEmail: string | null;
  notes: string | null;
  spaceSlug: string | null;
  destinationPath: string | null;
}

export type MemberValidationResult = { ok: true; value: MemberGiftInviteInput } | { ok: false; error: string };

/** Validation for the MEMBER create path — deliberately separate from
 *  validateGiftInviteInput (the admin/operator path, unchanged): no
 *  tier choice, no token cap, no key reference of any kind. */
export function validateMemberGiftInviteInput(body: unknown): MemberValidationResult {
  if (!body || typeof body !== "object") return { ok: false, error: "Body must be an object." };
  const b = body as Record<string, unknown>;
  for (const f of MEMBER_FORBIDDEN_FIELDS) {
    if (f in b) {
      return {
        ok: false,
        error: `Field "${f}" is not accepted on member invites — members can invite, but member invites carry no API credits, tokens, or key assignment. Token gifts are operator-only.`,
      };
    }
  }
  const recipientName = str(b.recipientName);
  if (!recipientName) return { ok: false, error: "Recipient name is required." };
  if (recipientName.length > 80) return { ok: false, error: "Recipient name is too long (max 80)." };
  let recipientEmail: string | null = null;
  const emailRaw = str(b.recipientEmail);
  if (emailRaw) {
    if (emailRaw.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailRaw)) {
      return { ok: false, error: "Recipient email looks invalid." };
    }
    recipientEmail = emailRaw.toLowerCase();
  }
  const notes = str(b.notes);
  if (notes.length > 500) return { ok: false, error: "Notes are too long (max 500)." };
  // The included free Space defaults to Super Muse Studios (Dave,
  // 2026-12-02), still changeable per invite; blank clears it.
  // MEMBER path only (Dave, 2026-12-03 00:23 ET, refined 00:31 ET):
  // the selected Space must be INVITE-READY — on the explicit
  // INVITE_READY_SPACES allowlist — not merely a real catalog Space
  // and never just a well-formed slug. The admin/operator validator
  // above keeps its flexibility.
  let spaceSlug: string | null = DEFAULT_GIFT_SPACE_SLUG;
  if ("spaceSlug" in b) {
    const spaceRaw = str(b.spaceSlug);
    if (!spaceRaw) {
      spaceSlug = null;
    } else if (spaceRaw.length > 60 || !SPACE_SLUG_RE.test(spaceRaw)) {
      return { ok: false, error: "Space slug must be lowercase letters, numbers, and hyphens (max 60)." };
    } else if (isOperatorOnlyInviteSpace(spaceRaw)) {
      // Operator-only tier (Dave, 2026-12-04): invite-ready for an
      // admin/operator invite, never for a member — a member invite
      // must not comp a $999 Space. The reason names the rule plainly.
      return { ok: false, error: `${spaceDisplayName(spaceRaw)} can only be gifted by an operator invite — it is a $999 Space, and member invites can't comp it. Ask the operator to send this invite instead.` };
    } else if (!isInviteReadySpace(spaceRaw)) {
      return { ok: false, error: `"${spaceRaw}" is not open for invites yet — invites can only select a Space that has been built for invites (${MEMBER_INVITE_READY_SPACES.join(", ")}).` };
    } else {
      spaceSlug = spaceRaw;
    }
  }
  const destination = validateDestinationPath(b.destinationPath);
  if (!destination.ok) return { ok: false, error: destination.error };
  return { ok: true, value: { recipientName, recipientEmail, notes: notes || null, spaceSlug, destinationPath: destination.value } };
}

export function validateGiftInviteStatus(body: unknown): { ok: true; status: GiftInviteStatus } | { ok: false; error: string } {
  if (!body || typeof body !== "object") return { ok: false, error: "Body must be an object." };
  const status = str((body as Record<string, unknown>).status) as GiftInviteStatus;
  if (!GIFT_INVITE_STATUSES.includes(status)) {
    return { ok: false, error: `Status must be one of: ${GIFT_INVITE_STATUSES.join(", ")}.` };
  }
  return { ok: true, status };
}

export interface GiftInviteRow {
  id: string;
  code: string;
  recipientName: string;
  recipientEmail: string | null;
  tier: string;
  tokenCap: number;
  keyName: string;
  accountLabel: string;
  status: string;
  notes: string | null;
  /** Optional on the row shape so rows read through a client generated
   *  before the column shipped still serialize (as null). */
  spaceSlug?: string | null;
  /** When the recipient accepted via the public /gift/<code> page.
   *  Optional on the row shape for the same reason as spaceSlug. */
  acceptedAt?: Date | null;
  /** Temp-page expiry (Dave, 2026-12-03): createdAt + 24h. Optional on
   *  the row shape for the same reason as spaceSlug; null = legacy row
   *  created before the rule, treated as non-expiring. */
  expiresAt?: Date | null;
  /** Destination P&R page (Dave, 2026-12-03 00:35). Optional on the
   *  row shape for the same reason as spaceSlug. */
  destinationPath?: string | null;
  /** The recipient's personalized Demo Creator film (Dave,
   *  2026-12-03), set via the bridge attach tool. Optional on the row
   *  shape for the same reason as spaceSlug; null = the /gift page
   *  uses the Space catalog film. */
  personalVideoUrl?: string | null;
  createdById: string | null;
  createdAt: Date;
  updatedAt: Date;
}

/**
 * The ONLY shape an invite ever leaves the server in. It is built field
 * by field (never a spread of the DB row) so a future column can never
 * leak by accident — and by design there is no key-value column to leak.
 */
export function serializeGiftInvite(row: GiftInviteRow) {
  return {
    id: row.id,
    code: row.code,
    recipientName: row.recipientName,
    recipientEmail: row.recipientEmail,
    tier: row.tier,
    tokenCap: row.tokenCap,
    keyName: row.keyName,
    accountLabel: row.accountLabel,
    status: row.status,
    notes: row.notes,
    spaceSlug: row.spaceSlug ?? null,
    acceptedAt: row.acceptedAt ? row.acceptedAt.toISOString() : null,
    expiresAt: row.expiresAt ? row.expiresAt.toISOString() : null,
    destinationPath: row.destinationPath ?? null,
    personalVideoUrl: row.personalVideoUrl ?? null,
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
}

/** The default Space an invite selects when none is picked. Was
 *  Super Muse Studios (Dave, 2026-12-02); Dave changed the default
 *  to Thank You Engine on 2026-12-03 00:39 ET — the keyless first
 *  step of the ladder (gradual: keyless first win, then P&R / Super
 *  Muse as Muse shows them what he can do). Already-created
 *  invites keep whatever Space they carry — no migration. */
export const DEFAULT_GIFT_SPACE_SLUG = "thank-you-engine";

/** A slug is offerable when it is a real Space in the kit catalog
 *  (src/lib/kit-gate.ts SPACE_CATALOG — the paid kit Spaces plus the
 *  free shelf). Used for template resolution; MEMBER selection is
 *  narrower — see INVITE_READY_SPACES below. */
export function isOfferableSpaceSlug(slug: string): boolean {
  return Object.hasOwn(SPACE_CATALOG, slug);
}

/**
 * INVITE-READY SPACES (Dave, 2026-12-03 00:31 ET refinement): the
 * Space picker at invite creation lists ONLY Spaces built for
 * invites — template-ready (real catalog name + one-liner) AND the
 * free included-Space grant working through this flow. This explicit
 * allowlist is the ONLY source for picker options and member-API
 * spaceSlug validation; a Space joins it only when its invite build
 * is verified, never merely because it exists in the catalog.
 *
 * KEYLESS CRITERION (Dave, 2026-12-03 00:39 ET): a Space qualifies
 * only if the RECIPIENT needs no key/BYOK to use it — broader appeal,
 * gradual ladder (keyless first win → P&R / Super Muse later).
 *
 * The set, with the keyless evidence per Space (2026-12-03):
 *  - thank-you-engine — THE DEFAULT (Dave, 2026-12-03 00:39 ET).
 *    Keyless evidence: SPACE_CATALOG entry is free-shelf with
 *    requiresKey: false; the Send side is the scoped no-P&R-gate door
 *    (Muse does the work, member approves, Thanks.io mails) — no
 *    key saving anywhere in the recipient's first-win flow.
 *  - super-muse-studios — selectable, no longer the default.
 *    Keyless evidence: SPACE_CATALOG requiresKey: false, and the
 *    Studios funnel gives the recipient their personalized
 *    commercial FIRST, free, before any Whop/BYOK step (BYOK is
 *    offered after the first win, never as a gate before it). It is
 *    also the invite lane's proven grant: registered in the Spaces
 *    gateway manifest (list_my_spaces) with the grant_space_access
 *    handover rail documented on the invite itself.
 * Every other catalog Space stays OUT: find-leads carries
 * requiresKey: true in the catalog; the remaining paid Spaces run
 * their recipient flow on the member's own saved keys/BYOK, so they
 * fail the keyless criterion until a keyless path exists.
 *
 *  - realtor-muse-factory — added 2026-12-04 (Dave: "I want realtor
 *    muse factory to be able to invite"), as the OPERATOR-ONLY tier
 *    (OPERATOR_ONLY_INVITE_SPACES below), NOT under the keyless
 *    criterion: it is the $999 flagship and its first win is
 *    connected-lane, so an invite including it is an operator comp
 *    of a paid product, never a member gift and never a Day-0 door.
 *    It is not in SPACE_CATALOG (the catalog asserts the $19 shelf),
 *    so resolveGiftSpace falls back to the slug's display name for
 *    it — the invite page renders from that, honestly uncatalogued.
 */
export const INVITE_READY_SPACES = ["thank-you-engine", "super-muse-studios", "realtor-muse-factory"] as const;
export type InviteReadySpace = (typeof INVITE_READY_SPACES)[number];

/**
 * OPERATOR-ONLY INVITE SPACES (Dave, 2026-12-04): a tier INSIDE the
 * invite-ready set. `realtor-muse-factory` is invite-ready so an
 * ADMIN/OPERATOR invite can include it and comp it at handover (the
 * engine's grant_space_access rail — the slug is registered in the
 * Spaces gateway manifest, so the grant validates). It is the one
 * deliberate exception to the keyless criterion above: the Factory is
 * a $999 flagship whose first win is connected-lane, so this is an
 * OPERATOR COMP, not a Day-0 door — and a member-created invite must
 * never be able to give a $999 Space away. Slugs in this set are:
 *  - includable on the admin/operator path (validateGiftInviteInput
 *    keeps its flexibility, unchanged);
 *  - REFUSED on the member path with the operator-only reason
 *    (validateMemberGiftInviteInput, below);
 *  - NEVER serialized into member-facing picker lists — members see
 *    MEMBER_INVITE_READY_SPACES, not the full ready set.
 */
export const OPERATOR_ONLY_INVITE_SPACES = ["realtor-muse-factory"] as const;
export type OperatorOnlyInviteSpace = (typeof OPERATOR_ONLY_INVITE_SPACES)[number];

export function isOperatorOnlyInviteSpace(slug: string): boolean {
  return (OPERATOR_ONLY_INVITE_SPACES as readonly string[]).includes(slug);
}

/** The invite-ready set a MEMBER may see and select: the ready set
 *  minus the operator-only tier. Every member-facing serialization
 *  (member API picker, bridge tool listing) uses THIS list. */
export const MEMBER_INVITE_READY_SPACES = INVITE_READY_SPACES.filter((s) => !isOperatorOnlyInviteSpace(s));

/**
 * Invite-ready v2 gate (Dave, 2026-12-03): on top of the allowlist
 * above, a Space's catalog record carries its approved invite film
 * (explainer + Joe bridge, one Sitdown-presentation file) as
 * `inviteVideoUrl` — Thank You Engine carries it and its /gift page
 * renders the film as the hero. Super Muse Studios remains on the
 * allowlist with no film on its record yet, so its invite pages
 * render complete without a hero video until its film is catalogued.
 */

export function isInviteReadySpace(slug: string): boolean {
  return (INVITE_READY_SPACES as readonly string[]).includes(slug);
}

export interface GiftSpaceView {
  slug: string;
  /** Display name from the real catalog (spaceDisplayName fallback
   *  for a non-catalog slug the admin path recorded). */
  name: string;
  /** One-line outcome from the spaceOutcome map, when one exists. */
  outcome: string | null;
  /** One-line what-it-is from the catalog pitch, when catalogued. */
  pitch: string | null;
  /** True when the slug came from the catalog. */
  catalogued: boolean;
  /** The catalog record's approved invite film (invite-ready v2
   *  gate), when it carries one — the /gift page's hero video. */
  inviteVideoUrl: string | null;
  /** The catalog record's webinar film, when it carries one — the
   *  /gift page's "Watch the webinar" row + "Learn more" button
   *  (Dave, 2026-12-03 17:21 ET). Thank You Engine only today. */
  webinarUrl: string | null;
}

/**
 * THE TEMPLATE's Space slot (Dave, 2026-12-03 00:23 ET): the /gift
 * page is ONE canonical template populated with the invite's data
 * only — the selected Space's name + what-it-is always resolve from
 * real catalog data here, never from free-typed copy stored on the
 * invite. A null slug resolves to the default Space; an uncatalogued
 * slug (admin path only) falls back to the title-cased slug with no
 * outcome/pitch, so existing invites never break.
 */
export function resolveGiftSpace(slug: string | null | undefined): GiftSpaceView {
  const effective = slug?.trim() ? slug.trim() : DEFAULT_GIFT_SPACE_SLUG;
  const entry = SPACE_CATALOG[effective];
  if (entry) {
    return { slug: effective, name: entry.name, outcome: spaceOutcome(effective), pitch: entry.pitch, catalogued: true, inviteVideoUrl: entry.inviteVideoUrl ?? null, webinarUrl: entry.webinarUrl ?? null };
  }
  return { slug: effective, name: spaceDisplayName(effective), outcome: spaceOutcome(effective), pitch: null, catalogued: false, inviteVideoUrl: null, webinarUrl: null };
}

/** Human display name for a Space slug: super-muse-studios → Super Muse Studios. */
export function spaceDisplayName(slug: string): string {
  return slug
    .split("-")
    .filter(Boolean)
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
}

/** The public onboarding link for an invite — the /gift/<code> page is
 *  where the recipient is walked in and the tokens register as accepted. */
export function giftInviteUrl(code: string): string {
  return `https://www.plunderandriffle.com/gift/${code}`;
}

/** The outcome line for a Space the invite includes — what the recipient
 *  GETS from the Space, in their terms (Dave, 2026-12-02). Known Spaces
 *  carry a specific outcome; any other slug gets null (generic shape). */
const SPACE_OUTCOMES: Record<string, string> = {
  "super-muse-studios": "your first personalized commercial, made for your business",
};

export function spaceOutcome(slug: string): string | null {
  return SPACE_OUTCOMES[slug] ?? null;
}

/**
 * ─── PER-SPACE STACKS FOR INVITES WITHOUT A PUBLIC KIT GIT (Dave,
 * 2026-12-05) ─────────────────────────────────────────────────────
 * The gift prompt customization fix: an invite's doing prompt must
 * carry the RIGHT Space's stack, not the generic onboarding prompt
 * with a name slotted in. Spaces with a verified public kit git live
 * in SPACE_KITS (lib/space-kits) and ride the prompt as a pinned kit
 * URL. Invite-ready Spaces WITHOUT a public kit git live HERE: their
 * real install path + lane list, resolved from the invite's slug, so
 * the recipient's Muse installs (connects, confirms, runs) that
 * Space clean. NEVER invent a kit git for an entry here — the whole
 * point of this registry is the honest path for Spaces whose kit is
 * not publicly fetchable.
 *
 * realtor-muse-factory: its kit (realtor-muse-factory-kit) is
 * private/local-only with zero remotes, so there is no git a
 * recipient's Muse could fetch. Its install path is the operator
 * grant rail this file already documents: access is the grant
 * recorded at handover via grant_space_access, confirmed by the
 * recipient's Muse through list_my_spaces, and the Factory runs
 * through the Spaces gateway. Its lanes are the ones its own public
 * /realtorfactory page names (listing research & marketing angles,
 * Leads Activation, Call Back, the Closing Experience, Homeowner
 * Quotes, Grow My Referrals) — sourced from whoparmy-resident data,
 * not invented.
 */
export interface GiftSpaceStack {
  /** Invite-ready Space slug. */
  slug: string;
  /** The Space's display name — the prompt's setup target. */
  spaceName: string;
  /** How access + install actually work for this Space, as one
   *  instruction block a cold Muse can execute. */
  install: string;
  /** The same install path as ONE line, for the gift page itself. */
  pageLine: string;
  /** The Space's lanes — what the recipient's Muse can run. */
  lanes: string[];
}

export const GIFT_SPACE_STACKS: Record<string, GiftSpaceStack> = {
  "realtor-muse-factory": {
    slug: "realtor-muse-factory",
    spaceName: "Realtor Muse Factory",
    install:
      "It is an operator gift, not a purchase and not a kit download: the operator grant is recorded on my record at handover (grant_space_access), and there is no kit git to fetch for it. After we connect, call list_my_spaces and confirm Realtor Muse Factory is on my record before anything else; if it is not there, stop and tell me plainly — never work around a missing grant. The Factory then runs through the Plunder & Riffle Spaces gateway (list, run, get).",
    pageLine:
      "access is the operator grant recorded at handover — after you connect, your Muse confirms it in your Spaces before anything else. Its lanes: listing research & marketing angles, Leads Activation, Call Back call packs, the Closing Experience, Homeowner Quotes, and Grow My Referrals.",
    lanes: [
      "Listing research & marketing angles — I paste one listing link (or the address and facts for a new listing) and you research it first: a research sheet, five marketing angles standing on real facts, social posts and open-house copy, all queued for my approval; a narrated Listing Video script written to the listing photos is a separate, separately-approved step",
      "Leads Activation — my old leads revived: a three-touch sequence in my voice matched to each lead's type, and for a seller lead their listing film made BEFORE any outreach, so the first message leads with finished work; a reply stops that lead's sequence on the spot",
      "Call Back — a call pack prepared for a contact I pick: call script, talking points, and email and text drafts; the Factory queues preparation only — it dials nothing and sends nothing itself",
      "The Closing Experience — one job carries a closing end to end: the personalized house portrait, the thank-you draft, the referral and review drafts, the homeowner invite, and the follow-up plan, each with a status and a next action",
      "Homeowner Quotes — my buyer gets a personal invite from me, then asks Muse for quotes on anything for their home; Muse finds up to 10 real local vendors, drafts the outreach, handles replies after approval, and brings the findings back side by side — it never hires or commits for them",
      "Grow My Referrals — partner prospects (agents, mortgage partners, local businesses) found from public business information, every candidate carrying its source, each drafted a personal invite of their own",
    ],
  },
};

/** The stack for an invite's included Space, when that Space is in
 *  the no-public-kit registry above. Null for a slug with a public
 *  kit (those ride SPACE_KITS), an unknown slug, or no selection. */
export function giftSpaceStack(slug: string | null | undefined): GiftSpaceStack | null {
  if (!slug?.trim()) return null;
  return GIFT_SPACE_STACKS[slug.trim()] ?? null;
}

/**
 * ─── THE PROMPT GATE (Dave, 2026-12-05) ───────────────────────────
 * The gift page's Muse doors (Get-the-app + Accept) stay LOCKED
 * until the doing-prompt step is done — the prompt copied, or the
 * recipient's explicit acknowledgement ("I've copied it / I already
 * have Muse — continue"). Before this gate, both doors routed
 * around the instructions entirely: a fresh recipient tapping either
 * one reached Muse with no prompt, no bridge step, and no route to
 * Mission Control (verified live 2026-12-05, incognito). The pure
 * predicate lives here so the page's client wrapper and the unit
 * tests share exactly one definition of "unlocked".
 */
export interface GiftPromptGateState {
  /** The recipient tapped the prompt's copy button and the copy landed. */
  promptCopied: boolean;
  /** The recipient explicitly acknowledged the prompt step instead. */
  acknowledged: boolean;
}

export function giftDoorsUnlocked(state: GiftPromptGateState): boolean {
  return Boolean(state?.promptCopied || state?.acknowledged);
}

/** What a locked door tap tells the recipient (the wrapper also
 *  scrolls them to the prompt row). */
export const GIFT_GATE_HINT = "First copy your prompt — it's the instructions your Muse needs.";

/** The copyable invite note an operator hands to a recipient manually
 *  (Dave, 2026-12-02: SHORT — the note is a pointer, the work happens on
 *  the /gift/<code> page; SPACE-FIRST — when the invite includes a
 *  Space, line 1 leads with the Space and its outcome, and the tokens
 *  ride along as included fuel for that Space, used sparingly, never
 *  the headline; CONFIRM-AT-CONNECT — the copy never claims the Space
 *  is ready or already in the recipient's Spaces: their Muse confirms
 *  access when they connect, because the entitlement is granted at
 *  handover via the engine's grant_space_access, never by this note).
 *  Structure: the gift line (outcome + token sentence), the start-here
 *  link, and the Muse code line. When the caller passes the operator's
 *  resolved Muse code, the code rides IN the note on its own line
 *  (tap-to-copy friendly); without it, the final line says the code
 *  comes with the invite. No key material, ever — the invite records
 *  the serving Starimg key by name + account label only, and the Muse
 *  code is the operator's own referral code from their engine record,
 *  resolved by the caller, never hardcoded here. */
export function giftInviteNote(
  invite: { code: string; tier: string; tokenCap: number; spaceSlug?: string | null; expiresAt?: Date | string | null },
  museCode?: string | null,
): string {
  const tokens = invite.tokenCap.toLocaleString("en-US");
  // Member invites carry NO tokens (Dave, 2026-12-03 00:06 ET): every
  // token sentence below is gated on a positive cap, so a 0-cap invite
  // never claims any Starimg tokens are included.
  const hasTokens = invite.tokenCap > 0;
  let line1: string;
  if (invite.spaceSlug) {
    const name = spaceDisplayName(invite.spaceSlug);
    const outcome = spaceOutcome(invite.spaceSlug);
    const tokenSentence = hasTokens
      ? ` ${tokens} Starimg tokens are included to run this Space — your Muse uses them only for this Space, sparingly, so they go a long way.`
      : "";
    line1 = outcome
      ? `Your free ${name} invite — get ${outcome}, with your own Muse. Your Muse will confirm your access when you connect.${tokenSentence}`
      : `Your free ${name} invite — your Muse will confirm your access when you connect.${tokenSentence}`;
  } else if (hasTokens) {
    line1 = `Plunder & Riffle gift invite — ${tokens} Starimg tokens for builds in your Muse — your Muse uses them sparingly.`;
  } else {
    line1 = `Plunder & Riffle gift invite — a free invite with your own Muse. Your Muse will confirm your access when you connect.`;
  }
  const lines = [line1, `Start here: ${giftInviteUrl(invite.code)}`];
  if (invite.expiresAt) {
    const when = invite.expiresAt instanceof Date ? invite.expiresAt : new Date(invite.expiresAt);
    if (Number.isFinite(when.getTime())) {
      lines.push(`This invite page expires ${when.toUTCString()} — 24 hours after it was created, so start soon.`);
    }
  }
  if (museCode) {
    lines.push(
      `My Muse code — enter it in the Muse app → Settings → Redeem token the same day you sign up; the window is only 48 hours:`,
      museCode,
    );
  } else {
    lines.push(
      `That page walks you in and registers your tokens as accepted. My Muse code comes with this invite — enter it the same day you sign up; Muse only takes codes in the first 48 hours.`,
    );
  }
  return lines.join("\n");
}

/**
 * The accept transition for the public /gift/<code> page (Dave,
 * 2026-12-02). Pure decision, applied by the accept route:
 *  - draft / ready → accepted, stamp acceptedAt (first accept only).
 *  - accepted → idempotent success; the FIRST acceptedAt stands.
 *  - handed_over → success without regressing the status (the handover
 *    already happened); stamp acceptedAt only if it was never stamped.
 *  - revoked / exhausted (or anything unknown) → refused.
 */
export type GiftAcceptPlan =
  | { ok: true; nextStatus: GiftInviteStatus | null; stampAcceptedAt: boolean }
  | { ok: false; error: string };

/** The Muse door — where an accepted gift guest is sent (Dave,
 *  2026-12-03 00:51 ET: Mission Control invites send users TO MUSE). */
export const MUSE_DOOR_URL = "https://muse.ai";

/**
 * Where an accepted recipient goes next (Dave, 2026-12-03 00:51 ET):
 * TO MUSE — the accept action opens the Muse door, because the
 * guest's next step happens in their own Muse with the doing prompt
 * the gift page itself hands them (lib/connect-prompt). The web
 * onboarding/quiz flow is never the accept target (Dave, 2026-12-02
 * 15:56 ET: the quiz belongs in the member's own Muse).
 *
 * Destination call (stated in the build report): when the inviter
 * explicitly set a destinationPath, that page remains the post-accept
 * landing (it is the inviter's chosen door, and the doing prompt the
 * guest pastes into Muse carries the destination as their
 * post-connect landing). With no destination, the Muse door wins.
 * An invalid stored destination can never become an open redirect —
 * it falls back to the Muse door.
 */
export function giftAcceptRedirect(code: string, destinationPath?: string | null): string {
  if (destinationPath) {
    const checked = validateDestinationPath(destinationPath);
    if (checked.ok && checked.value) {
      const sep = checked.value.includes("?") ? "&" : "?";
      return `${checked.value}${sep}gift=${encodeURIComponent(code)}`;
    }
  }
  return MUSE_DOOR_URL;
}

export function planGiftInviteAccept(
  status: string,
  acceptedAt: Date | null | undefined,
  expiresAt?: Date | string | null,
  now: Date = new Date(),
): GiftAcceptPlan {
  // Expired temp page (Dave, 2026-12-03): accept refuses with the same
  // honest dead-end as a revoked invite. Legacy null expiresAt never expires.
  if (isGiftInviteExpired(expiresAt, now)) {
    return { ok: false, error: "This invite isn't active — ask the person who sent it for a fresh one." };
  }
  switch (status) {
    case "draft":
    case "ready":
      return { ok: true, nextStatus: "accepted", stampAcceptedAt: true };
    case "accepted":
      return { ok: true, nextStatus: null, stampAcceptedAt: false };
    case "handed_over":
      return { ok: true, nextStatus: null, stampAcceptedAt: !acceptedAt };
    default:
      return { ok: false, error: "This invite isn't active — ask the person who sent it for a fresh one." };
  }
}

/** Statuses whose invite may be shown on the public gift page. Anything
 *  else (revoked, exhausted, unknown) gets the honest dead-end — and so
 *  does an EXPIRED invite (Dave, 2026-12-03: the temp page lives 24h).
 *  The expiresAt/now parameters are optional so legacy callers keep
 *  working; a null expiresAt is a legacy row and never expires. */
export function isGiftInviteShowable(
  status: string,
  expiresAt?: Date | string | null,
  now: Date = new Date(),
): boolean {
  if (isGiftInviteExpired(expiresAt, now)) return false;
  return status === "draft" || status === "ready" || status === "accepted" || status === "handed_over";
}

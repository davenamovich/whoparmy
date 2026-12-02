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

export const GIFT_TIERS = {
  "1m": 1_000_000,
  "10m": 10_000_000,
} as const;
export type GiftTier = keyof typeof GIFT_TIERS;

export const GIFT_INVITE_STATUSES = ["draft", "ready", "accepted", "handed_over", "exhausted", "revoked"] as const;
export type GiftInviteStatus = (typeof GIFT_INVITE_STATUSES)[number];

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
    },
  };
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
    createdById: row.createdById,
    createdAt: row.createdAt.toISOString(),
    updatedAt: row.updatedAt.toISOString(),
  };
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
  invite: { code: string; tier: string; tokenCap: number; spaceSlug?: string | null },
  museCode?: string | null,
): string {
  const tokens = invite.tokenCap.toLocaleString("en-US");
  let line1: string;
  if (invite.spaceSlug) {
    const name = spaceDisplayName(invite.spaceSlug);
    const outcome = spaceOutcome(invite.spaceSlug);
    const tokenSentence = `${tokens} Starimg tokens are included to run this Space — your Muse uses them only for this Space, sparingly, so they go a long way.`;
    line1 = outcome
      ? `Your free ${name} invite — get ${outcome}, with your own Muse. Your Muse will confirm your access when you connect. ${tokenSentence}`
      : `Your free ${name} invite — your Muse will confirm your access when you connect. ${tokenSentence}`;
  } else {
    line1 = `Plunder & Riffle gift invite — ${tokens} Starimg tokens for builds in your Muse — your Muse uses them sparingly.`;
  }
  const lines = [line1, `Start here: ${giftInviteUrl(invite.code)}`];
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

/**
 * Where an accepted recipient goes next (Dave, 2026-12-02 15:56 ET):
 * /build — the connect door. /build forwards its full query string to
 * /bridge-code (pairing code + paste-into-Muse message), and the gift
 * code rides along so the recipient's Muse carries the gift into
 * onboarding. Recipients are NEVER sent into the /build-quiz web flow:
 * the quiz belongs in the member's own Muse, which asks the questions
 * in chat and runs the research through its MCP tools.
 */
export function giftAcceptRedirect(code: string): string {
  return `/build?gift=${encodeURIComponent(code)}`;
}

export function planGiftInviteAccept(status: string, acceptedAt: Date | null | undefined): GiftAcceptPlan {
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
 *  else (revoked, exhausted, unknown) gets the honest dead-end. */
export function isGiftInviteShowable(status: string): boolean {
  return status === "draft" || status === "ready" || status === "accepted" || status === "handed_over";
}

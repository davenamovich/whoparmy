/**
 * ─── CLOSING FRAME CREATIONS — pure rules ──────────────────────────
 *
 * A visitor on the public /closinggift page pastes a listing and a
 * painting is rendered for them for free through the Closing Frame
 * Space's pull + paint chain, then saved as theirs (Dave,
 * 2026-12-03). This module is the pure half — no db, no
 * "server-only" — so the rules are unit-testable
 * (closing-frame-creation.test.ts) and the client form can mirror
 * them. The server half (closing-frame-creation-server.ts) writes
 * the rows and works the drain's claim/complete doors.
 *
 * Rules:
 *  - listing: ONE pasted value, a listing link OR a street address
 *    (the page's #painted entry is a single field). URL-looking
 *    input gets the closing-gift treatment (missing scheme gets
 *    https:// prepended, must parse as http(s) with a dotted host);
 *    anything else is taken as an address, 6..300 chars. The Space's
 *    pull job accepts either — it searches Zillow for an address.
 *  - style: one of the site's four style ids. The drain maps it to
 *    the Space's paint style via SPACE_STYLE_BY_SITE_STYLE — the
 *    site's ids never leak into the Space and vice versa.
 *  - email: OPTIONAL (a render works without one). When present it
 *    must look like an email, capped at 254 chars, stored
 *    lowercased — it is the anonymous save identity: a later
 *    sign-in whose verified Whop email matches claims the creation.
 *  - status/stage: the page never sees raw drain bookkeeping. The
 *    public view maps a row to a stage — "pulling" (finding the
 *    listing photo), "painting" (the paint job is queued/running),
 *    "done", or "failed" — from which job ids are set, so the copy
 *    can be honest about a chain that typically takes ~half an hour
 *    for the paint itself (the Space's own measured median).
 */

import { CLOSING_GIFT_STYLES, type ClosingGiftStyle } from "./closing-gift.ts";

export const CREATION_STYLES = CLOSING_GIFT_STYLES;
export type CreationStyle = ClosingGiftStyle;

/** Site style id → the Closing Frame Space's queuePaintJob style. */
export const SPACE_STYLE_BY_SITE_STYLE: Record<CreationStyle, string> = {
  loose: "soft-watercolor", // Loose watercolor — soft washes, airy edges
  ink: "ink-wash", // Ink & wash — the realtor's pick, the locked default recipe
  fine: "fine-art-watercolor", // Fine-art watercolor
  oil: "oil-painting", // Oil painting
};

/** Failure completions a row tolerates before it is exhausted. */
export const MAX_CREATION_ATTEMPTS = 5;

/** Failed delivery-email attempts a done row tolerates before the drain stops trying. */
export const MAX_EMAIL_ATTEMPTS = 5;

/**
 * A claimed delivery email becomes claimable again once its claim
 * lease is this old. The lease is long because the send goes
 * through a mail worker — the claiming run may end before the
 * send's outcome is known, and the next claim must read the mail
 * back before it even thinks about sending again (see
 * emailSendOutcomeUnknown).
 */
export const EMAIL_CLAIM_LEASE_MS = 10 * 60 * 1000;

/** A claimed row becomes claimable again once its lease is this old. */
export const CLAIM_LEASE_MS = 4 * 60 * 1000;

/** The drain's complete door refuses painting payloads above this. */
export const MAX_PAINTING_BYTES = 8 * 1024 * 1024;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ClosingFrameRenderInput {
  listing?: unknown;
  style?: unknown;
  email?: unknown;
}

export interface NormalizedRenderInput {
  listingUrl: string | null;
  address: string | null;
  style: CreationStyle;
  email: string | null;
}

export type RenderValidation = { ok: true; value: NormalizedRenderInput } | { ok: false; error: string };

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateRenderInput(body: ClosingFrameRenderInput): RenderValidation {
  // ── The home: one pasted value, link or address ─────────────────
  const raw = trimmed(body?.listing);
  if (!raw) {
    return { ok: false, error: "Paste the home's Zillow link — or type its street address — to get started." };
  }

  let listingUrl: string | null = null;
  let address: string | null = null;
  const looksLikeUrl = /^(https?:\/\/|www\.)/i.test(raw) || raw.includes("://");
  if (looksLikeUrl) {
    if (raw.length > 2048) return { ok: false, error: "That listing link is too long — check it and try again." };
    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(raw) ? raw : `https://${raw}`;
    let parsed: URL;
    try {
      parsed = new URL(withScheme);
    } catch {
      return { ok: false, error: "That listing link does not look right — check it and try again." };
    }
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { ok: false, error: "Listing link must start with http:// or https://." };
    }
    if (!parsed.hostname.includes(".")) {
      return { ok: false, error: "That listing link does not look right — check it and try again." };
    }
    listingUrl = parsed.toString();
  } else {
    if (raw.length < 6) {
      return { ok: false, error: "That address looks a little short — add the street, city, and state if you can." };
    }
    if (raw.length > 300) return { ok: false, error: "Address is too long (300 characters max)." };
    address = raw;
  }

  // ── Style ────────────────────────────────────────────────────────
  const style = typeof body?.style === "string" ? body.style : "";
  if (!(CREATION_STYLES as readonly string[]).includes(style)) {
    return { ok: false, error: "Pick a painting style." };
  }

  // ── Email: optional, but real when given ────────────────────────
  let email: string | null = null;
  const emailRaw = trimmed(body?.email);
  if (emailRaw) {
    if (emailRaw.length > 254 || !EMAIL_PATTERN.test(emailRaw)) {
      return { ok: false, error: "That email does not look right — check it, or leave it blank." };
    }
    email = emailRaw.toLowerCase();
  }

  return { ok: true, value: { listingUrl, address, style: style as CreationStyle, email } };
}

export type CreationStage = "pulling" | "painting" | "done" | "failed";

export interface CreationRowShape {
  id: string;
  createdAt: Date;
  listingUrl: string | null;
  address: string | null;
  style: string;
  status: string;
  pullJobId: string | null;
  paintJobId: string | null;
  paintingSize: number | null;
  error: string | null;
}

export interface PublicCreation {
  id: string;
  stage: CreationStage;
  status: string;
  address: string | null;
  listingUrl: string | null;
  style: string;
  createdAt: string;
  hasPainting: boolean;
}

/**
 * The page-facing view of a creation row. Never carries the email,
 * the access token, the painting bytes, or drain bookkeeping beyond
 * the plain-language stage. "failed" covers both failed and
 * exhausted rows — the stored error says what happened.
 */
export function publicCreationView(row: CreationRowShape): PublicCreation {
  let stage: CreationStage;
  if (row.status === "done") stage = "done";
  else if (row.status === "failed" || row.status === "exhausted") stage = "failed";
  else if (row.paintJobId) stage = "painting";
  else stage = "pulling";
  return {
    id: row.id,
    stage,
    status: row.status,
    address: row.address,
    listingUrl: row.listingUrl,
    style: row.style,
    createdAt: row.createdAt.toISOString(),
    hasPainting: row.paintingSize != null,
  };
}

/**
 * ─── SAVE TO ACCOUNT — the durable save is sign-in only ────────
 *
 * Dave, 2026-12-04 (see-first flow): an anonymous visitor can
 * render a painting and view/download it in-session with the
 * per-creation access token, but SAVING it for later — keeping it
 * for when the waiting list opens — requires signing in. Saving
 * stamps the signed-in user's id onto the row (the claim), so the
 * creation is theirs on any browser from then on.
 *
 * Who may claim a row for a signed-in user:
 *  - the row is already theirs (userId match) — a no-op re-save;
 *  - they present the row's access token (the browser that
 *    rendered it, now signed in); or
 *  - their verified Whop email matches the email saved on the row
 *    (the existing claim-at-sign-in path).
 * A row already owned by a DIFFERENT user is never claimable —
 * a token does not transfer another member's painting.
 */
export interface SaveClaimRowShape {
  userId: string | null;
  email: string | null;
  accessToken: string;
}

export interface SaveClaimAccess {
  userId: string;
  userEmail?: string | null;
  token?: string | null;
}

export type SaveClaimDecision =
  | { ok: true; alreadySaved: boolean }
  | { ok: false };

export function saveClaimDecision(
  row: SaveClaimRowShape,
  access: SaveClaimAccess,
): SaveClaimDecision {
  if (!access.userId) return { ok: false };
  if (row.userId) {
    // Owned already: only its owner may (re-)save it.
    return row.userId === access.userId ? { ok: true, alreadySaved: true } : { ok: false };
  }
  if (access.token && access.token === row.accessToken) {
    return { ok: true, alreadySaved: false };
  }
  if (
    access.userEmail &&
    row.email &&
    access.userEmail.toLowerCase() === row.email.toLowerCase()
  ) {
    return { ok: true, alreadySaved: false };
  }
  return { ok: false };
}

/**
 * The save route's handler, with its dependencies injected so the
 * session gate and claim flow are unit-testable without a db or a
 * Whop session. The route wires the real getWhopUser + db claim.
 *
 * Contract: no session → 401 (the page answers by prompting
 * sign-in; nothing is saved). A signed-in caller who cannot prove
 * the creation is theirs → 404 (the route does not confirm a
 * creation exists). Success → 200 with the public view.
 */
export interface SaveCreationDeps {
  getUser: () => Promise<{ id: string; email: string }>;
  claim: (
    id: string,
    access: SaveClaimAccess,
  ) => Promise<CreationRowShape | null>;
  authErrorStatus: (err: unknown) => number;
}

export function createSaveCreationHandler(deps: SaveCreationDeps) {
  return async function POST(
    req: Request,
    id: string,
  ): Promise<{ status: number; body: unknown }> {
    let user: { id: string; email: string };
    try {
      user = await deps.getUser();
    } catch (err) {
      return {
        status: deps.authErrorStatus(err),
        body: { error: "Sign in to save this painting." },
      };
    }

    let token: string | null = null;
    try {
      const url = new URL(req.url);
      token = url.searchParams.get("token") ?? req.headers.get("x-creation-token");
    } catch {
      token = req.headers.get("x-creation-token");
    }
    if (!token) {
      try {
        const parsed = (await req.json()) as { token?: unknown };
        if (typeof parsed?.token === "string") token = parsed.token;
      } catch {
        /* no body — the verified-email leg may still claim it */
      }
    }

    const row = await deps.claim(id, { userId: user.id, userEmail: user.email, token });
    if (!row) {
      return { status: 404, body: { error: "Creation not found" } };
    }
    return { status: 200, body: { saved: true, creation: publicCreationView(row) } };
  };
}

export interface EmailDeliveryRowShape {
  status: string;
  email: string | null;
  renderEmailedAt: Date | null;
  renderEmailClaimedAt: Date | null;
  renderEmailAttempts: number;
}

/**
 * Whether the render drain may claim this row's delivery email
 * right now. The rules that make the delivery send-once, ever:
 * the row must be done, it must carry the visitor's own submitted
 * email, it must never have been emailed (renderEmailedAt is the
 * one-way marker), its failed attempts must be under the cap, and
 * no live claim lease may be held by another drain run.
 */
export function emailDeliveryClaimable(row: EmailDeliveryRowShape, now: Date): boolean {
  if (row.status !== "done") return false;
  if (!row.email) return false;
  if (row.renderEmailedAt) return false;
  if (row.renderEmailAttempts >= MAX_EMAIL_ATTEMPTS) return false;
  if (
    row.renderEmailClaimedAt &&
    now.getTime() - row.renderEmailClaimedAt.getTime() < EMAIL_CLAIM_LEASE_MS
  ) {
    return false;
  }
  return true;
}

/**
 * True when this row was claimed for delivery before but that claim
 * never completed — the send may or may not have happened. The
 * drain must read the mail back (Muse Mail sent state) and only
 * complete { sent } from what it finds; it must never re-send on
 * suspicion. A row whose last attempt completed with an error has
 * its claim stamp cleared, so it reads false here and may be sent
 * fresh.
 */
export function emailSendOutcomeUnknown(row: EmailDeliveryRowShape, now: Date): boolean {
  return emailDeliveryClaimable(row, now) && row.renderEmailClaimedAt != null;
}

/**
 * The download link the delivery email carries: the creation's own
 * download route with its per-creation access token, so it works
 * signed-out for exactly the person the painting belongs to.
 */
export function creationDownloadUrl(id: string, accessToken: string): string {
  return `https://www.plunderandriffle.com/api/closing-frame/creations/${id}/download?token=${accessToken}`;
}

/** Sniff an image mime from its leading bytes; null when unknown. */
export function sniffImageMime(bytes: Uint8Array): string | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47 &&
    bytes[4] === 0x0d && bytes[5] === 0x0a && bytes[6] === 0x1a && bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46 &&
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  ) {
    return "image/webp";
  }
  return null;
}

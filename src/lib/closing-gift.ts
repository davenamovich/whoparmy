/**
 * ─── CLOSING GIFT — pure validation ──────────────────────────────────
 *
 * The public /closinggift retail page posts an order here before the
 * buyer is sent to Whop checkout. This module is the pure half — no
 * db, no "server-only" — so the rules are unit-testable
 * (closing-gift.test.ts) and the client form can mirror them. The
 * server half (closing-gift-server.ts) writes the row.
 *
 * Rules:
 *  - listingUrl / address: at least one is required. The Closing
 *    Frame paint chain only needs the listing's hero photo + the
 *    address, so either one identifies the home. When listingUrl is
 *    present, a missing scheme gets https:// prepended, then it must
 *    parse as an http(s) URL (same handling as lib/intake.ts).
 *  - style: one of CLOSING_GIFT_STYLES.
 *  - planId: must be the Whop plan that matches the style tier
 *    (CLOSING_GIFT_PLAN_BY_STYLE). A mismatched planId is rejected —
 *    the client's word is never trusted for which plan it will pay on.
 *  - familyName: 1..120 chars (trimmed)
 *  - agentName: 1..80 chars (trimmed)
 *  - brokerage: 1..120 chars (trimmed)
 *  - email: must look like an email address, capped at 254 chars.
 *  - note: optional, trimmed, capped at 1000 chars.
 *  - refCode: optional; when present it must match REF_CODE_PATTERN
 *    (shared with intake) and is stored uppercased. An invalid code
 *    is rejected, never silently dropped.
 */

import { REF_CODE_PATTERN } from "./intake.ts";

export const CLOSING_GIFT_STYLES = ["loose", "ink", "fine", "oil"] as const;
export type ClosingGiftStyle = (typeof CLOSING_GIFT_STYLES)[number];

/** Whop plan per style tier — the only planId accepted for each style. */
export const CLOSING_GIFT_PLAN_BY_STYLE: Record<ClosingGiftStyle, string> = {
  loose: "plan_kKPxAsw7DO5lH", // $49 — unframed 8x11
  ink: "plan_fm05fvZMywVJI", // $89 — matted framed 11x14
  fine: "plan_fm05fvZMywVJI", // $89 — matted framed 11x14
  oil: "plan_BrAF4oZxCFgnP", // $119 — framed 12x16
};

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ClosingGiftInput {
  listingUrl?: unknown;
  address?: unknown;
  style?: unknown;
  planId?: unknown;
  familyName?: unknown;
  agentName?: unknown;
  brokerage?: unknown;
  email?: unknown;
  note?: unknown;
  refCode?: unknown;
}

export interface NormalizedClosingGift {
  listingUrl: string | null;
  address: string | null;
  style: ClosingGiftStyle;
  planId: string;
  familyName: string;
  agentName: string;
  brokerage: string;
  email: string;
  note: string | null;
  refCode: string | null;
}

export type ClosingGiftValidation = { ok: true; value: NormalizedClosingGift } | { ok: false; error: string };

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateClosingGiftInput(body: ClosingGiftInput): ClosingGiftValidation {
  // ── The home: listing link OR street address, at least one ──────
  const rawListing = trimmed(body?.listingUrl);
  const addressRaw = trimmed(body?.address);
  if (!rawListing && !addressRaw) {
    return { ok: false, error: "Add the listing link or the home's address — we need one of them to paint from." };
  }

  let listingUrl: string | null = null;
  if (rawListing) {
    if (rawListing.length > 2048) return { ok: false, error: "That listing link is too long — check it and try again." };
    const withScheme = /^[a-zA-Z][a-zA-Z0-9+.-]*:/.test(rawListing) ? rawListing : `https://${rawListing}`;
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
  }

  let address: string | null = null;
  if (addressRaw) {
    if (addressRaw.length > 300) return { ok: false, error: "Address is too long (300 characters max)." };
    address = addressRaw;
  }

  // ── Style + the plan that belongs to it ─────────────────────────
  const style = typeof body?.style === "string" ? body.style : "";
  if (!(CLOSING_GIFT_STYLES as readonly string[]).includes(style)) {
    return { ok: false, error: "Pick a painting style." };
  }
  const expectedPlan = CLOSING_GIFT_PLAN_BY_STYLE[style as ClosingGiftStyle];
  const planId = trimmed(body?.planId);
  if (!planId) return { ok: false, error: "Pick a size to continue." };
  if (planId !== expectedPlan) {
    return { ok: false, error: "That size does not match the style you picked — pick again and try once more." };
  }

  // ── Who it's for, who it's from ─────────────────────────────────
  const familyName = trimmed(body?.familyName);
  if (!familyName) return { ok: false, error: "Add the family name for the lettering." };
  if (familyName.length > 120) return { ok: false, error: "Family name is too long (120 characters max)." };

  const agentName = trimmed(body?.agentName);
  if (!agentName) return { ok: false, error: "Add your name." };
  if (agentName.length > 80) return { ok: false, error: "Your name is too long (80 characters max)." };

  const brokerage = trimmed(body?.brokerage);
  if (!brokerage) return { ok: false, error: "Add your brokerage." };
  if (brokerage.length > 120) return { ok: false, error: "Brokerage is too long (120 characters max)." };

  const email = trimmed(body?.email);
  if (!email) return { ok: false, error: "Add your email so we can reach you about the order." };
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "That email does not look right — check it and try again." };
  }

  const noteRaw = trimmed(body?.note);
  if (noteRaw.length > 1000) return { ok: false, error: "Note is too long (1000 characters max)." };
  const note = noteRaw ? noteRaw : null;

  let refCode: string | null = null;
  const rawRef = trimmed(body?.refCode);
  if (rawRef) {
    const upper = rawRef.toUpperCase();
    if (!REF_CODE_PATTERN.test(upper)) return { ok: false, error: "That referral code does not look right." };
    refCode = upper;
  }

  return {
    ok: true,
    value: {
      listingUrl,
      address,
      style: style as ClosingGiftStyle,
      planId,
      familyName,
      agentName,
      brokerage,
      email,
      note,
      refCode,
    },
  };
}

/**
 * ─── VENDOR QUOTE — pure validation ─────────────────────────────────
 *
 * The public /vendorquotesaver retail page posts a homeowner's quote
 * request here. This module is the pure half — no db, no
 * "server-only" — so the rules are unit-testable
 * (vendor-quote.test.ts) and the client form can mirror them. The
 * server half (vendor-quote-server.ts) writes the row.
 *
 * The row is the handoff: it lands in the whoparmy DB with status
 * "received", and the drain executor hands it to the Homeowner
 * Quotes Space (lib/vendor-quote-handoff.ts; its createRequest
 * action takes the need in the homeowner's own words + the
 * city/area). Nothing here fires outreach — the Space drafts, the
 * homeowner approves, per the standing rule.
 *
 * Rules:
 *  - homeownerName: 1..120 chars (trimmed)
 *  - email: must look like an email address, capped at 254 chars.
 *  - phone: optional, trimmed, capped at 40 chars.
 *  - address: optional street address, capped at 300 chars.
 *  - city: required, 2..120 chars — the Space's search stays local
 *    to the city/area, so a request without one cannot be worked.
 *  - category: one of VENDOR_QUOTE_CATEGORIES.
 *  - description: 10..1000 chars — the project in the homeowner's
 *    own words.
 *  - giftRef: optional (the realtor's name / gift reference),
 *    capped at 120 chars.
 *  - refCode: optional; when present it must match REF_CODE_PATTERN
 *    (shared with intake) and is stored uppercased. An invalid code
 *    is rejected, never silently dropped.
 */

import { REF_CODE_PATTERN } from "./intake.ts";

export const VENDOR_QUOTE_CATEGORIES = [
  "Roofing",
  "HVAC",
  "Plumbing",
  "Electrical",
  "Painting",
  "Remodeling",
  "Landscaping",
  "House cleaning",
  "Handyman",
  "Other",
] as const;
export type VendorQuoteCategory = (typeof VENDOR_QUOTE_CATEGORIES)[number];

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface VendorQuoteInput {
  homeownerName?: unknown;
  email?: unknown;
  phone?: unknown;
  address?: unknown;
  city?: unknown;
  category?: unknown;
  description?: unknown;
  giftRef?: unknown;
  refCode?: unknown;
}

export interface NormalizedVendorQuote {
  homeownerName: string;
  email: string;
  phone: string | null;
  address: string | null;
  city: string;
  category: VendorQuoteCategory;
  description: string;
  giftRef: string | null;
  refCode: string | null;
}

export type VendorQuoteValidation = { ok: true; value: NormalizedVendorQuote } | { ok: false; error: string };

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateVendorQuoteInput(body: VendorQuoteInput): VendorQuoteValidation {
  const homeownerName = trimmed(body?.homeownerName);
  if (!homeownerName) return { ok: false, error: "Add your name so the pros know who they're quoting." };
  if (homeownerName.length > 120) return { ok: false, error: "Name is too long (120 characters max)." };

  const email = trimmed(body?.email);
  if (!email) return { ok: false, error: "Add your email so we can reach you about your quotes." };
  if (email.length > 254 || !EMAIL_PATTERN.test(email)) {
    return { ok: false, error: "That email does not look right — check it and try again." };
  }

  const phoneRaw = trimmed(body?.phone);
  if (phoneRaw.length > 40) return { ok: false, error: "Phone is too long (40 characters max)." };
  const phone = phoneRaw ? phoneRaw : null;

  const addressRaw = trimmed(body?.address);
  if (addressRaw.length > 300) return { ok: false, error: "Address is too long (300 characters max)." };
  const address = addressRaw ? addressRaw : null;

  const city = trimmed(body?.city);
  if (city.length < 2) return { ok: false, error: "Add your city or area — the search for pros stays local to it." };
  if (city.length > 120) return { ok: false, error: "City is too long (120 characters max)." };

  const category = typeof body?.category === "string" ? body.category : "";
  if (!(VENDOR_QUOTE_CATEGORIES as readonly string[]).includes(category)) {
    return { ok: false, error: "Pick the kind of project this is." };
  }

  const description = trimmed(body?.description);
  if (description.length < 10) {
    return { ok: false, error: "Describe the project in a few words — what needs doing, and anything the pros should know." };
  }
  if (description.length > 1000) return { ok: false, error: "Description is too long (1000 characters max)." };

  const giftRefRaw = trimmed(body?.giftRef);
  if (giftRefRaw.length > 120) return { ok: false, error: "Gift reference is too long (120 characters max)." };
  const giftRef = giftRefRaw ? giftRefRaw : null;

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
      homeownerName,
      email,
      phone,
      address,
      city,
      category: category as VendorQuoteCategory,
      description,
      giftRef,
      refCode,
    },
  };
}

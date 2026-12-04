/**
 * ─── VENDOR QUOTE — intake → Space handoff (pure half) ─────────────
 *
 * Dave's pick A (2026-12-03): the retail-page intake rows are drained
 * into the Homeowner Quotes Space by a standard queue + drain
 * executor — the one scheduled lane Dave lifted his no-schedules rule
 * for, scoped to this handoff only (the Space's own flows and the
 * Pat's Factory realtor lane stay schedule-free).
 *
 * This module is the pure half — no db, no "server-only" — so the
 * mapping is unit-testable (vendor-quote-handoff.test.ts). The server
 * half (vendor-quote-handoff-server.ts) claims and completes rows;
 * the routes under /api/vendor-quote/handoff are secret-gated.
 *
 * Mapping (intake row → the Space's createRequest, whose schema is
 * { need: string 3–300, location?: string ≤120 }):
 *  - location = the row's city.
 *  - need = "<Category>: <description>", truncated to 300 chars. The
 *    full description stays on the whoparmy row — truncation here
 *    loses nothing.
 *  - Homeowner name/email/phone/address and giftRef/refCode have NO
 *    fields in the Space's request schema — they stay on the whoparmy
 *    row as the contact record. The row's spaceRequestId is the audit
 *    link between the two.
 *
 * Attempts: a row may be claimed at most MAX_HANDOFF_ATTEMPTS times.
 * A row that exhausts its attempts keeps its last handoffError and
 * stays visible as a received row — never silently dropped, never
 * marked handed off.
 */

export const MAX_HANDOFF_ATTEMPTS = 5;

export const NEED_MAX_LENGTH = 300;
export const LOCATION_MAX_LENGTH = 120;

export interface HandoffRowShape {
  city: string;
  category: string;
  description: string;
}

export interface CreateRequestInput {
  need: string;
  location: string;
}

export function buildCreateRequestInput(row: HandoffRowShape): CreateRequestInput {
  const location = row.city.slice(0, LOCATION_MAX_LENGTH);
  const need = `${row.category}: ${row.description}`.slice(0, NEED_MAX_LENGTH).trimEnd();
  return { need, location };
}

/** A row is claimable while it has attempts left. */
export function handoffAttemptsExhausted(attempts: number): boolean {
  return attempts >= MAX_HANDOFF_ATTEMPTS;
}

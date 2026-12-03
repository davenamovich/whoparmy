/**
 * ─── CLOSING FRAME WAITLIST — pure validation ──────────────────────
 *
 * The public /closinggift page carries a waiting list for realtors
 * who want Closing Frame working for them (Dave, 2026-12-03). This
 * module is the pure half — no db, no "server-only" — so the rules
 * are unit-testable (closing-frame-waitlist.test.ts) and the client
 * form can mirror them. The server half
 * (closing-frame-waitlist-server.ts) writes the row.
 *
 * Collection is minimal on purpose (the S4 landing-page standard):
 * name + email, brokerage optional. No phone, no address — Muse
 * collects the rest later, inside the flow.
 *
 * Rules:
 *  - name: 1..120 chars (trimmed).
 *  - email: must look like an email address, capped at 254 chars.
 *    Stored lowercased — the email is the dedupe key (a repeat join
 *    returns the existing row, never a duplicate).
 *  - brokerage: optional, trimmed, capped at 120 chars.
 */

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export interface ClosingFrameWaitlistInput {
  name?: unknown;
  email?: unknown;
  brokerage?: unknown;
  /** The member whose link they arrived on — a Whop username or a ref code. */
  refCode?: unknown;
}

export interface NormalizedClosingFrameWaitlist {
  name: string;
  email: string;
  brokerage: string | null;
  refCode: string | null;
}

export type ClosingFrameWaitlistValidation =
  | { ok: true; value: NormalizedClosingFrameWaitlist }
  | { ok: false; error: string };

function trimmed(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

export function validateClosingFrameWaitlistInput(
  body: ClosingFrameWaitlistInput,
): ClosingFrameWaitlistValidation {
  const name = trimmed(body?.name);
  if (!name) return { ok: false, error: "Add your name so we know who's joining the list." };
  if (name.length > 120) return { ok: false, error: "Name is too long (120 characters max)." };

  const emailRaw = trimmed(body?.email);
  if (!emailRaw) {
    return { ok: false, error: "Add your email — it's how we reach you when your spot opens." };
  }
  if (emailRaw.length > 254 || !EMAIL_PATTERN.test(emailRaw)) {
    return { ok: false, error: "That email does not look right — check it and try again." };
  }
  const email = emailRaw.toLowerCase();

  const brokerageRaw = trimmed(body?.brokerage);
  if (brokerageRaw.length > 120) {
    return { ok: false, error: "Brokerage is too long (120 characters max)." };
  }
  const brokerage = brokerageRaw ? brokerageRaw : null;

  // Attribution, not identity: a Whop username or our ref code. Never a reason
  // to reject a lead, so anything unrecognisable is dropped rather than refused.
  const refRaw = trimmed(body?.refCode).replace(/^@/, "");
  const refCode = /^[A-Za-z0-9._-]{1,80}$/.test(refRaw) ? refRaw : null;

  return { ok: true, value: { name, email, brokerage, refCode } };
}

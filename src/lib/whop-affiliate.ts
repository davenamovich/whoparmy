import { API_VERSION_DATE, getWhopConfig } from "./whop";

/**
 * Every member is an affiliate of our company — Dave, 2026-12-02.
 *
 * Whop has no "make every new user an affiliate" setting, so the app creates the
 * record itself: POST /api/v1/affiliates with { account_id, user_identifier }.
 *
 * Two properties make this safe to run on every sign-in:
 *   - it is idempotent — Whop returns the existing affiliate for the account/user
 *     pair instead of creating a duplicate, and reactivates an archived one;
 *   - it never throws — a Whop outage or a missing scope must never block a sign-in.
 *
 * Required on the API key: affiliate:create (and affiliate:basic:read to read the
 * link back, affiliate:update to change commission).
 */
export interface AffiliateResult {
  ok: boolean;
  affiliateId?: string;
  status?: string;
  error?: string;
  /** Nothing was attempted: no identifier, or the server key/company is not configured. */
  skipped?: boolean;
}

export async function ensureWhopAffiliate(input: {
  userId?: string | null;
  username?: string | null;
  email?: string | null;
}): Promise<AffiliateResult> {
  // Whop accepts a user id, username, email or Discord id. Prefer the stable id.
  const identifier = input.userId?.trim() || input.username?.trim() || input.email?.trim();
  if (!identifier) return { ok: false, skipped: true, error: "no user identifier" };

  const cfg = getWhopConfig();
  if (!cfg.apiKey || !cfg.companyId) {
    return { ok: false, skipped: true, error: "WHOP_API_KEY or WHOP_COMPANY_ID is not configured" };
  }

  try {
    const res = await fetch(`${cfg.apiBase}/api/v1/affiliates`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${cfg.apiKey}`,
        "Content-Type": "application/json",
        "Api-Version-Date": API_VERSION_DATE,
      },
      body: JSON.stringify({ account_id: cfg.companyId, user_identifier: identifier }),
    });
    const body = (await res.json().catch(() => null)) as
      | { id?: string; status?: string; error?: { message?: string } }
      | null;
    if (!res.ok) {
      return { ok: false, error: body?.error?.message ?? `HTTP ${res.status}` };
    }
    return { ok: true, affiliateId: body?.id, status: body?.status };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : "network error" };
  }
}

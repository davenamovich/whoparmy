"use client";

import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import styles from "./gift-warm.module.css";

/**
 * The ONE primary action on the gift page: POST the accept (which
 * registers the invite as accepted server-side), then navigate to the
 * redirect target the API returns — the Muse door (Dave, 2026-12-03:
 * invites send users TO MUSE), or the inviter's chosen destination
 * page when the invite carries one. The guest pastes the doing prompt
 * (copyable on the page above this button) into their Muse there.
 * Never the /build-quiz web flow — the quiz belongs in the member's
 * own Muse. An already-accepted invite shows the same Muse door
 * (the accept POST is idempotent, so re-clicking never harms the
 * record).
 *
 * Re-skinned 2026-12-03 (15:22 ET) as the app-store row button in the
 * trifecta warm design. Behaviour unchanged.
 *
 * PROMPT GATE (Dave, 2026-12-05): while `locked` (the doing prompt
 * neither copied nor acknowledged — giftDoorsUnlocked in
 * lib/gift-invite-core), a click does NOT POST the accept and does
 * NOT navigate; it hands back to onLockedTap, which scrolls the
 * guest to the prompt row and shows the gate hint. The old header
 * assumption above ("the guest pastes the doing prompt copyable on
 * the page") is now enforced by the flow instead of assumed.
 */
export function AcceptButton({
  code,
  alreadyAccepted,
  locked,
  onLockedTap,
}: {
  code: string;
  alreadyAccepted: boolean;
  locked?: boolean;
  onLockedTap?: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
    if (locked) {
      onLockedTap?.();
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/gift/${encodeURIComponent(code)}/accept`, { method: "POST" });
      const data = (await res.json().catch(() => null)) as { redirect?: string; error?: string } | null;
      if (!res.ok || !data?.redirect) {
        throw new Error(data?.error ?? "This invite isn't active — ask the person who sent it for a fresh one.");
      }
      window.location.assign(data.redirect);
    } catch (e) {
      setError(e instanceof Error ? e.message : "Something went wrong — try again.");
      setBusy(false);
    }
  }

  return (
    <>
      <button type="button" onClick={accept} disabled={busy} aria-disabled={locked || undefined} className={styles.btnPrimary}>
        {busy ? <Loader2 size={17} className="animate-spin" aria-hidden="true" /> : null}
        {alreadyAccepted ? "Open Muse & continue" : "Accept & open Muse"}
        <ArrowRight size={17} aria-hidden="true" />
      </button>
      {error && <p className={styles.errorText}>{error}</p>}
    </>
  );
}

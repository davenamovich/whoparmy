"use client";

import { useState } from "react";
import { ArrowRight, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";

/**
 * The ONE primary action on the gift page: POST the accept (which
 * registers the tokens as accepted server-side), then navigate to the
 * redirect target the API returns — /build?gift=<code>, which forwards
 * to /bridge-code, where the gift code is stashed and rides into the
 * paste-into-Muse message (never the /build-quiz web flow — the quiz
 * belongs in the member's own Muse). An already-accepted invite
 * shows "Continue onboarding" and just navigates (the accept POST is
 * idempotent, so re-clicking never harms the record).
 */
export function AcceptButton({ code, alreadyAccepted }: { code: string; alreadyAccepted: boolean }) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function accept() {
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
    <div className="space-y-2">
      <Button size="lg" onClick={accept} disabled={busy} className="w-full sm:w-auto">
        {busy ? <Loader2 className="h-4 w-4 mr-1.5 animate-spin" /> : null}
        {alreadyAccepted ? "Continue onboarding" : "Accept & start onboarding"}
        <ArrowRight className="h-4 w-4 ml-1.5" />
      </Button>
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}

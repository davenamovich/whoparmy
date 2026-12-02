import { db } from "@/lib/db";
import {
  isGiftInviteShowable,
  MUSE_APP_STORE_URL,
  MUSE_GOOGLE_PLAY_URL,
  spaceDisplayName,
  spaceOutcome,
} from "@/lib/gift-invite-core";
import { AcceptButton } from "./accept-button";

export const dynamic = "force-dynamic";

/**
 * ─── THE GIFT LINK (Dave, 2026-12-02) ─────────────────────────────
 * The short invite note points here: this page walks the recipient in
 * and registers their tokens as accepted. The code in the URL is the
 * credential (same class as /connect/<code> — gate-exempt in
 * lib/gate-paths.ts): the page renders ONLY the gift itself (token
 * amount + included Space, through the pure helpers in
 * lib/gift-invite-core) — never the recipient's name/email and never
 * the Starimg key reference. Revoked, exhausted, and unknown codes all
 * get the same honest dead-end, so nothing about a real invite leaks
 * to someone guessing codes.
 *
 * Copy rules (Dave + Opus panel, 2026-12-02): the Space leads with its
 * outcome; tokens are included fuel for that Space, used sparingly.
 * The copy NEVER claims the Space is ready or already in the
 * recipient's Spaces — access is provisioned at connect and their
 * Muse confirms it (the invite lane covers access: no purchase).
 * Steps in order: 1 Get Muse, 2 redeem the Muse code, 3 accept.
 */

const DEAD_END = "This invite isn't active — ask the person who sent it for a fresh one.";

export default async function GiftPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const invite = await db.giftInvite.findUnique({ where: { code } });

  if (!invite || !isGiftInviteShowable(invite.status)) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Plunder &amp; Riffle gift invite</p>
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight">That link isn&apos;t live.</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{DEAD_END}</p>
      </main>
    );
  }

  const alreadyAccepted = invite.status === "accepted" || invite.status === "handed_over";
  const tokens = invite.tokenCap.toLocaleString("en-US");
  const spaceName = invite.spaceSlug ? spaceDisplayName(invite.spaceSlug) : null;
  const outcome = invite.spaceSlug ? spaceOutcome(invite.spaceSlug) : null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Plunder &amp; Riffle gift invite</p>
      {spaceName ? (
        <>
          <h1 className="mt-3 font-display text-3xl font-black tracking-tight">
            Your free {spaceName} invite{outcome ? <> — get {outcome}</> : ""}.
          </h1>
          <p className="mt-3 text-base leading-relaxed">
            {tokens} Starimg tokens are included to run this Space — your Muse uses them only for this Space,
            sparingly, so they go a long way.
          </p>
        </>
      ) : (
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight">
          You&apos;ve got {tokens} Starimg tokens for builds in your Muse — your Muse uses them sparingly.
        </h1>
      )}
      <p className="mt-3 text-base leading-relaxed text-muted-foreground">
        Your Muse will set everything up with you during onboarding; your key is saved securely at handover, never
        shared in chat.
      </p>

      <section className="mt-10 space-y-4" aria-label="Step 1: get Muse">
        <h2 className="font-display text-xl font-bold tracking-tight">Step 1 — get Muse (free)</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Publisher: Meta Platforms, Inc. Download the app and create your account.
        </p>
        <div className="flex flex-wrap gap-3">
          <a
            className="rounded-md border border-input bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
            href={MUSE_APP_STORE_URL}
            target="_blank"
            rel="noreferrer"
          >
            Download on the App Store
          </a>
          <a
            className="rounded-md border border-input bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
            href={MUSE_GOOGLE_PLAY_URL}
            target="_blank"
            rel="noreferrer"
          >
            Get it on Google Play
          </a>
          <a
            className="rounded-md border border-input bg-background px-4 py-2 text-sm font-semibold hover:bg-muted"
            href="https://muse.ai"
            target="_blank"
            rel="noreferrer"
          >
            Use muse.ai on a computer
          </a>
        </div>
      </section>

      <section className="mt-10 space-y-2" aria-label="Step 2: redeem your Muse code">
        <h2 className="font-display text-xl font-bold tracking-tight">Step 2 — redeem your Muse code</h2>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Enter the Muse code that came with this invite <strong>the same day you sign up</strong> — in the Muse app:
          Settings → Redeem token. Muse only lets you enter a code within 48 hours of signing up. (On the web: muse.ai
          → Settings → General → Usage → Redeem invite code.)
        </p>
      </section>

      <section className="mt-10" aria-label="Step 3: accept and start onboarding">
        <h2 className="font-display text-xl font-bold tracking-tight">Step 3 — accept &amp; start onboarding</h2>
        {spaceName && (
          <p className="mt-3 text-base leading-relaxed">
            No purchase needed — your invite covers access to {spaceName}.
          </p>
        )}
        <div className="mt-4">
          <AcceptButton code={invite.code} alreadyAccepted={alreadyAccepted} />
        </div>
        <p className="mt-2 text-sm text-muted-foreground">
          Access is provisioned when you connect — your Muse will confirm it; it takes under a minute.
        </p>
        <p className="mt-1 text-sm text-muted-foreground">After you accept, your Muse takes over — one step at a time.</p>
        <p className="mt-1 text-xs text-muted-foreground">
          {alreadyAccepted
            ? "You've already accepted this invite — continue into onboarding any time."
            : "Accepting registers your tokens as accepted and takes you to your Muse — the questions and the research happen with your Muse in chat, not in a web quiz."}
        </p>
      </section>
    </main>
  );
}

import { db } from "@/lib/db";
import {
  isGiftInviteShowable,
  MUSE_APP_STORE_URL,
  MUSE_GOOGLE_PLAY_URL,
  resolveGiftSpace,
} from "@/lib/gift-invite-core";
import { getOwnMuseInviteCode } from "@/lib/bridge";
import { buildConnectPrompt } from "@/lib/connect-prompt";
import { AcceptButton } from "./accept-button";
import { CopyCodeChip } from "./copy-code";
import { CopyPromptBlock } from "./copy-prompt";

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
 *
 * ─── ONE CANONICAL TEMPLATE (Dave, 2026-12-03 00:23 ET) ──────────
 * This page is the ONLY invite page — there is no per-invite page
 * building. Creating an invite only populates this template's slots:
 *   (a) INVITER — the inviter's own Muse code (Step 2 chip);
 *   (b) THE BUTTON — the single call-to-action (Step 3's accept
 *       button, which sends the guest TO MUSE — Dave, 2026-12-03
 *       00:51 ET — with the canonical doing prompt copyable on this
 *       page itself, gift + inviter slots populated);
 *   (c) THE SELECTED SPACE — the invite's spaceSlug, resolved through
 *       resolveGiftSpace to the catalog's name + pitch + the outcome
 *       map (never free-typed copy stored on the invite);
 *   (d) EXPIRY STATE — live vs the shared dead-end above (24h).
 * A paid Space selected for an invite still only records the included
 * free access (granted at handover via grant_space_access) — this
 * page never claims a purchase happened.
 */

const DEAD_END = "This invite isn't active — ask the person who sent it for a fresh one.";

export default async function GiftPage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  const invite = await db.giftInvite.findUnique({ where: { code } });

  if (!invite || !isGiftInviteShowable(invite.status, invite.expiresAt)) {
    return (
      <main className="mx-auto max-w-2xl px-4 py-16">
        <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Plunder &amp; Riffle gift invite</p>
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight">That link isn&apos;t live.</h1>
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">{DEAD_END}</p>
      </main>
    );
  }

  const alreadyAccepted = invite.status === "accepted" || invite.status === "handed_over";
  // Member invites carry NO tokens (Dave, 2026-12-03 00:06 ET): every
  // token claim on this page is gated on a positive cap.
  const hasTokens = invite.tokenCap > 0;
  const tokens = invite.tokenCap.toLocaleString("en-US");
  // TEMPLATE SLOT (c) — the selected Space, resolved from catalog
  // data. The slot renders when the invite selected a Space, or for a
  // member invite (0 tokens — its API always records a selection,
  // defaulting to Super Muse Studios). A legacy token-only invite
  // (slug cleared, tokens present) keeps its token-only rendering, so
  // existing invites do not break.
  const space = invite.spaceSlug || !hasTokens ? resolveGiftSpace(invite.spaceSlug) : null;
  const spaceName = space?.name ?? null;
  const outcome = space?.outcome ?? null;
  // The temp page carries the INVITER's own Muse code (Dave,
  // 2026-12-03): resolved from the inviter's own engine record, never
  // hardcoded. A failed resolution keeps the fallback copy below.
  const inviterCode = invite.createdById
    ? await getOwnMuseInviteCode(invite.createdById).catch(() => ({ code: null, source: null }))
    : { code: null, source: null };
  // TEMPLATE SLOT (a) — the inviter's name (their public display
  // name/username only; never the recipient's name or email).
  const inviter = invite.createdById
    ? await db.user.findUnique({ where: { id: invite.createdById }, select: { name: true, whopUsername: true } }).catch(() => null)
    : null;
  const inviterName = inviter?.whopUsername ?? inviter?.name ?? null;
  // THE DOING PROMPT for this guest (Dave, 2026-12-03): the canonical
  // builder, with this invite's slots — gift code, the inviter's Muse
  // code, the selected Space as the first win, and the destination as
  // the post-connect landing. One paste into their new Muse runs it.
  const doingPrompt = buildConnectPrompt({
    giftCode: invite.code,
    museCode: inviterCode.code,
    spaceName,
    destinationPath: invite.destinationPath,
  });
  const expiryLine = invite.expiresAt
    ? `This invite page expires ${invite.expiresAt.toLocaleString("en-US", { dateStyle: "full", timeStyle: "short", timeZone: "America/New_York" })} ET — 24 hours after it was created.`
    : null;

  return (
    <main className="mx-auto max-w-2xl px-4 py-16">
      <p className="text-sm font-semibold uppercase tracking-widest text-muted-foreground">Plunder &amp; Riffle gift invite</p>
      {inviterName && <p className="mt-2 text-sm text-muted-foreground">Invited by {inviterName}</p>}
      {spaceName ? (
        <>
          <h1 className="mt-3 font-display text-3xl font-black tracking-tight">
            Your free {spaceName} invite{outcome ? <> — get {outcome}</> : ""}.
          </h1>
          {space?.pitch && (
            <p className="mt-3 text-base leading-relaxed text-muted-foreground">{space.pitch}</p>
          )}
          {hasTokens && (
            <p className="mt-3 text-base leading-relaxed">
              {tokens} Starimg tokens are included to run this Space — your Muse uses them only for this Space,
              sparingly, so they go a long way.
            </p>
          )}
        </>
      ) : hasTokens ? (
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight">
          You&apos;ve got {tokens} Starimg tokens for builds in your Muse — your Muse uses them sparingly.
        </h1>
      ) : (
        <h1 className="mt-3 font-display text-3xl font-black tracking-tight">
          You&apos;ve been invited — your own Muse will set everything up with you.
        </h1>
      )}
      {hasTokens && (
        <p className="mt-3 text-base leading-relaxed text-muted-foreground">
          Your Muse will set everything up with you during onboarding; your key is saved securely at handover, never
          shared in chat.
        </p>
      )}
      {expiryLine && <p className="mt-3 text-sm font-semibold leading-relaxed">{expiryLine}</p>}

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
        {inviterCode.code ? (
          <>
            <p className="text-sm leading-relaxed text-muted-foreground">
              This is the code of the person who invited you. Enter it <strong>the same day you sign up</strong> — in
              the Muse app: Settings → Redeem token. Muse only lets you enter a code within 48 hours of signing up.
              (On the web: muse.ai → Settings → General → Usage → Redeem invite code.)
            </p>
            <CopyCodeChip code={inviterCode.code} />
          </>
        ) : (
          <p className="text-sm leading-relaxed text-muted-foreground">
            Enter the Muse code that came with this invite <strong>the same day you sign up</strong> — in the Muse app:
            Settings → Redeem token. Muse only lets you enter a code within 48 hours of signing up. (On the web: muse.ai
            → Settings → General → Usage → Redeem invite code.)
          </p>
        )}
      </section>

      <section className="mt-10" aria-label="Step 3: accept and start onboarding">
        <h2 className="font-display text-xl font-bold tracking-tight">Step 3 — accept &amp; start onboarding</h2>
        {spaceName && (
          <p className="mt-3 text-base leading-relaxed">
            No purchase needed — your invite covers access to {spaceName}.
          </p>
        )}
        {invite.destinationPath && (
          <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
            This invite points to a specific page: <span className="font-mono">{invite.destinationPath}</span> —
            your Muse takes you there once you&apos;re connected; it&apos;s in the prompt below.
          </p>
        )}
        <p className="mt-4 text-sm leading-relaxed">
          Copy this prompt first — then the button below opens Muse, and you paste it there. Your Muse
          connects, checks the connection live, and onboards you from it.
        </p>
        <div className="mt-3">
          <CopyPromptBlock prompt={doingPrompt} />
        </div>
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
            : hasTokens
              ? "Accepting registers your tokens as accepted and takes you to your Muse — the questions and the research happen with your Muse in chat, not in a web quiz."
              : "Accepting registers your invite as accepted and takes you to your Muse — the questions and the research happen with your Muse in chat, not in a web quiz."}
        </p>
      </section>
    </main>
  );
}

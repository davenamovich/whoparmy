import { Check } from "lucide-react";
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
 *
 * ─── ONE CANONICAL TEMPLATE (Dave, 2026-12-03 00:23 ET) ──────────
 * This page is the ONLY invite page — there is no per-invite page
 * building. Creating an invite only populates this template's slots:
 *   (a) INVITER — the inviter's own Muse code (redeem chip);
 *   (b) THE BUTTON — the single call-to-action (the accept button,
 *       which sends the guest TO MUSE with the canonical doing
 *       prompt copyable on this page itself);
 *   (c) THE SELECTED SPACE — the invite's spaceSlug, resolved through
 *       resolveGiftSpace to the catalog's name + pitch + outcome
 *       (never free-typed copy stored on the invite);
 *   (d) EXPIRY STATE — live vs the shared dead-end above (24h).
 * A paid Space selected for an invite still only records the included
 * free access (granted at handover via grant_space_access) — this
 * page never claims a purchase happened.
 *
 * ─── PAGE REDO — NO WALL OF TEXT (Dave, 2026-12-03 14:18 ET) ─────
 * The old page rendered three long Step sections and dumped the
 * ENTIRE connect prompt in a visible code block. The redo is one
 * screen of scanning: hero (inviter + Space value prop + FREE) →
 * max-3 value tiles from the Space's catalog facts → the earn hook
 * (TYE) → a cost-clarity strip → exactly 3 one-line steps. The
 * prompt NEVER renders as page body — it lives behind the copy
 * button (collapsed <details> at most, in copy-prompt.tsx). The
 * accept button stays the single obvious next tap. The hero carries
 * a video slot: when an invite gains a personalized video it takes
 * the hero spot; with no video the page is complete without one.
 * Cost honesty (Dave, 2026-12-03 13:59 ET): wholesale is claimed
 * ONLY where it applies (thank-you sends, on the member's own
 * account); retail unlocks are priced as listed, never "wholesale".
 */

const DEAD_END = "This invite isn't active — ask the person who sent it for a fresh one.";

interface ValueTile {
  title: string;
  body: string;
}

/**
 * Public-page pitch scrub: the catalog pitch is shared with member
 * surfaces where naming the mail vendor is fine, but PUBLIC pages
 * never name it (Dave, 2026-12-03: visitors must not be able to
 * bypass to the vendor). Scrub at render, catalog untouched.
 */
function publicPitch(pitch: string): string {
  return pitch
    .replace(" through your own Thanks.io account", "")
    .replace(/thanks\.io/gi, "")
    .replace(/\s{2,}/g, " ")
    .trim();
}

/**
 * "What you get" tiles — max 3, every line grounded in the selected
 * Space's real catalog record (kit-gate SPACE_CATALOG pitch/outcome)
 * or in the template's standing facts. No invented numbers, no
 * testimonials. A Space without a tile set falls back to its catalog
 * pitch as the single tile.
 */
const SPACE_TILES: Record<string, ValueTile[]> = {
  "thank-you-engine": [
    {
      title: "Real cards to your customers",
      body: "Muse writes real thank-you cards for your own customers — printed and mailed for you.",
    },
    {
      title: "You only approve",
      body: "Muse drafts everything and does the work. Nothing mails without your tap.",
    },
    {
      title: "$10 tries it",
      body: "Joining is free. When you're ready to send, a $10 trial puts real cards in real mailboxes.",
    },
  ],
  "super-muse-studios": [
    {
      title: "Your first commercial — free",
      body: "A personalized commercial made for your business. The first one is free.",
    },
    {
      title: "The Super Muse series",
      body: "The Studio is the home of the Super Muse animated series — watch the episodes.",
    },
    {
      title: "Make it your own",
      body: "Unlock the Studio later and rebuild it as your own with the included kit — only if you want to.",
    },
  ],
};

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
  // defaulting to Thank You Engine). A legacy token-only invite
  // (slug cleared, tokens present) keeps its token-only shape.
  const space = invite.spaceSlug || !hasTokens ? resolveGiftSpace(invite.spaceSlug) : null;
  const spaceName = space?.name ?? null;
  const outcome = space?.outcome ?? null;
  const isTye = space?.slug === "thank-you-engine";
  const tiles: ValueTile[] | null = space
    ? (SPACE_TILES[space.slug] ??
      (space.pitch
        ? [
            { title: space.name, body: publicPitch(space.pitch) },
            { title: "Free to start", body: "Your invite covers access — no purchase needed." },
            { title: "Muse does the setup", body: "Your Muse connects and walks you through it, one step at a time." },
          ]
        : null))
    : null;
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
  // the post-connect landing. It is copied, never read on this page.
  const doingPrompt = buildConnectPrompt({
    giftCode: invite.code,
    museCode: inviterCode.code,
    spaceName,
    destinationPath: invite.destinationPath,
  });
  const expiryLine = invite.expiresAt
    ? `This invite expires ${invite.expiresAt.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short", timeZone: "America/New_York" })} ET.`
    : null;
  // VIDEO SLOT: the GiftInvite record carries no video today. When a
  // personalized invite video lands on the record, resolve its URL
  // here and it takes the hero spot below — until then the hero is
  // complete without a player (no empty/broken player ever renders).
  const heroVideoUrl: string | null = null;

  const costItems: string[] = [
    "Free to sign up",
    "Runs on a free Muse plan",
    isTye
      ? "Sends at wholesale pricing, on your own account"
      : space?.slug === "super-muse-studios"
        ? "Nothing to pay today — the Studio unlock is $19 one-time, later, only if you want it"
        : "Nothing to pay today",
  ];

  return (
    <main className="mx-auto max-w-3xl px-4 py-10 sm:py-14">
      {/* ── HERO ─────────────────────────────────────────── */}
      <section aria-label="Your invite" className="rounded-[10px] border border-[#262D33] bg-[#101418] p-6 text-[#F6F7F9] sm:p-8">
        {inviterName && <p className="text-sm text-[#A7B0B8]">Invited by {inviterName}</p>}
        <p className="mt-2">
          <span className="inline-block rounded-full bg-[#E8A33D] px-3 py-1 text-xs font-bold uppercase tracking-wide text-[#101418]">
            Free
          </span>
        </p>
        {spaceName ? (
          <>
            <h1 className="mt-3 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl">
              Your free {spaceName} invite{outcome ? <> — get {outcome}</> : ""}.
            </h1>
            {space?.pitch && <p className="mt-3 max-w-prose text-base leading-relaxed text-[#A7B0B8]">{publicPitch(space.pitch)}</p>}
          </>
        ) : hasTokens ? (
          <h1 className="mt-3 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            You&apos;ve got {tokens} Starimg tokens for builds in your Muse.
          </h1>
        ) : (
          <h1 className="mt-3 font-display text-3xl font-black leading-tight tracking-tight sm:text-4xl">
            You&apos;ve been invited — your own Muse will set everything up with you.
          </h1>
        )}
        {hasTokens && spaceName && (
          <p className="mt-3 text-sm leading-relaxed text-[#A7B0B8]">
            Plus {tokens} Starimg tokens included to run this Space — your Muse uses them sparingly, and your key is
            saved securely at handover, never shared in chat.
          </p>
        )}
        {heroVideoUrl && (
          <video className="mt-5 w-full rounded-[10px]" controls preload="metadata" src={heroVideoUrl}>
            Your browser does not support the video tag.
          </video>
        )}
      </section>

      {/* ── WHAT YOU GET ─────────────────────────────────── */}
      {tiles && (
        <section aria-label="What you get" className="mt-8">
          <h2 className="font-display text-xl font-bold tracking-tight">What you get</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-3">
            {tiles.map((t) => (
              <div key={t.title} className="rounded-[10px] border border-[#262D33] bg-[#171D23] p-4">
                <p className="font-display text-base font-bold leading-snug">{t.title}</p>
                <p className="mt-1.5 text-sm leading-relaxed text-[#A7B0B8]">{t.body}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      {/* ── EARN HOOK (Thank You Engine invites) ─────────── */}
      {isTye && (
        <section
          aria-label="Earn free thank-yous"
          className="mt-6 rounded-[10px] border border-[#E8A33D] bg-[#E8A33D]/10 p-4"
        >
          <p className="text-base leading-relaxed">
            <strong>Your Muse might even earn you some free thank-yous.</strong> When people you invite start
            sending, referral credit can cover your own sends. No promises and no amounts — just a nice surprise
            when it happens.
          </p>
        </section>
      )}

      {/* ── COST CLARITY ─────────────────────────────────── */}
      <section aria-label="What it costs" className="mt-6 rounded-[10px] border p-4">
        <ul className="flex flex-col gap-2 sm:flex-row sm:flex-wrap sm:gap-x-6">
          {costItems.map((item) => (
            <li key={item} className="flex items-start gap-2 text-sm font-medium">
              <Check className="mt-0.5 h-4 w-4 shrink-0 text-[#4FBFB8]" aria-hidden="true" />
              <span>{item}</span>
            </li>
          ))}
        </ul>
      </section>

      {/* ── HOW IT WORKS — 3 one-line steps ──────────────── */}
      <section aria-label="How it works" className="mt-8">
        <h2 className="font-display text-xl font-bold tracking-tight">How it works</h2>
        <ol className="mt-4 space-y-6">
          <li className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#101418] font-display text-sm font-bold text-[#F6F7F9]"
            >
              1
            </span>
            <div>
              <p className="font-semibold">Get Muse — it&apos;s free.</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Download the app (publisher: Meta Platforms, Inc.) or open it on a computer, and create your account.
              </p>
              <p className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-sm font-semibold">
                <a className="text-[#4FBFB8] underline-offset-2 hover:underline" href={MUSE_APP_STORE_URL} target="_blank" rel="noreferrer">
                  App Store
                </a>
                <a className="text-[#4FBFB8] underline-offset-2 hover:underline" href={MUSE_GOOGLE_PLAY_URL} target="_blank" rel="noreferrer">
                  Google Play
                </a>
                <a className="text-[#4FBFB8] underline-offset-2 hover:underline" href="https://muse.ai" target="_blank" rel="noreferrer">
                  muse.ai
                </a>
              </p>
            </div>
          </li>
          <li className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#101418] font-display text-sm font-bold text-[#F6F7F9]"
            >
              2
            </span>
            <div>
              <p className="font-semibold">Copy your setup prompt.</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                One tap copies it — paste it into your Muse and it does the connecting for you.
              </p>
              <div className="mt-3">
                <CopyPromptBlock prompt={doingPrompt} />
              </div>
              {inviterCode.code ? (
                <div className="mt-4">
                  <p className="text-sm leading-relaxed text-muted-foreground">
                    Also enter {inviterName ? `${inviterName}'s` : "your inviter's"} Muse code{" "}
                    <strong>the same day you sign up</strong> (Muse app: Settings → Redeem token; codes only work
                    within 48 hours of signing up):
                  </p>
                  <div className="mt-2">
                    <CopyCodeChip code={inviterCode.code} />
                  </div>
                </div>
              ) : (
                <p className="mt-4 text-sm leading-relaxed text-muted-foreground">
                  Also enter the Muse code that came with this invite <strong>the same day you sign up</strong>{" "}
                  (Muse app: Settings → Redeem token; codes only work within 48 hours of signing up).
                </p>
              )}
            </div>
          </li>
          <li className="flex gap-3">
            <span
              aria-hidden="true"
              className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-[#101418] font-display text-sm font-bold text-[#F6F7F9]"
            >
              3
            </span>
            <div>
              <p className="font-semibold">Tap the button — Muse does the rest.</p>
              <p className="mt-1 text-sm leading-relaxed text-muted-foreground">
                Muse connects, confirms your {spaceName ? `${spaceName} access` : "access"} live, and onboards you
                one step at a time.
                {invite.destinationPath && <> Then it takes you to the page this invite points to.</>}
              </p>
              <div className="mt-3">
                <AcceptButton code={invite.code} alreadyAccepted={alreadyAccepted} />
              </div>
              {alreadyAccepted && (
                <p className="mt-2 text-sm text-muted-foreground">
                  You&apos;ve already accepted this invite — continue into onboarding any time.
                </p>
              )}
            </div>
          </li>
        </ol>
      </section>

      {expiryLine && <p className="mt-10 text-xs text-muted-foreground">{expiryLine}</p>}
    </main>
  );
}

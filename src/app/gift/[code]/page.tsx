import { BookOpen, Check, ClipboardCopy, Download, Gift, MousePointerClick, Play } from "lucide-react";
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
import styles from "./gift-warm.module.css";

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
 * Hero → max-3 value tiles from the Space's catalog facts → the earn
 * hook (TYE) → a cost-clarity strip → exactly 3 one-line steps. The
 * prompt NEVER renders as page body — it lives behind the copy
 * button (collapsed <details> at most, in copy-prompt.tsx).
 * Cost honesty (Dave, 2026-12-03 13:59 ET): wholesale is claimed
 * ONLY where it applies (thank-you sends, on the member's own
 * account); retail unlocks are priced as listed, never "wholesale".
 *
 * ─── RE-SKIN — TRIFECTA WARM + APP-STORE ROWS (2026-12-03 15:22) ─
 * Dave rejected the redo's dark Ink app style: this page must MATCH
 * /realtors + /thankyouengine (warm editorial: image-led hero, big
 * Cormorant display headlines with italic accents, numbered
 * sections, short declarative lines — tokens in gift-warm.module.css,
 * copied from the trifecta stylesheet). People don't read: the 3
 * steps are now APP-STORE ROWS (icon tile + title + one line + one
 * big button each; one click copies the prompt). Semantics, copy
 * facts, the vendor scrub, the video slot, the accept flow and the
 * dead-end are exactly as the 14:18 redo left them.
 * HERO IMAGES are per Space and TRADE-NEUTRAL (Dave, 2026-12-03
 * 15:31 ET): TYE uses the /thankyouengine card-on-a-shop-counter
 * photo — never a house/listing/painting (TYE is not realtor-only);
 * Studios uses a real still from Super Muse Episode 1 (a florist
 * in her shop — a working business, not a product screen).
 */

const DEAD_END = "This invite isn't active — ask the person who sent it for a fresh one.";

const FONT_LINK =
  "https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,400;0,500;0,600;1,400;1,500&family=DM+Sans:wght@400;500;600;700&display=swap";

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

/** First sentence of a scrubbed pitch — the hero gets ONE line. */
function firstSentence(text: string): string {
  const m = text.match(/^[^.!?]+[.!?]/);
  return (m ? m[0] : text).trim();
}

/**
 * Per-Space hero art (real photos/stills already on the site — never
 * a generated lookalike of a product screen, never house imagery for
 * TYE). Null = the plain deep-green hero.
 */
const SPACE_HERO: Record<string, { src: string; alt: string }> = {
  "thank-you-engine": {
    src: "/thankyouengine/card-hero.jpg",
    alt: "A handwritten-style thank-you card standing on a wooden shop counter beside its envelope, a stack of blank cards, and a pen, in warm window light",
  },
  "super-muse-studios": {
    src: "/super-muse-studios/ep1-poster.jpg",
    alt: "Still from Super Muse Episode 1: a florist in her flower shop, looking over a counter piled with orders",
  },
};

/** Caption tracks for the catalogued invite films (extracted from
 *  the film's own subtitle track — same words, no paraphrase). */
const SPACE_VIDEO_CAPTIONS: Record<string, string> = {
  "thank-you-engine": "/gift/thank-you-engine-invite.vtt",
};

/** Player posters for the catalogued invite films — a real frame
 *  extracted from the film itself (never a lookalike), so the 9:16
 *  player is filled before play. */
const SPACE_VIDEO_POSTERS: Record<string, string> = {
  "thank-you-engine": "/gift/thank-you-engine-invite-poster.jpg",
};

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
      <main className={styles.page}>
        <link rel="stylesheet" href={FONT_LINK} />
        <div className={`${styles.width} ${styles.deadWrap}`}>
          <p className={styles.eyebrowDark}>Plunder &amp; Riffle — gift invite</p>
          <h1 className={styles.deadTitle}>
            That link <em>isn&apos;t live.</em>
          </h1>
          <p className={styles.deadBody}>{DEAD_END}</p>
        </div>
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
  // VIDEO SLOT: the hero film comes from the Space's catalog record
  // (invite-ready v2 gate — the approved explainer with Joe's bridge
  // segments baked in, hosted on this site). Thank You Engine carries
  // one; a Space without a film on its record renders the complete
  // page with the still hero (no empty/broken player ever renders).
  // PERSONAL FILM (Dave, 2026-12-03): when this invite carries a
  // personalized Demo Creator film (personalVideoUrl, set via the
  // bridge attach tool), THAT film is the hero instead — it contains
  // the explainer, made for this recipient by name. Its captions are
  // burned in, so the catalog WebVTT track (which matches the catalog
  // film's words, not the personal film's) is NOT attached, and the
  // poster falls back to the Space's hero still.
  const personalVideoUrl: string | null = invite.personalVideoUrl ?? null;
  const heroVideoUrl: string | null = personalVideoUrl ?? space?.inviteVideoUrl ?? null;
  // WEBINAR SLOT (Dave, 2026-12-03 17:21 ET): the Space's webinar
  // film, from the same catalog record — Thank You Engine carries
  // the Gratitude Webinar; a record without one renders no webinar
  // section at all (Studios invites are unchanged).
  const webinarUrl: string | null = space?.webinarUrl ?? null;
  const heroCaptionsUrl = !personalVideoUrl && space ? SPACE_VIDEO_CAPTIONS[space.slug] : undefined;
  const heroPosterUrl = !personalVideoUrl && space ? SPACE_VIDEO_POSTERS[space.slug] : undefined;

  const hero = space ? SPACE_HERO[space.slug] : undefined;
  // ONE line under the headline: the Space's outcome where one is
  // catalogued, else the first sentence of its scrubbed pitch.
  const heroLine = space
    ? outcome
      ? `${outcome.charAt(0).toUpperCase() + outcome.slice(1)}.`
      : space.pitch
        ? firstSentence(publicPitch(space.pitch))
        : null
    : null;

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
    <main className={styles.page}>
      <link rel="stylesheet" href={FONT_LINK} />

      {/* ── HERO — image-led, trifecta pattern ─────────────────── */}
      <section aria-label="Your invite" className={styles.hero}>
        {hero && !heroVideoUrl && (
          // eslint-disable-next-line @next/next/no-img-element
          <img className={styles.heroMedia} src={hero.src} alt={hero.alt} fetchPriority="high" />
        )}
        <div className={styles.heroShade} aria-hidden="true" />
        <div className={`${styles.width} ${styles.heroContent}`}>
          <p className={styles.eyebrow}>
            Plunder &amp; Riffle gift invite{inviterName ? <> — invited by {inviterName}</> : ""}
          </p>
          {spaceName ? (
            <>
              <h1 className={styles.h1}>{spaceName}</h1>
              {heroLine && <p className={styles.heroLine}>{heroLine}</p>}
            </>
          ) : hasTokens ? (
            <h1 className={styles.h1}>
              You&apos;ve got <em>{tokens} tokens</em> for your Muse.
            </h1>
          ) : (
            <>
              <h1 className={styles.h1}>
                You&apos;ve been <em>invited.</em>
              </h1>
              <p className={styles.heroLine}>Your own Muse will set everything up with you.</p>
            </>
          )}
          <p>
            <span className={styles.freeTag}>Free — this invite covers it</span>
          </p>
          {hasTokens && spaceName && (
            <p className={styles.heroNote}>
              <Gift size={15} aria-hidden="true" />
              Plus {tokens} Starimg tokens included to run this Space — your key is saved securely at handover,
              never shared in chat.
            </p>
          )}
          {heroVideoUrl && (
            <video
              className={styles.heroVideo}
              controls
              preload="metadata"
              src={heroVideoUrl}
              poster={heroPosterUrl ?? hero?.src}
              aria-label={
                personalVideoUrl
                  ? "Your personal video — watch the short film"
                  : spaceName
                    ? `${spaceName} — watch the short film`
                    : "Watch the short film"
              }
            >
              {heroCaptionsUrl && <track kind="captions" src={heroCaptionsUrl} srcLang="en" label="English" />}
              Your browser does not support the video tag.
            </video>
          )}
        </div>
      </section>

      {/* ── COST FACTS — the trifecta benefits strip ───────────── */}
      <section aria-label="What it costs" className={styles.benefits}>
        <div className={`${styles.width} ${styles.benefitInner}`}>
          {costItems.map((item) => (
            <p key={item} className={styles.benefit}>
              <Check size={18} strokeWidth={1.5} aria-hidden="true" />
              {item}
            </p>
          ))}
        </div>
      </section>

      <div className={styles.width}>
        {/* ── WHAT YOU GET — numbered feature cards ────────────── */}
        {tiles && (
          <section aria-label="What you get" className={styles.section}>
            <p className={styles.eyebrowDark}>What you get</p>
            <h2 className={styles.secTitle}>
              Three things, <em>plainly.</em>
            </h2>
            <div className={styles.cards}>
              {tiles.map((t, i) => (
                <div key={t.title} className={styles.card}>
                  <p className={styles.cardNum}>{String(i + 1).padStart(2, "0")}</p>
                  <h3 className={styles.cardTitle}>{t.title}</h3>
                  <p className={styles.cardBody}>{t.body}</p>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── WEBINAR + LEARN MORE (records that carry a webinar) ── */}
        {webinarUrl && (
          <section aria-label="Watch the webinar" className={styles.section}>
            <p className={styles.eyebrowDark}>The webinar</p>
            <h2 className={styles.secTitle}>
              See it <em>working.</em>
            </h2>
            <div className={styles.rows}>
              <div className={styles.row}>
                <span className={styles.iconTile} aria-hidden="true">
                  <Play size={26} strokeWidth={1.6} />
                </span>
                <div className={styles.rowText}>
                  <h3 className={styles.rowTitle}>Watch the webinar</h3>
                  <p className={styles.rowLine}>
                    Five minutes, start to finish: Send is free — and the $19 Find Leads unlock finds 50 leads for
                    you. Finds only; it never contacts them.
                  </p>
                </div>
                <div className={styles.rowAction}>
                  <a className={styles.btnPrimary} href={webinarUrl}>
                    Watch the webinar
                  </a>
                </div>
              </div>
              <div className={styles.row}>
                <span className={styles.iconTile} aria-hidden="true">
                  <BookOpen size={26} strokeWidth={1.6} />
                </span>
                <div className={styles.rowText}>
                  <h3 className={styles.rowTitle}>Learn more</h3>
                  <p className={styles.rowLine}>
                    The full Thank You Engine page — how it works, what it costs, and the good questions.
                  </p>
                </div>
                <div className={styles.rowAction}>
                  <a className={styles.btnGhost} href="/thankyouengine">
                    Learn more
                  </a>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* ── EARN HOOK (Thank You Engine invites) ─────────────── */}
        {isTye && (
          <section aria-label="Earn free thank-yous" className={styles.earn}>
            <h2 className={styles.earnTitle}>Your Muse might even earn you some free thank-yous.</h2>
            <p className={styles.earnBody}>
              When people you invite start sending, referral credit can cover your own sends. No promises and no
              amounts — just a nice surprise when it happens.
            </p>
          </section>
        )}

        {/* ── START — 3 app-store rows, one tap each ───────────── */}
        <section aria-label="How it works" className={styles.section}>
          <p className={styles.eyebrowDark}>How it works</p>
          <h2 className={styles.secTitle}>
            Three taps. <em>That&apos;s it.</em>
          </h2>
          <div className={styles.rows}>
            {/* Row 1 — Get Muse */}
            <div className={styles.row}>
              <span className={styles.iconTile} aria-hidden="true">
                <Download size={26} strokeWidth={1.6} />
              </span>
              <div className={styles.rowText}>
                <h3 className={styles.rowTitle}>Get Muse</h3>
                <p className={styles.rowLine}>Free — download the app (publisher: Meta Platforms, Inc.) and sign up.</p>
                <p className={styles.smallLinks}>
                  Also on{" "}
                  <a href={MUSE_GOOGLE_PLAY_URL} target="_blank" rel="noreferrer">
                    Google Play
                  </a>{" "}
                  ·{" "}
                  <a href="https://muse.ai" target="_blank" rel="noreferrer">
                    muse.ai
                  </a>
                </p>
              </div>
              <div className={styles.rowAction}>
                <a className={styles.btnPrimary} href={MUSE_APP_STORE_URL} target="_blank" rel="noreferrer">
                  Get the app
                </a>
              </div>
            </div>

            {/* Row 2 — Copy your prompt (one click) */}
            <div className={styles.row}>
              <span className={styles.iconTile} aria-hidden="true">
                <ClipboardCopy size={26} strokeWidth={1.6} />
              </span>
              <div className={styles.rowText}>
                <h3 className={styles.rowTitle}>Copy your prompt</h3>
                <p className={styles.rowLine}>One tap copies it — paste it into Muse and it connects for you.</p>
                {inviterCode.code ? (
                  <>
                    <CopyCodeChip code={inviterCode.code} />
                    <p className={styles.rowLine}>
                      {inviterName ? `${inviterName}'s` : "Your inviter's"} code — enter it{" "}
                      <strong>the same day you sign up</strong> (Settings → Redeem token; codes work within 48
                      hours).
                    </p>
                  </>
                ) : (
                  <p className={styles.rowLine}>
                    Also enter the Muse code that came with this invite <strong>the same day you sign up</strong>{" "}
                    (Settings → Redeem token; codes work within 48 hours).
                  </p>
                )}
              </div>
              <div className={styles.rowAction}>
                <CopyPromptBlock prompt={doingPrompt} />
              </div>
            </div>

            {/* Row 3 — Accept */}
            <div className={styles.row}>
              <span className={styles.iconTile} aria-hidden="true">
                <MousePointerClick size={26} strokeWidth={1.6} />
              </span>
              <div className={styles.rowText}>
                <h3 className={styles.rowTitle}>Accept &amp; start</h3>
                <p className={styles.rowLine}>
                  Muse confirms your {spaceName ? `${spaceName} access` : "access"} live, then walks you in — one
                  step at a time.
                  {invite.destinationPath && <> Then it takes you to the page this invite points to.</>}
                </p>
                {alreadyAccepted && (
                  <p className={styles.acceptedNote}>
                    You&apos;ve already accepted this invite — continue into onboarding any time.
                  </p>
                )}
              </div>
              <div className={styles.rowAction}>
                <AcceptButton code={invite.code} alreadyAccepted={alreadyAccepted} />
              </div>
            </div>
          </div>
        </section>

        {expiryLine && <p className={styles.expiry}>{expiryLine}</p>}
      </div>
    </main>
  );
}

"use client";

import { useRef, useState } from "react";
import { ClipboardCopy, Download, MousePointerClick } from "lucide-react";
import {
  GIFT_GATE_HINT,
  giftDoorsUnlocked,
  MUSE_APP_STORE_URL,
  MUSE_GOOGLE_PLAY_URL,
} from "@/lib/gift-invite-core";
import { AcceptButton } from "./accept-button";
import { CopyCodeChip } from "./copy-code";
import { CopyPromptBlock } from "./copy-prompt";
import styles from "./gift-warm.module.css";

/**
 * ─── THE START SECTION, GATED ON THE PROMPT (Dave, 2026-12-05) ───
 * The gift page's three app-store rows (Get Muse / Copy your prompt
 * / Accept & start) as ONE client wrapper holding the prompt-gate
 * state. Before this wrapper existed, the rows were independent:
 * Row 1 linked straight out to the App Store / muse.ai and Row 3's
 * Accept navigated to Muse, with nothing checking that the doing
 * prompt (Row 2) had been copied or even seen — a fresh recipient in
 * an incognito window reached Muse with no instructions, no bridge
 * step, and no route to Mission Control (verified live 2026-12-05).
 *
 * Now both Muse doors stay locked until the prompt step is done:
 * the prompt copied (CopyPromptBlock reports it up), or the explicit
 * acknowledgement below the copy button ("I've copied it — continue"
 * / "I already have Muse — continue"). A locked tap never
 * navigates and never POSTs the accept; it scrolls to the prompt row
 * and shows GIFT_GATE_HINT. The pure predicate is giftDoorsUnlocked
 * (lib/gift-invite-core) — this wrapper only holds its inputs.
 *
 * The section also carries the invite's stack line (stackLine, built
 * server-side in page.tsx from the invite's Space: its pinned kit, or
 * its GIFT_SPACE_STACKS install path) so the PAGE names the included
 * Space and how it installs — not only the copied prompt.
 */
export function GiftStartSection({
  code,
  alreadyAccepted,
  prompt,
  spaceName,
  hasDestination,
  inviterCode,
  inviterName,
  stackLine,
}: {
  code: string;
  alreadyAccepted: boolean;
  prompt: string;
  spaceName: string | null;
  hasDestination: boolean;
  inviterCode: string | null;
  inviterName: string | null;
  stackLine: string | null;
}) {
  const [promptCopied, setPromptCopied] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [hint, setHint] = useState(false);
  const promptRowRef = useRef<HTMLDivElement>(null);

  const unlocked = giftDoorsUnlocked({ promptCopied, acknowledged });

  function lockedTap() {
    setHint(true);
    promptRowRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
  }

  /** Outbound Muse links (Get the app + the small print) obey the gate. */
  function guardDoor(e: { preventDefault: () => void }) {
    if (!unlocked) {
      e.preventDefault();
      lockedTap();
    }
  }

  return (
    <div className={styles.rows}>
      {/* Row 1 — Get Muse (locked until the prompt step is done) */}
      <div className={styles.row}>
        <span className={styles.iconTile} aria-hidden="true">
          <Download size={26} strokeWidth={1.6} />
        </span>
        <div className={styles.rowText}>
          <h3 className={styles.rowTitle}>Get Muse</h3>
          <p className={styles.rowLine}>Free — download the app (publisher: Meta Platforms, Inc.) and sign up.</p>
          <p className={styles.smallLinks}>
            Also on{" "}
            <a href={MUSE_GOOGLE_PLAY_URL} target="_blank" rel="noreferrer" onClick={guardDoor}>
              Google Play
            </a>{" "}
            ·{" "}
            <a href="https://muse.ai" target="_blank" rel="noreferrer" onClick={guardDoor}>
              muse.ai
            </a>
          </p>
        </div>
        <div className={styles.rowAction}>
          <a
            className={styles.btnPrimary}
            href={MUSE_APP_STORE_URL}
            target="_blank"
            rel="noreferrer"
            aria-disabled={!unlocked || undefined}
            onClick={guardDoor}
          >
            Get the app
          </a>
        </div>
      </div>

      {/* Row 2 — Copy your prompt (the gate itself) */}
      <div className={styles.row} ref={promptRowRef}>
        <span className={styles.iconTile} aria-hidden="true">
          <ClipboardCopy size={26} strokeWidth={1.6} />
        </span>
        <div className={styles.rowText}>
          <h3 className={styles.rowTitle}>Copy your prompt</h3>
          <p className={styles.rowLine}>One tap copies it — paste it into Muse and it connects for you.</p>
          {stackLine && <p className={styles.rowLine}>{stackLine}</p>}
          {inviterCode ? (
            <>
              <CopyCodeChip code={inviterCode} />
              <p className={styles.rowLine}>
                {inviterName ? `${inviterName}'s` : "Your inviter's"} code — enter it{" "}
                <strong>the same day you sign up</strong> (Settings → Redeem token; codes work within 48 hours).
              </p>
            </>
          ) : (
            <p className={styles.rowLine}>
              Also enter the Muse code that came with this invite <strong>the same day you sign up</strong>{" "}
              (Settings → Redeem token; codes work within 48 hours).
            </p>
          )}
          {hint && !unlocked && (
            <p className={styles.rowLine} role="alert">
              <strong>{GIFT_GATE_HINT}</strong>
            </p>
          )}
        </div>
        <div className={styles.rowAction}>
          <CopyPromptBlock prompt={prompt} onCopied={() => setPromptCopied(true)} />
          {!unlocked && (
            <button type="button" className={styles.btnGhost} onClick={() => setAcknowledged(true)}>
              I&apos;ve copied it / I already have Muse — continue
            </button>
          )}
          {unlocked && (
            <p className={styles.acceptedNote}>Prompt step done — Get Muse and Accept below are open.</p>
          )}
        </div>
      </div>

      {/* Row 3 — Accept (locked until the prompt step is done) */}
      <div className={styles.row}>
        <span className={styles.iconTile} aria-hidden="true">
          <MousePointerClick size={26} strokeWidth={1.6} />
        </span>
        <div className={styles.rowText}>
          <h3 className={styles.rowTitle}>Accept &amp; start</h3>
          <p className={styles.rowLine}>
            Muse confirms your {spaceName ? `${spaceName} access` : "access"} live, then walks you in — one step
            at a time.
            {hasDestination && <> Then it takes you to the page this invite points to.</>}
          </p>
          {alreadyAccepted && (
            <p className={styles.acceptedNote}>
              You&apos;ve already accepted this invite — continue into onboarding any time.
            </p>
          )}
        </div>
        <div className={styles.rowAction}>
          <AcceptButton code={code} alreadyAccepted={alreadyAccepted} locked={!unlocked} onLockedTap={lockedTap} />
        </div>
      </div>
    </div>
  );
}

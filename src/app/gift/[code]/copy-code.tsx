"use client";

import { useState } from "react";
import styles from "./gift-warm.module.css";

/**
 * The inviter's own Muse invite code as a large click-to-copy chip.
 * The code itself is resolved server-side from the inviter's own
 * engine record (never hardcoded); this component only renders +
 * copies what it is given. Re-skinned 2026-12-03 to the trifecta
 * warm design (gift-warm.module.css) — behaviour unchanged.
 */
export function CopyCodeChip({ code }: { code: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <button type="button" onClick={copy} className={styles.chip}>
      {code} · <span className={styles.chipState}>{copied ? "Copied" : "Tap to copy"}</span>
    </button>
  );
}

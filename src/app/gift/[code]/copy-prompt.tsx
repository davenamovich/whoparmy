"use client";

import { useState } from "react";
import { Check, Copy } from "lucide-react";
import styles from "./gift-warm.module.css";

/**
 * The doing prompt as a COPY ACTION on the gift page — never as page
 * body (Dave, 2026-12-03 14:18 ET: the old page dumped the whole
 * multi-paragraph prompt in a visible code block — a wall of text).
 * The guest taps the button and pastes into their Muse; the prompt
 * text itself sits behind a collapsed <details> for anyone who wants
 * to peek before pasting. The page copies the exact text it shows
 * there (built server-side by the canonical lib/connect-prompt
 * builder, gift + inviter slots filled).
 *
 * Re-skinned 2026-12-03 (15:22 ET) as an app-store row button in the
 * trifecta warm design — one click copies, the label flips to the
 * copied state. Behaviour unchanged.
 */
export function CopyPromptBlock({ prompt }: { prompt: string }) {
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      setCopied(false);
    }
  }
  return (
    <>
      <button type="button" onClick={copy} className={styles.btnPrimary}>
        {copied ? <Check size={17} aria-hidden="true" /> : <Copy size={17} aria-hidden="true" />}
        {copied ? "Copied — paste it in Muse" : "Copy prompt"}
      </button>
      <details className={styles.peek}>
        <summary>Peek at the prompt (optional — you don&apos;t need to read it)</summary>
        <pre className={styles.peekPre}>{prompt}</pre>
      </details>
    </>
  );
}

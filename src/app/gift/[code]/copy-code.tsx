"use client";

import { useState } from "react";

/**
 * The inviter's own Muse invite code as a large click-to-copy chip —
 * the same visual language as the /build Step-0 card. The code itself
 * is resolved server-side from the inviter's own engine record (never
 * hardcoded); this component only renders + copies what it is given.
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
    <button
      type="button"
      onClick={copy}
      aria-label="Copy the Muse invite code"
      className="rounded-md border border-input bg-background px-4 py-3 font-mono text-2xl font-bold tracking-widest hover:bg-muted"
    >
      {code} · <span className="font-sans text-sm font-semibold">{copied ? "Copied" : "Click to copy"}</span>
    </button>
  );
}

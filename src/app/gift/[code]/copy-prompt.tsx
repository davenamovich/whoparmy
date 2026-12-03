"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * The doing prompt as a copyable block on the gift page (Dave,
 * 2026-12-03): the guest copies ONE prompt (built server-side by the
 * canonical lib/connect-prompt builder, gift + inviter slots filled),
 * pastes it into their new Muse, and that Muse connects, verifies,
 * follows the pinned onboarding kit, and onboards them — registering
 * the gift on the way. The page renders the exact text it copies.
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
    <div className="space-y-2">
      <pre className="max-h-64 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-left font-mono text-xs leading-relaxed">
        {prompt}
      </pre>
      <Button size="lg" variant="outline" onClick={copy} className="w-full sm:w-auto">
        {copied ? "Copied — paste it in Muse" : "Copy the prompt for my Muse"}
      </Button>
    </div>
  );
}

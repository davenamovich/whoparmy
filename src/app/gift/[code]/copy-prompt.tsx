"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";

/**
 * The doing prompt as a COPY ACTION on the gift page — never as page
 * body (Dave, 2026-12-03 14:18 ET: the old page dumped the whole
 * multi-paragraph prompt in a visible code block — a wall of text).
 * The guest taps the button and pastes into their Muse; the prompt
 * text itself sits behind a collapsed <details> for anyone who wants
 * to peek before pasting. The page copies the exact text it shows
 * there (built server-side by the canonical lib/connect-prompt
 * builder, gift + inviter slots filled).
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
      <Button size="lg" variant="outline" onClick={copy} className="w-full sm:w-auto">
        {copied ? "Copied — paste it in Muse" : "Copy the prompt for my Muse"}
      </Button>
      <details className="text-sm">
        <summary className="cursor-pointer text-muted-foreground underline-offset-2 hover:underline">
          Peek at the prompt (optional — you don&apos;t need to read it)
        </summary>
        <pre className="mt-2 max-h-40 overflow-auto whitespace-pre-wrap rounded-md border bg-muted/40 p-3 text-left font-mono text-xs leading-relaxed">
          {prompt}
        </pre>
      </details>
    </div>
  );
}

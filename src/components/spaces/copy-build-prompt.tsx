"use client";
import { useState } from "react";
import { captureClientEvent } from "@/components/analytics/posthog-provider";
export function CopyBuildPrompt({ prompt, analyticsSurface }: { prompt: string; analyticsSurface?: "build" | "beta" }) {
  const [copied, setCopied] = useState(false);
  return <div className="space-y-2"><pre data-ph-mask className="overflow-x-auto whitespace-pre-wrap break-words rounded-lg border border-border bg-muted/40 p-4 font-mono text-xs leading-relaxed">{prompt}</pre><button className="rounded-md border border-border px-3 py-2 text-xs font-semibold" onClick={async () => { await navigator.clipboard.writeText(prompt); setCopied(true); if (analyticsSurface) captureClientEvent("prompt_copied", { surface: analyticsSurface }); }}>{copied ? "COPIED" : "COPY BUILD PROMPT"}</button></div>;
}

"use client";

import Link from "next/link";
import { captureClientEvent } from "./posthog-provider";

// The className prop matters: callers wrap this in <Button asChild>, whose
// Slot merges the button classes onto this component — they only reach the
// rendered anchor if forwarded here. (Homepage buttons rendered unstyled
// until this was forwarded, 2026-12-03.)
export function CtaTracker({ href, children, className }: { href: string; children: React.ReactNode; className?: string }) {
  return <Link href={href} className={className} onClick={() => captureClientEvent("cta_clicked", { cta: "start_agent", path: window.location.pathname })}>{children}</Link>;
}

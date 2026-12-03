"use client";

import Link from "next/link";
import { captureClientEvent } from "./posthog-provider";

export function CtaTracker({ href, children }: { href: string; children: React.ReactNode }) {
  return <Link href={href} onClick={() => captureClientEvent("cta_clicked", { cta: "start_agent", path: window.location.pathname })}>{children}</Link>;
}

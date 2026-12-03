"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { shouldTrackPageViews } from "@/lib/page-views";
import { sanitizePostHogEvent } from "@/lib/posthog-events";

const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
const host = process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com";
let initialized = false;

export function captureClientEvent(event: string, properties: Record<string, unknown> = {}) {
  if (!key || !initialized) return;
  void import("posthog-js").then(({ default: posthog }) => {
    posthog.capture(event, sanitizePostHogEvent(event, properties));
  }).catch(() => undefined);
}

export function PostHogProvider() {
  const pathname = usePathname();
  useEffect(() => {
    if (!key) return;
    let alive = true;
    void import("posthog-js").then(async ({ default: posthog }) => {
      if (!alive) return;
      if (!initialized) {
        posthog.init(key, {
          api_host: host,
          autocapture: false,
          capture_pageview: false,
          capture_pageleave: false,
          disable_session_recording: false,
          session_recording: { maskAllInputs: true, maskTextSelector: "[data-ph-mask]" },
        });
        initialized = true;
      }
      const response = await fetch("/api/auth/session", { cache: "no-store" });
      const session = response.ok ? await response.json() as { user?: { id?: string } | null } : null;
      if (session?.user?.id) posthog.identify(session.user.id);
      else posthog.reset();
    }).catch(() => undefined);
    return () => { alive = false; };
  }, []);

  useEffect(() => {
    if (!key || !pathname || !shouldTrackPageViews(navigator.doNotTrack)) return;
    captureClientEvent("$pageview", { "$current_url": pathname });
  }, [pathname]);

  return null;
}

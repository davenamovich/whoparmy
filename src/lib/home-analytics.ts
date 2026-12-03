/**
 * Home analytics: fire-and-forget beacons to the existing POST /api/analytics (table
 * page_analytics), never throws, never blocks. Plan: vault/Web/Homepage redesign plan.md,
 * "Analytics".
 *
 * The admin panel only groups page_view, session_end and cta_click, so the demo events go out as
 * cta_click with their own trackId (demo_start / demo_success / demo_error, text = format:language
 * or the failure kind), as the plan says to do in that case. visitorId is a random id kept in
 * localStorage; nothing personal is sent.
 *
 * Clicks: any element with data-track="<trackId>" sends cta_click with its href and text, through
 * one delegated listener (useHomeAnalytics).
 *
 * Step clicks use the 2026-10-27 ids (step1_create, step2_telegram, step3_bootcamp,
 * step4_rotator). Older ids stay as aliases on those steps (src/lib/onboarding-steps.ts,
 * HOME_STEP_TRACK_ALIASES). New clicks send the new id only. step3_hub is retired.
 *
 * Partner pages (/whop, /polyshares …) call useHomeAnalytics("<slug>"), so their views and button
 * clicks land under their own slug. Every beacon also carries `ref`: the member whose ?ref= brought
 * the visitor (the URL's, else the stored one). The bot counts a member's pages from it (refPageStats).
 */
import { useEffect } from "react";
import { BOT_API_URL } from "@/lib/bot-api";
import { parseRef, storedRef } from "@/lib/referral-links";

const VISITOR_KEY = "ph-visitor-id";

export interface HomeEvent {
  event: "page_view" | "cta_click";
  /** Page slug for the analytics row; defaults to "home". /battle sends "battle". */
  slug?: string;
  trackId?: string;
  href?: string;
  text?: string;
}

function visitorId(): string {
  try {
    let id = localStorage.getItem(VISITOR_KEY);
    if (!id) {
      id =
        crypto.randomUUID?.() ??
        `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
      localStorage.setItem(VISITOR_KEY, id);
    }
    return id;
  } catch {
    return "anon";
  }
}

const device = () => (window.matchMedia?.("(max-width: 767px)").matches ? "mobile" : "desktop");

/** The member this visit belongs to: the first ref the visitor arrived on, else the one on this URL. */
function visitRef(): string | null {
  return storedRef() ?? parseRef(new URLSearchParams(window.location.search).get("ref"));
}

/** The beacon body (exported for tests). Strings are capped so a long caption can't bloat a row. */
export function beaconBody(
  e: HomeEvent,
  ctx: {
    path: string;
    visitorId: string;
    device: string;
    now: number;
    referrer?: string;
    ref?: string | null;
  },
) {
  const cut = (s: string | undefined, n: number) =>
    s ? s.replace(/\s+/g, " ").trim().slice(0, n) : undefined;
  return {
    event: e.event,
    path: ctx.path,
    slug: e.slug ?? "home",
    visitorId: ctx.visitorId,
    device: ctx.device,
    timestamp: ctx.now,
    ...(ctx.referrer ? { referrer: cut(ctx.referrer, 300) } : {}),
    ...(ctx.ref ? { ref: ctx.ref } : {}),
    ...(e.trackId ? { trackId: cut(e.trackId, 60) } : {}),
    ...(e.href ? { href: cut(e.href, 500) } : {}),
    ...(e.text ? { text: cut(e.text, 120) } : {}),
  };
}

export function trackHome(e: HomeEvent): void {
  try {
    if (typeof window === "undefined") return;
    const body = beaconBody(e, {
      path: window.location.pathname,
      visitorId: visitorId(),
      device: device(),
      now: Date.now(),
      ref: visitRef(),
      ...(e.event === "page_view" && document.referrer ? { referrer: document.referrer } : {}),
    });
    void fetch(`${BOT_API_URL}/api/analytics`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      keepalive: true,
    }).catch(() => {});
  } catch {
    /* analytics never breaks the page */
  }
}

/** A cta_click under its own trackId (used for the demo events). */
export const trackCta = (trackId: string, text?: string, href?: string, slug?: string) =>
  trackHome({
    event: "cta_click",
    trackId,
    ...(slug ? { slug } : {}),
    ...(text ? { text } : {}),
    ...(href ? { href } : {}),
  });

/** page_view once, and cta_click for every click on a [data-track] element. `slug` names the page (default "home"). */
export function useHomeAnalytics(slug?: string) {
  useEffect(() => {
    trackHome({ event: "page_view", ...(slug ? { slug } : {}) });
    const onClick = (ev: MouseEvent) => {
      const el = (ev.target as Element | null)?.closest?.("[data-track]");
      if (!el) return;
      const href = el.getAttribute("href") ?? undefined;
      trackCta(el.getAttribute("data-track") || "unknown", el.textContent ?? undefined, href, slug);
    };
    document.addEventListener("click", onClick, true);
    return () => document.removeEventListener("click", onClick, true);
  }, [slug]);
}

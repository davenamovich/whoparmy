"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { readStashedRef, stashRefFromUrl } from "@/lib/ref-stash";
import { Button } from "@/components/ui/button";

/**
 * Referral wiring for /webinar (Dave, 2026-12-01): the page is the
 * share surface for THE 95% WINDOW, so the referral code has to ride
 * every door off it. Same stash as the rest of the site (lib/ref-stash,
 * key "wa_ref"): an explicit ?ref= in the URL is stashed and always
 * wins; otherwise the earlier stash applies. The CTAs carry the code
 * as ?ref= into /build, whose own stash/apply flow picks it up from
 * there. The share box pre-fills with the visitor's code (arrival ref
 * or stash) and builds the link they hand out — all client-side, no
 * login.
 */

const CODE_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

function cleanCode(raw: string | null | undefined): string {
  if (!raw) return "";
  const value = raw.trim();
  return CODE_PATTERN.test(value) ? value : "";
}

export function webinarShareUrl(code: string): string {
  const base = "https://www.plunderandriffle.com/webinar";
  return code ? `${base}?ref=${encodeURIComponent(code)}` : base;
}

function useWebinarRef() {
  const [code, setCode] = useState("");
  useEffect(() => {
    let active = true;
    // Explicit ?ref= is stashed first (and always wins), then the
    // effective code is whatever the stash now holds. Read back in a
    // promise callback — the same shape /build uses for its stash
    // reads — so the state sync is async, not a render-time read of
    // localStorage (which the server render cannot see).
    stashRefFromUrl();
    void Promise.resolve().then(() => {
      if (active) setCode(cleanCode(readStashedRef()));
    });
    return () => {
      active = false;
    };
  }, []);
  return code;
}

function buildHref(code: string) {
  return code ? `/build?ref=${encodeURIComponent(code)}` : "/build";
}

export function WebinarStartButton({ label = "Start your agent", compact = false }: { label?: string; compact?: boolean }) {
  const code = useWebinarRef();
  return (
    <Button
      asChild
      size="lg"
      className={compact ? "h-10 rounded-full px-5 font-semibold shadow-[var(--de-shadow-soft)]" : "h-14 rounded-full px-9 text-base font-bold shadow-[var(--de-shadow-soft)]"}
    >
      <Link href={buildHref(code)}>{label}</Link>
    </Button>
  );
}

export function WebinarShareBox() {
  const arrivedCode = useWebinarRef();
  const [code, setCode] = useState("");
  const [touched, setTouched] = useState(false);
  const [copied, setCopied] = useState(false);

  // Pre-fill with the code the visitor arrived with (or had stashed),
  // until they type their own.
  const effectiveCode = touched ? cleanCode(code) : arrivedCode;
  const shareUrl = webinarShareUrl(effectiveCode);

  async function copy() {
    let ok = false;
    try {
      await navigator.clipboard.writeText(shareUrl);
      ok = true;
    } catch {
      // Clipboard API can refuse (permissions, non-secure context) —
      // fall back to the selection-based copy so the button still
      // does its one job.
      try {
        const area = document.createElement("textarea");
        area.value = shareUrl;
        area.style.position = "fixed";
        area.style.opacity = "0";
        document.body.appendChild(area);
        area.select();
        ok = document.execCommand("copy");
        document.body.removeChild(area);
      } catch {
        ok = false;
      }
    }
    if (ok) {
      setCopied(true);
      window.setTimeout(() => setCopied(false), 2500);
    }
  }

  return (
    <div className="rounded-3xl border border-border bg-card p-[22px] shadow-[var(--de-shadow-soft)]">
      <h3 className="font-display text-[19px] font-extrabold">Share this webinar with your code</h3>
      <p className="mt-1.5 text-sm text-muted-foreground">
        Send it to the one person you know who is still on the sidelines. Your code rides the link —
        and it rides their Start button when they land.
      </p>
      <div className="mt-4 flex flex-col gap-3 sm:flex-row">
        <label className="flex-1">
          <span className="sr-only">Your referral code</span>
          <input
            type="text"
            inputMode="text"
            autoComplete="off"
            placeholder="Your referral code"
            value={touched ? code : arrivedCode}
            onChange={(event) => {
              setTouched(true);
              setCode(event.target.value);
            }}
            className="h-12 w-full rounded-full border border-border bg-white px-5 font-mono text-sm text-foreground shadow-[var(--de-shadow-soft)] outline-none placeholder:text-muted-foreground focus:border-primary"
          />
        </label>
        <Button type="button" size="lg" onClick={copy} className="h-12 rounded-full px-6 font-semibold shadow-[var(--de-shadow-soft)]">
          {copied ? "Copied" : "Copy my link"}
        </Button>
      </div>
      <p className="mt-3 font-mono text-[13px] break-all text-muted-foreground" aria-live="polite">
        {shareUrl}
      </p>
    </div>
  );
}

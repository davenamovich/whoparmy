import { useEffect, useState } from "react";
import { captureRef } from "@/lib/referral-links";
import { fetchReferralPage } from "@/lib/referral-pages";

/**
 * The button link for a hand-built partner page (/polyshares, /amelia, /agent37): the house link on
 * the server and for a plain visit, and the referring member's own saved link when the visitor came
 * in on their ?ref= (or still has one stored). Same resolving the template pages get from the store
 * (bot/src/lib/referral-pages-store.ts pickReferralHref), so every partner page credits the member
 * who shared it. One request per page, however many buttons it has.
 */
const cache = new Map<string, Promise<string | null>>();

function memberHref(slug: string, ref: string): Promise<string | null> {
  const key = `${slug}|${ref}`;
  let hit = cache.get(key);
  if (!hit) {
    hit = fetchReferralPage(slug, ref).then(
      (p) => (p?.fromReferrer && /^https:\/\//i.test(p.href) ? p.href : null),
      () => null,
    );
    cache.set(key, hit);
    // A miss may be a passing outage: don't keep it, so the next button asks again.
    void hit.then((own) => {
      if (!own) cache.delete(key);
    });
  }
  return hit;
}

export function useReferralHref(slug: string, houseHref: string): string {
  const [href, setHref] = useState(houseHref);
  useEffect(() => {
    const ref = captureRef();
    if (!ref) return;
    let live = true;
    void memberHref(slug, ref).then((own) => {
      if (live && own) setHref(own);
    });
    return () => {
      live = false;
    };
  }, [slug]);
  return href;
}

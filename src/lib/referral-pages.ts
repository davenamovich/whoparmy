/**
 * Referral pages on the site: the homepage offers slider and every /<slug> partner page
 * (bot/src/lib/referral-pages-store.ts is the source). The API resolves each button link for the
 * visitor: a member's own saved link when they came in on that member's ?ref=, else the house link.
 */
import { BOT_API_URL } from "@/lib/bot-api";

export interface ReferralPageCopy {
  eyebrow: string;
  headline: string;
  accent: string;
  lede: string;
  chips: string[];
  ctaLabel: string;
  /** Optional quiet line under the hero button: "<text> <label>", the label linked. */
  aside?: { text: string; label: string; href: string } | null;
  /** Optional invite code shown in the hero with a copy button. */
  code?: { label: string; value: string; note: string } | null;
  factsTag: string;
  facts: { n: string; d: string }[];
  stageCaption: string;
  stepsTitle: string;
  stepsAccent: string;
  steps: { t: string; d: string }[];
  howTo: { title: string; accent: string; lede: string; commands: { cmd: string; note: string }[] } | null;
  faq: { q: string; a: string }[];
  closeTitle: string;
  closeAccent: string;
  closeLede: string;
}

export interface PublicReferralPage {
  slug: string;
  name: string;
  note: string;
  logo: string;
  lane: "web2" | "web3";
  kind: "template" | "custom";
  path: string;
  href: string;
  fromReferrer: boolean;
  disclosure: string;
  copy: ReferralPageCopy | null;
}

/** The admin shape (adds status, the house link and the member step). */
export interface AdminReferralPage extends Omit<PublicReferralPage, "path" | "fromReferrer"> {
  memberStep: string;
  status: "live" | "hidden";
  source: "seed" | "admin" | "ai";
  updatedAt: string;
}

const q = (ref?: string | null) => (ref ? `?ref=${encodeURIComponent(ref)}` : "");

async function getJson<T>(path: string): Promise<T | null> {
  const r = await fetch(`${BOT_API_URL}${path}`, { headers: { Accept: "application/json" } }).catch(() => null);
  if (!r || !r.ok) return null;
  return ((await r.json().catch(() => null)) as T | null) ?? null;
}

/** Every live page, slider order. Empty on any failure (the slider just hides). */
export async function fetchReferralPages(ref?: string | null): Promise<PublicReferralPage[]> {
  const body = await getJson<{ pages?: PublicReferralPage[] }>(`/api/referral-pages${q(ref)}`);
  return Array.isArray(body?.pages) ? body.pages : [];
}

/** One live page, or null (hidden, unknown, or the API is down). */
export async function fetchReferralPage(slug: string, ref?: string | null): Promise<PublicReferralPage | null> {
  if (!/^[a-z0-9-]{1,40}$/.test(slug)) return null;
  const body = await getJson<{ page?: PublicReferralPage }>(`/api/referral-pages/${slug}${q(ref)}`);
  return body?.page ?? null;
}

/** The standard disclosure. Who the referrer is depends on whose link the button carries. */
export function referralDisclosure(page: Pick<PublicReferralPage, "name" | "disclosure" | "fromReferrer">): string {
  if (page.disclosure) return page.disclosure;
  return page.fromReferrer
    ? `The member who shared this page is a referrer. If you sign up through this link, they may receive a referral reward from ${page.name}. Plunder & Riffle is not ${page.name} and has no partnership with them.`
    : `Plunder & Riffle is a referrer. If you sign up through this link, we may receive a referral reward from ${page.name}. We're not ${page.name} and have no partnership with them.`;
}

/** A Telegram deep link (?start=ref_<id>) re-pointed at the visitor's referrer, so they get the credit. */
export function withStartRef(href: string, ref?: string | null): string {
  if (!ref || !/^\d{3,20}$/.test(ref)) return href;
  return href.replace(/([?&]start=ref_)\d+/, `$1${ref}`);
}

/** A P&R page link that keeps the visitor's ref, so the next page credits the same member. */
export function withRef(path: string, ref?: string | null): string {
  return ref ? `${path}${path.includes("?") ? "&" : "?"}ref=${encodeURIComponent(ref)}` : path;
}

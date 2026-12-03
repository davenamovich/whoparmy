/**
 * What the beveled phone may load, as GET /api/home/campaign-phones sends it.
 * A bad href is dropped so the phone never iframes it. The bot is the one that
 * chooses link-over-daily (bot/src/lib/home-daily/campaign-phones.ts).
 */

export const PHONE_SLOTS = ["home", "amelia", "polyshares", "fishaudio", "agent37", "dhmedia", "freebuff", "temu"] as const;
export type PhoneSlot = (typeof PHONE_SLOTS)[number];

export interface PhoneView {
  href: string;
  kind: "video" | "page";
  source: "link" | "daily";
  date: string;
  dateLabel: string;
  title: string;
  line: string;
}

const text = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/** https without credentials, or a same-site path. */
export function safePhoneHref(raw: unknown): string {
  const s = text(raw, 600);
  if (!s) return "";
  if (s.startsWith("/")) return /^\/(?!\/)[A-Za-z0-9/_.?=&%~+-]*$/.test(s) ? s : "";
  if (!/^https:\/\/\S+$/i.test(s) || /^https:\/\/[^/\s]*@/i.test(s)) return "";
  return s;
}

export function pickPhone(json: unknown, slot: PhoneSlot): PhoneView | null {
  const phones = (json as { phones?: Record<string, unknown> } | null)?.phones;
  const raw = phones?.[slot];
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  const href = safePhoneHref(row["href"]);
  if (!href) return null;
  const source = row["source"] === "link" || row["source"] === "daily" ? row["source"] : null;
  if (!source) return null;
  return {
    href,
    kind: row["kind"] === "video" ? "video" : "page",
    source,
    date: text(row["date"], 10),
    dateLabel: text(row["dateLabel"], 40),
    title: text(row["title"], 100),
    line: text(row["line"], 200),
  };
}

/** Visitor-facing line under the phone. A pinned link is not described as the daily page. */
export function phoneCaption(view: PhoneView | null): string {
  if (!view) return "Save a link for this phone.";
  if (view.source === "link") return "The page set for this phone.";
  if (view.dateLabel) return `New today · ${view.dateLabel}`;
  return view.title || "A new page every day.";
}

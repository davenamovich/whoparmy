/**
 * The daily welcome video's data, as the page reads it from GET /api/home/daily-welcome
 * (bot/src/lib/home-daily). Pure: validates what the bot sent so a bad or empty reply just
 * leaves the static welcome video in place.
 */

export interface DailyWelcome {
  date: string;
  dateLabel: string;
  title: string;
  line: string;
  tryIt: { label: string; href: string };
  mp4Url: string;
  /** Set by an operator in /admin (Home page video), not made by the daily job. */
  pinned: boolean;
}

interface RawWelcome {
  pinned?: unknown;
  mp4Url?: unknown;
  date?: unknown;
  dateLabel?: unknown;
  title?: unknown;
  line?: unknown;
  tryIt?: { href?: unknown; label?: unknown } | null;
}

const text = (v: unknown, max: number): string =>
  typeof v === "string" ? v.trim().slice(0, max) : "";

/** Only an https MP4, a date and a title make a usable welcome; a link target must stay on the site. */
export function pickDaily(json: unknown): DailyWelcome | null {
  const w = (json as { welcome?: RawWelcome | null } | null)?.welcome;
  if (!w || typeof w !== "object") return null;
  const mp4Url = text(w.mp4Url, 600);
  const date = text(w.date, 10);
  const title = text(w.title, 100);
  if (!/^https:\/\/\S+$/i.test(mp4Url) || !/^\d{4}-\d{2}-\d{2}$/.test(date) || !title) return null;
  const t = w.tryIt ?? {};
  const href = text(t.href, 80);
  return {
    date,
    dateLabel: text(w.dateLabel, 40) || date,
    title,
    line: text(w.line, 200),
    tryIt: {
      label: text(t.label, 40) || "Try it free",
      href: /^(#[a-z0-9_-]+|\/[a-z0-9/_-]*)$/i.test(href) ? href : "#try",
    },
    mp4Url,
    pinned: w.pinned === true,
  };
}

/** `#t=0.1` makes the browser paint a frame as the poster without downloading the video. */
export function posterFrame(mp4Url: string): string {
  return mp4Url.includes("#") ? mp4Url : `${mp4Url}#t=0.1`;
}

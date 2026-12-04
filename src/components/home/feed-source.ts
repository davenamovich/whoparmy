/**
 * The hero phone's feed: real creations from the wall (/api/wall/feed), the Meme Engine
 * (/api/xaiver/recent) and Jobless Joe (fetchRecent("joblessjoe")), merged newest first.
 * Pure: no fetches here (feed-phone.tsx does those), so it's tested (feed-source.test.ts).
 *
 * Type labels come from each item's format. There is no MULTILINGUAL label: no feed says what
 * language an item is in yet, so we'd be guessing (Homepage redesign plan, Stage 3).
 */
import type { WallFeedPost } from "@/lib/bot-api";
import type { EntryDto } from "@/lib/meme-war-campaign";

export type FeedType = "VIDEO" | "SONG" | "MEME" | "STORY" | "POST";

export interface FeedItem {
  id: string;
  title: string;
  type: FeedType;
  /** The creation's page; always http(s). */
  url: string;
  handle: string | null;
  /** ms since epoch. */
  createdAt: number;
  /** Something the phone can play in place; otherwise the item opens its page. */
  media: { kind: "video" | "audio"; src: string } | null;
}

const VIDEO = new Set(["video", "videos", "ai-video", "pov-short", "clip-hybrid", "audio-letter"]);
const SONG = new Set(["song", "songs", "audioscript", "wav", "voicemail"]);
const MEME = new Set([
  "meme",
  "single_meme",
  "single-meme",
  "split_meme",
  "image",
  "jpeg",
  "square",
  "carousel",
  "before-after",
  "hybrid",
]);
const STORY = new Set(["story", "slideshow", "hybrid-slideshow"]);

export function typeFor(format: string | null | undefined): FeedType {
  const f = String(format ?? "")
    .trim()
    .toLowerCase();
  if (VIDEO.has(f)) return "VIDEO";
  if (SONG.has(f)) return "SONG";
  if (MEME.has(f)) return "MEME";
  if (STORY.has(f)) return "STORY";
  return "POST";
}

/**
 * What the home phone shows as examples (Dave, 2026-10-27): single-page memes and video clips a
 * visitor takes in at a glance. Audio (songs, audio-script, voicemail, audio letters),
 * multi-page carousels, stories and plain posts stay off it.
 */
export function isExampleFormat(format: string | null | undefined): boolean {
  const f = String(format ?? "")
    .trim()
    .toLowerCase();
  const type = typeFor(f);
  if (type === "MEME") return f !== "carousel";
  if (type === "VIDEO") return f !== "audio-letter";
  return false;
}

function httpUrl(u: string | null | undefined): string | null {
  if (!u) return null;
  try {
    const url = new URL(u);
    return url.protocol === "https:" || url.protocol === "http:" ? url.href : null;
  } catch {
    return null;
  }
}

const dir = (u: string) => (u.endsWith("/") ? u : `${u}/`);

/**
 * Where a page keeps its playable file. Rendered video pages carry ralph.mp4 (the same
 * convention as classifyForPhone); audio-script and /songs pages carry song.mp3 (checked on live
 * pages, 2026-10-24). "hybrid" pages are GIF memes, not video. Other formats open their page.
 */
function mediaFor(type: FeedType, format: string, pageUrl: string): FeedItem["media"] {
  if (/\.mp4(\?.*)?$/i.test(pageUrl)) return { kind: "video", src: pageUrl };
  if (type === "VIDEO") return { kind: "video", src: `${dir(pageUrl)}ralph.mp4` };
  if (["audioscript", "songs"].includes(format.trim().toLowerCase()))
    return { kind: "audio", src: `${dir(pageUrl)}song.mp3` };
  return null;
}

export function fromWall(p: WallFeedPost): FeedItem | null {
  const url = httpUrl(p.pageUrl);
  if (!url || !p.title || !isExampleFormat(p.format)) return null;
  const type = typeFor(p.format);
  return {
    id: `wall:${p.id}`,
    title: p.title,
    type,
    url,
    handle: p.handle || null,
    createdAt: Number(p.createdAt) || 0,
    media: mediaFor(type, p.format, url),
  };
}

export function fromEntry(e: EntryDto, source: string): FeedItem | null {
  const url = httpUrl(e.contentUrl);
  const title = (e.title || e.caption || "").trim();
  if (!url || !title) return null;
  if (e.contentType !== "video" && e.contentType !== "image") return null;
  const type = e.contentType === "video" ? "VIDEO" : "MEME";
  return {
    id: `${source}:${e.id}`,
    title: title.length > 90 ? `${title.slice(0, 89)}…` : title,
    type,
    url,
    handle: e.username ? `@${e.username.replace(/^@/, "")}` : null,
    createdAt: Date.parse(e.createdAt) || 0,
    media: mediaFor(type, "", url),
  };
}

/** Older creations stay off the phone, so it reads as live (Dave, 2026-10-24). */
export const FEED_MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

/**
 * Newest first, one row per page, at most 7 days old, without pages that have already expired
 * (temp /m/ pages go after ~24h; pass isStaleTempPage). Empty means nothing recent: the phone
 * shows samples.
 */
export function mergeFeed(
  lists: (FeedItem | null)[][],
  isStale: (url: string, createdAt: number) => boolean,
  { limit = 8, now = Date.now() }: { limit?: number; now?: number } = {},
): FeedItem[] {
  const seen = new Set<string>();
  const out: FeedItem[] = [];
  const all = lists
    .flat()
    .filter((i): i is FeedItem => !!i && i.createdAt > 0 && now - i.createdAt <= FEED_MAX_AGE_MS);
  all.sort((a, b) => b.createdAt - a.createdAt);
  for (const item of all) {
    const key = item.url.replace(/\/+$/, "");
    if (seen.has(key) || isStale(item.url, item.createdAt)) continue;
    seen.add(key);
    out.push(item);
    if (out.length >= limit) break;
  }
  return out;
}

/** Ids in `next` that weren't in `prev` (nothing is "new" on the first load). */
export function newIds(prev: FeedItem[] | null, next: FeedItem[]): Set<string> {
  if (!prev) return new Set();
  const had = new Set(prev.map((i) => i.id));
  return new Set(next.filter((i) => !had.has(i.id)).map((i) => i.id));
}

/** "just now", "5m ago", "3h ago", "2d ago". */
export function ago(at: number, now: number): string {
  const m = Math.max(0, Math.round((now - at) / 60_000));
  if (m < 1) return "just now";
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
}

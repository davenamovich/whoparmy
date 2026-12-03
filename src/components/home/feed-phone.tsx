"use client";

/**
 * The live feed inside the hero phone (Stage 3). Polls every 30 s and when the tab comes back,
 * like the countdown page's useFeed. A new item slides in with a short highlight.
 *
 * States: loading ("Loading real creations…"), live (real items from the last 7 days only),
 * sample (nothing that recent, or no source answered on the first load: sample-feed.ts under a
 * SAMPLE CONTENT bar). A failed poll after a live load keeps the live list; samples are never
 * mixed into it.
 *
 * One creation at a time, five seconds each: the phone streams instead of listing. Tapping a video
 * or song plays it in the phone, which pauses the stream; anything else opens its page in a new tab.
 */
import { useEffect, useRef, useState } from "react";
import { getWallFeed } from "@/lib/bot-api";
import { fetchEngineSamples, fetchRecent, isStaleTempPage } from "@/lib/meme-war-campaign";
import { ago, fromEntry, fromWall, mergeFeed, newIds, type FeedItem } from "./feed-source";
import { sampleFeed } from "./sample-feed";

const POLL_MS = 30_000;
const HIGHLIGHT_MS = 4_000;

export type FeedStatus = "loading" | "live" | "sample";

export interface HomeFeed {
  status: FeedStatus;
  items: FeedItem[];
  /** Ids that arrived on the last poll. */
  fresh: Set<string>;
}

/** A source that hangs is treated as empty, so one slow feed never holds the phone on "Loading". */
const SOURCE_TIMEOUT_MS = 8_000;
function capped<T>(p: Promise<T>): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      window.setTimeout(() => reject(new Error("timeout")), SOURCE_TIMEOUT_MS),
    ),
  ]);
}

/** null = no source answered (a network problem, not "nothing recent"). */
async function loadAll(): Promise<FeedItem[] | null> {
  const [wall, engine, joe] = await Promise.allSettled([
    capped(getWallFeed(24)),
    capped(fetchEngineSamples(12)),
    capped(fetchRecent("joblessjoe", 12)),
  ]);
  const wallItems = wall.status === "fulfilled" ? (wall.value.posts ?? []).map(fromWall) : [];
  const engineItems =
    engine.status === "fulfilled" ? engine.value.map((e) => fromEntry(e, "engine")) : [];
  const joeItems =
    joe.status === "fulfilled" && joe.value.ok
      ? joe.value.data.map((e) => fromEntry(e, "joe"))
      : [];
  // The helpers return error envelopes rather than throwing. fetchEngineSamples gives [] on
  // failure, so an empty engine list counts as no answer.
  const answered =
    (wall.status === "fulfilled" && Array.isArray(wall.value.posts)) ||
    (engine.status === "fulfilled" && engine.value.length > 0) ||
    (joe.status === "fulfilled" && joe.value.ok);
  if (!answered) return null;
  return mergeFeed([wallItems, engineItems, joeItems], isStaleTempPage);
}

export function useHomeFeed(): HomeFeed {
  const [feed, setFeed] = useState<HomeFeed>({ status: "loading", items: [], fresh: new Set() });
  const live = useRef<FeedItem[] | null>(null);
  useEffect(() => {
    let alive = true;
    let clearFresh = 0;
    const load = async () => {
      const items = await loadAll().catch(() => null);
      if (!alive) return;
      // A failed poll keeps the live list; an answer with nothing from the last 7 days switches
      // to samples.
      if (!items && live.current) return;
      if (!items?.length) {
        live.current = null;
        setFeed({ status: "sample", items: sampleFeed(Date.now()), fresh: new Set() });
        return;
      }
      const fresh = newIds(live.current, items);
      live.current = items;
      setFeed({ status: "live", items, fresh });
      if (fresh.size) {
        window.clearTimeout(clearFresh);
        clearFresh = window.setTimeout(
          () => alive && setFeed((f) => ({ ...f, fresh: new Set() })),
          HIGHLIGHT_MS,
        );
      }
    };
    void load();
    const t = window.setInterval(load, POLL_MS);
    const onVis = () => document.visibilityState === "visible" && void load();
    document.addEventListener("visibilitychange", onVis);
    return () => {
      alive = false;
      window.clearInterval(t);
      window.clearTimeout(clearFresh);
      document.removeEventListener("visibilitychange", onVis);
    };
  }, []);
  return feed;
}

const ICON: Record<FeedItem["type"], string> = {
  VIDEO: "▶",
  SONG: "♪",
  MEME: "☺",
  STORY: "❏",
  POST: "✎",
};

/** One creation at a time, a new one every STREAM_MS - the phone streams, it does not list. */
export const STREAM_MS = 5_000;

export function FeedScreen({ feed }: { feed: HomeFeed }) {
  const [playing, setPlaying] = useState<FeedItem | null>(null);
  const [index, setIndex] = useState(0);
  const count = feed.items.length;
  const i = count ? Math.min(index, count - 1) : 0;
  const item = feed.items[i];

  // The clock only runs while nothing is playing: a video or a song holds its own screen.
  useEffect(() => {
    if (playing || count < 2) return;
    const t = window.setInterval(() => setIndex((n) => (n + 1) % count), STREAM_MS);
    return () => window.clearInterval(t);
  }, [playing, count]);

  // A poll that shortens the list can leave the index past the end.
  useEffect(() => {
    if (count && index >= count) setIndex(0);
  }, [count, index]);

  const now = Date.now();
  return (
    <div className="ph-screen">
      <div className="ph-screen-head">
        <span>THE MEME ENGINE</span>
        {feed.status === "live" && (
          <span className="ph-live">
            <i aria-hidden="true" /> LIVE
          </span>
        )}
      </div>
      {feed.status === "sample" && (
        <div className="ph-sample ph-sample-bar">SAMPLE CONTENT · examples, not real posts</div>
      )}
      {playing?.media ? (
        <Player item={playing} onBack={() => setPlaying(null)} />
      ) : feed.status === "loading" ? (
        <p className="ph-feed-status" role="status">
          Loading real creations…
        </p>
      ) : item ? (
        <div className="ph-stream">
          <div className="ph-stream-card" key={item.id}>
            <b aria-hidden="true">{ICON[item.type]}</b>
            <span className="ph-stream-meta">
              {item.type}
              <em> · {item.url ? ago(item.createdAt, now) : "sample"}</em>
            </span>
            <p className="ph-stream-title">{item.title}</p>
            <div className="ph-stream-actions">
              {item.media && (
                <button
                  type="button"
                  className="ph-stream-btn"
                  onClick={() => setPlaying(item)}
                  aria-label={`Play ${item.type.toLowerCase()}: ${item.title}`}
                >
                  ▶ Play here
                </button>
              )}
              {item.url && (
                <a className="ph-stream-btn" href={item.url} target="_blank" rel="noopener noreferrer">
                  Open ↗
                </a>
              )}
            </div>
          </div>
          <div className="ph-stream-foot">
            <span className="ph-dots" aria-hidden="true">
              {feed.items.map((x, n) => (
                <i key={x.id} className={n === i ? "on" : undefined} />
              ))}
            </span>
            <span>
              {i + 1}/{count}
            </span>
          </div>
          <div className="ph-stream-bar" aria-hidden="true">
            <i key={item.id} />
          </div>
        </div>
      ) : null}
    </div>
  );
}

function Player({ item, onBack }: { item: FeedItem; onBack: () => void }) {
  const [failed, setFailed] = useState(false);
  const media = item.media!;
  return (
    <div className="ph-player">
      <button type="button" className="ph-back ph-mono" onClick={onBack}>
        ← Feed
      </button>
      <p className="ph-player-title">
        <span>{item.type}</span>
        {item.title}
      </p>
      {failed ? (
        <p className="ph-feed-status">Can't play it here.</p>
      ) : media.kind === "video" ? (
        <video src={media.src} controls autoPlay playsInline onError={() => setFailed(true)} />
      ) : (
        <audio src={media.src} controls autoPlay onError={() => setFailed(true)} />
      )}
      <a className="ph-open" href={item.url} target="_blank" rel="noopener noreferrer">
        Open the full page ↗
      </a>
    </div>
  );
}

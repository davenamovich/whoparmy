"use client";

/**
 * The beveled phone shared by /, /amelia, /polyshares and /agent37.
 *
 * It asks GET /api/home/campaign-phones and plays only the link saved for that
 * slot. Nothing here substitutes the daily welcome.
 *
 * Under the phone is a control bar: play/pause, mute, scrub and replay for a video,
 * reload and open for a page. When the video ends, the screen rolls into the meme
 * stream (the home hero's live feed, feed-phone.tsx), with a button to watch again.
 * A slot with no saved link, or no slot at all (/agent37), shows the stream.
 */
import { useEffect, useRef, useState } from "react";
import { BeveledPhone } from "@/components/pr-wall/beveled-phone";
import { BOT_API_URL } from "@/lib/bot-api";
import { phoneCaption, pickPhone, type PhoneSlot, type PhoneView } from "@/lib/campaign-phone";
import { posterFrame } from "@/components/home/daily-welcome";
import { FeedScreen, useHomeFeed } from "@/components/home/feed-phone";

/** The feed screen's look, from home.css, scoped here so pages that don't link home.css get it. */
const STREAM_CSS = `
.cp-phone{--ph-bg-2:#0b0b0b;--ph-surface:#1a1a1a;--ph-fg:#fff;--ph-muted:#a3a3a3;--ph-y:#ffd700;--ph-b:#00e5ff;
  --ph-sans:"Space Grotesk",system-ui,sans-serif;--ph-mono:"IBM Plex Mono",ui-monospace,monospace}
.cp-phone .ph-mono{font-family:var(--ph-mono);letter-spacing:.08em;text-transform:uppercase}
.cp-phone .ph-screen{box-sizing:border-box;height:100%;display:flex;flex-direction:column;gap:10px;padding:46px 12px 14px;background:var(--ph-bg-2);color:var(--ph-fg);font-family:var(--ph-sans);overflow:hidden;text-align:left}
.cp-phone .ph-screen *{box-sizing:border-box}
.cp-phone .ph-screen p{margin:0}
.cp-phone .ph-screen-head{display:flex;justify-content:space-between;align-items:center;font:600 10px/1 var(--ph-mono);letter-spacing:.08em;color:var(--ph-muted);padding-inline:2px}
.cp-phone .ph-sample{color:#000;background:var(--ph-y);border-radius:4px;padding:3px 6px;font:700 10px/1.2 var(--ph-mono);letter-spacing:.08em}
.cp-phone .ph-sample-bar{text-align:center;padding:6px}
.cp-phone .ph-live{display:inline-flex;align-items:center;gap:5px;color:var(--ph-b)}
.cp-phone .ph-live i{width:6px;height:6px;border-radius:50%;background:var(--ph-b);box-shadow:0 0 8px var(--ph-b);animation:cp-pulse 1.6s ease-in-out infinite}
@keyframes cp-pulse{50%{opacity:.35}}
.cp-phone .ph-feed-status{color:var(--ph-muted);font-size:13px;padding:14px 4px}
.cp-phone .ph-stream{display:flex;flex-direction:column;gap:10px;flex:1;min-height:0}
.cp-phone .ph-stream-card{display:flex;flex-direction:column;gap:10px;flex:1;min-height:0;justify-content:center;background:var(--ph-surface);border-radius:16px;padding:18px 14px;animation:cp-slide-in .5s ease-out}
.cp-phone .ph-stream-card b{display:grid;place-items:center;width:44px;height:44px;border-radius:12px;font-size:20px;background:#262626}
.cp-phone .ph-stream-meta{font:600 9px/1 var(--ph-mono);letter-spacing:.1em;color:var(--ph-y)}
.cp-phone .ph-stream-meta em{font-style:normal;color:var(--ph-muted)}
.cp-phone .ph-stream-title{font-size:15px;line-height:1.35;color:var(--ph-fg);display:-webkit-box;-webkit-line-clamp:6;-webkit-box-orient:vertical;overflow:hidden}
.cp-phone .ph-stream-actions{display:flex;flex-wrap:wrap;gap:6px;margin-top:auto}
.cp-phone .ph-stream-btn{all:unset;cursor:pointer;padding:8px 10px;border-radius:999px;background:var(--ph-y);color:#000;font:700 10px/1 var(--ph-mono);letter-spacing:.08em;text-transform:uppercase}
.cp-phone a.ph-stream-btn{background:transparent;color:var(--ph-b)}
.cp-phone .ph-stream-btn:focus-visible{outline:2px solid var(--ph-fg);outline-offset:2px}
.cp-phone .ph-stream-foot{display:flex;align-items:center;justify-content:space-between;gap:8px;font:600 9px/1 var(--ph-mono);color:var(--ph-muted)}
.cp-phone .ph-dots{display:inline-flex;gap:4px}
.cp-phone .ph-dots i{width:5px;height:5px;border-radius:50%;background:#3a3a3a}
.cp-phone .ph-dots i.on{background:var(--ph-y)}
.cp-phone .ph-stream-bar{height:2px;border-radius:2px;background:#262626;overflow:hidden}
.cp-phone .ph-stream-bar i{display:block;height:100%;background:var(--ph-b);transform-origin:left;animation:cp-stream-bar 5s linear forwards}
@keyframes cp-stream-bar{from{transform:scaleX(0)}to{transform:scaleX(1)}}
@keyframes cp-slide-in{from{opacity:0;transform:translateY(-12px)}}
.cp-phone .ph-player{display:flex;flex-direction:column;gap:10px;min-height:0}
.cp-phone .ph-back{all:unset;cursor:pointer;font-size:11px;color:var(--ph-muted)}
.cp-phone .ph-back:hover{color:var(--ph-fg)}
.cp-phone .ph-player-title{font-size:13px;line-height:1.35}
.cp-phone .ph-player-title span{display:block;font:600 9px/1 var(--ph-mono);letter-spacing:.1em;color:var(--ph-y);margin-bottom:5px}
.cp-phone .ph-player video{width:100%;max-height:330px;border-radius:12px;background:#000;object-fit:contain}
.cp-phone .ph-player audio{width:100%}
.cp-phone .ph-open{font-size:12px;color:var(--ph-b)!important}
`;

const CSS = `
.cp-phone{margin:0;display:grid;justify-items:center;gap:12px}
.cp-phone figcaption{max-width:260px;margin:0;text-align:center;font-size:13px;line-height:1.4;color:#6e6e73}
.cp-phone .cp-video{width:100%;height:100%;object-fit:cover;background:#000;cursor:pointer;display:block}
.cp-bar{display:flex;flex-wrap:wrap;align-items:center;justify-content:center;gap:6px;width:280px;max-width:100%}
.cp-btn{all:unset;box-sizing:border-box;display:inline-flex;align-items:center;justify-content:center;gap:6px;min-width:44px;min-height:40px;padding:8px 12px;border-radius:999px;background:#fff;border:1px solid #d2d2d7;color:#1d1d1f;font:600 13px/1 Inter,system-ui,sans-serif;cursor:pointer;transition:border-color .15s,transform .15s}
.cp-btn:hover{border-color:#1d1d1f}
.cp-btn:active{transform:scale(.96)}
.cp-btn:focus-visible{outline:2px solid #1d1d1f;outline-offset:2px}
.cp-btn.on{background:#1d1d1f;border-color:#1d1d1f;color:#fff}
.cp-scrub{flex:1 1 100%;width:100%;margin:2px 0 0;accent-color:#1d1d1f;height:20px;cursor:pointer}
`;

type Mode = "main" | "stream";

function StreamScreen() {
  const feed = useHomeFeed();
  return (
    <BeveledPhone contentType="children" active lazy={false} width={280} title="The meme stream" deviceColor="titanium-dark">
      <FeedScreen feed={feed} />
    </BeveledPhone>
  );
}

const fmt = (s: number) => {
  if (!Number.isFinite(s) || s < 0) return "0:00";
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, "0")}`;
};

function VideoPhone({
  view,
  autoPlay,
  onEnded,
  onStream,
}: {
  view: PhoneView;
  autoPlay: boolean;
  onEnded: () => void;
  onStream: () => void;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(false);
  const [t, setT] = useState(0);
  const [dur, setDur] = useState(0);

  const toggle = () => {
    const v = ref.current;
    if (!v) return;
    if (v.paused) void v.play().catch(() => {});
    else v.pause();
  };
  const replay = () => {
    const v = ref.current;
    if (!v) return;
    v.currentTime = 0;
    void v.play().catch(() => {});
  };
  const mute = () => {
    const v = ref.current;
    if (!v) return;
    v.muted = !v.muted;
    setMuted(v.muted);
  };

  return (
    <>
      <BeveledPhone contentType="children" active lazy={false} width={280} title={view.title || "Today's page"} deviceColor="titanium-dark">
        <video
          ref={ref}
          className="cp-video"
          src={posterFrame(view.href)}
          playsInline
          autoPlay={autoPlay}
          preload="metadata"
          onClick={toggle}
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onTimeUpdate={(e) => setT(e.currentTarget.currentTime)}
          onLoadedMetadata={(e) => setDur(e.currentTarget.duration)}
          onEnded={() => {
            setPlaying(false);
            onEnded();
          }}
        />
      </BeveledPhone>
      <div className="cp-bar" role="group" aria-label="Video controls">
        <button type="button" className="cp-btn on" onClick={toggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? "❚❚ Pause" : "▶ Play"}
        </button>
        <button type="button" className="cp-btn" onClick={mute} aria-label={muted ? "Unmute" : "Mute"} aria-pressed={muted}>
          {muted ? "🔇" : "🔊"}
        </button>
        <button type="button" className="cp-btn" onClick={replay} aria-label="Replay from the start">
          ↺
        </button>
        <button type="button" className="cp-btn" onClick={onStream}>
          Meme stream →
        </button>
        <input
          className="cp-scrub"
          type="range"
          min={0}
          max={dur || 0}
          step={0.1}
          value={Math.min(t, dur || 0)}
          aria-label="Seek"
          aria-valuetext={`${fmt(t)} of ${fmt(dur)}`}
          onChange={(e) => {
            const v = ref.current;
            if (v) v.currentTime = Number(e.currentTarget.value);
          }}
        />
      </div>
    </>
  );
}

function PagePhone({ view, onStream }: { view: PhoneView; onStream: () => void }) {
  const [n, setN] = useState(0);
  return (
    <>
      <BeveledPhone
        key={n}
        src={view.href}
        contentType="iframe"
        active
        lazy={false}
        silent
        width={280}
        title={view.title || "Today's page"}
        deviceColor="titanium-dark"
      />
      <div className="cp-bar" role="group" aria-label="Phone controls">
        <button type="button" className="cp-btn" onClick={() => setN((x) => x + 1)} aria-label="Reload the page">
          ↺ Reload
        </button>
        <a className="cp-btn" href={view.href} target="_blank" rel="noopener noreferrer">
          Open ↗
        </a>
        <button type="button" className="cp-btn on" onClick={onStream}>
          Meme stream →
        </button>
      </div>
    </>
  );
}

export function CampaignPhone({ slot }: { slot?: PhoneSlot }) {
  const [view, setView] = useState<PhoneView | null>(null);
  const [loaded, setLoaded] = useState(!slot);
  const [mode, setMode] = useState<Mode>("main");
  const [replayKey, setReplayKey] = useState(0);

  useEffect(() => {
    if (!slot) return;
    let live = true;
    const load = () => {
      void fetch(`${BOT_API_URL}/api/home/campaign-phones`, { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((j) => {
          if (live) setView(pickPhone(j, slot));
        })
        .catch(() => {})
        .finally(() => live && setLoaded(true));
    };
    load();
    const onShow = () => {
      if (document.visibilityState === "visible") load();
    };
    document.addEventListener("visibilitychange", onShow);
    return () => {
      live = false;
      document.removeEventListener("visibilitychange", onShow);
    };
  }, [slot]);

  const showStream = loaded && (!view || mode === "stream");
  const caption = showStream
    ? "The meme stream · live from the Meme Engine"
    : slot
      ? phoneCaption(view)
      : "";

  return (
    <figure className="cp-phone">
      <style>{STREAM_CSS + CSS}</style>
      {!loaded ? (
        <BeveledPhone contentType="children" active lazy={false} width={280} title="Loading" deviceColor="titanium-dark">
          <div style={{ height: "100%", background: "#0b0b0b" }} />
        </BeveledPhone>
      ) : showStream ? (
        <>
          <StreamScreen />
          {view && (
            <div className="cp-bar" role="group" aria-label="Phone controls">
              <button
                type="button"
                className="cp-btn on"
                onClick={() => {
                  setReplayKey((k) => k + 1);
                  setMode("main");
                }}
              >
                ↺ Watch again
              </button>
            </div>
          )}
        </>
      ) : view!.kind === "video" ? (
        <VideoPhone
          key={replayKey}
          view={view!}
          autoPlay={replayKey > 0}
          onEnded={() => setMode("stream")} onStream={() => setMode("stream")} />
      ) : (
        <PagePhone view={view!} onStream={() => setMode("stream")} />
      )}
      {caption && <figcaption>{caption}</figcaption>}
    </figure>
  );
}

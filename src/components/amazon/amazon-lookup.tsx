"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { cleanAmazonImage, isBannerImg } from "@/lib/amazon-image";
import {
  pollReview,
  searchAmazon,
  startReview,
  type ArticleCard,
  type Candidate,
  type ReviewStage,
} from "@/lib/amazon-articles";

const FALLBACK_STAGES: ReviewStage[] = [
  { key: "extract", label: "Product extraction", blurb: "Reading the Amazon listing." },
  { key: "normalize", label: "Product normalization", blurb: "Structuring the verified facts." },
  {
    key: "research",
    label: "Public research & reviewer sentiment",
    blurb: "Specs, review pages and complaints from across the web.",
  },
  {
    key: "angle",
    label: "Finding the angle",
    blurb: "What's actually funny (and true) about this product.",
  },
  {
    key: "write",
    label: "Editorial analysis, fact-check & content",
    blurb: "Verdict, scorecard, alternatives, meme and content kit.",
  },
  { key: "publish", label: "Rendered review", blurb: "Publishing the page." },
];
const EXAMPLES = [
  "headphones",
  "kitchen gadgets",
  "weird Amazon finds",
  "coffee equipment",
  "fitness gear",
  "desk accessories",
];

/**
 * Paste an Amazon link (or type a product) → watch the machine work → land on the review.
 * Cached products open instantly; new ones stream real pipeline stages from the API.
 */
export function AmazonLookup({ compact = false }: { compact?: boolean }) {
  const router = useRouter();
  const [value, setValue] = useState("");
  const [busy, setBusy] = useState(false);
  const [stage, setStage] = useState(-1);
  const [stages, setStages] = useState<ReviewStage[]>(FALLBACK_STAGES);
  const [error, setError] = useState("");
  const [found, setFound] = useState<{
    q: string;
    reviews: ArticleCard[];
    candidates: Candidate[];
  } | null>(null);
  const alive = useRef(true);
  useEffect(
    () => () => {
      alive.current = false;
    },
    [],
  );

  const open = (slug: string) => router.push(`/blog/amazon/${slug}`);

  async function run(input: string) {
    const v = input.trim();
    if (!v || busy) return;
    setBusy(true);
    setError("");
    setFound(null);
    try {
      const out = await startReview(v);
      if (out.status === "done") return void open(out.slug);
      if (out.status === "search") {
        const res = await searchAmazon(out.q);
        if (alive.current) setFound({ q: out.q, ...res });
        return;
      }
      setStage(0);
      for (let i = 0; i < 150 && alive.current; i++) {
        await new Promise((r) => setTimeout(r, 2000));
        const j = await pollReview(out.jobId);
        if (j.stages?.length) setStages(j.stages);
        setStage(j.stage);
        if (j.status === "done" && j.slug) return void open(j.slug);
        if (j.status === "error") throw new Error(j.error || "That one didn't work out.");
      }
      throw new Error("That's taking longer than usual. Try again in a minute.");
    } catch (e) {
      if (alive.current) setError((e as Error).message);
    } finally {
      if (alive.current) {
        setBusy(false);
        setStage(-1);
      }
    }
  }

  return (
    <div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void run(value);
        }}
        className="az-lookup"
      >
        <input
          className="az-input"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Paste an Amazon product link"
          aria-label="Amazon product link or product search"
          inputMode="url"
          autoCapitalize="off"
          autoCorrect="off"
          spellCheck={false}
        />
        <button className="az-btn" type="submit" disabled={busy || !value.trim()}>
          {busy ? "Working…" : "Review This →"}
        </button>
      </form>
      {!compact && (
        <p
          className="az-fine"
          style={{ marginTop: 14, display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}
        >
          <b>Try:</b>
          {EXAMPLES.map((x) => (
            <button
              key={x}
              type="button"
              className="az-chip"
              onClick={() => {
                setValue(x);
                void run(x);
              }}
            >
              {x}
            </button>
          ))}
        </p>
      )}
      {error && (
        <p className="az-err" role="alert">
          {error}
        </p>
      )}
      {found && (
        <div style={{ marginTop: 22 }}>
          {found.reviews.length > 0 && (
            <>
              <p className="az-eyebrow">Already reviewed for “{found.q}”</p>
              <div className="az-grid" style={{ marginTop: 12 }}>
                {found.reviews.map((r) => (
                  <FeedCard key={r.slug} p={r} />
                ))}
              </div>
            </>
          )}
          {found.candidates.length > 0 && (
            <>
              <p className="az-eyebrow" style={{ marginTop: 22 }}>
                Amazon matches — tap one to review it
              </p>
              <div style={{ display: "grid", gap: 8, marginTop: 12 }}>
                {found.candidates.map((c) => (
                  <button
                    key={c.asin}
                    className="az-card az-card hover"
                    style={{
                      textAlign: "left",
                      cursor: "pointer",
                      font: "inherit",
                      fontWeight: 700,
                    }}
                    onClick={() => void run(c.url)}
                  >
                    {c.title || c.asin} <span className="az-fine">→ review this</span>
                  </button>
                ))}
              </div>
            </>
          )}
          {found.reviews.length === 0 && found.candidates.length === 0 && (
            <p className="az-err">
              No matches for “{found.q}”. Paste the product's Amazon link instead — that always
              works.
            </p>
          )}
        </div>
      )}
      {stage >= 0 && <PipelineOverlay stages={stages} stage={stage} />}
    </div>
  );
}

/** Full-screen "show the machine working" overlay — driven by the real server-side stage. */
export function PipelineOverlay({ stages, stage }: { stages: ReviewStage[]; stage: number }) {
  useEffect(() => {
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = prev;
    };
  }, []);
  return (
    <div className="az-ov" role="dialog" aria-modal="true" aria-label="Building your review">
      <div
        className="az-ov-in az az-ovwrap"
        style={{ background: "transparent", color: "inherit" }}
      >
        <p className="az-eyebrow" style={{ textAlign: "center", color: "var(--gold)" }}>
          Plunder &amp; Riffle engine
        </p>
        <h2>Working on it.</h2>
        <p
          className="az-mono"
          style={{ textAlign: "center", opacity: 0.7, margin: 0, fontSize: 14 }}
        >
          {stages[stage]?.blurb}
        </p>
        <ol className="az-ov-steps">
          {stages.map((s, i) => (
            <li
              key={s.key}
              className={`az-ov-step ${i < stage ? "done" : i === stage ? "on" : ""}`}
            >
              <i>{i < stage ? "✓" : i + 1}</i>
              <div>
                <b>{s.label}</b>
                <small>{s.blurb}</small>
              </div>
            </li>
          ))}
        </ol>
        <p
          className="az-mono"
          style={{ textAlign: "center", opacity: 0.4, fontSize: 12, marginTop: 24 }}
        >
          Fresh products take about 30–90 seconds. We're reading real sources, not guessing.
        </p>
      </div>
    </div>
  );
}

const price = (p?: string) => (p ? (/^[\d.,]+$/.test(p) ? `$${p}` : p) : "");

export function FeedCard({ p }: { p: ArticleCard }) {
  const name = (p.product?.name?.split(/[,(|]/)[0] ?? "").slice(0, 70) || p.title;
  const cardImage = cleanAmazonImage(p.product?.imageUrl, 800);
  const [imgBad, setImgBad] = useState(false);
  return (
    <a className="az-fc" href={`/blog/amazon/${p.slug}`}>
      <div className="im">
        {cardImage && !imgBad ? (
          <img
            src={cardImage}
            alt={p.product?.name ?? ""}
            loading="lazy"
            referrerPolicy="no-referrer"
            onError={() => setImgBad(true)}
            onLoad={(e) => isBannerImg(e.currentTarget) && setImgBad(true)}
            ref={(el) => {
              // SSR'd images can finish loading before hydration, so onLoad never fires for them.
              if (isBannerImg(el)) setImgBad(true);
            }}
          />
        ) : (
          <div style={{ height: 220, display: "grid", placeItems: "center", fontSize: 48 }}>📦</div>
        )}
        {p.score ? (
          <div className="sc">
            <b>{p.score.toFixed(1)}</b>
            <small>/10</small>
          </div>
        ) : null}
        {p.product?.brand && (
          <div className="br az-eyebrow" style={{ color: "var(--ink)", fontSize: 10 }}>
            {p.product.brand}
          </div>
        )}
      </div>
      <div className="b">
        <h3>{name}</h3>
        <div className="hl">“{p.headline || p.title}”</div>
        <div
          style={{
            display: "flex",
            justifyContent: "space-between",
            alignItems: "baseline",
            gap: 8,
          }}
        >
          {p.rating ? (
            <span className="az-mono" style={{ fontSize: 12 }}>
              <span className="az-stars">★</span> {p.rating.toFixed(1)}
              {p.score ? ` · ${p.score.toFixed(1)}/10` : ""}
            </span>
          ) : (
            <span />
          )}
          {p.price ? (
            <b style={{ color: "var(--sienna)", fontSize: 18 }}>{price(p.price)}</b>
          ) : null}
        </div>
        <p className="vd">{p.verdict || p.excerpt}</p>
        <div className="ft">
          <span className="az-eyebrow">Read Review</span>
          <span>→</span>
        </div>
      </div>
    </a>
  );
}

/** Scrolling verdict ticker for the feed. */
export function VerdictTicker({ posts }: { posts: ArticleCard[] }) {
  const items = posts.filter((p) => p.verdict || p.headline).slice(0, 12);
  if (items.length < 3) return null;
  const row = items.map((p) => (
    <span key={p.slug}>
      {p.score ? <b>{p.score.toFixed(1)}</b> : null}{" "}
      {(p.product?.name ?? p.title).split(/[,(|]/)[0]?.slice(0, 28)} — {p.verdict || p.headline}
    </span>
  ));
  return (
    <div className="az-ticker" aria-hidden="true">
      <div>
        {row}
        {row}
      </div>
    </div>
  );
}

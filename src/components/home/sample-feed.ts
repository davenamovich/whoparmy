/**
 * What the hero phone shows when no feed answers (or all are empty). Every one of these is
 * shown under a "SAMPLE CONTENT" bar and never mixed into a live list (feed-phone.tsx).
 * Rows show "sample" instead of a time and link nowhere, so nothing here passes for real activity.
 */
import type { FeedItem } from "./feed-source";

const MIN = 60_000;

const SAMPLES: Omit<FeedItem, "createdAt">[] = [
  {
    id: "sample:1",
    type: "VIDEO",
    title: "Nobody is coming to save your future. Learn to use AI.",
    url: "",
    handle: null,
    media: null,
  },
  {
    id: "sample:2",
    type: "MEME",
    title: "Me refreshing job boards vs. me building the thing",
    url: "",
    handle: null,
    media: null,
  },
  {
    id: "sample:3",
    type: "MEME",
    title: "When 'entry level' wants five years of experience",
    url: "",
    handle: null,
    media: null,
  },
  {
    id: "sample:4",
    type: "VIDEO",
    title: "Day 1 of learning AI in public",
    url: "",
    handle: null,
    media: null,
  },
  {
    id: "sample:5",
    type: "MEME",
    title: "One thought in, a week of posts out",
    url: "",
    handle: null,
    media: null,
  },
];

export function sampleFeed(now: number): FeedItem[] {
  return SAMPLES.map((s, i) => ({ ...s, createdAt: now - (i * 17 + 3) * MIN }));
}

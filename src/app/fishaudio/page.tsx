import "@/components/pr-wall/pr-wall.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReferralLanding } from "@/components/referral/referral-landing";
import { pageSocialMeta } from "@/lib/og-cards";
import { fetchReferralPage } from "@/lib/referral-pages";

/**
 * /fishaudio — Fish Audio referral page. Copy lives in the referral-pages store (slug
 * "fishaudio"); ?ref= swaps in that member's saved Fish Audio link. Copy is fetched live from
 * the bot API on every request — nothing is hardcoded here. Social preview uses the page's
 * pre-rendered meme card (pageSocialMeta), like the source route.
 */
export const dynamic = "force-dynamic";

const SLUG = "fishaudio" as const;

type SearchParams = Promise<{ ref?: string | string[] }>;

async function refFrom(searchParams: SearchParams): Promise<string | null> {
  const raw = (await searchParams).ref;
  return typeof raw === "string" ? raw : null;
}

/** Map pageSocialMeta's flat tag list into Next's openGraph.images / twitter fields. */
function socialMeta() {
  const tags = pageSocialMeta(SLUG);
  const get = (key: string) =>
    tags.find((t) => ("property" in t ? t.property : t.name) === key)?.content;
  const image = get("og:image");
  if (!image) return {};
  const width = Number(get("og:image:width"));
  const height = Number(get("og:image:height"));
  return {
    openGraph: {
      images: [
        {
          url: image,
          secureUrl: get("og:image:secure_url"),
          type: get("og:image:type"),
          ...(Number.isFinite(width) ? { width } : {}),
          ...(Number.isFinite(height) ? { height } : {}),
          alt: get("og:image:alt"),
        },
      ],
    },
    twitter: {
      card: "summary_large_image" as const,
      images: [{ url: get("twitter:image") ?? image, alt: get("twitter:image:alt") }],
    },
  };
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const page = await fetchReferralPage(SLUG, await refFrom(searchParams));
  if (!page?.copy) return { title: "Plunder & Riffle" };
  const title = `${page.copy.headline} ${page.copy.accent}`.trim();
  const description = page.copy.lede || page.note;
  const url = `https://www.plunderandriffle.com${page.path}`;
  const social = socialMeta();
  return {
    title: `${title} | Plunder & Riffle`,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      siteName: "Plunder & Riffle",
      type: "website",
      ...social.openGraph,
    },
    twitter: { title, description, ...social.twitter },
  };
}

export default async function FishAudioPage({ searchParams }: { searchParams: SearchParams }) {
  const page = await fetchReferralPage(SLUG, await refFrom(searchParams));
  if (!page?.copy) notFound();
  return <ReferralLanding page={page} />;
}

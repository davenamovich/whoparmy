import "@/components/pr-wall/pr-wall.css";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { ReferralLanding } from "@/components/referral/referral-landing";
import { pageSocialMeta } from "@/lib/og-cards";
import { fetchReferralPage } from "@/lib/referral-pages";

/**
 * /railway — Railway referral page, same template as /fishaudio. Copy lives in the referral-pages
 * store (slug "railway"); ?ref= swaps in that member's saved Railway link. Copy is fetched live
 * from the bot API on every request — nothing is hardcoded here.
 */
export const dynamic = "force-dynamic";

const SLUG = "railway";

type SearchParams = Promise<{ ref?: string | string[] }>;

async function refFrom(searchParams: SearchParams): Promise<string | null> {
  const raw = (await searchParams).ref;
  return typeof raw === "string" ? raw : null;
}

export async function generateMetadata({ searchParams }: { searchParams: SearchParams }): Promise<Metadata> {
  const page = await fetchReferralPage(SLUG, await refFrom(searchParams));
  if (!page?.copy) return { title: "Plunder & Riffle" };
  const title = `${page.copy.headline} ${page.copy.accent}`.trim();
  const description = page.copy.lede || page.note;
  const url = `https://www.plunderandriffle.com${page.path}`;
  return {
    title: `${title} | Plunder & Riffle`,
    description,
    alternates: { canonical: url },
    openGraph: { title, description, url, siteName: "Plunder & Riffle", type: "website" },
    twitter: { title, description },
  };
}

export default async function RailwayPage({ searchParams }: { searchParams: SearchParams }) {
  const page = await fetchReferralPage(SLUG, await refFrom(searchParams));
  if (!page?.copy) notFound();
  return <ReferralLanding page={page} />;
}

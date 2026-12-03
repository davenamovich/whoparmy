import type { Metadata } from "next";
import { OfferPage } from "@/components/machine/offer-page";
import { pageSocialMeta } from "@/lib/og-cards";

const TITLE = "TinyFish — Free Real-Time Web Search | Plunder & Riffle";
const DESCRIPTION =
  "TinyFish gives Ralph free, real-time web access so pages can ride what's trending as it happens.";

const social = pageSocialMeta("tinyfish");
const socialContent = (key: string) =>
  social.find((t) => ("property" in t ? t.property : t.name) === key)?.content;

export const metadata: Metadata = {
  title: TITLE,
  description: DESCRIPTION,
  openGraph: {
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: socialContent("og:image") ?? "",
        secureUrl: socialContent("og:image:secure_url"),
        type: socialContent("og:image:type"),
        width: Number(socialContent("og:image:width")),
        height: Number(socialContent("og:image:height")),
        alt: socialContent("og:image:alt"),
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESCRIPTION,
    images: [
      {
        url: socialContent("twitter:image") ?? "",
        alt: socialContent("twitter:image:alt"),
      },
    ],
  },
};

export default async function TinyFishPage({
  searchParams,
}: {
  searchParams: Promise<{ ref?: string | string[] }>;
}) {
  const rawRef = (await searchParams).ref;
  const ref = typeof rawRef === "string" ? rawRef : undefined;
  return (
    <OfferPage
      ref={ref}
      content={{
        offerKey: "tinyfish",
        icon: "🐟",
        name: "TinyFish",
        role: "Your eyes & ears",
        headline: "TinyFish — free, real-time web search",
        benefit: "Free real-time web search — Ralph sees what's trending NOW, for free.",
        body: "TinyFish gives the machine free, real-time web access, so pages can ride whatever's trending as it happens instead of working from stale knowledge.",
        disclosure: "This is our referral link for TinyFish.",
        defaultSignupUrl:
          "https://agent.tinyfish.ai/sign-up?ref=v1.dXNlcl8zREhsdnh3bVZtamRqaVdsUmQ5VGpoSERpNkU.1BMLKdPrAZUB2il3Z2R2eYskBbtfv9togQnX5PMnBrs",
      }}
    />
  );
}

import type { Metadata } from "next";
import { OfferPage } from "@/components/machine/offer-page";
import { pageSocialMeta } from "@/lib/og-cards";

const TITLE = "Upload Post — Post Everywhere, One Click | Plunder & Riffle";
const DESCRIPTION =
  "Upload Post pushes finished content to TikTok, Instagram, YouTube, X, LinkedIn, and 15+ platforms at once.";

const social = pageSocialMeta("uploadpost");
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

export default async function UploadPostPage({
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
        offerKey: "uploadpost",
        icon: "📤",
        name: "Upload Post",
        role: "Your distribution engine",
        headline: "Upload Post — one-click posting, everywhere",
        benefit: "One-click posting to TikTok, Instagram, YouTube, X, LinkedIn, and 15+ platforms.",
        body: "Upload Post pushes finished content to every platform at once, so nothing sits half-posted across a dozen open tabs.",
        disclosure: "This is our referral link for Upload Post.",
        defaultSignupUrl: "https://upload-post.com/?ref=VESSEL",
      }}
    />
  );
}

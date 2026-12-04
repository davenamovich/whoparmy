import "@/components/pr-wall/pr-wall.css";
import type { Metadata } from "next";
import { PolysharesLanding } from "@/components/polyshares/polyshares-landing";
import { polysharesHeadMeta, polysharesMeta } from "@/lib/polyshares-offer";

const meta = polysharesMeta();
const headMeta = polysharesHeadMeta();
const ogAlt =
  (headMeta as unknown as Array<Record<string, string>>).find(
    (entry) => entry.property === "og:image:alt",
  )?.content ?? "";
const OG_IMAGE = "https://www.plunderandriffle.com/og/v2/polyshares.jpg";

export const metadata: Metadata = {
  title: meta.title,
  description: meta.description,
  alternates: {
    canonical: meta.url,
  },
  openGraph: {
    title: meta.title,
    description: meta.description,
    url: meta.url,
    images: [
      {
        url: OG_IMAGE,
        width: 1200,
        height: 900,
        alt: ogAlt,
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: meta.title,
    description: meta.description,
    images: [
      {
        url: OG_IMAGE,
        alt: ogAlt,
      },
    ],
  },
};

export default function PolysharesPage() {
  return <PolysharesLanding />;
}

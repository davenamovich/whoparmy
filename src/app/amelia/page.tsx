import "@/components/pr-wall/pr-wall.css";
import type { Metadata } from "next";
import { AmeliaLanding } from "@/components/amelia/amelia-landing";
import { ameliaHeadMeta, ameliaMeta } from "@/lib/amelia-offer";

const meta = ameliaMeta("trades");
const ogAltEntry = ameliaHeadMeta("trades").find(
  (entry) => "property" in entry && entry.property === "og:image:alt",
);
const ogAlt =
  ogAltEntry && "content" in ogAltEntry ? ogAltEntry.content : undefined;

const OG_IMAGE_URL = "https://www.plunderandriffle.com/og/v2/amelia.jpg";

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
    siteName: "Plunder & Riffle",
    type: "website",
    images: [
      {
        url: OG_IMAGE_URL,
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
    images: [OG_IMAGE_URL],
  },
};

export default function AmeliaPage() {
  return <AmeliaLanding variant="trades" />;
}

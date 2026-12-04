import "@/components/pr-wall/pr-wall.css";
import type { Metadata } from "next";
import { Agent37Landing } from "@/components/agent37/agent37-landing";
import { agent37HeadMeta, agent37Meta } from "@/lib/agent37-offer";

const meta = agent37Meta();
const headMeta = agent37HeadMeta();
const ogAlt =
  (headMeta as unknown as Array<Record<string, string>>).find(
    (entry) => entry.property === "og:image:alt",
  )?.content ?? "";
const OG_IMAGE = "https://www.plunderandriffle.com/og/v2/agent37.jpg";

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

export default function Agent37Page() {
  return <Agent37Landing />;
}

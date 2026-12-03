import "@/components/amazon/memeazon.css";
import type { Metadata } from "next";
import { MemeazonPage, SITE, TITLE, DESC } from "@/components/amazon/memeazon-page";

/**
 * /memeazon — metadata converted from the source route's head():
 * title/description/theme-color, the full Open Graph + Twitter set pointing
 * at the page's own og-memeazon.jpg (not the generic og-cards set), and the
 * canonical link. The beveled-phone chassis stylesheet the source linked via
 * pr-wall.css is part of the shared pr-wall infra, not this page.
 */
export const metadata: Metadata = {
  title: TITLE,
  description: DESC,
  other: { "theme-color": "#fbfaf5" },
  alternates: { canonical: SITE },
  openGraph: {
    siteName: "Plunder & Riffle",
    type: "website",
    url: SITE,
    title: TITLE,
    description: DESC,
    images: [
      {
        url: "https://www.plunderandriffle.com/Memeazon/og-memeazon.jpg",
        secureUrl: "https://www.plunderandriffle.com/Memeazon/og-memeazon.jpg",
        alt: "MEMEazon — Amazon product reviews, meme style",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
    images: ["https://www.plunderandriffle.com/Memeazon/og-memeazon.jpg"],
  },
};

export default function Page() {
  return <MemeazonPage />;
}

import type { Metadata } from "next";

/**
 * /build is a client component, so its canonical + social metadata
 * live here (schema/SEO pass, 2026-12-03). A route-segment layout is
 * the standard Next way to give a client page server metadata.
 */
export const metadata: Metadata = {
  title: "Start your agent — Plunder & Riffle",
  description:
    "Connect your Muse to the Plunder & Riffle engine: sign in with Whop, get your bridge code, paste one prompt — your Muse connects, verifies, and goes to work.",
  alternates: { canonical: "/build" },
  openGraph: {
    title: "Start your agent — Plunder & Riffle",
    description:
      "Sign in with Whop, get your bridge code, paste one prompt — your Muse connects to the engine and verifies itself.",
    url: "/build",
    type: "website",
    images: [
      {
        url: "/og/v2/plunderandriffle.jpg",
        width: 1200,
        height: 900,
        alt: "Plunder & Riffle",
      },
    ],
  },
};

export default function BuildLayout({ children }: { children: React.ReactNode }) {
  return children;
}

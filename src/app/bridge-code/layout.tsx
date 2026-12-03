import type { Metadata } from "next";

/**
 * /bridge-code is a client component, so its canonical + social
 * metadata live here (schema/SEO pass, 2026-12-03).
 */
export const metadata: Metadata = {
  title: "Connect your Muse — bridge code — Plunder & Riffle",
  description:
    "Your bridge code page: sign in with Whop, see your permanent bridge token once on a secure card, and copy the connect prompt your Muse uses to join the Plunder & Riffle engine.",
  alternates: { canonical: "/bridge-code" },
  openGraph: {
    title: "Connect your Muse — bridge code — Plunder & Riffle",
    description:
      "One bridge code, one paste: your Muse connects to the Plunder & Riffle engine and verifies the connection itself.",
    url: "/bridge-code",
    type: "website",
  },
};

export default function BridgeCodeLayout({ children }: { children: React.ReactNode }) {
  return children;
}

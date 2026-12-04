import type { Metadata, Viewport } from "next";
import localFont from "next/font/local";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { NextIntlClientProvider } from "next-intl";
import { getLocale, getMessages } from "next-intl/server";
import "./globals.css";
import { Toaster } from "@/components/ui/toaster";
import { getGateState, getSessionOperator } from "@/lib/site-gate";
import { isGateExempt } from "@/lib/gate-paths";
import { PageViewBeacon } from "@/components/analytics/page-view-beacon";
import { PostHogProvider } from "@/components/analytics/posthog-provider";
import { prChatbotConfig } from "@/lib/pr-chatbot-config";

// Self-hosted Geist fonts (latin variable woff2, downloaded 2026-11-16 from
// Google Fonts). next/font/google fetches at build time, which fails on
// hosts whose build egress requires a proxy — local files build anywhere.
const geistSans = localFont({
  src: "./fonts/geist-sans.woff2",
  variable: "--font-geist-sans",
  weight: "400 700",
});

const geistMono = localFont({
  src: "./fonts/geist-mono.woff2",
  variable: "--font-geist-mono",
  weight: "400 700",
});

// Design Engine fonts (2026-11-24, self-hosted variable woff2 from
// Fontsource — same build-anywhere pattern as Geist above):
// Archivo = display, Inter = body, IBM Plex Mono = data labels only.
const archivo = localFont({
  src: "./fonts/archivo.woff2",
  variable: "--font-archivo",
  weight: "400 900",
});

const inter = localFont({
  src: "./fonts/inter.woff2",
  variable: "--font-inter",
  weight: "100 900",
});

const plexMono = localFont({
  src: "./fonts/ibm-plex-mono.woff2",
  variable: "--font-plex-mono",
  weight: "500",
});

export const metadata: Metadata = {
  // One-time-door overhaul (Dave, 2026-11-20): no hype ("endless",
  // unverified "23 languages") and no internal funnel words in public
  // metadata.
  title: "Plunder & Riffle — get your agent",
  description:
    "Give your agent its bridge code: its connection to the Plunder & Riffle engine, on your own credits. One sign-in, once.",
  keywords: ["Plunder & Riffle", "AI agent", "memes", "Whop", "The BTC Experiment"],
  authors: [{ name: "Plunder & Riffle" }],
  icons: {
    icon: "/logo.svg",
  },
  // Schema/SEO pass (2026-12-03): metadataBase makes every page's
  // relative canonical/OG URL resolve against the canonical www host,
  // and the OG/Twitter defaults give pages that set no social metadata
  // of their own a valid card. Pages set their own canonical via
  // alternates.canonical.
  metadataBase: new URL("https://www.plunderandriffle.com"),
  openGraph: {
    siteName: "Plunder & Riffle",
    type: "website",
    title: "Plunder & Riffle — get your agent",
    description:
      "Give your agent its bridge code: its connection to the Plunder & Riffle engine, on your own credits. One sign-in, once.",
    url: "/",
    // Social graph unified 2026-12-04 (Dave): one template at the /spaces
    // card size (1200x900, 4/3) in the storefront standard style. Pages
    // with their own static og:image keep theirs; app pages inherit this.
    images: [
      {
        url: "/og/v2/plunderandriffle.jpg",
        width: 1200,
        height: 900,
        alt: "Plunder & Riffle — get your agent",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    images: ["/og/v2/plunderandriffle.jpg"],
    title: "Plunder & Riffle — get your agent",
    description:
      "Give your agent its bridge code: its connection to the Plunder & Riffle engine, on your own credits. One sign-in, once.",
  },
};

// Sitewide structured data (2026-12-03): the Organization and WebSite
// entities every page's own schema (BlogPosting, FAQPage,
// BreadcrumbList) references by @id. Facts only — founder, the Whop
// front door, the agent surfaces. No ratings, no review counts:
// none exist.
const SITE_JSON_LD = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      "@id": "https://www.plunderandriffle.com/#organization",
      name: "Plunder & Riffle",
      url: "https://www.plunderandriffle.com/",
      logo: "https://www.plunderandriffle.com/logo.svg",
      description:
        "Plunder & Riffle is the engine behind Muse: a link registry, tools and Spaces a member's own AI agent operates, and a credits system. Whop is the front door; Muse is the workhouse that runs on the engine.",
      founder: { "@type": "Person", name: "Dave Namovich" },
    },
    {
      "@type": "WebSite",
      "@id": "https://www.plunderandriffle.com/#website",
      name: "Plunder & Riffle",
      url: "https://www.plunderandriffle.com/",
      publisher: { "@id": "https://www.plunderandriffle.com/#organization" },
    },
  ],
};

export const viewport: Viewport = {
  themeColor: "#101418",
  width: "device-width",
  initialScale: 1,
};

export default async function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  // ─── Site gate ────────────────────────────────────────────────────
  // While the gate is ON, page routes are operators-only: anyone
  // without a designated-operator session is redirected to /gate
  // before any page renders. Route handlers (/api/*) never pass
  // through this layout, so bridge endpoints, Whop OAuth and webhooks
  // keep working; static assets bypass it too. The pathname arrives
  // via the x-pathname header stamped in middleware.ts.
  const pathname = (await headers()).get("x-pathname") ?? "/";
  // Pages reachable while the gate is ON (lib/gate-paths.ts):
  // - the agent link (/connect/<code>): the code inside the URL IS the
  //   credential; viewing never consumes it (findLiveBridgeCode is
  //   read-only) and /api/bridge/exchange re-checks eligibility.
  // - the game hand-off (/bridge, /claim — Dave, 2026-11-20): the BTC
  //   Experiment's "ACTIVATE YOUR AGENT" and claim links land here, and
  //   both pages carry their own Whop sign-in. Gated, every player who
  //   finished the game hit "closed for now".
  if (!isGateExempt(pathname)) {
    const gate = await getGateState();
    if (gate.on && !(await getSessionOperator())) {
      redirect("/gate");
    }
  }

  const locale = await getLocale();
  // The gate page must carry nothing member-facing — including the
  // i18n dictionary, whose catalog contains member product copy
  // (War Room strings etc.) and would otherwise be serialized into
  // the gate page's payload by the provider below. The gate page
  // itself uses no translations.
  const messages = pathname === "/gate" ? {} : await getMessages();
  return (
    <html lang={locale} className="dark" suppressHydrationWarning>
      <body
        className={`${geistSans.variable} ${geistMono.variable} ${archivo.variable} ${inter.variable} ${plexMono.variable} antialiased bg-background text-foreground min-h-screen flex flex-col`}
      >
        <NextIntlClientProvider locale={locale} messages={messages}>
          {pathname !== "/gate" && (
            <script
              type="application/ld+json"
              dangerouslySetInnerHTML={{ __html: JSON.stringify(SITE_JSON_LD) }}
            />
          )}
          <PageViewBeacon />
          <PostHogProvider />
          {children}
        </NextIntlClientProvider>
        <Toaster />
        {/* Live chat widget (Website Chatbot Pack, 2026-11-30): config first
            (inline, runs during parse), then the deferred client from
            /public — the defer guarantees the config is set before the
            client executes. Not rendered on /gate, same rule as the i18n
            dictionary above: the gate page carries nothing member-facing. */}
        {pathname !== "/gate" && (
          <>
            <script
              dangerouslySetInnerHTML={{
                __html: `window.PR_CHATBOT_CONFIG=${JSON.stringify(prChatbotConfig)};`,
              }}
            />
            <script src="/pr-chatbot-live.js" defer />
          </>
        )}
      </body>
    </html>
  );
}

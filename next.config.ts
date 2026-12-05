import type { NextConfig } from "next";
import createNextIntlPlugin from "next-intl/plugin";

const withNextIntl = createNextIntlPlugin("./src/i18n/request.ts");

const nextConfig: NextConfig = {
  output: "standalone",
  /* config options here */
  typescript: {
    ignoreBuildErrors: true,
  },
  reactStrictMode: false,
  async redirects() {
    return [
      // /kits page retired (Dave, 2026-12-04): the index redirects to the
      // /spaces storefront. Exact source only — /kits/<slug> kit detail
      // pages stay alive for existing holders.
      { source: "/kits", destination: "/spaces", permanent: true },
    ];
  },
  async rewrites() {
    return [
      { source: "/play", destination: "/play/index.html" },
      { source: "/thanks-quiz", destination: "/thanks-quiz/index.html" },
      { source: "/super-muse-studios", destination: "/super-muse-studios/index.html" },
      { source: "/kits/mission-control-2", destination: "/kits/mission-control-2/index.html" },
      { source: "/offers", destination: "/offers/index.html" },
      { source: "/offers/:slug", destination: "/offers/:slug/index.html" },
      { source: "/closinggift", destination: "/closinggift/index.html" },
      { source: "/vendorquotesaver", destination: "/vendorquotesaver/index.html" },
      { source: "/realtors", destination: "/realtors/index.html" },
      { source: "/realtors/ja", destination: "/realtors/ja/index.html" },
      { source: "/realtors/es", destination: "/realtors/es/index.html" },
      { source: "/thankyouengine", destination: "/thankyouengine/index.html" },
      { source: "/gitsearch", destination: "/gitsearch/index.html" },
      { source: "/calldesk", destination: "/calldesk/index.html" },
      { source: "/foodtruck", destination: "/foodtruck/index.html" },
      { source: "/songs", destination: "/songs/index.html" },
      { source: "/telegram", destination: "/telegram/index.html" },
      { source: "/factory", destination: "/factory/index.html" },
      { source: "/realtorfactory", destination: "/realtorfactory/index.html" },
      { source: "/spaces", destination: "/spaces/index.html" },
    ];
  },
};

export default withNextIntl(nextConfig);

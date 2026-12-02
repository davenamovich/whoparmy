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
  async rewrites() {
    return [
      { source: "/play", destination: "/play/index.html" },
      { source: "/thanks-quiz", destination: "/thanks-quiz/index.html" },
      { source: "/super-muse-studios", destination: "/super-muse-studios/index.html" },
      { source: "/kits", destination: "/kits/index.html" },
      { source: "/kits/super-muse-studios", destination: "/kits/super-muse-studios/index.html" },
      { source: "/kits/mission-control-2", destination: "/kits/mission-control-2/index.html" },
    ];
  },
};

export default withNextIntl(nextConfig);

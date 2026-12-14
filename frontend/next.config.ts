import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    return [
      {
        source: "/__/auth/:path*",
        destination: "https://cashflow-prod-8c6fc.firebaseapp.com/__/auth/:path*",
      },
    ];
  },
};

export default nextConfig;

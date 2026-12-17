import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Every page reads fresh data from the database on each visit. That is the
  // simplest model for a small records app, so the newer caching features are off.
  cacheComponents: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;

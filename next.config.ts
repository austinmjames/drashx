import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // The reader falls back to these files when Supabase has no verses.
  outputFileTracingIncludes: {
    "/read/[book]/[chapter]": ["./data/texts/**/*"],
    "/api/read/[book]/[chapter]": ["./data/texts/**/*"],
  },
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

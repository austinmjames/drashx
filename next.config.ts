import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium"],
  cacheComponents: true,
  partialPrefetching: true,
  // The reader falls back to these files when Supabase has no verses.
  outputFileTracingIncludes: {
    "/projects/\\[slug\\]/export/pdf": [
      "./node_modules/@sparticuz/chromium/bin/*.br",
      "./node_modules/@fontsource/noto-serif*/files/*-400-normal.woff2",
      "./node_modules/@fontsource/noto-serif/files/*-700-normal.woff2",
      "./node_modules/@fontsource/noto-serif*/package.json",
    ],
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

import type { NextConfig } from "next";
import { nonIndexableRoutes } from "./lib/indexing-routes";
import { browserSecurityHeaders } from "./lib/security-headers.mjs";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium", "pg"],
  async headers() {
    return [
      { source: "/:path*", headers: browserSecurityHeaders() },
      ...nonIndexableRoutes.map((path) => ({
        source: `${path}/:rest*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,
  // The reader falls back to these files when Supabase has no verses.
  outputFileTracingIncludes: {
    "/projects/\\[slug\\]/export/pdf": [
      "./data/texts/**/*", "./data/translation-editions/**/*",
      "./node_modules/@sparticuz/chromium/bin/*.br",
      // Playwright looks up its browser registry at runtime; trace it with this function.
      "./node_modules/playwright-core/browsers.json",
      "./node_modules/@fontsource/noto-serif*/files/*-400-normal.woff2",
      "./node_modules/@fontsource/noto-serif/files/*-700-normal.woff2",
      "./node_modules/@fontsource/noto-serif*/package.json",
    ],
    "/read/\\[book\\]/\\[chapter\\]": ["./data/texts/**/*", "./data/translation-editions/**/*"],
    "/api/read/\\[book\\]/\\[chapter\\]": ["./data/texts/**/*", "./data/translation-editions/**/*"],
    "/projects/\\[slug\\]/commentary/\\[book\\]/\\[chapter\\]": ["./data/texts/**/*", "./data/translation-editions/**/*"],
    "/api/search": ["./data/texts/**/*"],
    "/api/read/tokens/[osis]/references": ["./data/texts/**/*"],
    "/share/[book]/[chapter]/card.png": ["./data/texts/**/*"],
    "/read/[book]/[chapter]/[verse]": ["./data/texts/**/*"],
    "/share/[book]/[chapter]/[verse]/card.png": ["./data/texts/**/*"],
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

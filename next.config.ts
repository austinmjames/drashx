import type { NextConfig } from "next";
import { nonIndexableRoutes, researchVariantHeaders } from "./lib/indexing-routes";
import { browserSecurityHeaders } from "./lib/security-headers.mjs";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Article JSON can contain 150k Unicode code points plus bounded formatting.
  experimental: { serverActions: { bodySizeLimit: "3mb" } },
  serverExternalPackages: ["playwright-core", "@sparticuz/chromium", "pg"],
  async headers() {
    return [
      { source: "/:path*", headers: browserSecurityHeaders().filter(header => header.key !== "X-Frame-Options") },
      // Nothing may be framed, except the public commentary made for it, which sends its own policy (#202).
      { source: "/:path((?!published-works/[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/embed$).*)", headers: [{ key: "X-Frame-Options", value: "DENY" }] },
      { source: "/maps/terrain/regional-v1/:rest*", headers: [{key:"Cache-Control",value:"public, max-age=31536000, immutable"}] },
      { source: "/maps/terrain/v1/:rest*", headers: [{key:"Cache-Control",value:"public, max-age=31536000, immutable"}] },
      { source: "/offline-sw.js", headers: [{key:"Cache-Control",value:"no-cache"},{key:"Service-Worker-Allowed",value:"/"}] },
      { source: "/offline/:rest*", headers: [{key:"X-Robots-Tag",value:"noindex, nofollow"}] },
      { source: "/auth/recovery/:rest*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store, max-age=0" }, { key: "X-Robots-Tag", value: "noindex, nofollow" }] },
      { source: "/join", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      { source: "/invite/:rest*", headers: [{ key: "Referrer-Policy", value: "no-referrer" }, { key: "Cache-Control", value: "private, no-store" }] },
      {source:"/published-research/:rest*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"},{key:"X-Robots-Tag",value:"noindex, nofollow"},{key:"Referrer-Policy",value:"no-referrer"}]},
      {source:"/published-works/:rest*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"}]},
      {source:"/published-works/:publicId/card.png",headers:[{key:"Referrer-Policy",value:"no-referrer"}]},
      {source:"/people/:rest*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"}]},
      {source:"/published-projects/:rest*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"}]},
      {source:"/shared-works/:rest*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"},{key:"X-Robots-Tag",value:"noindex, nofollow"},{key:"Referrer-Policy",value:"no-referrer"}]},
      {source:"/api/shared-works/:rest*",headers:[{key:"Cache-Control",value:"private, no-store, max-age=0"},{key:"X-Robots-Tag",value:"noindex, nofollow"},{key:"Referrer-Policy",value:"no-referrer"}]},
      ...researchVariantHeaders,
      ...nonIndexableRoutes.map((path) => ({
        source: `${path}/:rest*`,
        headers: [{ key: "X-Robots-Tag", value: "noindex, nofollow" }],
      })),
    ];
  },
  // Next.js streams the canonical address into <body> for Googlebot, and Google only accepts it in <head> (#823).
  // This is the built-in list with Googlebot added, because setting it replaces that list.
  htmlLimitedBots: /Googlebot|[\w-]-Google|Google-[\w-]|Chrome-Lighthouse|Slurp|DuckDuckBot|baiduspider|yandex|sogou|bitlybot|tumblr|vkShare|quora link preview|redditbot|ia_archiver|Bingbot|BingPreview|applebot|facebookexternalhit|facebookcatalog|Twitterbot|LinkedInBot|Slackbot|Discordbot|WhatsApp|SkypeUriPreview|Yeti|googleweblight/i,
  cacheComponents: true,
  partialPrefetching: true,
  // The reader falls back to these files when Supabase has no verses.
  outputFileTracingIncludes: {
    "/people/\\[handle\\]/card.png": ["./node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf","./node_modules/@fontsource/noto-serif/files/*-400-normal.woff","./node_modules/@fontsource/noto-serif-hebrew/files/*-400-normal.woff","./public/fonts/NotoNaskhArabic-Regular.ttf"],
    "/published-projects/\\[publicId\\]/card.png": ["./node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf","./node_modules/@fontsource/noto-serif/files/*-400-normal.woff","./node_modules/@fontsource/noto-serif-hebrew/files/*-400-normal.woff","./public/fonts/NotoNaskhArabic-Regular.ttf"],
    "/published-works/\\[publicId\\]/card.png": ["./node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf","./node_modules/@fontsource/noto-serif/files/*-400-normal.woff","./node_modules/@fontsource/noto-serif-hebrew/files/*-400-normal.woff","./public/fonts/NotoNaskhArabic-Regular.ttf"],
    "/published-research/\\[publicId\\]/card.png": ["./node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf","./node_modules/@fontsource/noto-serif/files/*-400-normal.woff","./node_modules/@fontsource/noto-serif-hebrew/files/*-400-normal.woff","./public/fonts/NotoNaskhArabic-Regular.ttf","./data/research/entities.json.gz","./data/research/map-land.json"],
    "/shared-works/\\[publicId\\]/card.png": ["./node_modules/next/dist/compiled/@vercel/og/Geist-Regular.ttf","./node_modules/@fontsource/noto-serif/files/*-400-normal.woff","./node_modules/@fontsource/noto-serif-hebrew/files/*-400-normal.woff","./public/fonts/NotoNaskhArabic-Regular.ttf"],
    "/projects/\\[slug\\]/export/pdf": [
      "./data/texts/**/*", "./data/translation-editions/**/*",
      "./node_modules/@sparticuz/chromium/bin/*.br",
      // Playwright looks up its browser registry at runtime; trace it with this function.
      "./node_modules/playwright-core/browsers.json",
      "./node_modules/@fontsource/noto-serif*/files/*-400-normal.woff2",
      "./node_modules/@fontsource/noto-serif/files/*-700-normal.woff2",
      "./node_modules/@fontsource/noto-serif/files/*-400-italic.woff2",
      "./node_modules/@fontsource/noto-serif*/package.json",
      "./node_modules/@fontsource/noto-sans*/files/*-400-normal.woff2",
      "./node_modules/@fontsource/noto-sans/files/*-700-normal.woff2",
      "./node_modules/@fontsource/noto-sans/files/*-400-italic.woff2",
      "./node_modules/@fontsource/noto-sans*/package.json",
      "./public/fonts/NotoNaskhArabic-Regular.ttf",
    ],
    "/projects/\\[slug\\]/sections/export": [
      "./node_modules/@sparticuz/chromium/bin/*.br",
      "./node_modules/playwright-core/browsers.json",
      "./node_modules/@fontsource/noto-serif*/files/*-400-normal.woff2",
      "./node_modules/@fontsource/noto-serif*/files/*-700-normal.woff2",
      "./node_modules/@fontsource/noto-serif*/package.json",
      "./public/fonts/NotoNaskhArabic-Regular.ttf",
    ],
    "/read/\\[book\\]/\\[chapter\\]": ["./data/texts/**/*", "./data/translation-editions/**/*", "./data/source-editions/**/*"],
    "/api/read/\\[book\\]/\\[chapter\\]": ["./data/texts/**/*", "./data/translation-editions/**/*", "./data/source-editions/**/*"],
    "/projects/\\[slug\\]/commentary/\\[book\\]/\\[chapter\\]": ["./data/texts/**/*", "./data/translation-editions/**/*", "./data/source-editions/**/*"],
    "/projects/\\[slug\\]/find-replace": ["./data/translation-editions/asv/*.json"],
    "/api/read/\\[book\\]/\\[chapter\\]/editions/\\[edition\\]": ["./data/texts/catalog.json", "./data/translation-editions/**/*"],
    "/api/search": ["./data/texts/**/*","./data/research/entities.json.gz"],
    "/api/search/concordance": ["./data/texts/**/*"],
    "/api/offline/catalog": ["./data/texts/**/*"],
    "/api/offline/book/\\[slug\\]": ["./data/texts/**/*"],
    "/api/research/map-places": ["./data/research/entities.json.gz"],
    "/api/research/people-places": ["./data/research/entities.json.gz"],
    "/api/published-research/\\[publicId\\]/share": ["./data/research/entities.json.gz","./data/research/map-land.json"],
    "/published-research/\\[publicId\\]": ["./data/research/entities.json.gz","./data/research/map-land.json"],
    "/published-projects/\\[publicId\\]": ["./data/research/entities.json.gz","./data/research/map-land.json"],
    "/projects/\\[slug\\]/research-publication/\\[kind\\]/\\[id\\]": ["./data/research/entities.json.gz","./data/research/map-land.json"],
    "/research/hadith/\\[\\[...id\\]\\]": ["./data/hadeethenc/*.json.gz"],
    "/browse/\\[\\[...path\\]\\]": ["./data/hadeethenc/catalog.json.gz"],
    "/api/research/panels": ["./data/research/related/*.json.gz", "./data/texts/**/*"],
    "/research/panels": ["./data/texts/catalog.json"],
    "/research/passages": ["./data/research/related/*.json.gz", "./data/texts/**/*"],
    "/research/topics": ["./data/research/related/topics.json.gz"],
    "/research/topics/\\[id\\]": ["./data/research/related/topics.json.gz", "./data/texts/**/*"],
    "/research/people-places": ["./data/research/entities.json.gz"],
    "/research/maps-timelines": ["./data/research/entities.json.gz","./data/research/map-land.json","./data/texts/catalog.json"],
    "/research/people-places/\\[entityId\\]": ["./data/research/entities.json.gz","./data/texts/catalog.json"],
    "/api/read/tokens/[osis]/references": ["./data/texts/**/*"],
    "/share/[book]/[chapter]/card.png": ["./data/texts/**/*"],
    "/browse/verse-of-the-day": ["./data/texts/**/*"],
    "/browse/verse-of-the-day/[date]": ["./data/texts/**/*"],
    "/read/[book]/[chapter]/[verse]": ["./data/texts/**/*"],
    "/share/[book]/[chapter]/[verse]/card.png": ["./data/texts/**/*"],
  },
  // The card renderer's broad file tracing must not carry the search-only generated corpus.
  outputFileTracingExcludes: {
    "/people/\\[handle\\]/card.png": ["./server-data/scripture-search-en-v1.json.gz"],
    "/published-projects/\\[publicId\\]/card.png": ["./server-data/scripture-search-en-v1.json.gz"],
    "/published-works/\\[publicId\\]/card.png": ["./server-data/scripture-search-en-v1.json.gz"],
    "/published-research/\\[publicId\\]/card.png": ["./server-data/scripture-search-en-v1.json.gz"],
    "/shared-works/\\[publicId\\]/card.png": ["./server-data/scripture-search-en-v1.json.gz"],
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

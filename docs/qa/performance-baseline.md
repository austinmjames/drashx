# Performance baseline and regression checklist (#452)

Claude (#452): a local, synthetic, read-only lab baseline. It is a proxy. It does not replace field p75 LCP/INP/CLS, production measurement, or signed-in flows.

## Run it

1. `npm ci`, then a plain `npx next build` (Turbopack). Never `--webpack`: Tailwind runs only through the Turbopack loader (`@tailwindcss/turbopack`), so a webpack build serves unstyled pages. Both scripts refuse to run when `body` is not `display: flex`. Offline, Turbopack cannot fetch Google Fonts or its font files; for a local measurement only, temporarily swap `next/font/google` for `next/font/local` with any woff2 and do not commit that.
2. `npx next start -p 3218`
3. `CHROMIUM_PATH=<chromium> DRASHX_PERF_OUT=perf.json node scripts/perf-baseline.mjs > perf.md`

Settings (environment): `DRASHX_PERF_RUNS` (3), `DRASHX_PERF_WIDTHS` (320,390,768,1280), `DRASHX_PERF_THEMES` (light,dark), `DRASHX_PERF_ROUTES`, `DRASHX_PERF_SETTLE_MS` (2500 ms observation window), `DRASHX_PERF_PROFILE` (`throttled` = 150 ms latency, 1.6 Mbps, 4x CPU; or `none`). The script refuses a non-local origin unless `DRASHX_PERF_ALLOW_REMOTE=1`, which is only for read-only anonymous pages after a verified release.

Each cell reports the median of the runs, cold (cache off) and warm (cache on, second navigation): LCP, CLS, TTFB, FCP, long-task time, JS/CSS/font/image transfer, request count, DOM nodes, heap, horizontal overflow and console errors. Targets: LCP < 2.5 s, CLS < 0.1, INP < 200 ms. INP and any field metric print `NOT MEASURED`, never `PASS`.

## Release checklist

- Compare each route's LCP/CLS and JS transfer with the last recorded baseline. Investigate a route that gains more than 10% JS or crosses a target.
- Zero horizontal overflow at 320/390/768/1280, light and dark.
- Record the commit, browser version, throttling profile and run count with the numbers.
- Signed-in flows (project picker, reader/editor, commentary, Review, export and the actual PDF) need synthetic signed-in staging and are not covered by this harness.

## Known limits

- Offline runs use a local stand-in font, so font bytes, font-swap CLS and LCP are not representative. Measure fonts on a normal online build.
- The sandbox CPU is shared and the numbers move run to run; compare ratios between routes, not absolute milliseconds.
- No request-waterfall, route-transition, chapter-prefetch, memory-growth or export-worker timing is automated here.

## Recorded baseline: main `1ca69f0`, plain `next build` (Turbopack), anonymous routes, light theme

Throttled (150 ms, 1.6 Mbps, 4x CPU), 1 run per cell, 2 s settle, cold and warm at 320/390/768/1280. Fonts are a local stand-in, so font bytes and swap shifts are not representative. INP is not measured. Dark theme is not re-measured. An earlier `--webpack` baseline served unstyled pages and is withdrawn.

| Route | Worst LCP ms | Worst CLS | JS KB (transfer) | CSS KB | Worst long-task ms | Req | Overflow at width | Console errors |
|---|---|---|---|---|---|---|---|---|
| / | 772 | 0.000 | 252-252 | 22 | 228 | 24 | no | 0 |
| /legal/terms | 756 | 0.000 | 252-252 | 22 | 171 | 22 | no | 0 |
| /login | 1028 | 0.000 | 254-254 | 22 | 116 | 35 | no | 0 |
| /pricing | 780 | 0.000 | 252-252 | 22 | 109 | 22 | no | 0 |
| /read | 980 | 0.040 | 314-367 | 43 | 185 | 37 | no | 0 |
| /read/genesis/1 | 1132 | 0.040 | 280-280 | 22 | 280 | 29 | no | 0 |
| /read/matthew/1 | 1268 | 0.040 | 280-280 | 22 | 647 | 29 | no | 0 |
| /read/sections | 720 | 0.000 | 252-252 | 22 | 101 | 33 | no | 0 |
| /register | 772 | 0.000 | 256-256 | 22 | 174 | 34 | no | 0 |

Shift attribution (`scripts/perf-shift-trace.mjs`, `/`, `/pricing`, `/legal/terms`, light, 4 widths, cold and warm, 4 repeats): 96 runs, 0 with any layout shift. The previously reported CLS 0.3-0.95 does not reproduce on the styled build, so no component change was made.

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
- Signed-in pages: pass `DRASHX_PERF_STORAGE`, a Playwright storage-state file for a made-up local account. It is refused for any non-local origin.
- Taps: `DRASHX_PERF_STORAGE=state.json DRASHX_PERF_PROJECT=<slug> node scripts/perf-taps.mjs`. Local only.
- The actual PDF is still not covered.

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

## Signed-in pages, dark theme and taps, December 25, 2026

Local build of `claude/keen-planck-6cfb80`, a made-up account and project on a local database, throttled (150 ms, 1.6 Mbps, 4x CPU), 390 and 1280 px, 1 run per cell, Google fonts built normally. The database is on the same machine, so server time is lower than in production. LCP target is 2,500 ms.

| Page | Theme | Worst first load ms | Worst repeat load ms | Worst CLS | JS KB | Overflow | Console errors |
|---|---|---|---|---|---|---|---|
| /projects/[slug]/commentary/genesis/1 | light, dark | 2120 | 1456 | 0.000 | 567 | no | 8 |
| /projects/[slug] | light, dark | 1936 | 1184 | 0.000 | 344 | no | 0 |
| /projects/[slug]/export | light, dark | 1628 | 1184 | 0.000 | 342 | no | 0 |
| /projects/[slug]/articles | light, dark | 1500 | 728 | 0.040 | 311 | no | 0 |
| /settings | light, dark | 1652 | 816 | 0.000 | 316 | no | 0 |
| /profile | light, dark | 1608 | 848 | 0.000 | 326 | no | 0 |
| /projects | light, dark | 1576 | 840 | 0.000 | 312 | no | 0 |
| /messages | light, dark | 1492 | 872 | 0.000 | 309 | no | 0 |
| /read/genesis/1 | dark | 1608 | 800 | 0.049 | 337 | no | 0 |
| / | dark | 1428 | 792 | 0.003 | 310 | no | 0 |
| /login | dark | 1368 | 700 | 0.000 | 316 | no | 0 |
| /read | dark | 1304 | 768 | 0.040 | 318 | no | 0 | One cell reported no paint.

Every measured cell passes. The 8 editor errors are the live-update connection, which this local setup does not run. The commentary editor loads the most script, about 200 KB more than any other page.

Taps, 3 runs each, median. "Next paint" is a lab stand-in for INP (target 200 ms), not field INP.

| Tap in the commentary editor | Next paint, 390 px | Next paint, 1280 px | Result visible, 390 / 1280 px |
|---|---|---|---|
| Open project switcher | 136 | 160 | 364 / 288 |
| Open chapter picker | 112 | 96 | 494 / 388 |
| Open reader options | 152 | 128 | 281 / 265 |
| Select a verse | **320** | 240, now 128 | 396 / 323, now 432 at 1280 px |
| Go to Articles | 104 | 176 | 465 / 500 |
| Go to Review | 96 | 152 | 420 / 472 |

- **Fixed:** at 1280 px the selected verse now paints before its commentary panel is built (7 runs). The panel itself appears about 0.1 s later than before.
- **Still over target:** selecting a verse on a phone. Opening the full-screen sheet restyles the whole chapter, about 2,300 elements, more than once. Splitting the work or locking the reader first did not help, so neither was kept.
- **Not measured:** field data, the finished PDF, and real phones.

## Whole-site baseline, December 31, 2026

Local production build of main `23d324cf`, real fonts, made-up account and database on the same machine, 2 runs per cell at 390 and 1280 px, light theme, 150 ms latency, 1.6 Mbps, 4x CPU. These are lab numbers, not field data. Targets: LCP under 2,500 ms, CLS under 0.1, next paint under 200 ms.

| Page | Worst first load ms | Worst repeat load ms | Worst CLS | JS KB |
|---|---|---|---|---|
| **/research/maps** | **3708** | 1582 | 0.000 | 348 |
| /projects/[slug]/commentary/genesis/1 | 2056 | 1144 | 0.000 | 411-443 |
| /read/matthew/1 | 1834 | 816 | 0.086 | 346 |
| /read/genesis/1 | 1798 | 840 | 0.000 | 346 |
| /research/timeline | 1520 | 1144 | 0.000 | 348 |
| /projects/[slug] | 1164 | 1012 | 0.000 | 312 |
| /profile | 1064 | 1048 | 0.000 | 294 |
| / | 986 | 734 | 0.000 | 283 |
| /login, /register | 978 | 690 | 0.000 | 282-285 |
| /features, /pricing, /changelog, /browse, /research/resources, /research/family-tree | 890 | 694 | 0.000 | 277-283 |
| /review, /export, /settings, /articles, /projects, /messages | 888 | 994 | 0.000 | 280-316 |

No cell scrolled sideways or logged an error. The maps page is fixed separately in AUS-370: 1.3 s after the change.

| Tap in the commentary editor (median of 3) | Next paint, 390 px | Next paint, 1280 px |
|---|---|---|
| Open project switcher | 152 | 200 |
| Open chapter picker | 152 | 72 |
| Open reader options | **272** | 128 |
| Select a verse | **528** | 128 |
| Go to Articles | 64 | 128 |

"Go to Review" was not measured: the script no longer finds that link.

### Database requests for one signed-in page (repeat visit, 1280 px)

Every link fetched ahead of time goes through the sign-in and agreement checks, which read the database four times each. Links people rarely follow (the DX logo when signed in, share links, published works, credits, export, find and replace, import) are no longer fetched ahead.

| Page | Before | After |
|---|---|---|
| /projects/[slug] | 74 | 42 |
| /profile | 79 | 47 |
| /projects | 56 | 48 |
| /projects/[slug]/commentary/genesis/1 | 63 | 55 |
| /browse | 51 | 43 |
| /settings | 36 | 28 |
| /review | 36 | 24 |

### Next, by size of gain

1. Selecting a verse on a phone (#446): 528 ms to the first response.
2. Done in #452: the agreement check read the full legal documents (about 7 KB) on every page. Each server now remembers them for a minute.
3. `my_notifications` takes about 300 ms and is the slowest query on Review.
4. Matthew 1 shifts by 0.086 at 1280 px, close to the 0.1 limit.
5. Done: the editor's writing tools (about 139 KB) now load at the first tap or key, not with the page.

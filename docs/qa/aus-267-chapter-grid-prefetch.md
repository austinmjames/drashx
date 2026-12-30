# AUS-267: chapter grid prefetch reduction

Measured on the optimized `#849` baseline (7b2a331d19a07da266aba3c739d241b152bf8e78), Next 16.5.1 and Chromium with a loopback synthetic API, new guest browser contexts and no external requests. During 6.5 seconds on the canonical Psalms/Genesis browse grids, before clicking:

| Viewport | Psalms (150 chapters) | Genesis (50 chapters) |
| --- | ---: | ---: |
| 390px | 5 reader RSC requests | 4 reader RSC requests |
| 1280px | 5 reader RSC requests | 5 reader RSC requests |

The narrow change sets `prefetch={false}` on the two dense chapter-grid Link renderers only (canonical and tradition-specific). Real link hrefs, server rendering, clean canonical URLs, accessible names and explicit navigation remain unchanged. Other links and caching/auth policies are unchanged. This matches the chapter/verse link strategy already used by the reader and the Quran surah browser.

The optimized candidate browser test verifies 390/1280px, Psalms and canonical/tradition Genesis: zero requests for any reader chapter before selection, including after scrolling to a later chapter and hovering on desktop; exactly one selected-chapter request after tap or keyboard Enter, actual verse cards present, no horizontal overflow or page errors. Local time from selection to verse cards ranged 654–1628ms; not a comparable latency benchmark or field Core Web Vitals measurement. The trade-off is that the chosen chapter is not warmed in advance. No production per-link distribution is known, so no dollar savings or live invocation reduction are claimed.

Run `node --import tsx scripts/verify-browse-chapter-prefetch-browser.mjs` after a completed optimized build. Regression checks cover canonical/head metadata, visible and structured breadcrumbs, related book navigation and 210 built browse pages. No SQL, flags, telemetry, new dependencies, hosted builds or production writes.

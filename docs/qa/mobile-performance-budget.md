# Mobile performance (#55) — local release candidate

This is a controlled laboratory comparison, not production Core Web Vitals or real-user p75 INP. `scripts/mobile-performance-fixture.mjs` runs a read-only loopback public-text API with committed Scripture and no real account or manuscript data. `scripts/measure-mobile-performance.mjs` rejects non-loopback origins, blocks outside requests, creates a fresh mobile Chromium browser per sample, disables cache, uses 390×844 CSS pixels at 2×, 4× CPU throttling and 150 ms network latency, records LCP/CLS/font bytes, long tasks, local Long Animation Frame attribution and one real tap after a fixed 4.5 s observation window. The first input/Event Timing sample is only a single-tap responsiveness proxy. Budget failure/missing measurements/overflow set a nonzero exit. No telemetry or hosted data access.

Before the change, exact expanded commit `391cb8e` (same release code and schema) gave four passing samples of nine. All CLS values were 0; home LCP 1,700–2,080 ms, Genesis 2,412–2,616 ms, Matthew 2,280–3,040 ms. Home taps 88–112 ms; Genesis 160–280 ms; Matthew 184–200 ms. The signed-out reader made zero private server action POSTs, so there is no obsolete ranking request to remove here. The slow Genesis taps had up to ~244 ms input delay and only ~1 ms click-handler processing; no evidence that changing the search handler would fix this. The existing catalog deadline and parallel query work are retained.

## Experiment and decision

Tested disabling root-wide preloads of both original-language fonts while preserving the faces, weights, Unicode subsets, CSS and font-family variables. Below are medians of three cold samples per route, maximum CLS and median transferred font bytes:

| Route | LCP before → experiment | Tap proxy before → experiment | Max CLS before → experiment | Font bytes before → experiment |
| --- | --- | --- | --- | --- |
| Home | 1,804 → 1,768 ms | 104 → 176 ms | 0 → 0 | 161,016 → 62,208 |
| Genesis 1 | 2,436 → 1,940 ms | 200 → 232 ms | 0 → 0.03783 | 190,990 → 111,472 |
| Matthew 1 | 2,552 → 3,348 ms | 200 → 216 ms | 0 → 0.12742 | 226,922 → 207,632 |

Strict pass count fell from 4/9 to 2/9. Greek text developed a reproducible layout shift above the 0.1 budget; the experiment also had a 952 ms home tap outlier (853 ms input delay, 5.4 ms click processing) and slower interaction medians. Although the home font byte saving was 61%, this change is **not qualified**. The original font preloads are restored byte-for-byte; only the stricter repeatable benchmark, read-only fixture, budget unit test and evidence are added to the release candidate. No runtime performance regression is being knowingly shipped. The baseline itself still requires work.

Next: profile React/hydration and font-paint timing on the 390px reader and use route-specific original-language preloads rather than disabling all globally. Keep the existing exact Hebrew/Greek source and layout legible. Field p75 and INP remain open; no user-facing telemetry, hosted checks or production changes were made. A future optimization must improve the representative lab samples without regressing CLS or original-language accessibility, with protected and field validation before claiming the full mobile budget.

Diagnostic-only candidate: restored original runtime bytes, exact optimized build, full standalone-equivalent test chain, budget unit and changed-file ESLint passed. No app, library, corpus or Supabase diff from 391cb8e.

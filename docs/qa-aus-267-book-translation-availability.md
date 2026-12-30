# AUS-267 — public book edition lookup

Observed in production using read-only pg_stat_statements counters on Dec 30, 2026:
the nested public-catalog availability query (6271361840347419723) gained
three calls and 4,558 ms of cumulative execution time between 02:30 and 03:00 CT
(~1,519 ms/call, 636,274 additional shared-block hits). The companion verse-text
query gained three calls and 58 ms. No statement statistics reset or production
writes occurred. This is a tiny interval, not field p75 or a cost estimate.

The replacement retains book-wide public-domain English eligibility (including
editions represented only in a later chapter), ordering and choice filtering.
It uses indexed joins and EXISTS under a stable SECURITY INVOKER function,
explicit anon/authenticated EXECUTE grants only, no new tables or indexes.
Only an actual PostgREST PGRST202 missing-function error allows the existing
lookup within the same 1.8-second shared deadline. Denial, timeout, network and
other errors continue to use committed-text recovery. The canonical native
reading path is untouched.

Local benchmark: `PGLITE_MODULE=/path/to/pglite/dist/index.js node scripts/verify-book-translation-availability-db.mjs`.
Synthetic scale approximates observed catalog (195 books, 1,428 chapters, 44,006
verses, about 50k translation rows). Compare three executions per variant per
book and each existing API role; timings are informational, not CI thresholds.
Initial same-device medians for valid test book IDs were 11.34–21.52 ms old and
1.15–3.82 ms RPC; absent book was 238.74–240.62 ms old and 0.47 ms RPC.
All rows equal; sparse late edition, non-English, restricted, no mapping,
absent book and denied roles covered. Actual full migration chain + dedicated
rollback fixture passed with zero synthetic translation rows remaining.

The real HTTP outage regression covers optimized endpoint, missing-function
rollout compatibility, denial without fallback, and native/recovery paths at four widths; actual database-reader alternative selection passed at 390 and 1280 px.
No hosted changes are included in the frozen 1.0.11 train; separately approve
the additive staging SQL before exact protected QA and production rollout.
After actual release, compare interval deltas for the old and new normalized
queries before making latency or cost claims.

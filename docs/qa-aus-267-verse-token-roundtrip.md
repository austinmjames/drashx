# AUS-267 — one public verse-token lookup

Vercel production-route observability, read-only, exact 2026-12-29 08:00 UTC
through 2026-12-30 08:00 UTC (hourly granularity, production project and
environment): /api/read/tokens/[osis] 95 invocations, reported function TTFB
p75 630 ms. Reader/chapter and verse routes were the largest request groups
(2,782 and 1,469 calls). Project chapter commentary p75 TTFB ~737 ms.
These are function metrics, not field Web Vitals; Speed Insights metrics
require a paid plan, which was not enabled.

The original token loader had two sequential REST calls: identify verse by
unique OSIS, then select token rows by verse ID. Replace it with one
OSIS-anchored embedded relationship query ordered by position. No changes to
token content/decoding, RLS, public key, no-store response, permissions,
client laziness, schema, error handling or default retry behavior.
Production metadata confirms a single FK and both existing public SELECT
policies. Planner-only EXPLAIN for the equivalent lateral aggregate uses
verses_osis_id_key + verse_tokens_verse_id_position_idx (no broad scan).

Read-only actual public PostgREST comparison: seven Hebrew Gen.1.1 tokens and
eight Greek Matt.1.1 tokens had field-identical ordered results between
old two-call shape and new one-call shape, absent Gen.999.1 empty in both.
Observed two vs one REST requests; timings from one sequential remote sample
include connection setup and are not a representative performance benchmark.
Local SQL-backed real HTTP covers full migrations, token positions/values,
empty/unmapped verse, denied and invalid requests, no-store and exact request
counts; existing Strong's/concordance, interlinear and references flows
retain their behavior. No hosted deployments or production mutation.

Final verification: 231/231 package checks, optimized build, TypeScript,
scoped lint; full migration-backed Strong's browser at 320/390/768/1280,
interlinear short/full gloss and lazy loading at the same four widths, and
word Info/References public mobile plus signed-in project desktop (390/1280).
The latter test fixture now supplies reviewed current privacy publication and
acceptance records instead of stale defaults; production gates are unchanged.
Run it with `DRASHX_TEST_START=start node --import tsx scripts/verify-word-references.mjs`.

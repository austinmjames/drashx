# AUS-278 — voluntary feedback (2.0 feature/data handoff)

This slice adds **no UI, telemetry, provider, billing or production activation**.
Both singleton controls in `private.feedback_controls` are false by default:
`enabled` allows new/edited feedback; `public_enabled` additionally allows the
public read projection. The owner's read and explicit removal remain available
when both database flags or the app-level submission switch are disabled. No new reader entry or prompts appear while the app is paused; the existing owner can still manage/erase from Settings. Do not put this under an analytics preference
or infer consent from a rating; it is a distinct voluntary submission.

## App integration

Use the signed-in session's Supabase client, never a service key. Server
actions should validate inputs using `lib/voluntary-feedback.ts`, require the
same-origin context, and return a safe local error state. No feedback content,
URL, identity, project, religious preference, verse, draft, query, IP, device
identifier, or value moment should be sent to analytics/logging. (The stored
actor ID is private and used only for ownership and deduplication.) Use the
neutral surface enum instead of page URLs.

- `my_feedback()` returns `canSubmit, revision, rating, comment, publicOptIn,
  displayName, surface, moderationStatus`. A new user's revision is 0. A
  deleted review has a nonzero revision and no other content.
- `save_my_feedback(p_revision, p_request, p_rating, p_comment, p_public,
  p_name, p_surface)` requires a confirmed non-anonymous account, legal
  acceptance, and the collection switch. Generate a new UUID on explicit
  submit; preserve it across retry. Rating is an integer 1–5, comment optional
  (1000 Unicode code points), name optional **only with explicit opt-in** (1–99
  code points, no email/URL/control characters). `p_name` must be null when
  unchecked. All text is plain text, never Markdown or HTML. Surface is
  reader/writing/export/research/account/other. One current review per account.
  On error 40001 prompt to refresh and review the current record; don't auto-save.
  Every edit unpublishes the review and requires fresh moderation. Do not
  silently reuse a previous public choice in a new submission.
- `remove_my_feedback(p_revision,p_request,p_delete)`: false withdraws public
  consent while preserving private feedback; true erases the review contents.
  Available while submission is off, even without current legal acceptance.
  Revision-only tombstone (actor ID, revision, last request UUID, internal cohort
  bit, timestamps) prevents delayed network retries from resurrecting content.
  Account deletion cascades this bookkeeping. Retention and approved privacy
  wording should be reviewed before actual activation.
- Prompt after an actual completed value moment in a safe workspace screen,
  never on page load, while editing, during auth, or on a public page. Keep only
  45-day last-shown/don't-ask-again preference locally, account-scoped on shared
  devices. A manual "Send feedback" entry bypasses the prompt cooldown, **not**
  the database availability rules. Do not transmit the completed-value marker.
  Use `mayPromptForFeedback`; persist dismissal immediately before the UI is
  opened; if local storage fails, avoid repeated automatic prompting.
- Explicit unchecked checkbox: “Make this comment public with my chosen display
  name.” Explain that approved public feedback may be visible to anyone and
  discourage identifying/private details. Email from an account is never read
  into any API response; public comments/names are manually reviewed to avoid
  accidentally displaying identifying text typed by their authors. Escape text
  in every UI; do not render user HTML.

## Admin / public

`admin_feedback(p_from,p_to,p_cohort,p_before,p_limit,p_surface)` is site-admin
only, inclusive UTC date range (max 366 days), cohort all/external/internal,
optional neutral category, descending opaque internal numeric ID cursor,
max 50 rows. Return fields include private rating, comments, consent, chosen
name, internal cohort, neutral surface, timestamps, revision, status, reason,
and featured; not user ID, email or page URL. No cache for admin results.

`admin_moderate_feedback(p_id,p_revision,p_status,p_reason,p_featured)` changes
only status/pin and increments revision. Status pending/approved/hidden;
hidden requires a reason spam/privacy/off-topic/incentivized/other. Approval
requires opted-in noninternal review; pin only approved, maximum four including
concurrent requests. Do not hide honest low ratings. Public approval is a
manual privacy/spam/incentive review, not a star-rating filter. Keep private
feedback and unapproved content in admin only. Separate internal/test filter.

`read_public_feedback(p_offset=0,p_limit=12)` (max 50) returns
`{visible:false,reviews:[]}` below five distinct eligible external, published
reviews or if either gate is off; no low-volume counts leaked. Otherwise
same-snapshot total/count, average rounded to one decimal, schemaCandidate
(true only at ten+), page of rating/comment/displayName/featured and hasMore.
No IDs, timestamps or metadata. All legitimate eligible published ratings
count across the full unfiltered list, including 1-star reviews and reviews
without comments. Pinning changes order, never the denominator; present a
“See all reviews” paginated view. Current cohort/account eligibility, withdrawal
and off-switch take effect at read time, so **no persistent/static public
review cache**. For homepage performance use a small separate uncached fetch;
do not make full-page cache invalidation necessary to withdraw.
No JSON-LD emitted in this slice: only consider it after SEO/privacy review,
live visible count/average agreement and ten genuine external public reviews.

## QA gates

Run the new rolled-back schema regression through the existing PostgreSQL
schema test runner, plus TS validation. On protected staging, use run-stamped
synthetic users only, check default-off, admin/outsider/anonymous access,
explicit opt-in and unopt, 4/5/10 review thresholds, honest low rating, edit and
withdrawal, pin cap, current internal exclusion, stale revision and retry,
private/public rendering at 320/390/1280, prompt dismissal/cooldown and no network
telemetry. Then remove only exact synthetic data and restore both switches.
No public schema exposure or launch until independent QA and owner approval.

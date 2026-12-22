# #41 — Review status and collaborator filters

Gemini's original Drive patch (fc5ae64) filtered a loaded page against the
older project-selector design. This dependent post-freeze work preserves
its intent but implements full-result filtering against #401/#413.

- Same active project as the main navigation. Unresolved and Mentions &
  replies tabs retain their normal default status; no second project picker.
- Status and validated collaborator are applied before the source-typed
  keyset LIMIT. Author options are drawn from every eligible row in the
  tab, including resolved own-commentary history, not only the visible
  page. Unresolved activity is commentary-only; article notes have no
  resolution state.
- Changing status, author or tab resets the cursor. First page, Next,
  direct-open and exact return preserve the appropriate filters. The main
  unfiltered badge never reflects only a selected author.
- Block and membership checks remain authoritative. Filtered open verifies
  the source, active project, eligible author and status before marking the
  narrow source-specific receipt. No private account name/email or
  cross-project counts are returned.
- New filter capability defaults false. No dormant controls or stale
  filtered cursor when the capability is missing/disabled. Existing Review
  remains readable. Do not enable until #401, the dependent thread/block
  migrations, independent security review and protected QA are cleared.
- Tests: exact SQL in `supabase/review/verify-review-notification-filters.mjs`,
  unit return/validation assertions in `scripts/verify-personal-review.ts`,
  and isolated browser modes `DRASHX_REVIEW_FILTER_FIXTURE=1` plus
  `DRASHX_REVIEW_FILTER_GATE_OFF_FIXTURE=1`; cover author beyond first page,
  10+2 resolved history, exact receipt and return, invalid scope and
  blocked/revoked access, responsive controls, and default-off fallback.

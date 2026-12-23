# Consented publication credits (#232)

This release adds a default-off publication-credit control and uses the actual recorded author of new articles (the preceding #72 authorship migration). Historical articles have no reliable author and remain unattributed; no guessing, backfill, automatic advertising, or private account name fallback. Existing manual credit settings and completed PDFs remain unchanged.

Protected release gates: enable the database control only after reviewing the exact publication/privacy language and obtaining the required approval. With synthetic users, verify separate Profile Credit and explicit username fallback, withdrawal even when disabled, current manuscript contributors only, former authors with approved names, pending rows, owner-only ordering/role/exclusion, safe saved defaults, and actual PDF parity. Confirm names are fetched again at preview generation and stale/revoked consent fails with a visible review instruction. Source-edition attribution remains independent.

Local verification uses disposable PostgreSQL and synthetic Chromium workflows; no actual manuscript or contact data, no production migration, no email, and no public-profile publication.

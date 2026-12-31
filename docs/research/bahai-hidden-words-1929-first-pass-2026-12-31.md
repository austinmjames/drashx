# AUS-142 — 1929 English first-pass transcription

A first-pass visual transcription of all 153 numbered units of the exact
[London 1929 facsimile](https://bahai-library.com/pdf/b/bahaullah_hidden-words_1929_reduced.pdf)
is now prepared for independent review. SHA-256
`040e8911371f62632500ce57a24b1473b11cfb0ffe02d00ad258a8d88ce67d82`
matches the [historical edition audit](./bahai-edition-source-audit-2026-12-31.md).
No current online edition was used; the transcription must not be mistaken for
the later English revisions or a DrashX translation.

- [English first-pass packet](./bahai-hidden-words-1929-first-pass-v0.1.json.gz):
  52 page-level draft texts, 71 Arabic-derived and 82 Persian-derived numbered
  English entries, 6 separately retained unnumbered segments, first/last
  draft line and actual source printed page/PDF sheet/side, Cairo start locator
  from the existing audit, and no ingestion-ready flags.
- [Structural verifier](./verify-bahai-1929-first-pass.py):
  `python docs/research/verify-bahai-1929-first-pass.py` checks every source
  reference and assigns each nonblank draft line exactly once to one numbered
  unit or a separate paratext record. It does not verify the spelling or meaning
  of the transcription.

Every source page in pp. 3–21, 23–55 was read visually against the pinned
facsimile, with the full-page raw OCR pass used only as a secondary discrepancy
screen. The draft preserves printed line-end hyphenation rather than guessing
which compounds retain a hyphen on reflow. It retains distinct historical
capitalization and spelling, normalized word/punctuation spacing, straight
apostrophes and curly quotation marks. The typeset ligature on p. 23 is
retained in the first pass. Running headers and title-page decorative text
are omitted. First-pass token sequence similarity to raw-best OCR across all
52 pages is median 98.5%; this is **not** a measured accuracy rate or
independent verification. OCR noise includes misread headings/numerals,
running-header artifacts and linebreak-split words.

In addition to the two opening segments and the closing, three italic
unnumbered English introductions appear on p. 30 before Persian 20, p. 37
before Persian 37, and p. 41 before Persian 48. They remain separate with
their placement recorded. Do not append them silently to the preceding entry
or treat them as invented extra numbered entries. Persian 77 crosses three
printed pages (51–53), and 21 other entries cross two pages.

Original Arabic/Persian transcription and body-level cross-edition alignment
remain entirely held. The [OCR review packet](./bahai-hidden-words-ocr-review-2026-12-31.md)
contains unreliable native-page OCR for navigation, not an original-text
edition. The English first pass requires a second independent facsimile
review of every line, especially punctuation, compound hyphenation and
boundary/paratext treatment. After native review and full semantic alignment,
resolve exact edition rights/territorial reuse, identifiers and catalog/reader
QA before any import. No production or staging data, build, flag or app
runtime is modified by this research.

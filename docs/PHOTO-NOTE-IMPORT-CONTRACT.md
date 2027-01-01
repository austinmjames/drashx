# AUS-275 — photo note import, Stage 1 (zero-cost)

This feature/data slice is deliberately local and draft-only. It does not
upload a photo, call an AI API, request an API key, or save a commentary. It
does not depend on Pro/billing, PWA or paid models.

## UX handoff

- Copy the static `PHOTO_NOTE_EXTRACTION_PROMPT` from
  `lib/photo-note-parser.ts`. Explain that the user may choose to send their
  own photo to an external app under that app's privacy policy; DrashX never
  sends the photo or pasted notes to a provider. Warn about private/third-party
  texts. Do not open another app or upload anything automatically.
- Provide a plain-text paste field with character limit and review-only action.
  Choose the source numbering system explicitly, defaulting to the current
  project setting; allow explicit Hebrew/English prefixes in the text.
  The copied prompt asks for **transcription only**, no invented references,
  missing text or generated notes. Include an example and a clear manual route
  for a user without a third-party app.
- `parsePhotoNotes(input, numbering, catalog)` receives the project's actual
  authorized canonical verse rows (shared `ImportVerse` format) from the
  trusted catalog. No global guessed verse IDs; no query outside project/work
  bounds. Use the app's shared reference parser and numbering layer. The
  parser accepts Markdown bullets, bold/bracketed references, list numbering,
  explicit Hebrew/English numbering, common chapter:verse + range punctuation,
  a plain-text code fence, and a heading immediately followed by a bullet.
  Unrecognized, ambiguous, out-of-scope, cross-chapter, reversed, missing,
  noncontiguous, multi-mapped, duplicate catalog, and unclear OCR references
  are not silently attached. A standalone reference heading may be suggested
  for its following bullet only, requiring the user's confirmation.
- Every row carries exact source line(s), raw text, reference, source numbering,
  plain body and candidate canonical IDs plus reasons. Show paste/selected row
  text side by side with the actual canonical text and exact chapter/verse
  range; keep original Unicode (Hebrew/Greek marks), no normalization of body.
  Unknown/ambiguous rows remain editable and visible, not discarded. No
  implicit attachment from previous lines; subsequent unanchored notes need
  explicit reference selection. More than 200 rows / 500 lines / 80,000 code
  points fails closed rather than truncating; split the paste if necessary.
- Even `candidate` is **unverified**. Confirm each note/reference (or explicit
  reviewed selection) before save. Correct the text/reference and rerun
  resolution; do not accept a derived ID supplied by a client as authorization.
  Never interpret pasted HTML/Markdown as executable/rendered markup; make
  safe text nodes, not HTML. Unresolved `[unclear]` or `{{fn:n}}` markers
  need manual correction; never infer footnotes. Preserve source evidence in
  the preview without logging it. No autosave, automatic merge, overwrite,
  duplicate submission, translation edit, publication, or AI generation.
- UI implementation: existing commentary permission and canonical catalog
  guards at save; use a server-side exact revalidation and retry receipt for
  each explicit save/batch. No new table or server action is included here.
  Retain draft/paste locally on recoverable errors only with the existing
  account/project-scoped draft pattern; never store notes in analytics,
  request logs, link URLs, shared cache or third-party storage. Review on
  small mobile screen (side-by-side on desktop), large text and RTL. Use
  plain language such as “Check your notes before adding them.”

Stage 2 (client photo compression, optional BYO or capped vision) and Stage 3
(PWA scan) are separate, not implemented or authorized to activate here.
Confirm privacy, cost, user controls and source terms separately before any
upload/provider/billing change.

## QA

Pure parser regression checks include exact original two-language Unicode,
multiple notes on one verse, canonical Hebrew/English range mapping, missing,
ambiguous and malformed references, held/out-of-scope catalog, source line
retention, standalone heading, unknown notes, hostile HTML literal, bounded
rows/body, and no silent normalization or truncation. UI/save requires separate
independent QA with synthetic project/member/outsider at 320/390/1280,
permission denial, no duplicate/silent write, and exact cleanup.

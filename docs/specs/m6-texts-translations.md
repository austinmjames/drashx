# Milestone 6 — texts and translations

Public domain translation and source switching (Masoretic, Vulgate, Alexandrian, KJV 1611) with per-project, category-scoped fallback rankings.

The previous roadmap has no switching release. It fixes the base text and the project's edited English. Those rows are what this milestone extends. Project verse editing itself stays #019 in milestone 1.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

**Schema carried forward.**

**Scope.** Read every book of the Tanakh and the New Testament. The original language sits next to the English: pointed Hebrew for the Tanakh, polytonic Greek for the New Testament, JPS 1917 and the World English Bible as the base translations. Import the full corpora. Today only Genesis and Matthew are in `data/texts`.

- **Metadata:** each chapter page has a unique title and description (for example "Genesis 1 — Hebrew & English (JPS 1917) | DrashX") that use the first verse, a canonical URL, hreflang only if translations are ever localized, and Open Graph and Twitter cards with a generated OG image (`next/og`) showing the book, chapter and an opening verse.

**Schema and architecture.** Uses `project_verse_translations` and `seed_project_book`, which inserts with `on conflict do nothing`. Depends on R2 so there is a chapter to edit. The column already exists; this release is the editor.

Translation footnotes get a new table, `translation_footnotes`, shaped like `commentary_footnotes`: `id`, `project_id`, `verse_id`, `sort_order` (at least 1, unique per project and verse), `body` (not blank), `updated_by` and `updated_at`, with a foreign key `(project_id, verse_id)` to `project_verse_translations` `on delete cascade`. A separate table, rather than a JSON column on `project_verse_translations`, keeps the same row model, Realtime publication and RLS rules as `commentary_footnotes`: project members read, editors write. `project_verse_translations.body` stays text and may contain `{{fn:N}}`. If R5 has already shipped without footnotes, this ships as a small follow-up (R5a) before R6.

## #481 — Multi-tradition collections and Arabic RTL foundation

`[6][p2] [In Progress] #481 (x1): Multi-tradition collections and Arabic RTL foundation (GitHub #481)`

**Scope.** Register Book of Mormon, Doctrine and Covenants, Pearl of Great Price, and Quran collection metadata, picker groups, Arabic RTL rendering, search normalization, section/surah verse-card units, and per-work public-domain / CC BY editable-rights fields. Keep unpopulated collections hidden from the public picker. Do not import the scripture texts in this change.

**Acceptance.** Empty collections stay out of the public picker. Arabic (`ar`) renders RTL beside Hebrew. D&C sections and Quran surah/ayah addresses map onto existing verse cards. Catalog schema accepts public-domain and CC BY rights with an editable flag.

## #483 — Import Book of Mormon (1830 original + 1920 public-domain edition)

`[6][p2] [In Progress] #483 (x1): Import Book of Mormon, 1830 original and 1920 edition (GitHub #483)`

**Scope.** Import 15 books, 239 chapters, and 6,604 verses into `data/texts/book-of-mormon/` and `catalog.json`. Original text is the 1830 edition from pinned BYU OpenScripture (CC BY 4.0), resolving the BomDB Alma 9:33 and Alma 46:17 gaps. Translation is the 1920 versified edition. Exclude 1981/2013 Church headings and footnotes.

**Acceptance.** Every verse is its own card with commentary, editable translation, picker, and search. Verification confirms inventory, nonempty Alma gap verses, and rights metadata.

## Added requests

These were not separate items in the previous roadmap. Each one is backlog.

## #066 — Reader dropdown for other public translations

`[6][p2] [Backlog] #066 (x1): Reader dropdown for other public translations`

**Scope.** Add a translation selector dropdown in the reader allowing users to switch from the default translation to other available public domain translations.

## #067 — Reader selector for public domain sources

`[6][p2] [Backlog] #067 (x1): Reader selector for public domain sources`

**Scope.** Add an original source text selector in the reader supporting public domain source editions (such as KJV 1611, Alexandrian, Masoretic, and Vulgate).

## #068 — Ranked fallback when a text is missing

`[6][p2] [Backlog] #068 (x1): Ranked fallback when a text is missing`

**Scope.** Implement an ordered priority-ranking list for translations and original sources so the text loader automatically falls back to the next ranked edition when the default or top choice is unavailable for a passage.

## #069 — Save text rankings per project and user

`[6][p2] [Backlog] #069 (x1): Save text rankings per project and user`

**Scope.** Persist user-configured translation and original source priority rankings per project and per user in the database.

## #070 — Keep text overrides inside one book category

`[6][p2] [Backlog] #070 (x1): Keep text overrides inside one book category`

**Scope.** Scope translation and original source overrides strictly by book category (for example, selecting KJV 1611 for Tanakh must not apply to Apocrypha unless it is the system default or the default is unavailable).

## #462 — Logical translation family across collections

- On the first custom translation edit, name a new translation or explicitly reuse a name from another collection. Each collection retains a distinct edition ID, source text/license, edited verse rows, comparison and Find & Replace boundary. Never automatically merge names or text.
- In project settings, rename the logical shared work, separate a collection or relink it after review; ensure stale/foreign writes fail closed. Public approved scope only exposes reviewed names as separately opted-in metadata. #332 compact, reversible UX and all screen sizes.

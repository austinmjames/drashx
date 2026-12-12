# DrashX roadmap

Releases ship in this order. Each one is usable on its own. Later items depend on the schema and the pages named under them. The database and the print rules are described in [ARCHITECTURE.md](ARCHITECTURE.md).

Roles on a project are owner, editor, and viewer. An invite can grant Edit (`editor`) or View (`viewer`). It cannot grant owner.

## R1 — Welcome, account, project, invite

This release.

**Scope.** A welcome page at `/` for someone who is not signed in. Email and password registration and login. A signed-in person can create a project and invite collaborators with View or Edit access. The owner copies an invite link. Signing in with the invited address also accepts open invites for that address.

**Acceptance.**

- A logged-out visit to `/` explains DrashX: reading the Hebrew Tanakh and the Greek New Testament with an English translation, writing verse-by-verse commentary with footnotes, inviting collaborators with View or Edit access, and exporting a print-ready KDP hardcover. Register and Log in are on the page. Any Hebrew sample is right to left.
- A logged-in visit to `/` includes a link to that person's projects.
- Register and log in work with email and password. Confirmation links land on `/auth/confirm`.
- A signed-in user can create a project and open it from the project list.
- The project owner can invite an email as View or Edit. Accepting the invite adds that role. An invite cannot create another owner. The last owner cannot be removed.

**Schema and architecture.** Uses `projects`, `project_members`, `project_invites`, `accept_project_invite`, and `accept_my_invites` from `supabase/migrations/20261212120000_core_schema.sql`. Auth is Supabase email and password, refreshed in `proxy.ts`. No new table is required for this behavior. The app builds and shows a not-configured notice when the Supabase environment variables are empty.

## R2 — Reader

**Scope.** Read every book of the Tanakh and the New Testament. The original language sits next to the English: pointed Hebrew for the Tanakh, polytonic Greek for the New Testament, JPS 1917 and the World English Bible as the base translations. Import the full corpora. Today only Genesis and Matthew are in `data/texts`.

The reader is one continuous scroll, in the manner of Sefaria. Chapter follows chapter, and the last verse of a book flows into the first verse of the next book. Scrolling down loads the next chapter. Scrolling up loads the previous chapter. The URL changes to the chapter currently in view, so a copied link opens at that chapter.

A search box on the reader jumps to a passage and also finds books, chapters, and verses. It understands shorthand, including `Gen 1:1`, `gen 1`, `Mt 5:3-10`, and `1 Kgs 2:4`. Book names accept every common variant. Matching is case-insensitive and ignores punctuation and diacritics, so `B'reishit`, `Bereishit`, and `בְּרֵאשִׁית` are the same name. The catalog covers:

- English names and abbreviations: Genesis, Gen, Gn, and the same for every other book.
- Hebrew transliterations in both Sephardi/Modern and Ashkenazi spellings: Bereishit, Bereshit, Bereishis, B'reishit; Shemot and Shemos; Devarim; Melachim and Melochim; Tehillim; Mishlei; and the rest of the Tanakh.
- Greek transliterations of New Testament books: Matthaios and Kata Matthaion, Markos, Loukas, Ioannes, Praxeis, Apokalypsis, and the rest.
- The native spellings in Hebrew (בראשית, שמות, and the other books) and Greek (ΚΑΤΑ ΜΑΘΘΑΙΟΝ, Ματθαῖος, Μάρκος, and the other books).

Chapter and verse numbers may be Arabic or Hebrew numerals. `א` is 1, and the usual letter values apply, including ט״ו for 15 and ט״ז for 16.

The parser lives in one shared module, `lib/references.ts`, which R3 uses for commentary links. It is not copied into the search box. The names it accepts come from one alias list, not from hard-coded branches in the search box.

**Acceptance.**

- A member can open any book and read it without typing a reference. Scrolling past the end of a chapter shows the next chapter. Scrolling past the end of a book shows the next book. Scrolling up loads the previous chapter the same way.
- The address bar names the chapter in view. Opening that URL lands on that chapter. Moving to another chapter by scroll replaces the URL without a full page load.
- Each verse shows the original text and the base English for that work. Hebrew is right to left. Greek is left to right.
- The search box accepts `Gen 1:1`, `gen 1`, `Mt 5:3-10`, and `1 Kgs 2:4`. A single verse jumps to that verse. A chapter jumps to the chapter. A range jumps to the first verse and shows through the last.
- These queries resolve, and the tests in `lib/references.ts` lock them in: `bereishis 1:1` is Genesis 1:1, `בראשית א:א` is Genesis 1:1 (Hebrew numerals), and `Ματθαῖος 5:3` is Matthew 5:3. The same tests cover `Genesis`, `Gen`, and `Gn`; `B'reishit` and `Bereishit`; `Shemos` and `Shemot`; `בראשית` and `שמות`; `Kata Matthaion` and `ΚΑΤΑ ΜΑΘΘΑΙΟΝ`. Case, apostrophes, hyphens, Hebrew pointing, and Greek accents do not change the book.
- The same box finds a book, a chapter, or a verse when the query is not only a parseable reference.
- `npm run import:texts` writes every Tanakh book and every New Testament book, and `--load` upserts them. The committed sample is no longer limited to Genesis and Matthew.
- A traditional verse the critical edition omits (Matthew 17:21, 18:11, 23:14) still shows the English and an empty Greek text.

**Schema and architecture.** Uses `works`, `books`, `chapters`, `verses`, `translations`, `work_base_translations`, and `verse_translations`. The book catalog for all 39 Tanakh books and 27 New Testament books is already seeded. The scroll needs no new table. The reader is a new route. Cantillation stays in `original_text`; the reader decides whether to show it.

Add `book_aliases` in this release, one row per name a book goes by, with a foreign key to `books`. Store the alias as written and a normalized key: case folded, punctuation removed, diacritics and Hebrew pointing stripped. The parser matches on that key. A data file in the repo is the seed, and it is what `lib/references.ts` loads in tests, so the offline tests and the database stay the same list. Reader search, commentary links, and later corpora all extend this table (or this file's format) instead of keeping a private list. L2 can point aliases at a `sections` row the same way, when a tractate needs names of its own.

Add `lib/references.ts` in this release. It parses a string into a book, an optional chapter, and an optional verse or verse range, in Arabic or Hebrew numerals. The search box is the first caller. R3 calls the same functions. Do not add a second parser later.

## R2b — Word study

Right after R2.

**Scope.** Hover or tap any Hebrew or Greek word in the reader and a popover shows its lexicon entry: lemma and root, prefixes and suffixes, part of speech, gender, number, person, tense or stem, and a gloss or definition.

Hebrew comes from the Open Scriptures Hebrew Bible morphology plus Brown-Driver-Briggs and Strong's Hebrew. Greek comes from SBLGNT morphology (MorphGNT) plus an open Greek lexicon, Dodson or Strong's Greek. The previous site, still in git history at `d6a76a5`, already has data and ingest code worth reusing rather than downloading a second copy: `scripts/ingest_osmhb.ts` and `scripts/ingest_osmhb_ow.ts` (OSHB lemma and morph), `DictBDB.json`, `bdb.xml`, `lexicon.xml`, and `SHD.js` (BDB and Strong's Hebrew), `OpenGNT_OpenTextAnnotations_English_html.csv`, `DictRMAC.json`, `greekstrongs.csv`, and `strongs-greek-dictionary.js` (Greek morphology and Strong's). The old popover lives under `src/features/lexicon/`.

**Acceptance.**

- Hovering a word on a pointer device, or tapping it on a touch device, opens a popover on that word. Moving away or tapping elsewhere closes it. The popover does not navigate away from the verse.
- The popover shows the surface word, the lemma, the root when the source has one, prefixes, suffixes, part of speech, gender, number, person, tense or stem, and a gloss. A field the source does not have is omitted, not filled with a guess.
- Hebrew words use the OSHB morph code and a BDB or Strong's gloss. Greek words use MorphGNT and Dodson or Strong's Greek.
- A word with no lexicon row still shows the surface form and says the entry is missing.
- Viewers and editors see the same popover. It does not require edit access.

**Schema and architecture.** Add a `verse_tokens` table, one row per word, with a foreign key to `verses` and a position in that verse. Store the surface form, lemma, root, prefixes, suffixes, part of speech, gender, number, person, tense or stem, gloss, a Strong's or lexicon id, and the raw morph code from OSHB or MorphGNT. The popover reads this table. It does not parse morphology in the browser. Depends on R2, because the words are the words of the reader. The biblical `verses` row stays the anchor. `sections` is not involved.

Reference texts stay world-readable, so `verse_tokens` is readable by anonymous clients and writable only by the import (the service role), same as `verses`.

## R3 — Commentary and footnotes

**Scope.** On each verse, members with edit access write more than one commentary. Each commentary has its own footnotes. Viewers can read them and cannot change them.

References written in the commentary in the same shorthand as the search box (`gen 1:1`, `Gen 1:1-3`, `bereishis 1:1`, `בראשית א:א`, `Ματθαῖος 5:3`, and the other forms `lib/references.ts` accepts) are detected and turned into links. Hover or tap shows a preview of that passage, with a button that jumps to it in the reader.

**Acceptance.**

- An editor can add, edit, and delete a lemma note, a box note, and a callout on a verse. A callout requires a title.
- A commentary can have several footnotes. The body may mark them with `{{fn:N}}`, where `N` is the footnote's `sort_order`.
- A viewer sees the notes and the footnotes and cannot write them.
- Notes belong to the project. They are not visible to someone outside the project.
- A note that says `gen 1:1` or `Gen 1:1-3` shows those words as a link. The link is the text the author typed. The parser is `lib/references.ts` from R2, not a second copy. `bereishis 1:1`, `בראשית א:א`, and `Ματθαῖος 5:3` link the same way, through `book_aliases`.
- Hover or tap on that link opens a preview of the original text and the English for that verse or range. A button on the preview jumps to the passage in the reader. A string the parser does not recognize stays plain text.

**Schema and architecture.** Uses `commentaries` and `commentary_footnotes`. Printed footnote numbers are assigned at export time and are not stored. Depends on R2 for the verse the notes attach to, and on `lib/references.ts` for detection and for the jump. References are found in the commentary body when it is shown. No references table is required. The preview reads `verses`, `verse_translations`, and, when the project has an edited English, `project_verse_translations`.

## R4 — Reorder, live

**Scope.** Drag commentaries into a new order inside one verse. A second open session sees the new order without a reload.

**Acceptance.**

- An editor can drag notes on one verse and the saved order matches the drop.
- Two editors on the same verse see the updated order and text through the Realtime publication.
- A viewer cannot reorder.
- A reorder is one transaction. Temporary duplicate `sort_order` values during that transaction are allowed. There is no unique constraint on commentary order.

**Schema and architecture.** Uses `commentaries.sort_order` and the `supabase_realtime` publication, which already includes `commentaries`. Depends on R3. No schema change is required.

## R5 — Edit the project's translation

**Scope.** The project's English starts as a copy of JPS 1917 or the World English Bible and can then be edited verse by verse. Later imports do not overwrite those edits.

**Acceptance.**

- Adding a book to a project seeds `project_verse_translations` from the work's base translation.
- An editor can change one verse's English and the change remains after another seed of that book.
- A viewer sees the project's English and cannot edit it.
- The base rows in `verse_translations` stay the untouched JPS 1917 or World English Bible.

**Schema and architecture.** Uses `project_verse_translations` and `seed_project_book`, which inserts with `on conflict do nothing`. Depends on R2 so there is a chapter to edit. The column already exists; this release is the editor.

## R6 — KDP hardcover export

**Scope.** Export a print-ready PDF at the KDP hardcover trim of 7 × 10 inches. The user chooses which books and chapters to include, and which of these layers to include, in any combination:

- translation only
- commentary only (with its footnotes)
- commentary and translation
- original text, translation, and commentary (with footnotes)

If the composed book is under 75 pages or over 550 pages, the export warns that it falls outside KDP hardcover limits. The inside gutter follows the page-count steps already in `lib/print.ts`.

**Acceptance.**

- The four combinations above each produce a 7 × 10 inch PDF with no bleed.
- Deselecting a book or a chapter omits it. Selecting a chapter includes its verses and, when commentary is on, the notes and footnotes for those verses.
- A result under 75 pages warns that KDP hardcover needs at least 75. A result over 550 pages warns that the book has to be split. The warning names the page count.
- Hebrew inside an English sentence and polytonic Greek are shaped, and the fonts are embedded.
- Footnote numbers are assigned for the page. They are not read from a stored glyph.

**Schema and architecture.** Reads `verses.original_text`, `project_verse_translations`, `commentaries`, and `commentary_footnotes`, limited by `project_books` and the chosen chapters. The trim, the 75–550 page warning, and the gutter table are `kdp-hardcover-7x10` in `lib/print.ts`. The page composer (measure-and-repeat in Chromium, then Playwright) is this release. Depends on R3 and R5 for the layers a full export includes. No new table is required for the first export.

## Later

These come after R6. R2b, the word-study popover, is part of the reader sequence above. Each item names what it needs.

### L1 — PDF beyond the KDP limit

**Scope.** A PDF for a book that cannot be a KDP hardcover: under 75 pages, or over 550. Same choices as R6 for layers and for books and chapters. This is the long-book path, not a second trim pretending to be hardcover.

**Acceptance.**

- An export that R6 would warn about still downloads a PDF.
- The file does not claim to be a KDP hardcover when the page count is outside 75–550.
- Layer and chapter selection match R6.

**Schema and architecture.** Same rows as R6 and the same composer. The hardcover warning stays on the KDP path. No schema change is required unless export jobs are stored later.

### L2 — Further corpora

**Scope.** Corpora that are not a book, a chapter, and a verse. The first example is the Talmud: work, then edition or version, then order (seder), tractate, chapter, and further divisions under the chapter.

**Acceptance.**

- A work can hold an outline of any depth. A Talmud-shaped chain of six levels (edition, order, tractate, chapter, mishnah, line) can be stored with no `books`, `chapters`, or `verses` row.
- A section cannot take a parent from another work, and a parent cycle is rejected.
- The Tanakh and New Testament reader still uses books, chapters, and verses.
- Anonymous clients can read the outline, as they can read scripture. They cannot write it.

**Schema and architecture.** The biblical spine cannot do this. `works` → `books` → `chapters` → `verses` is fixed at three levels. `sections` (`supabase/migrations/20261212180000_sections.sql`) is the open tree: `parent_id` on the same work, no depth cap, open `kind`. That migration is already applied in the schema so L2 does not have to invent the outline. Still ahead for L2: import a real edition, and let commentary attach to a section leaf. Commentary today references `verses` only.

### L3 — Pro, priced per project

**Scope.** A paid Pro tier billed per project. Free projects keep R1–R6. Pro is a subscription on one project, not on the whole account.

**Acceptance.**

- An owner can subscribe one project and cancel it without changing their other projects.
- A lapsed subscription returns that project to the free tier and does not delete its text or notes.
- Viewers and editors of a Pro project are not billed on their own.

**Schema and architecture.** Needs a subscription row keyed by `project_id`, plus the billing provider. Nothing in the current migrations stores a plan or a price. Depends on `projects` and on an owner who can purchase. Build this only after the export in R6 is real enough to charge for.

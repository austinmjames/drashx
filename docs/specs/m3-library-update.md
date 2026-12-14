# Milestone 3 — library update

Catalog expansion adding books and collections driven by early usage. The book browser and personal library already shipped as #008.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #030 — Import verse-shaped corpora still unloaded

`[3][p2] [Planned] #030 (x1): Import verse-shaped corpora still unloaded`

**Acceptance.**

- Categories whose text isn't loaded yet show as "coming soon" instead of being hidden.

**Schema and architecture.**

**Schema and architecture.** Add `categories` (id, parent_id, slug, name, sort) as a tree, with `category_religions` (category_id, religion) for the tags that seed each religion's default library, with `works` and `books` linked to a category. The Tanakh splits into Torah, Nevi'im and Ketuvim, and the New Testament into Gospels, Acts, Epistles and Revelation. Add `user_library_items` (user_id, category_id or book_id, action include or exclude), with RLS so users see only their own rows. Each new corpus needs a text with a license we can publish: Apocrypha from KJV/WEB, the Didache, Pirkei Avot (Sefaria CC sources), the Talmud (Sefaria, William Davidson edition, CC BY-NC; check the terms), a public-domain Quran translation, and the 1830 Book of Mormon plus D&C (public domain). Corpora that don't fit book/chapter/verse (Talmud) wait on L2's `sections` tree. The browser itself and the library ship first with the Tanakh and NT, plus whatever verse-shaped corpora are loaded.

## #031 — Talmud-style sections of any depth

`[3][p3] [Planned] #031 (x1): Talmud-style sections of any depth`

## Later

These come after R6. R2b, the word-study popover, is part of the reader sequence above. Each item names what it needs.

### L2 — Further corpora

**Scope.** Corpora that are not a book, a chapter, and a verse. The first example is the Talmud: work, then edition or version, then order (seder), tractate, chapter, and further divisions under the chapter.

**Acceptance.**

- A work can hold an outline of any depth. A Talmud-shaped chain of six levels (edition, order, tractate, chapter, mishnah, line) can be stored with no `books`, `chapters`, or `verses` row.
- A section cannot take a parent from another work, and a parent cycle is rejected.
- The Tanakh and New Testament reader still uses books, chapters, and verses.
- Anonymous clients can read the outline, as they can read scripture. They cannot write it.

**Schema and architecture.** The biblical spine cannot do this. `works` → `books` → `chapters` → `verses` is fixed at three levels. `sections` (`supabase/migrations/20261212180000_sections.sql`) is the open tree: `parent_id` on the same work, no depth cap, open `kind`. That migration is already applied in the schema so L2 does not have to invent the outline. Still ahead for L2: import a real edition, and let commentary attach to a section leaf. Commentary today references `verses` only.

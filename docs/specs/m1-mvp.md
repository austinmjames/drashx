# Milestone 1 — mvp

Core reader, word cards, commentary, project collaboration, and the header notification center.

Releases ship in this order. Each one is usable on its own. Later items depend on the schema and the pages named under them. The database and the print rules are described in [ARCHITECTURE.md](../ARCHITECTURE.md).

Roles on a project are owner, editor, and viewer. An invite can grant Edit (`editor`) or View (`viewer`). It cannot grant owner.

## #001 — Phone layout for every added capability

`[1][p1] [Planned] #001 (x1): Phone layout for every added capability`

## Every release — phone layout

Every release includes a simplified layout for a phone. On a phone the release has to cover whatever of these it adds: reading, search, a word-study tap, viewing and adding and editing commentary with basic formatting (bullets, bold, italic, underline), comments with replies and resolve, notifications, accepting an invite, and a quick edit of one verse's translation.

These stay on a desktop layout: KDP export setup, drag reorder (a phone may offer move up and move down instead), bulk translation editing, book and chapter and parashah introductions, and project or member administration. On a phone, signed-in users can create a basic project with a name and book selection. Existing project settings and member administration remain view-only.

**Acceptance.**

- At a phone width, each phone-list capability that the release adds is reachable and usable.
- A desktop-only capability does not have to be fully usable on a phone. Project and member administration can be viewed there and is not edited there.

## #002 — Skeleton loaders instead of blank screens

`[1][p1] [In Progress] #002 (x1): Skeleton loaders instead of blank screens`

**Shipped foundation.** Project list, detail, creation, invitation, and Browse use layout-matched Material 3 placeholders. The remaining asynchronous surfaces below are still in scope.

## Every release — skeleton loaders

Added Dec 12, 2026 (Austin). Every page or panel that waits on data shows a skeleton loader (gray shapes in the layout of the content that's coming) instead of a spinner or a blank screen. That includes the reader (verse-shaped lines, Hebrew right-aligned), chapters loading in the infinite scroll, word study popovers, commentary and comment threads, project lists, the book browser, notifications and the export preview.

**Acceptance.**

- Skeletons match the final layout closely enough that nothing jumps when content arrives (CLS stays under 0.1).
- They use Next.js `loading.tsx` and Suspense boundaries for routes, and a shared `<Skeleton>` component for client fetches. A gentle shimmer animation is turned off under `prefers-reduced-motion`.
- They work in light and dark themes and at phone width.
- Content that's already cached shows immediately, with no flash of skeleton. Skeletons appear only after about 150 ms.
- The first release that adds this retrofits the existing R1 and R2 pages.

## #003 — Welcome, accounts, projects, and invites

`[1][p1] [Done:2026-12-12] #003 (x1): Welcome, accounts, projects, and invites`

## R1 — Welcome, account, project, invite

This release.

**Scope.** A welcome page at `/` for someone who is not signed in. Email and password registration and login. A signed-in person can create a project and invite collaborators with View or Edit access. The owner copies an invite link. Signing in with the invited address also accepts open invites for that address.

**Acceptance.**

- A logged-out visit to `/` explains DrashX: reading the Hebrew Tanakh and the Greek New Testament with an English translation, writing verse-by-verse commentary with footnotes, inviting collaborators with View or Edit access, and exporting a print-ready KDP hardcover. Register and Log in are on the page. Any Hebrew sample is right to left.
- A logged-in visit to `/` includes a link to that person's projects.
- Register and log in work with email and password. Confirmation links land on `/auth/confirm`.
- A signed-in user can create a project on phone, tablet, or desktop and open it from the project list.
- The project owner can invite an email as View or Edit. Accepting the invite adds that role. An invite cannot create another owner. The last owner cannot be removed.

**Schema and architecture.** Uses `projects`, `project_members`, `project_invites`, `accept_project_invite`, and `accept_my_invites` from `supabase/migrations/20261212120000_core_schema.sql`. Auth is Supabase email and password, refreshed in `proxy.ts`. No new table is required for this behavior. The app builds and shows a not-configured notice when the Supabase environment variables are empty.

## #004 — Continuous Tanakh and New Testament reader

`[1][p1] [Done:2026-12-12] #004 (x1): Continuous Tanakh and New Testament reader`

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
- `npm run import:texts -- --books all` writes every Tanakh book and every New Testament book. `npm run import:texts -- --load` upserts that committed text into Supabase in batches. It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, and it does not re-download. The committed sample is no longer limited to Genesis and Matthew.
- A traditional verse the critical edition omits (Matthew 17:21, 18:11, 23:14) still shows the English and an empty Greek text.
- On a phone-width screen the original text stacks above the translation, Hebrew stays right to left, and the book picker and search box fit the width without horizontal scrolling. Scripture can be read without an account.

**Schema and architecture.** Uses `works`, `books`, `chapters`, `verses`, `translations`, `work_base_translations`, and `verse_translations`. The book catalog for all 39 Tanakh books and 27 New Testament books is already seeded. The scroll needs no new table. The reader is `/read/[book]/[chapter]`. Cantillation stays in `original_text`; the reader shows it. The 54 parashah boundaries are stored on `sections` in this release (`kind = parashah`, `range_start`, `range_end`) because the list is fixed and small. R3 hangs introduction commentary on those rows.

`book_aliases` is in this release, one row per name a book goes by, with a foreign key to `books`. Store the alias as written and a normalized key: case folded, punctuation removed, diacritics and Hebrew pointing stripped. The parser matches on that key. `data/book-aliases.ts` is the seed, and it is what `lib/references.ts` loads in tests, so the offline tests and the database stay the same list. Reader search, commentary links, and later corpora all extend this table (or this file's format) instead of keeping a private list. L2 can point aliases at a `sections` row the same way, when a tractate needs names of its own.

Add `lib/references.ts` in this release. It parses a string into a book, an optional chapter, and an optional verse or verse range, in Arabic or Hebrew numerals. The search box is the first caller. R3 calls the same functions. Do not add a second parser later.

## #005 — Hebrew and Greek word study popover

`[1][p1] [Done:2026-12-14] #005 (x1): Hebrew and Greek word study popover`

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

## #008 — Open text browser

`[1][p2] [Done:2026-12-15] #008 (x1): Open text browser`

## R2e — Open text browser

**Scope.** Everyone can browse or search all available verse-shaped texts without signing in, adding books, or choosing a religion. Keep category → subcategory → book → chapter navigation and a separate destination for works organized by section.

**Acceptance.**

- The reader chapter picker and reference search find every available book. The picker links to Browse texts; a separate Library destination is not needed.
- The catalog lists available collections, opens any published book, and keeps canonical browse links. Unloaded collections do not occupy the main list; existing links to them show an honest empty state.
- No personal-library toggle, filter, reset prompt, or religion-dependent access remains in discovery. Existing stored preferences are retained but ignored by the UI.
- Match the catalog hierarchy with icon-led rows, working keyboard navigation, adequate tap targets, and responsive breadcrumbs.

**Schema and architecture.** Retain the catalog category tree and all existing rows. No schema or backfill is required to make browsing public; legacy preference storage is neither read nor written by the public browser.

## #082 — One scripture reader with selectable verses and project context

`[1][p1] [Done:2026-12-15] #082 (x1): One scripture reader with selectable verses and project context`

**Acceptance.** The shared scripture reader opens an authorized project without losing the passage. The same reader displays base text when there is no project; selecting a verse opens commentary with a Create project button that returns to the selected passage after creation. The verse stream has no borders or separators; selection only adds a gray background. The site header groups the DX mark, verse search, and a Project dropdown; desktop also offers Profile with Settings and Log out. With a writable project, the homepage offers Start writing and restores the last authorized project and passage in that browser. Viewers get Open project; people without a project get Start a project. Create an empty project on desktop or phone, then read or edit any available book according to membership. Existing project data and old book selections are preserved; export uses an explicit book selection instead (#024). Private project content cannot appear in the public reader.

## #013 — Commentary, footnotes, and introductions

`[1][p1] [In Progress] #013 (x1): Commentary, footnotes, and introductions`

## #014 — Sidenotes with icons and placement

`[1][p2] [Planned] #014 (x1): Sidenotes with icons and placement`

## R3 — Commentary and footnotes

**Status.** Verse commentary, rich text, and brace-style footnotes are live; introductions, rich reference previews, and remaining acceptance checks are open.

**Scope.** On each verse, members with edit access write more than one commentary. Each commentary has its own footnotes. Viewers can read them and cannot change them.

Commentary is rich text: bullets, bold, italic, and underline. Expand an editor to fill its current commentary pane; formatting and Add footnote remain pinned at the top without discarding the draft. The stored body is structured JSON (a TipTap or ProseMirror document), not an HTML string, so the print export can map each mark onto the hardcover page.

**#245 — Inserting from a scrolled list.** Any add-commentary control opens the full editor at the visible top of the current pane, even after scrolling through several long notes. The editor scrolls independently. Cancel returns to the original control and list position without changing the verse or adding a note.

A book, a chapter, and a parashah can have introduction commentary. It is shown at the start of that book, chapter, or weekly portion in the reader and in the export. The parashah boundaries added in R2 are the place those introductions attach.

References written in the commentary in the same shorthand as the search box (`gen 1:1`, `Gen 1:1-3`, `bereishis 1:1`, `בראשית א:א`, `Ματθαῖος 5:3`, and the other forms `lib/references.ts` accepts) are detected and turned into links. Hover or tap shows a preview of that passage, with a button that jumps to it in the reader.

**Acceptance.**

- An editor can add, edit, and delete a lemma note, a box note, and a callout on a verse. A callout requires a title.
- An editor can add, edit, move and delete a sidenote, choose its icon from the curated set, and give it an optional title. A sidenote shows as a shaded callout block with its icon and title in the reader, after its anchor verse's commentaries or at the start of its chapter.
- A sidenote can have footnotes and R5c page references, like other commentary. A viewer sees sidenotes and cannot change them.
- A commentary can have several footnotes. The body may mark them with `{{fn:N}}`, where `N` is the footnote's `sort_order`.
- A viewer sees the notes and the footnotes and cannot write them.
- Notes belong to the project. They are not visible to someone outside the project.
- A note that says `gen 1:1` or `Gen 1:1-3` shows those words as a link. The link is the text the author typed. The parser is `lib/references.ts` from R2, not a second copy. `bereishis 1:1`, `בראשית א:א`, and `Ματθαῖος 5:3` link the same way, through `book_aliases`.
- Hover or tap on that link opens a preview of the original text and the English for that verse or range. A button on the preview jumps to the passage in the reader. A string the parser does not recognize stays plain text.
- An editor can apply bold, italic, underline, and a bullet list. The saved body is a TipTap or ProseMirror JSON document. The export reads those marks. It does not store an HTML blob.
- A book introduction, a chapter introduction, and a parashah introduction appear at the start of that section in the reader and in the export. On a phone, introductions are not edited; they can be read with the section.
- The 54 parashah boundaries from R2 are the ranges those introductions use.

**Sidenotes (Austin, Dec 13, 2026, 7:43 PM).** A new commentary type, the sidenote, for a side comment that is not about one verse, such as "Ancient Near Eastern Marriage Practices" with a short explanation.

- **Block.** A sidenote is a separately designed block: a light gray background (a monochrome surface token from the style guide, such as `--bg-surface-elevated`), the chosen icon at the left of a bold title, and the body below. Austin's sample PDF shows the same idea: shaded boxes with a dotted border, an icon and a bold title, such as "Matthew Chapter 1", "Sins to Merits with Repentance" and "Messiah from Nathan".
- **Icon.** The writer picks one icon from a curated set of Lucide icons: lightbulb, book, book-open, globe, scroll, map, landmark, users, info, quote, star, crown, search, scale, heart and sparkles. The default is info.
- **Title.** Optional.
- **Placement.** A sidenote is anchored to a verse for placement, and it sits after that verse's commentaries in the verse's commentary order. It can also be anchored at the start of a chapter, before the chapter's first verse, where it follows the chapter introduction. An editor can move a sidenote to another anchor verse or position with the same reorder controls as other commentaries (R4).
- **Writing.** It uses the same rich text editor as commentary, with footnotes, and it can hold R5c references to appendix articles and book pages.
- **Reader.** It shows as a callout block in the commentary for its anchor verse, or at the start of the chapter.
- **Permissions.** Editors add, edit, move and delete sidenotes. Viewers read them.
- On a phone, sidenotes can be read, added and edited like other commentary.

**Schema and architecture.** Uses `commentaries` and `commentary_footnotes`. Sidenotes stay in `commentaries` rather than a separate table: add `sidenote` to the `commentaries.kind` check (today `lemma`, `note`, `callout`), add an `icon` column holding a Lucide icon name from the curated set, and reuse `title`, which stays optional for sidenotes. `verse_id` is the anchor verse, and a new `anchor_position` (`after_verse`, default, or `chapter_start`) places it. The commentary body becomes structured JSON with the marks above, shaped so the print composer can walk it. Printed footnote numbers are assigned at export time and are not stored. Book and chapter introductions already have tables. Parashah introductions use the `sections` rows with `kind = parashah` from R2. Depends on R2 for the verse the notes attach to, and on `lib/references.ts` for detection and for the jump. References are found in the commentary text when it is shown. No references table is required. The preview reads `verses`, `verse_translations`, and, when the project has an edited English, `project_verse_translations`.

## #016 — Comment threads with resolve and reopen

`[1][p2] [In Progress] #016 (x1): Comment threads with resolve and reopen`

## #017 — Header notification center with unread badge

`[1][p2] [Planned] #017 (x2): Header notification center with unread badge`

Merged (x2) with: Add a Notification Center button to the global header displaying an unread badge count of unresolved comment pings and replies.

## Review — Comments on commentary

Private replies use compact avatar-led threads and action icons. Post reply and Save reply are labeled actions; success shows briefly at the bottom. The commentary overflow menu owns editing, reordering, and deletion; 2nd Opinion will join it only once that separate feature is available. The notification center is separate (#017). Collaborators talk about a commentary without changing the printed note.

**Scope.** Viewers and editors comment on a commentary in threads: a comment, replies, and resolve or reopen. Comments are never exported. When someone comments on your commentary, or replies to your comment, an in-app notification appears: a bell, an unread count, and a realtime update. Email notifications come later.

**Acceptance.**

- A viewer or editor can reply on a commentary. Only the reply author edits; the reply author or project owner can delete; only the commentary author resolves or reopens a reply.
- A resolved thread stays visible and is marked resolved. It is not deleted.
- Exports do not include private replies. Word and EPUB downloads were added later (GitHub #193, #200).
- The header bell shows the unread count. Opening a notification marks it read and takes you to the thread. A new comment or reply updates the count without a reload.
- On a phone, the thread, the reply box, resolve, and the bell are usable.
- Email is not sent in this release.

**Schema and architecture.** New tables for threads, replies, and notifications, with row-level security matching project membership. Viewers can write comments and cannot edit the commentary itself. The Realtime publication includes notifications. Depends on R3, because a thread hangs on a commentary row. No change to the print composer. Email is a later release.

## #018 — Reorder commentaries live across sessions

`[1][p2] [Planned] #018 (x1): Reorder commentaries live across sessions`

## R4 — Reorder, live

**Scope.** Drag commentaries into a new order inside one verse. Phone and desktop dragging, keyboard movement and the overflow move actions are supported. Live updates in another session are a remaining requirement.

**Acceptance.**

- An editor can drag notes on one verse and the saved order matches the drop. A grip supports pointer and touch; keyboard arrows and menu actions provide alternatives.
- Two editors on the same verse see the updated order and text through the Realtime publication.
- A viewer cannot reorder.
- A reorder is one transaction. Temporary duplicate `sort_order` values during that transaction are allowed. There is no unique constraint on commentary order.
- On a phone, move up and move down change the order. Dragging is the desktop control.

**Schema and architecture.** Uses `commentaries.sort_order` and the `supabase_realtime` publication, which already includes `commentaries`. Depends on R3. No schema change is required.

## #019 — Edit project English without reseed loss

`[1][p2] [Done:2026-12-15] #019 (x1): Edit project English without reseed loss`

## #020 — Footnotes on project verse translations

`[1][p2] [In Progress] #020 (x1): Footnotes on project verse translations`

Translation footnotes use the compact commentary add/edit dialog and collapsible list. Confirm removal, renumber in text order, and save the text and notes together. Preserve older unlinked notes unless explicitly removed.

## R5 — Edit the project's translation

**Scope.** The project reads JPS 1917 or the World English Bible until an editor changes a verse inline. Later imports do not overwrite those edits.

**Acceptance.**

- No book selection or eager seed is required before reading or editing. An override is written for each changed verse.
- An editor can change one verse's English and the change remains after another seed of that book.
- A viewer sees the project's English and cannot edit it.
- The base rows in `verse_translations` stay the untouched JPS 1917 or World English Bible.
- On a phone, an editor can change one verse. Editing many verses at once is the desktop control.

**Translation footnotes (Austin, Dec 13, 2026).** An editor can add footnotes to a verse's translation, the same way a commentary has footnotes (R3). R6 exports the translation with these footnotes.

- An editor can add, edit, reorder and delete footnotes on one verse's translation, and insert a footnote marker in the verse text. The control is the same footnote editor as commentary footnotes.
- The translation text marks footnotes with `{{fn:N}}`, where `N` is the footnote's `sort_order`, as in commentary. The displayed number is assigned when the footnote is shown, on screen per verse and in print per page.
- A viewer sees translation footnotes and cannot add or change them.
- Translation footnotes show in the reader under the project's English for that verse, and in the R6 export on the page that holds the verse's translation.
- Deleting a marker from the text does not silently delete the footnote. The editor offers to remove the orphaned footnote.
- Editing or re-seeding a verse's English does not drop its footnotes. Seeding a book from the base translation creates no footnotes.
- On a phone, an editor can add and edit a footnote on one verse.

**Schema and architecture.** Uses `project_verse_translations` and `seed_project_book`, which inserts with `on conflict do nothing`. Depends on R2 so there is a chapter to edit. The column already exists; this release is the editor.

Translation footnotes get a new table, `translation_footnotes`, shaped like `commentary_footnotes`: `id`, `project_id`, `verse_id`, `sort_order` (at least 1, unique per project and verse), `body` (not blank), `updated_by` and `updated_at`, with a foreign key `(project_id, verse_id)` to `project_verse_translations` `on delete cascade`. A separate table, rather than a JSON column on `project_verse_translations`, keeps the same row model, Realtime publication and RLS rules as `commentary_footnotes`: project members read, editors write. `project_verse_translations.body` stays text and may contain `{{fn:N}}`. If R5 has already shipped without footnotes, this ships as a small follow-up (R5a) before R6.

## #021 — Front and back matter pages

`[1][p2] [Planned] #021 (x1): Front and back matter pages`

## Introductions and continuous project reading

An introduction is a project-private article pinned before its chapter’s verses. Owners and editors can add, edit, and delete multiple articles; titles are optional. The full-page editor supports headings, bold, italic, underline, bullets, and numbered or lettered lists. Project members can make a private note about the whole article or a selected quote and reply to that note. Replies and notes never print. One Introductions button at every chapter heading opens the same side panel as commentary. Tabs separate Project, Book, Chapter, and Parshah in Torah, including portions already underway. Owners and editors can preview, add, edit, delete, and reorder within each scope. Project reading can load earlier and later chapters without leaving the page. The stacked hardcover export uses the saved article order; private review notes never print.

## R5b — Front and back matter pages

Added Dec 13, 2026 (Austin, 6:42 PM). After R5 and before R6, which prints these pages. This is where the custom pages are written. R6 decides how they are printed.

**Scope.** A project has an ordered list of front matter pages, printed before the commentary, and back matter pages, printed after it. Examples are an author page, a translator's prologue, a commentary prologue, an explanation of the method, a dedication, acknowledgments, and appendix articles. Each page has a title, a type and its own rich text.

**Relationship to existing items.**

- **Appendix articles.** The schema already has `articles` and `article_footnotes` (ARCHITECTURE.md: "Articles are the appendix"), but no release writes or prints them yet. The appendix becomes one kind of back matter. `project_pages` rows with `kind = appendix` are the appendix articles, so there is one editor and one list for everything at the end of the book. Any existing article rows are copied into `project_pages` as back matter in their `sort_order`, with their footnotes. After that, `articles` is no longer written to and can be dropped in a later migration.
- **Introductions.** Book, chapter and parashah introductions (R3) stay where they are, attached to their book, chapter or parashah and printed at the start of that section. A front matter page of type "commentary introduction" or "translator's introduction" is a whole-book essay and is separate from them. Both use the same editor.
- **Editor.** Pages use the same TipTap editor and JSON document format as commentary (R3), extended with the marks and nodes listed below, so the print composer walks one document format.

**Page types.** Title page, copyright, dedication, author / about the author, preface / prologue, translator's introduction, commentary introduction, how to use this book, abbreviations, acknowledgments, appendix / article, glossary, bibliography, index (placeholder) and custom. A type suggests a section (title page, copyright and dedication default to front; acknowledgments, appendix, glossary, bibliography and index default to back) and a default heading, but an editor can move any page to the other section.

**Acceptance.**

- An editor can add a page to the front or back matter, choosing its type, and can rename, change the type of, move between front and back, reorder, and delete pages. Deleting asks for confirmation. On a desktop pages are dragged to reorder; on a phone, move up and move down.
- Each page can be switched on or off for the export (`include_in_export`), and a page that is off stays saved and editable.
- The editor supports headings (two levels under the page title), bold, italic, underline, bulleted and numbered lists, block quotes, footnotes, images, and Hebrew and Greek text. A run of Hebrew or Greek can be marked with its language, and a paragraph can be set right to left. Hebrew is right to left and Greek left to right, on screen and in print.
- Footnotes on a page use the same footnote editor and `{{fn:N}}` markers as commentary and translation footnotes.
- Images are uploaded by an editor (JPEG or PNG), stored per project, and need alt text. The export warns about an image whose resolution is below 300 dpi at its printed size.
- A viewer can read every page and cannot add, edit, reorder or delete one. Someone outside the project cannot read them.
- The pages can be read from a "Book pages" list on the project, in their export order, split into Front matter and Back matter.
- Writing and ordering pages is a desktop screen. On a phone, pages can be read, and small text edits and move up and move down are allowed.
- **Paid tiers.** When L3 starts enforcing plans, front and back matter pages follow the rule for intros (L0): authoring them is Pro. A Free project keeps the generated title and copyright pages in its export, and can read pages it already has, but cannot add or edit custom pages. A lapsed subscription never deletes pages. Until L3 ships, every project can author them, as with R1–R6 in general.
- Phone layout and skeleton loaders as usual.

**Schema and architecture.** Add `project_pages`: `id`, `project_id` (references `projects` on delete cascade), `section` (`front` or `back`), `position` (order within the section), `kind` (one of the page types above), `title`, `content` (TipTap JSON), `include_in_export` (boolean, default true), `start_on_recto` (boolean, default true), `source_article_id` (nullable, set when a row was copied from `articles`), `updated_by` and `updated_at`. There is no unique constraint on `position`, as with commentary order. Add `project_page_footnotes` (`page_id`, `sort_order`, `body`), shaped like `commentary_footnotes`, so footnotes stay rows and printed letters or numbers are assigned at export. Images go in a private Supabase Storage bucket `project-pages`, under the project id, with policies that let members read and editors write; the JSON stores the storage path, not a public URL. RLS: members read, editors (and owners) write, using `private.can_read` and `private.can_edit`. Both tables join the Realtime publication. Depends on R3 for the editor and footnote model. `scripts/test-schema.sh` gains the viewer and editor checks for `project_pages`.

## #022 — References to appendix and book pages

`[1][p2] [Planned] #022 (x1): References to appendix and book pages`

## #023 — Broken reference marks and resolver

`[1][p2] [Planned] #023 (x1): Broken reference marks and resolver`

## R5c — References to appendix articles and book pages

Added Dec 13, 2026 (Austin, 6:48 PM). After R5b, which creates the pages that are referenced, and before R6, which flags and prints the references. The commentary editor is built in R3, the translation footnotes in R5, and the page editor in R5b, so this release adds the reference to those editors rather than being part of R3.

**Scope.** Writers can reference an appendix article, or any other front or back matter page, from a commentary, a commentary footnote, a translation footnote, or another front or back matter page. On the web the reference is a link that opens the page.

**Editor.**

- An inline page-reference node in the same TipTap editor used for commentary. It is inserted by typing `@`, by the slash command `/article`, or with a toolbar button ("Link to page").
- Inserting opens a search of the project's front and back matter pages by title, with appendix articles listed first. The arrow keys and Enter pick a page.
- The node stores the page's id and shows the page's current title, so renaming the page updates every reference. The writer can give a reference its own display text instead.
- The node renders as a link. Clicking or tapping it opens the referenced page in the "Book pages" view (R5b). Viewers can follow the link.
- A broken reference (see below) is shown in its error state to owners and editors, and as plain text to viewers and on public or shared pages.
- On a phone, the reference can be inserted from the toolbar button and followed by tapping.

**Deletion.** Deleting a page that is referenced warns the editor first and lists where it is used, grouped by verse and source (for example "Genesis 1:1, commentary footnote 2"), with links to each place. The editor can cancel, or delete anyway. If the editor confirms, the references to that page become broken and are flagged with the error state below. They are not silently converted to plain text.

**Broken references (Austin, Dec 13, 2026, 6:53 PM).** A reference is broken when its target page was deleted or no longer exists, or when it points at a page in another project. A target that is only excluded from an export is not broken.

- **Error marks.** In the reader and in the editor, owners and Edit collaborators see an error indicator next to the verse (in the verse gutter, beside the verse number) when any commentary, commentary footnote or translation footnote on that verse holds a broken reference. The same indicator appears next to the specific commentary, footnote or page that holds it, and the broken reference itself is highlighted in the text, so it can be found and fixed.
- **Styling.** The indicator is the Lucide `x-circle` icon, 16 px, with `--status-error` on the icon only, as the style guide allows; text, backgrounds and the highlight stay monochrome. The highlighted reference uses a monochrome treatment that is not color alone: a wavy underline and the same icon after the text. Each mark has an accessible name, such as "Broken reference: target page was deleted", and the verse indicator is a button that jumps to the first broken reference on that verse.
- **Viewers and public pages.** View collaborators, and public or shared pages (R3b), see a broken reference as plain text, using its display text or the title it had, with no error styling.
- **Hover or focus** on a broken reference explains why it is broken and, for editors, offers "Fix reference", which opens the resolver at that reference.
- **Project entry point.** The project menu or header shows **Broken references (N)** to owners and editors when N is above zero. It opens the same resolver that the export uses (R6), outside export, and lists every broken reference in the project.
- **Live updates.** Fixing a broken reference removes its marks, the verse mark once no broken reference is left on that verse, and lowers the count, in every open session through Realtime.

**Acceptance.**

- An editor can insert a reference to an appendix article or another book page from a commentary, a commentary footnote, a translation footnote and a page, using `@`, `/article` or the toolbar button, and the search finds pages by title.
- A saved reference shows as a link with the page's current title and opens that page. Renaming the page changes the link text unless the reference has its own display text.
- A viewer can follow a reference and cannot insert or remove one.
- Saving a source rewrites its rows in `page_references`, so the table matches the references in the saved content. Removing a reference from the text removes its row.
- Deleting a referenced page shows a warning that lists each place it is used. After deletion, those references are broken and flagged.
- An owner or editor sees the error indicator beside the verse number, beside the commentary, footnote or page that holds a broken reference, and the broken reference highlighted with its icon. A verse with several broken references shows one indicator.
- A viewer, and a public or shared page, sees a broken reference as plain text with no error styling.
- The error state is conveyed by an icon, an underline and an accessible label, not by color alone, in light and dark themes.
- "Broken references (N)" appears for owners and editors when the project has broken references, shows the right count, and opens the resolver.
- Resolving a broken reference removes its marks and updates the count without a reload.
- References never point at a page in another project.

**Schema and architecture.** The reference node in the TipTap JSON has type `pageReference` with `pageId` and optional `label`. Add `page_references`: `id`, `project_id`, `page_id` (the referenced `project_pages` row), `source_type` (`commentary`, `commentary_footnote`, `translation_footnote` or `project_page`), `source_id`, and `verse_id` (nullable; set for commentary, commentary footnotes and translation footnotes, and empty for pages). Saving a commentary, footnote or page extracts its `pageReference` nodes and replaces that source's rows in one transaction. The row also keeps `target_page_id`, the id the reference points at, with no foreign key, so the dangling id survives when the target is deleted. `page_id` is the live foreign key to `project_pages` with `on delete set null`. A reference is broken when `page_id` is null, or when `page_id` points at a page in another project. The resolver reads the broken rows. A `last_known_title` column, updated while the target exists, gives the plain-text fallback for viewers and public pages. A trigger on `project_pages` deletion sets `page_id` to null on the rows that pointed at it. Saving a reference to a page in another project is rejected. A cross-project reference can still appear through copied or imported content, and it counts as broken. RLS: members read, editors write, like the source tables. Depends on R3 (commentary and footnotes), R5 (translation footnotes) and R5b (`project_pages`). The resolver component is built in this release so the project entry point works, and R6 reuses it inside the export dialog.

## #024 — KDP hardcover export with trim choices

`[1][p1] [In Progress] #024 (x1): KDP hardcover export with trim choices`

## R6 — KDP hardcover export (choice of size and margins)

**Status.** The stacked PDF stage uses explicit catalog selection and keeps earlier saved picks. Facing layouts and the remaining bookmaking acceptance stay open.

**Scope.** Export a print-ready PDF at the KDP hardcover trim of 7 × 10 inches. The user chooses what to export (the original language, the translation with its footnotes, the commentary with its footnotes), the range, which verses, and the layout, as described under Export options. Any non-empty combination of the three content choices is allowed, which covers the earlier set of translation only, commentary only (with its footnotes), commentary and translation, and original text, translation and commentary (with footnotes).

**Export options (Austin, Dec 13, 2026).** The user also picks:

- **Book size:** any KDP hardcover trim: 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10 (default, closest to the Stone Chumash) and 8.25 × 11 inches.
- **Margins:** **Standard** (default; the style guide's roomier book margins: 0.75 in outside, 0.75–0.85 in top and bottom, inside gutter 0.85 / 0.95 / 1.05 / 1.15 in by page-count band) or **Minimal** (KDP minimums, fewer pages and a lower print cost: 0.5 in outside, top and bottom, gutter 0.375 / 0.5 / 0.625 / 0.75 in by page-count band).

The user also chooses what goes into the book and how it is laid out:

1. **Original language:** on or off. Hebrew for the Tanakh, Greek for the New Testament.
2. **Translation, with its footnotes:** on or off. The project's edited English (R5), with its translation footnotes (R5).
3. **Commentary, with its footnotes:** on or off. Every commentary on the verse in its saved order (R3, R4), with each note's footnotes.
4. **Range:** explicitly selected books, one book, or a chapter range within a book (for example Genesis 1–11). The picker lists all available books. Carry forward legacy saved picks but never silently expand an empty selection to the whole catalog.
5. **Verses:** **only verses with commentary**, which prints just the verses that have at least one commentary in the project, or **all verses** (default) in the range.
6. **Layout:**
   - **Stacked** (default): for each verse, the original, then the translation, then the commentary, in that order, leaving out whatever is turned off.
   - **Facing pages, translation and original:** the translation on the left page (verso) and the original language on the right page (recto) of the same spread.
   - **Facing pages, verses and commentary:** the verses, with their original and translation as turned on, on the left page, and all the commentary for that spread's verses on the right page.
   - **Facing study pages (original | translation, commentary below)** (R6b, from Austin's sample PDF). Each spread has the translation across the top of the left page and the original language across the top of the facing right page, aligned to the same verse range. The commentary runs below a rule on both pages of the spread, in the chosen 1 or 2 commentary columns (default 2), with sidenotes in that flow. The running heads follow the sample: the book name in small capitals at the left and the verse range at the right, written "1/1-3". Footnotes go at the bottom of each page in the footnote column setting. It needs the original language, the translation and the commentary on. Verses are always in one column on each page.
   - In every layout, each footnote is printed at the bottom of the page where its marker appears.
7. **When commentary runs past one page** (Austin, Dec 13, 2026, 7:16 PM). Shown when the layout is facing pages, verses and commentary, or facing study pages (R6b), and saved in `projects.export_settings`.
   - **Repeat the verses** (default, the current behaviour). Commentary always faces its verses. A left page that repeats verses gets a "(continued)" running head.
   - **Continue with the next verses.** The left page moves on to the next verses. The right page carries the overflowing commentary first, marked "1:3 cont.", and then starts the next verses' commentary. The two pages may drift out of alignment, so each commentary block is headed with its verse reference, so readers can match it to its verse.
   - Footnotes still go at the bottom of the page that references them in both modes.
   - **In facing study pages.** The commentary for a spread's verses flows from the left page to the right page, then on to the next spread. With **Repeat the verses** (default), if the commentary is not finished at the end of the right page, the next spread repeats the same verses at the top of both pages, and their running heads add "(continued)", so the commentary always sits under its verses. With **Continue with the next verses**, the next spread moves on to the next verses, and the commentary continues under them, opening with "1:3 cont." once for that verse. Pages may drift from their commentary, so each commentary group is headed with its verse reference, as in option 7 above.

8. **Sidenotes:** on or off (Austin, Dec 13, 2026, 7:43 PM). Default on, when commentary is on. Sidenotes (R3) print as shaded blocks with a thin border or a light gray tint that prints cleanly in black and white, the chosen icon, and the bold title when there is one, as in Austin's sample PDF. A sidenote is kept together on one page where it fits. A sidenote taller than a page may split, and the continuation repeats its icon and title with "(continued)". Its footnotes go at the bottom of the page that holds their markers. Sidenotes follow the commentary column setting.
9. **Columns** (Austin, Dec 13, 2026, 7:43 PM), saved in `projects.export_settings`:
   - **Commentary columns:** 1 or 2. Default 2, as in Austin's sample PDF, where the commentary runs in two columns under the verse block.
   - **Footnote columns:** 1 or 2, set separately from the commentary. Default: the same as the commentary columns, as in the sample, where the footnotes sit in two columns under the two commentary columns.
   - **Verse columns:** 1 or 2. With 1, the original and the translation are stacked or placed by the layout. With 2, the original language is in one column and the translation in the other, side by side and aligned verse by verse, with Hebrew set right to left. Two columns need both the original language and the translation on; otherwise the option is disabled with an explanation.
   - **Interaction with layouts.** Stacked allows 1 or 2 verse columns, and the commentary below follows the commentary column setting. The stacked default stays 1 verse column, original above translation. Facing translation and original puts each text on its own page, so it always uses 1 verse column, and the verse column option is hidden. Facing study pages puts the translation and the original each across the full width of its own page, so it always uses 1 verse column, and the verse column option is hidden. Facing verses and commentary allows 1 or 2 verse columns on the left page, and its commentary on the right page follows the commentary column setting. The commentary and footnote column settings apply in every layout.
   - Sidenotes span the commentary width when commentary is in 1 column, and sit inside one column, or span both columns when they are wide, when it is in 2.
   - The page estimate reflects the column choices.

**Print style from Austin's sample PDF (Austin, Dec 13, 2026).** The export follows the print style of Austin's sample PDF ("Understanding the Faith", Matthew commentary, 52 pages, 7 × 10 in):

- **Running head.** The book name in small capitals at the left ("MATTHEW") and the chapter and verse range of the verses on that page at the right, written "1/1-3", per Austin's sample PDF. A rule separates the verse block from the commentary.
- **Page structure.** The sample is a facing-page book: the odd (right) page carries the Greek and the even (left) page the English for the same verses, each across the full width at the top, with the commentary in two columns below on both pages, and footnotes in two columns at the bottom. That matches the facing translation and original layout, except that in the sample the commentary appears on both pages of the spread. The facing study pages layout reproduces this structure. The facing translation and original layout keeps commentary off those pages.
- **Commentary entries.** A lemma note opens with the quoted phrase in bold, an em dash, then the comment. A secondary note opens with a small box bullet (□). Chapter introductions open with a book icon in a shaded box, per Austin's sample PDF.
- **Footnotes.** Numbered from 1 on each page, with the number set as a superscript before the footnote text, in a band under a short rule, per Austin's sample PDF.

**Reference labels on commentary (Austin, Dec 13, 2026, 7:43 PM).** Each group of commentary on a verse is labelled with its reference, in print and in the reader on the web, so both match.

- The first commentary printed for a book in the export shows the full book name and chapter:verse, for example "Genesis 1:1". After that, labels in the same book show chapter:verse only, for example "1:2", "1:3", "1:4", until the next book starts. The first commentary printed for that book shows the full name again, for example "Exodus 1:2" if 1:2 is its first verse with commentary. The full name resets only when the book changes, not on each page or spread.
- The book name uses its full English form, because Austin's sample PDF labels its book "MATTHEW" in full in the running head and never abbreviates it in commentary labels. The sample labels commentary by verse number only ("1.", "2.", "22."), since it covers one book; the full-name-then-short rule above is Austin's for books that follow one another.
- Several commentaries on the same verse share one label. The label appears once, before the first commentary on that verse, and the later commentaries on that verse follow without it. The same applies to a continuation label: "1:3 cont." appears once for the verse.
- A continuation label uses the same short form: "1:3 cont.", or "Genesis 1:3 cont." when it is the first commentary label printed for that book.

**Front and back matter (Austin, Dec 13, 2026).** R6 prints the pages written in R5b. The export dialog has sections for choosing and ordering these pages, described next.

- **Generated pages.** The title page and the copyright page are generated from editable fields: title, subtitle, author or authors, translator, edition, publisher, year, copyright holder, ISBN, and a free-text rights and acknowledgments line. The fields are saved with the project's export settings. If an editor has written a page of type title page or copyright, that page replaces the generated one. The title page carries no page number. The copyright page is its verso.
- **Page numbers.** Front matter is numbered in lowercase roman numerals (i, ii, iii …). The body starts again at arabic 1 on its first page. Back matter continues the arabic numbering after the body.
- **Openings.** Each front or back matter page starts on a recto (right-hand page) by default, with a chapter-style opening: the page title set as a chapter heading. A blank verso is inserted when needed. An editor can turn the recto start off for one page.
- **Table of contents.** An optional generated table of contents in the front matter, after the copyright page, lists the included front matter pages after it, each book and chapter in the body, and the included back matter pages, with their page numbers.
- **Layout.** Front and back matter pages are set in one column. Their footnotes are lettered A, B, C per page, as ARCHITECTURE.md already sets for appendix articles.
- **Order.** Front matter: title page, copyright, then the included front matter pages in their order, with the table of contents after the copyright page when it is on. Then the body. Then the included back matter pages in their order.

**Appendix and book pages in the export dialog (Austin, Dec 13, 2026, 6:45 PM).** The export dialog has an **Appendix** section:

- A master **Include appendix** switch, on by default. When it is off, no appendix article is printed, and each article keeps its own checked or unchecked state for when the appendix is turned back on. The switch is saved with the project's export settings.
- A checklist of every appendix article in the project (`project_pages` rows with `kind = appendix`), in their saved order, each with a checkbox that shows its `include_in_export`.
- Drag to reorder the articles right in the dialog. Move up and move down buttons are also there for keyboard users.
- A link to write or edit an article opens the R5b page editor.

The other front and back matter pages get the same treatment, so the dialog is consistent: a **Front matter** section and a **Back matter** section (the back matter pages that are not appendix articles), each with a master switch, a checklist and drag to reorder.

**One source of truth.** Checking, unchecking or reordering a page in the dialog writes straight back to `project_pages` (`include_in_export` and `position`). The dialog and the R5b "Book pages" list always show the same selection and order, and a change in one appears in the other, including in another open session through Realtime. Only editors and owners can change them; a viewer sees the lists and can export, but the checkboxes and drag handles are disabled. If a Free project cannot edit these pages once L3 enforces plans (R5b), its dialog shows the saved selection and order without letting it change them. The master switches do not change `include_in_export`; they are saved in `projects.export_settings`.

The page estimate updates whenever a page or article is checked, unchecked, or a master switch is turned on or off. The table of contents, when it is on, lists the included front matter pages, then the books and chapters, then the included back matter pages and appendix articles, in their printed order. An appendix that is turned off by its master switch is left out of the table of contents.

**Referenced articles (Austin, Dec 13, 2026, 6:48 PM).** The export uses the references from R5c.

- **Referenced badge.** In the Appendix, Front matter and Back matter sections of the export dialog, each page or article that is referenced from content included in this export gets a **Referenced** badge with a count, for example "Referenced in 3 places". Hovering or tapping the badge lists those places.
- **What counts.** A reference counts when its source is printed in this export: a commentary on a verse in the chosen range that passes the "only verses with commentary" or "all verses" choice, with commentary on; a commentary footnote of such a commentary; a translation footnote of a verse in the range, with the translation on; or another front or back matter page that is itself included. Changing the range, the content choices or the page selection updates the badges.
- **Warning.** If a referenced page or article is unchecked, or its section's master switch is off, the dialog warns, for example "2 referenced articles are not included", and offers a one-click **Include all referenced** button. The button checks those pages and turns their section's master switch on if needed, writing to `project_pages` like any other check. The export can still go ahead without them.
- **No auto-include.** Referenced pages are suggested, not checked automatically, so the export never changes the saved selection without the editor asking. There is no setting to auto-include.
- **Print.** A reference to an included page prints as "see Appendix B, p. 312" for an appendix article, or "see p. iv" with the page's title for another front or back matter page. Appendix articles are lettered A, B, C … in their printed order. Front matter targets use roman numerals. The page number is the page where the target page starts, filled in after the layout has settled, in the second layout pass; if filling in the numbers changes line breaks, the composer repeats until the page numbers stop changing. References are not clickable links in the PDF.
- **Excluded targets.** A reference to a page that is not printed in this export, but still exists, prints as plain text, using the reference's display text or the page's title, with no page number and no "see". It is not broken, and the dialog shows the existing "unchecked referenced article" warning, which does not block the export.
- **Broken targets.** A broken reference (R5c) never reaches the PDF, because the resolver blocks the export until it is fixed. The PDF renderer also refuses to produce a file if it meets a broken reference, as a safeguard.

**Broken reference resolver (Austin, Dec 13, 2026, 6:53 PM).** Export requires every broken reference in the selected export content to be resolved first.

- **Scope.** The check covers the same sources the Referenced badge counts: printed commentaries, commentary footnotes and translation footnotes on verses in the chosen range, and included front and back matter pages. A broken reference in content this export does not print does not block it.
- **Blocking.** If any broken reference is in scope, the export dialog does not render or download the PDF. It opens the resolver instead, with a message such as "Resolve 12 broken references before exporting".
- **Resolver.** It lists the broken references in reading order: front matter pages, then verses in order, then back matter pages. It shows a counter, "3 of 12", and the total number of comments, footnotes and pages affected, for example "12 broken references in 9 comments, footnotes and pages". Each reference is shown in context, with the sentence around it and where it is (for example "Genesis 1:1, commentary footnote 2"), and the reason it is broken.
- **Fixing.** The user can edit the reference inline in one of three ways: re-point it to another page of the project, convert it to plain text (keeping its display text or the last known title, editable), or remove it. Converting or re-pointing edits the source content and updates `page_references`.
- **Stepping.** **Next** and **Previous** move through the list. Previous is disabled on the first item. Next on the last item stays on the last item if broken references remain, and otherwise shows that all are resolved. Resolving an item moves to the next unresolved one. Skipping with Next leaves an item unresolved.
- **Permissions.** Only owners and editors can resolve. A viewer who opens the export dialog sees that the export is blocked by broken references and is asked to contact an editor, and does not see the list's editing controls.
- **After resolving.** When no broken reference is left in scope, the export continues to the preview. The marks in the reader and editor clear live, as in R5c.

**Chunks.** R6 may ship in two chunks. **R6a** ships the stacked layout with all the content, range, verse and size and margin options. **R6b** ships the three facing layouts. If the facing layouts are ready with R6a, they ship together. The front and back matter pages ship with R6a, or as **R6c** if they are not ready then. The referenced badges and printed references ship with the front and back matter pages, and so does the broken reference resolver.

The export preview shows the estimated page count for the chosen size, margins, content, range, verses and layout before rendering. If the composed book is under 75 pages or over 550 pages, the export warns that it falls outside KDP hardcover limits. The gutter follows the page-count steps for the chosen margin preset.

**Acceptance.**

- Every allowed combination of the three content choices, in the stacked layout, produces a PDF at the chosen trim size with no bleed, in both margin presets. With all three off, the export button is disabled and says to turn on at least one.
- Changing the size or margins updates the page estimate, and the PDF page size and margins match the choice exactly (checked by `scripts/verify-print.ts` for every trim and preset).
- The range limits the book: whole project, one book, or a chapter range (first through last chapter, inclusive). Book and chapter introductions (R3) appear at the start of the books and chapters that are included.
- "Only verses with commentary" leaves out verses with no commentary in the project. "All verses" includes every verse in the range. When commentary is off, "only verses with commentary" still filters by whether a verse has commentary.
- In stacked layout, each verse prints the original, then the translation with its footnote markers, then the commentary, skipping content that is off.
- In the facing translation and original layout, every spread has the translation on the left page and the original on the right, and both pages of a spread cover the same verses, in the same order. When one side runs longer, the other side leaves space rather than moving on to later verses. The first content page of a spread is a left page; a blank page is inserted if needed.
- In the facing verses and commentary layout, the right page holds the commentary for exactly the verses on the left page of that spread. Commentary that does not fit continues on the right page of the next spread. With "Repeat the verses" (default), the left page of that next spread repeats the verses whose commentary is still continuing, so every page of commentary faces the verses it belongs to, and new verses start on the left only after that commentary is finished. A left page that repeats verses carries a "(continued)" running head. A spread whose verses have no commentary has a right page that says so or is left blank, consistently.
- "When commentary runs past one page" appears only for the facing verses and commentary layout and the facing study pages layout, and the project remembers the choice.
- With "Repeat the verses", every right page of commentary faces the verses it belongs to, repeated left pages carry "(continued)", each commentary appears once, and no commentary is lost.
- With "Continue with the next verses", no verse is repeated on the left, overflowing commentary opens the next right page marked with its verse reference and "cont.", as in "1:3 cont.", each commentary block is headed with its verse reference, each commentary appears once, and no commentary is lost.
- In both modes, each footnote is on the page that holds its marker, and switching modes updates the page estimate.
- In facing study pages, every spread has the translation across the top of the left page and the original across the top of the right page, covering the same verse range, each in one column, with Hebrew right to left. The commentary runs below a rule on both pages in the chosen 1 or 2 columns, sidenotes sit in that flow, footnotes sit at the bottom in their column setting, and the running heads show the book name in small capitals and the verse range, as in Austin's sample PDF.
- In facing study pages with "Repeat the verses", commentary always sits under its own verses, and a spread that repeats verses adds "(continued)" to both running heads. With "Continue with the next verses", no verses are repeated, continued commentary opens with "1:3 cont." once, and commentary groups carry their verse reference. In both modes each commentary appears once and none is lost.
- Facing study pages is disabled with an explanation unless the original language, the translation and the commentary are all on, and its verse column option is hidden.
- Choosing facing study pages, or its overflow mode, updates the page estimate, and the project remembers both.
- `scripts/verify-print.ts` gains checks for facing study pages: the translation on the left and the original on the right of each spread with the same verse range, commentary on both pages in 1 and 2 columns, running heads, footnotes at the bottom, and both overflow modes.
- `scripts/verify-print.ts` gains checks for both modes: every commentary in the range appears exactly once, repeated left pages carry "(continued)" only in repeat mode, overflow pages carry the correct "1:3 cont." label and verse-reference headings only in continue mode, and the estimate changes with the mode.
- Footnotes are printed at the bottom of the page that holds their marker: translation footnotes on the translation's page, commentary footnotes on the commentary's page. In the facing layouts, the left and right pages each carry their own footnote band. If footnotes push a marker to the next page, the footnote moves with it.
- Hebrew is set right to left, both as a verse block and inside an English sentence, and polytonic Greek is shaped. The fonts are embedded.
- A layout that needs content that is turned off is disabled in the UI with a short explanation next to it: facing translation and original needs both the translation and the original language on; facing verses and commentary needs commentary on and at least one of the original language or the translation on; facing study pages needs the original language, the translation and the commentary on. If a change turns off content a chosen layout needs, the layout falls back to stacked and says why.
- Changing the content, range, verses or layout updates the page estimate, as size and margins do. `scripts/verify-print.ts` gains checks for the layouts: each layout's page pairing (left and right pages of a facing spread name the same verse range), footnotes on the page of their marker, the disabled combinations, and an estimate that changes with content, range and layout.
- The translation footnotes come from R5. If R6 ships before translation footnotes exist, the translation exports without them and R6 picks them up when they land.
- The export includes the generated title and copyright pages with the saved fields, including the ISBN, unless a custom title or copyright page replaces them. Each included front and back matter page is printed in its order and section, and an excluded page is left out.
- Front matter pages carry lowercase roman numerals, the body's first page is arabic 1, and back matter continues the arabic numbers.
- Each front or back matter page opens on a recto with a chapter-style heading unless its recto start is off, and a blank page is inserted where needed.
- With the table of contents on, it lists the included pages, books and chapters with the page numbers they actually land on, checked after pagination settles.
- Headings, lists, block quotes, images, footnotes and Hebrew (right to left) and Greek in front and back matter pages print as written. Page footnotes are lettered A, B, C and restart on each page.
- The export dialog's Appendix section lists every appendix article with its saved checked state and order. Unchecking an article leaves it out of the PDF, and dragging an article changes where it is printed.
- Checking, unchecking or reordering an article or page in the dialog updates `project_pages`, and the R5b "Book pages" list shows the same selection and order afterward, and the other way round. A viewer cannot change either.
- Turning off the Include appendix switch leaves out every appendix article and keeps each article's own checked state. Turning it back on restores that selection.
- The Front matter and Back matter sections behave the same way for the other pages.
- The page estimate changes when an article or page is checked or unchecked, or a master switch changes. With the table of contents on, it lists the included articles in their printed order, and leaves out an appendix that is switched off.
- The page estimate includes the front and back matter that is turned on. `scripts/verify-print.ts` gains checks for roman and arabic numbering, recto openings, the table of contents page numbers, and included and excluded pages, including appendix articles left out by their checkbox or by the Include appendix switch, and articles printed in the order saved in `project_pages`.
- Each article or page referenced from content printed in this export shows a Referenced badge with the number of places that reference it, and the badges change with the range, the content choices and the page selection. References from content that is not printed in this export are not counted.
- An unchecked referenced article, or one whose appendix is switched off, triggers a warning, and Include all referenced checks every such page in one step.
- Referenced pages are never checked automatically.
- A reference to an included appendix article prints "see Appendix" with the article's letter and the page where it starts, and the page number matches the printed page, including when filling in the numbers changes the layout.
- A reference to an excluded page that still exists prints as plain text with no page number, so the PDF has no dangling "see Appendix" or "p." references.
- The export is blocked while any broken reference is in the selected export content, and is unblocked once they are all resolved.
- The resolver's counter "n of m" and its count of affected comments, footnotes and pages are accurate, and update as references are resolved.
- Previous is disabled on the first broken reference. Next moves forward, and on the last one either stays there while broken references remain or reports that all are resolved.
- Re-pointing, converting to plain text and removing each fix the reference, and the marks in the reader and editor clear live.
- A viewer cannot resolve broken references and is told the export is blocked.
- `scripts/verify-print.ts` fails if a broken reference reaches the PDF, and checks that it never does through the export path.
- `scripts/verify-print.ts` gains checks that printed reference page numbers equal the start pages of their targets, that letters follow the printed article order, and that excluded targets produce plain text with no page number.
- The first commentary printed for each book is labelled with the full book name and chapter:verse, and later labels in that book are chapter:verse only, including across page and spread breaks. Several commentaries on one verse share one label. Continuation labels read "1:3 cont." and follow the same rule.
- The reader on the web labels commentary groups by the same rule.
- Running heads show the book name at the left and the page's chapter and verse range at the right, as in Austin's sample PDF.
- Sidenotes print as shaded blocks with their icon and title when sidenotes are on, and are left out when off. A sidenote that fits on a page is not split.
- Commentary, footnotes and verses each print in 1 or 2 columns as chosen. With 2 verse columns, the original and the translation sit side by side, aligned verse by verse, and Hebrew is right to left. Facing translation and original always uses 1 verse column. Two verse columns are disabled with an explanation unless both the original and the translation are on.
- Changing a column setting updates the page estimate, and the project remembers the column and sidenote settings.
- `scripts/verify-print.ts` gains checks for the reference labels (full name only at a book change, one label per verse, "1:3 cont."), sidenotes included and excluded, and each column combination in each layout, including the verse alignment in 2 verse columns.
- A result under 75 pages warns that KDP hardcover needs at least 75. A result over 550 pages warns that the book has to be split. The warning names the page count.
- Footnote numbers are assigned for the page. They are not read from a stored glyph.
- Choosing content, range, verses, layout, size and margins, and starting the export, is a desktop screen. A phone does not have to run that setup.

**Schema and architecture.** Reads `verses.original_text`, `project_verse_translations`, `translation_footnotes` (R5), `commentaries`, and `commentary_footnotes`, limited by the explicit export selection and range, never by project membership in a book, and sidenotes from `commentaries` rows with `kind = sidenote` (R3). `lib/print.ts` holds one preset per KDP hardcover trim, each with Standard and Minimal margin tables and the 75–550 page warning. The current `kdp-hardcover-7x10` minimum table becomes the 7 × 10 Minimal preset. `lib/print.ts` also names the four layouts (`stacked`, `facing-translation-original`, `facing-verses-commentary`, `facing-study-pages`) and which content each one needs. Front and back matter come from `project_pages`, `project_page_footnotes` and the `project-pages` image bucket (R5b). References come from `page_references` and the `pageReference` nodes (R5c), and the export checks for broken rows (`page_id` null or in another project) before composing; the composer keeps a map from each printed page id to its start page and letter for the second pass. All export settings (content, range, verses, layout, the commentary overflow mode, sidenotes, the commentary, footnote and verse column counts, size and margins, the title and copyright fields, the table of contents option, and the Include appendix, Include front matter and Include back matter switches) are saved per project as the default for the next export, in one `projects.export_settings` JSON column; members can read it and editors can change it. Page selection and order are not stored there; they live in `project_pages.include_in_export` and `project_pages.position`, which the dialog reads and writes. The page composer (measure-and-repeat in Chromium, then Playwright) is this release. Facing layouts compose one spread at a time, so both pages settle on the same verse range. Depends on R3 and R5 for the layers a full export includes, on R5b for front and back matter, which adds its own tables, and on R5c for page references.

## #029 — PDF export outside KDP page limits

`[1][p3] [In Progress] #029 (x1): PDF export outside KDP page limits`

### L1 — PDF beyond the KDP limit

**Scope.** A PDF for a book that cannot be a KDP hardcover: under 75 pages, or over 550. Same choices as R6 for content, range, layout and front and back matter. This is the long-book path, not a second trim pretending to be hardcover.

**Acceptance.**

- An export that R6 would warn about still downloads a PDF.
- The file does not claim to be a KDP hardcover when the page count is outside 75–550.
- Layer and chapter selection match R6.

**Schema and architecture.** Same rows as R6 and the same composer. The hardcover warning stays on the KDP path. No schema change is required unless export jobs are stored later.

## Added requests

These were not separate items in the previous roadmap. Each one is backlog.

## #040 — Remove the personal project record from attributions

`[1][p1] [Done] #040 (x1): Remove the personal project record from attributions`

**Shipped.** Remove the redundant personal project record from the public Attributions page and its seeded database record while retaining every third-party credit, license, and acceptance requirement.

## #041 — Mute Hebrew prefixes and suffixes on cards

`[1][p2] [Backlog] #041 (x1): Mute Hebrew prefixes and suffixes on cards`

**Scope.** Use regular-weight pointed Hebrew throughout the word-card heading to protect vowel readability. Distinguish prefix/suffix using an accessible muted tone and the stem using stronger foreground contrast. Preserve Unicode combining marks, RTL and explicit structure descriptions. Use readable contrast-led transliteration. See the [one-page style guide](../STYLE-GUIDE.md) and GitHub #24/#23.

## #043 — Render default translation before fallbacks

`[1][p2] [Done] #043 (x1): Render default translation before fallbacks`

**Shipped.** Prefer the configured base translation for each verse; if it is missing or blank, use the first nonblank available translation for that verse. Keep English empty if none is available. This does not change project edits or implement the ranked fallbacks planned in #068.

## #044 — Notification list of ten comment snippets

`[1][p2] [Backlog] #044 (x1): Notification list of ten comment snippets`

**Scope.** Build the Notification Center dropdown modal displaying a scrollable list of up to 10 unresolved comments, showing book/chapter/verse metadata and a truncated snippet of the reply.

## #045 — Filter notifications by status and user

`[1][p2] [In Progress] #045 (x1): Filter notifications by status and user`

**Scope.** Add compact status and collaborator filters inside the existing
project-scoped Review workspace (not a duplicate project selector or header
dropdown). Retain Unresolved and Mentions & replies tabs. Own-commentary
All includes resolved historical replies; activity Unresolved includes
unresolved commentary replies, while article replies appear in All. Apply
status, author and source-typed cursor in the database before pagination;
author choices come from the complete eligible set, not just one page.
Changing filters resets pagination, exact-open/return preserves the chosen
filters and page, and blocked/revoked members stay excluded. Navigation badge
totals remain unfiltered. Missing/disabled schema keeps the prior working
Review view. The local post-freeze candidate is gated and not live.

## #046 — Open verse, article, or page from notification

`[1][p2] [Backlog] #046 (x1): Open verse, article, or page from notification`

**Scope.** Implement click-to-navigate handlers on Notification Center items so clicking a reply opens the reader scrolled/focused to that exact verse, or navigates directly to the target article or page.

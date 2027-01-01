# DrashX architecture

DrashX is a collaborative web app for writing Bible commentary. A project covers one or more books. For each verse it shows the original-language text, an English translation the project can edit, and an ordered list of commentaries. Each commentary has its own footnotes. An appendix holds articles. A book can be exported to a KDP hardcover PDF. The user chooses the trim and the margin preset. The trims are 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10, and 8.25 × 11 inches. 7 × 10 is the default, the closest hardcover trim to the ArtScroll Stone Edition Chumash. The margin presets are Standard and Minimal.

**Current baseline (1.0.43, January 1, 2027):** the Tanakh and New Testament reader, additional reviewed collections, project-scoped commentary and article editing, footnotes, eligible project translation editing, invitations and the PDF/Word/EPUB export studio are in production. The presence of a route, migration or test does not establish that a separately gated capability is enabled. Billing and the public Pro launch remain ahead; individual features and corpus editions retain their access and rights checks. See [ROADMAP.md](ROADMAP.md) for outstanding work and the release records described below.

This document retains the original architecture and print-design rationale. Historical design notes are not deployment instructions or a guarantee that every proposal has shipped.

## Stack

Next.js (App Router, TypeScript) on Vercel, and Supabase for Postgres, Auth, and Realtime.

Supabase is the right default. The data is relational (a verse belongs to a chapter, a commentary belongs to a verse and a project, a footnote belongs to a commentary), access is per project membership, and two people will edit the same verse at once. Postgres row-level security enforces the membership rules even if an app bug forgets a filter. Realtime covers the live updates. Auth covers email invites. The existing public site and the owner's other apps already use this pair, so the accounts and the hosting stay familiar.

The old `austinmjames/drashx` app already downloads the Open Scriptures Hebrew Bible, JPS 1917 from Sefaria, and the World English Bible. This project keeps those sources. Word study stores one decoded row per rendered word in `verse_tokens`. Commentary still hangs on the verse. `tankahpro` and `digital-library-core` are Supabase starter kits and were not reused.

## Repository

```
app/                         Next.js UI, including /read/[book]/[chapter]
docs/ARCHITECTURE.md         this document
docs/ROADMAP.md              one-line milestone index
docs/specs/                  scope, acceptance, and schema per milestone
lib/references.ts            shared passage parser (search now, commentary links in R3)
data/book-aliases.ts         names each book goes by
data/parashot.ts             54 weekly portion boundaries
supabase/migrations/         schema and row-level security
supabase/tests/              local auth stub and RLS smoke test
scripts/import-texts.ts      download, parse, write data/texts
scripts/verify-texts.ts      offline checks (npm test)
scripts/load-supabase.ts     optional upsert, used with --load
scripts/load-tokens.ts       word-study upsert, with --dry-run
docs/ATTRIBUTION.md          licenses for the text and the lexicon data
scripts/catalog.ts           book list, Jewish order for the Tanakh
data/texts/                  committed Tanakh and New Testament JSON
data/cache/                  raw downloads, gitignored
```

Reference scripture is not stored in git as SQL. The import writes JSON, and `--load` upserts it with the service role once a Supabase project exists.

## Data model

A **work** is a corpus: the Hebrew Bible, the New Testament, or a later non-canonical collection. Nothing in the schema assumes a fixed canon. For the Tanakh and the New Testament, books, chapters, and verses hang off the work. A verse is identified by an OSIS-style id (`Gen.1.1`, `Matt.1.1`) and by chapter, number, and an optional suffix reserved for split verses.

That biblical spine is three levels deep, which is the wrong shape for a corpus such as the Talmud (work, then edition, order / seder, tractate, chapter, and further divisions). `sections` is an adjacency list on a work: `parent_id` is null at the root or points at another section of the same work, `kind` is an open token (`edition`, `order`, `tractate`, and whatever a later corpus needs), and a trigger rejects a parent cycle or a parent in another work. There is no depth limit. Sibling slug and sort order are unique. Reference texts stay world-readable. Commentary still hangs on `verses`; attaching a note to a section leaf is later work, and it does not require redesigning the outline. The table is `supabase/migrations/20261212180000_sections.sql`. `range_start` and `range_end` are optional OSIS ids. The 54 parashot use them (`kind = parashah`).

`book_aliases` is one row per name a book goes by, with the alias as written and a normalized key. `lib/references.ts` and `data/book-aliases.ts` are the list the search box uses. `--load` upserts the same rows.

`original_text` is the pointed Hebrew (vowels and cantillation kept) or the polytonic Greek. `omitted_in_base` marks a traditional verse number that the chosen critical edition does not print. SBLGNT omits Matthew 17:21, 18:11, and 23:14; the World English Bible still has them, so those rows exist with an empty Greek text and an English body. A project can comment on the omission.

`verse_tokens` is one row per word of that stored text, ordered by `position` from zero. The surface is the word the reader already shows, including maqqef and punctuation. Lemma, root, prefixes, suffixes, part of speech, gender, number, person, tense or stem, gloss, a Strong's id, and the raw morph code are filled only when the source has them. The popover reads this table. It does not parse morphology in the browser. Anonymous clients can select the rows. Only the service role can write them. `scripts/load-tokens.ts` upserts them. `npm run load:tokens -- --dry-run` prints the counts and does not connect.

The standard English editions are global reference texts, not project-owned copies:

| Work | Base translation | License |
| --- | --- | --- |
| Hebrew Bible | JPS 1917 | public domain |
| New Testament | World English Bible | public domain |

`work_base_translations` points at that edition. `verse_translations` holds its text. Hebrew verse numbers follow the Leningrad Codex and JPS, which differ from some Protestant numbers in the Writings. That shows up when the full Tanakh is imported, not in Genesis.

A **project** has a slug, an owner, and members. Membership controls access to project writing, not which public book can be opened. Historical `project_books` rows are preserved for compatibility with export preferences, but are not a reader gate. Eligible projects select a supported base edition (standard, ASV 1901 or DXT 2026 where available); `project_translation_settings` records the selection and its lock. `lib/project-translation-base.ts` preserves saved overrides, uses ASV fallback only where supported, and fails closed if a locked DXT verse is unavailable. Existing overrides are preserved across reseeds.

Commentary rows belong to one verse in one project:

| `kind` | What it is in the printed book |
| --- | --- |
| `lemma` | Numbered note. `lemma` is the quoted phrase; the body follows an em dash. |
| `note` | Secondary note, printed with a box bullet. |
| `callout` | Titled sidebar (the book icon, a chiasm, a short excursus). `title` is required. |

`sort_order` is the reading order inside the verse. Dragging rewrites these integers in one transaction. There is no unique constraint on the order, so a reorder can pass through temporary duplicates inside the transaction.

Footnotes are rows, not markdown syntax. The body may contain `{{fn:1}}`, where `1` is `sort_order` on `commentary_footnotes` or `article_footnotes`. The printed number or letter is assigned at export time, because commentary notes are numbered at the bottom of each page and article notes are lettered A, B, C per page. Storing the glyph would be wrong the moment a note moves to another page.

Articles are the appendix. Section headings live in the markdown body. Book introductions and chapter introductions are their own rows; the sample's "Matthew Chapter 1" block and the closing checklist of needed introductions both need a place to live.

Ids are `bigint identity`. The database is one Supabase project, and sequential ids stay smaller and more local than random UUIDs. Public URLs should use the project slug and the OSIS reference, not the numeric id. Invite tokens are random; they are not the row id.

## Permissions

Roles live on `project_members`; `lib/project-access.ts` maps legacy role, access level and explicit permissions. The UI labels are:

| Role | Can |
| --- | --- |
| Owner (Admin) | Manage membership and exercise the owner/admin writing permissions. |
| Admin | Admin writing permissions and eligible project settings; owner-only membership management is separate. |
| Editor | Eligible commentary, reply and translation operations; editing/deletion of posts is scoped to the permitted author's content. |
| Consultant | Add, edit and delete their own eligible replies. |
| Viewer | Read project content, subject to access rules. |
| Custom | Only the explicitly granted supported permissions. |

Server operations and RLS, not a UI label, determine the final authorization. Invitations and role changes must preserve owner-only checks, account identity and membership invariants; consult the current migrations and `scripts/verify-project-invitations.ts`, not historic token behavior. Single-use invitations and other separately gated project features must not be described as active solely because their implementation exists.

Reference texts are world-readable, including to anonymous clients. Project tables are not granted to the anonymous role at all. Members read project rows. The helper functions (`private.can_read`, `private.can_edit`, `private.is_owner`) are `security definer`, live outside the API schema, and check `auth.uid()` inside the function so a policy lookup does not recurse through row-level security. Policies call them as `(select private.can_read(project_id))` so Postgres can cache the check for the statement.

`scripts/test-schema.sh` applies the migration to a local Postgres (with a small auth stub) and checks this matrix: a stranger sees scripture but not notes, a viewer cannot edit, an editor can, an automatic email invite grants edit access, the last owner cannot be removed, and deleting the project removes notes without removing scripture.

Realtime is enabled for translations, commentaries, footnotes, articles, and introductions. Presence and conflict handling are a later phase; the publication is ready so those clients can subscribe.

## Text sources

The import is `npm run import:texts`. It writes `data/texts` and, with `--load`, upserts into Supabase. `npm run import:texts -- --load` does not re-download: it upserts every committed book, in batches of 200, plus `book_aliases` and the parashah rows. It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`. `npm test` checks the committed texts and does not need the network.

```bash
NEXT_PUBLIC_SUPABASE_URL=your-local-supabase-url \
SUPABASE_SERVICE_ROLE_KEY=your-local-service-role-key \
npm run import:texts -- --load
```

| Text | Source | License |
| --- | --- | --- |
| Hebrew | [Open Scriptures Hebrew Bible](https://github.com/openscriptures/morphhb), Westminster Leningrad Codex | OSHB is CC BY 4.0. The Codex itself is public domain. Required attribution is in `data/texts/NOTICE.md`. |
| Greek | [SBL Greek New Testament](https://github.com/LogosBible/SBLGNT) | CC BY 4.0. Copyright 2010 Society of Biblical Literature and Logos Bible Software. |
| JPS 1917 | Sefaria, version "The Holy Scriptures: A New Translation (JPS 1917)" | Public domain. |
| World English Bible | JSON text from [TehShrike/world-english-bible](https://github.com/TehShrike/world-english-bible) | The translation is public domain. |

Hebrew reading text uses the qere when the file marks a ketiv/qere pair, drops the morpheme slash (`בְּ/רֵאשִׁית` becomes `בְּרֵאשִׁית`), and keeps maqqef. Cantillation stays in the database so a later reader can show or hide it.

### Which Greek text matches the sample

The Matthew PDF was compared, with accents ignored and editorial sigla stripped, against SBLGNT and against Nestle 1904.

The sample agrees with SBLGNT against Nestle 1904 on the orthography that separates those editions: `Δαυίδ` (the PDF never has Nestle's `Δαυείδ`), `Ἀσάφ`, `Ἀμώς`, `Ὀζίας`, `Ἰωσίας`, and no `πρωτότοκον` in Matthew 1:25. Both editions are critical texts here; the sample is not a Byzantine "Asa / Amon" Greek text. The English on the facing page does say "Asa". That is the author's translation choice, not the Greek.

It does not match SBLGNT everywhere. Matthew 1:3 in the PDF is `Φάρες`. SBLGNT and Nestle 1904 both print `Φαρές`. `Φάρες` is the NA28 spelling. NA28 is not openly licensed, so it is not imported. SBLGNT is the closest edition that can actually ship in this repo. A project can edit a spelling later if the owner wants the NA form; the base text stays SBLGNT.

The sample's English is already an edited World English Bible, which is what the product is for. Matthew 1:1 matches the WEB. Matthew 1:2 in the PDF says "begot"; the WEB says "became the father of". Later verses mix the two. The import keeps the untouched WEB. The edited wording belongs in `project_verse_translations`.

## Print export

The sample PDFs are the target, not a generic commentary layout.

The Matthew sample is 52 pages, each exactly 7 by 10 inches. That file happens to be the KDP hardcover trim we will use. Fonts in the file are Segoe UI and Arial, so the current book was produced by a word processor, not by TeX. The clean opening of Matthew is a facing-page pair:

- Running header `MATTHEW 1/1-3`: book, then the verse range that landed on the page.
- A full-width text block at the top. The odd page is Greek with superscript verse numbers. The even page is the project's English for the same verses.
- A chapter introduction marked with a book icon, when the chapter opens on that page.
- Two columns of commentary. A lemma note is the quoted phrase, an em dash, then the comment. A secondary note uses a box bullet. A callout is a short titled block.
- Numbered footnotes in a band at the bottom of the page. The samples are scripture references. Hebrew words sit inside the English sentences.
- The appendix is a separate single-column essay: a title, section headings, and lettered footnotes that restart each page.

Pages toward the back of the file are drafts (unaccented Greek, repeated English, a notes section). The export target is the consistent facing-page pattern at the front, not every page of the file.

### Page composer design rationale

A page composer in the browser, printed by Playwright (headless Chromium).

The header is not a normal running head. The Greek or English block at the top is exactly the verses whose commentary fitted on that page, and the header names that range. CSS flow, including Paged.js, learns the range only after the columns and the footnote band have taken their height, and the block then changes the height. That needs a measure-and-repeat loop, not a single stylesheet pass:

1. Shape the commentary, the footnotes, and the original-language block in Chromium. HarfBuzz in the browser is what we want for pointed Hebrew inside an English sentence and for polytonic Greek.
2. Pack commentary into a two-column body with a reserved footnote band, at the trim and margin preset the user chose. 7 × 10 inches and the Minimal gutter in `lib/print.ts` are the defaults. A volume under 75 or over 550 pages produces a warning so a long book is split.
3. Set the header and the full-width Greek (odd page) or English (even page) from the verses that landed there.
4. Measure again, because the header height changed the room below. Stop when the page breaks are stable.
5. Print each composed page with `preferCSSPageSize`, embedding the fonts.

The appendix is the same composer in a simpler mode: one column, lettered footnotes, no Greek header.

DOCX is a second export for people who want to keep editing in a word processor. It carries the same text, lemmas, and footnotes. It does not promise the same page breaks. KDP should receive the PDF.

### Why not the other typesetters

LaTeX (LuaLaTeX, bidi, reledmac) can do footnotes and a critical text, and it is a poor fit here. The target is a word-processor page, the app is a web app, and a TeX binary is an awkward worker on Vercel. Mixed Hebrew inside English is where that stack usually spends its time.

Typst is the fallback if a KDP preflight rejects the Chromium PDF (font not embedded, or a transparency it dislikes). Its footnote engine is strong and the binary is small. Its mixed right-to-left line layout is less proven than the browser's, and the sample's header depends on the same measure loop either way. Phase 9 should not start in Typst.

Paged.js alone is not the plan. It is useful as a reference for footnote CSS, and it is the wrong tool for a header whose contents depend on the pagination underneath it.

### Fonts and the page box

Segoe UI and Arial cannot be embedded in a book we redistribute. The export will use SIL Open Font License faces: Gentium Plus for polytonic Greek and Latin, and Noto Serif Hebrew or Ezra SIL for Hebrew. If the owner wants the printed page to look like the current Word file, he can supply a font he has the right to embed. That is a decision below, not a default.

The export lets the user choose the trim and the margins. Hardcover has five fixed trims and no custom size: 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10, and 8.25 × 11 inches. Every one of them must be 75 to 550 pages. The full-size ArtScroll Stone Edition Chumash is 8 × 9.5 inches. That size is a paperback custom trim, and KDP hardcover does not offer it. 7 × 10 is the default, the closest hardcover trim, and it is also the size of the sample PDF.

There is no bleed. The user picks **Standard** or **Minimal** margins. Minimal for the default 7 × 10 trim is `kdp-hardcover-7x10` in `lib/print.ts`: outside, top, and bottom 0.5 in (KDP's floor with no bleed is 0.25 in), and the inside gutter below. Standard is the roomier preset: 0.75 in outside, 0.75–0.85 in top and bottom, and an inside gutter of 0.85 in (75–150 pages), 0.95 in (151–300), 1.05 in (301–500), and 1.15 in (501–550). The Minimal gutter for 7 × 10 is:

| Pages | Gutter |
| --- | --- |
| 75–150 | 0.375 in |
| 151–300 | 0.5 in |
| 301–500 | 0.625 in |
| 501–550 | 0.75 in |

`hardcoverPageCountWarning` returns a warning under 75 pages and over 550. Over 550 means the book has to be split into volumes before it can be a KDP hardcover. The sample's 52 pages would warn; a real volume has to clear 75 pages.

## Roadmap and release records

The one-line milestone index is in [ROADMAP.md](ROADMAP.md). Scope, acceptance, and schema are in [specs/](specs/). GitHub Issues hold the sprint backlog; the active release and QA handoff record is Linear AUS-244. No new Linear backlog mirrors are needed.

There are distinct version records:

- **Public weekly changelog:** `data/public-releases.ts` is the canonical published manifest for `/changelog` and `/changelog/rss.xml`. As of this baseline its first entry is v1.0.12 (December 30). Publish a new weekly entry on the owner's Wednesday cadence only after verified functionality; preserve every published version ID, timestamp, anchor and RSS GUID.
- **Deployment releases:** each separately approved production train has its own matching GitHub Release tag at the verified live commit and a `RELEASE LIVE: <version>` comment on AUS-244 specifying full/partial tickets and disabled/queued work. The baseline deployment is v1.0.43. Tags can advance between weekly public entries; do not create a new marketing entry for every deployment.
- **Build/package metadata:** `package.json` and the root `package-lock.json` version fields agree on 1.0.0, the approved launch baseline. Update them together when the product version changes; do not mechanically overwrite them from the deployment tag or rewrite past weekly public entries. Pro launch is reserved for 2.0.

GitHub #146 and #243 are shipped; #73 retains its separate launch-media/verse-post scope and #23 retains Material 3 alignment under #332.

## Environment

Copy `.env.example` to `.env.local`. The app builds and shows a "not configured" state when these are empty. Use the environment-specific configuration; do not point local or staging tests at production. The basic reader/auth and separately authorized import settings are:

| Variable | Who can see it | Purpose |
| --- | --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Browser | Environment-specific Supabase project URL. |
| `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY` | Browser | Environment-specific publishable key; RLS limits access. |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Browser | Optional older name, used only if the publishable key is empty. |
| `SUPABASE_SERVICE_ROLE_KEY` | The import script only | Loads verse text. Bypasses row-level security. Not required for sign-in, and not a Vercel variable for the app. |
| `NEXT_PUBLIC_SITE_URL` | Browser | Canonical site origin. Defaults to `https://www.drashx.com` when unset. |

Apply the ordered migration set to a fresh local database for schema QA. For hosted staging and production, verify exact migration history and release scope before applying separately approved migrations. Never put service-role credentials in a `NEXT_PUBLIC_` variable.

Auth uses `@supabase/ssr`. Next.js 16 refreshes the session in `proxy.ts` (the current name for middleware). Register and log in are server actions. Confirmation links land on `/auth/confirm`, which exchanges the `code` or `token_hash`.

In the Supabase dashboard, Authentication → URL configuration:

- Site URL: `NEXT_PUBLIC_SITE_URL`, default `https://www.drashx.com`. The apex redirects permanently to the canonical www host, preserving the requested path and query.
- Redirect URLs: use the approved, environment-specific callbacks and exact allowed origins. The production recovery callback is `https://www.drashx.com/auth/recovery/reset`; temporary preview credentials and callbacks belong only to protected staging. Do not add wildcard origins based on this historical document.

Turn on email confirmation if you want the check-your-email step. The register action sets `emailRedirectTo` to `{origin}/auth/confirm`, and that origin has to be in the redirect list.

Vercel environment variables for the app: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, and, when the host is not the default, `NEXT_PUBLIC_SITE_URL`. Configure Production and Preview separately; do not copy production credentials to Preview. Do not add the service role key to the browser or use it for ordinary sign-in.

The PDF export route now runs a Chromium worker with bundled font assets; verify actual output and rights for each supported layout. Do not infer production activation from local preview tests.

## Historical phase-one design decisions

These were early design questions and are retained as historical context, not current open decisions or authorization to change production. The current baseline and role/release records above supersede them.

1. **Greek base text.** SBLGNT, CC BY 4.0, as the closest open text to the sample. Confirm, or supply a license for NA28 if the `Φάρες` spelling and the rest of that edition should be the base instead.
2. **Trim and margins.** The user chooses the KDP hardcover trim and Standard or Minimal margins. 7 × 10 in is the default. The Stone Chumash is 8 × 9.5, which hardcover cannot print.
3. **Facing pages.** Odd page Greek, even page English, same verse range. Confirm that this is the rule, including when a chapter opens and when a page is only a callout.
4. **Who may edit.** Decided: owners and editors edit everything, including order. Viewers only read. There is no separate commenter role.
5. **One project, how many books.** The schema allows several books in one project. Confirm that a project is a volume (Matthew, or Matthew plus an appendix) rather than the whole Bible.
6. **Cantillation.** The stored Hebrew keeps the cantillation marks. The reader can hide them later. Confirm that the database should keep them.
7. **Fonts.** Open fonts, not Segoe. Confirm, or provide faces that may be embedded in a commercial PDF.
8. **Public projects.** Everything is members-only. Say if a project should be readable without an account.
9. **Repository name.** This work is in a private draft. Publishing it, and replacing `github.com/austinmjames/drashx`, should wait until you name the repository and say when the current site should move.

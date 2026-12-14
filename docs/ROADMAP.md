# DrashX roadmap

Releases ship in this order. Each one is usable on its own. Later items depend on the schema and the pages named under them. The database and the print rules are described in [ARCHITECTURE.md](ARCHITECTURE.md).

Roles on a project are owner, editor, and viewer. An invite can grant Edit (`editor`) or View (`viewer`). It cannot grant owner.

## Every release — phone layout

Every release includes a simplified layout for a phone. On a phone the release has to cover whatever of these it adds: reading, search, a word-study tap, viewing and adding and editing commentary with basic formatting (bullets, bold, italic, underline), comments with replies and resolve, notifications, accepting an invite, and a quick edit of one verse's translation.

These stay on a desktop layout: KDP export setup, drag reorder (a phone may offer move up and move down instead), bulk translation editing, book and chapter and parashah introductions, and project or member administration. On a phone, project and member administration is view-only.

**Acceptance.**

- At a phone width, each phone-list capability that the release adds is reachable and usable.
- A desktop-only capability does not have to be fully usable on a phone. Project and member administration can be viewed there and is not edited there.

## Every release — skeleton loaders

Added Dec 12, 2026 (Austin). Every page or panel that waits on data shows a skeleton loader (gray shapes in the layout of the content that's coming) instead of a spinner or a blank screen. That includes the reader (verse-shaped lines, Hebrew right-aligned), chapters loading in the infinite scroll, word study popovers, commentary and comment threads, project lists, the book browser, notifications and the export preview.

**Acceptance.**

- Skeletons match the final layout closely enough that nothing jumps when content arrives (CLS stays under 0.1).
- They use Next.js `loading.tsx` and Suspense boundaries for routes, and a shared `<Skeleton>` component for client fetches. A gentle shimmer animation is turned off under `prefers-reduced-motion`.
- They work in light and dark themes and at phone width.
- Content that's already cached shows immediately, with no flash of skeleton. Skeletons appear only after about 150 ms.
- The first release that adds this retrofits the existing R1 and R2 pages.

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
- `npm run import:texts -- --books all` writes every Tanakh book and every New Testament book. `npm run import:texts -- --load` upserts that committed text into Supabase in batches. It needs `NEXT_PUBLIC_SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`, and it does not re-download. The committed sample is no longer limited to Genesis and Matthew.
- A traditional verse the critical edition omits (Matthew 17:21, 18:11, 23:14) still shows the English and an empty Greek text.
- On a phone-width screen the original text stacks above the translation, Hebrew stays right to left, and the book picker and search box fit the width without horizontal scrolling. Scripture can be read without an account.

**Schema and architecture.** Uses `works`, `books`, `chapters`, `verses`, `translations`, `work_base_translations`, and `verse_translations`. The book catalog for all 39 Tanakh books and 27 New Testament books is already seeded. The scroll needs no new table. The reader is `/read/[book]/[chapter]`. Cantillation stays in `original_text`; the reader shows it. The 54 parashah boundaries are stored on `sections` in this release (`kind = parashah`, `range_start`, `range_end`) because the list is fixed and small. R3 hangs introduction commentary on those rows.

`book_aliases` is in this release, one row per name a book goes by, with a foreign key to `books`. Store the alias as written and a normalized key: case folded, punctuation removed, diacritics and Hebrew pointing stripped. The parser matches on that key. `data/book-aliases.ts` is the seed, and it is what `lib/references.ts` loads in tests, so the offline tests and the database stay the same list. Reader search, commentary links, and later corpora all extend this table (or this file's format) instead of keeping a private list. L2 can point aliases at a `sections` row the same way, when a tractate needs names of its own.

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

## R2c — Reader options

Added Dec 12, 2026 (Austin). Small and self-contained, so it can ship any time after R2.

**Scope.** A reader options menu with these settings: font size, light/dark/system theme, layout (side by side, or stacked like Sefaria's stacked reader, with the original above the translation for each verse), Hebrew vowel points (niqqud) on or off, and cantillation marks (te'amim) on or off.

**Acceptance.**

- Side by side puts the original and the translation in two columns per verse. Stacked puts the translation directly under the original for each verse. Phones always use stacked.
- Vowels off strips niqqud (U+05B0–U+05BC, U+05C1–U+05C2, U+05C7) for display only. Cantillation off strips the accents (U+0591–U+05AF) and also meteg (U+05BD) and rafe (U+05BF). The two settings are independent, so a reader can keep vowels and hide cantillation. Maqaf and sof pasuq stay.
- Font size has at least five steps (or a slider). It scales the original and the translation together, with an optional separate size for the original. Line height adjusts with it, and layout doesn't break at the largest size on a phone.
- Theme offers Light, Dark and System (follows the device). Dark mode covers every page, not just the reader, with readable contrast for Hebrew points and cantillation (WCAG AA). The theme is applied before first paint, so there's no white flash.
- Settings stick: in local storage for visitors, on the profile for signed-in users, and they apply across every book and chapter.
- The stored text never changes. Stripping happens at render time, and word study (R2b) still sees the full pointed word.
- On a mouse or trackpad, scrollbars are thin and rounded, use the monochrome foreground, and fade out about a second after scrolling stops. A phone keeps the system scrollbar.
- On a phone, the word-study sheet has a grabber and rests at a medium height. Dragging it up fills the screen, and dragging or flicking it down dismisses it. Scrolling the reader leaves the sheet open.
- The word-study card stays compact: the word, its lemma, the gloss, one plain-English grammar line, and a prefix or suffix note only when that affix is present. The word and the transliteration under it mark the stem in bold and the prefixes and suffixes in regular type.

**Schema and architecture.** One `reader_prefs` JSON column on the user profile (or a `user_settings` row) for signed-in users. No change to `verses`.

## R2d — Account and profile

Added Dec 12, 2026 (Austin).

**Scope.** Registration asks for full name, email, password and religion. A profile icon in the top bar opens a dropdown with Profile, Settings and Log out.

**Acceptance.**

- Sign-up requires full name, email and password. Religion is a select with exactly these options: Jewish, Catholic, Protestant, Muslim, Latter-day Saint, None, Other. It can be changed later on the profile page, and it sets the starting library (R2e).
- The profile page edits name and religion and shows the email. Settings holds the reader options (R2c) and, later, notification preferences.
- The profile icon shows initials when there is no avatar. On phones the dropdown opens as a sheet.
- Existing accounts without a name or religion are asked once after sign-in, and can skip.

**Schema and architecture.** Add `full_name` and `religion` to `profiles` (create `profiles` if R1 kept names only in auth metadata), with RLS so users read and edit only their own row, plus the names of people they share a project with. The sign-up form writes `full_name` and `religion` into auth metadata, and a trigger copies them to `profiles`.

## R2e — Book browser and personal library

Added Dec 12, 2026 (Austin).

**Scope.** A book browser organized as broad category, then subcategory, then book, then chapter (for example Tanakh > Torah > Genesis > 1). Each user has a library. By default it shows only the Tanakh. Users can add whole categories (New Testament, Jewish Apocrypha, Jerusalem Talmud, Babylonian Talmud, Pirkei Avot, Christian Apocrypha, Didache, Quran, Book of Mormon and Doctrine and Covenants, and so on), and can add or hide single books, so their book list and the reader's book picker show only what they want.

**Acceptance.**

- The browser lists every category the site carries, with subcategories and books, and anyone can open any book from it whether or not it's in their library.
- "Add to library" works on a whole category, a subcategory or one book. Hiding a book inside an added category removes just that book. Both can be undone.
- Every category is tagged with the religions it belongs to. A new account's starting library is every category tagged with their religion:
  - None and Other: the Tanakh only.
  - Jewish: Jewish-tagged categories (Tanakh, plus Talmud, Pirkei Avot and so on as they're loaded).
  - Catholic, Protestant and Latter-day Saint: Tanakh (as the Old Testament) plus the New Testament and their own tagged categories. That's the deuterocanon for Catholic and the Book of Mormon plus D&C for Latter-day Saint.
  - Muslim: only the Quran and Muslim-tagged categories. The Tanakh is left out.
- Changing religion later offers to reset the library to that religion's defaults, and never removes books without asking. Visitors see the Tanakh and can browse everything.
- The reader's book picker, search suggestions and infinite scroll across books follow the library order, and search still finds any book by name (with a note that it isn't in your library).
- Categories whose text isn't loaded yet show as "coming soon" instead of being hidden.

**Schema and architecture.** Add `categories` (id, parent_id, slug, name, sort) as a tree, with `category_religions` (category_id, religion) for the tags that seed each religion's default library, with `works` and `books` linked to a category. The Tanakh splits into Torah, Nevi'im and Ketuvim, and the New Testament into Gospels, Acts, Epistles and Revelation. Add `user_library_items` (user_id, category_id or book_id, action include or exclude), with RLS so users see only their own rows. Each new corpus needs a text with a license we can publish: Apocrypha from KJV/WEB, the Didache, Pirkei Avot (Sefaria CC sources), the Talmud (Sefaria, William Davidson edition, CC BY-NC; check the terms), a public-domain Quran translation, and the 1830 Book of Mormon plus D&C (public domain). Corpora that don't fit book/chapter/verse (Talmud) wait on L2's `sections` tree. The browser itself and the library ship first with the Tanakh and NT, plus whatever verse-shaped corpora are loaded.

## R2f — Legal pages and acceptance

Added Dec 12, 2026 (Austin). Ship with or right after R2d (account and profile), and before inviting people outside the family.

**Scope.** Privacy Policy, Terms of Service, an Acceptable Use and content policy (user commentary is user content), a copyright notice with the text attributions from `data/texts/NOTICE.md`, and a cookie notice if analytics are added. Onboarding has a required acceptance step.

**Acceptance.**

- `/legal/privacy`, `/legal/terms`, `/legal/acceptable-use` and `/legal/attributions` are public and linked in the footer.
- Sign-up cannot finish without ticking "I agree to the Terms and Privacy Policy" (unticked by default). Existing accounts see a one-time acceptance screen.
- Each acceptance records the user, the document, its version and the time. When a document's version changes, users are asked to accept again at next sign-in.
- The terms cover: users own their commentary and grant DrashX a license to host and display it to their collaborators; project owners control access; account deletion and data export; age minimum (13+, or 16+ in the EU); no warranty on translations or lexicon data; DMCA contact.
- The privacy policy covers what is collected (name, email, religion, which is sensitive data that is optional and used only to set the default library), Supabase and Vercel as processors, no sale of data, and how to delete an account.
- The texts are drafted from standard templates and marked for Austin's review. They are not legal advice, and a lawyer should look before paid tiers launch.

**Schema and architecture.** `legal_documents` (slug, version, published_at, body) and `legal_acceptances` (user_id, slug, version, accepted_at), with RLS so users see only their own acceptances.

## R2g — SEO, analytics and monitoring

Added Dec 12, 2026 (Austin). Ship early. It's cheap, and every public chapter page (about 1,189 of them) can start ranking now. Ship it alongside R2f, which supplies the cookie and privacy wording.

**Scope.** Google Search Console, Google Analytics 4, Vercel Web Analytics and Speed Insights, error monitoring, and the on-page SEO the reader needs.

**Acceptance.**

- **Search Console:** www.drashx.com is verified as a Domain property (DNS TXT) or URL-prefix property (meta tag in the root layout). `sitemap.xml` is submitted. Production is www.drashx.com for now. Switching the canonical host to the apex (drashx.com) is deferred.
- **Sitemap and robots:** `app/sitemap.ts` lists the home page, the book browser, every book, and every `/read/[book]/[chapter]`, split into sitemap index files if needed. `robots.txt` allows those and blocks `/app`, `/api`, `/invite`, auth pages and private project pages.
- **Metadata:** each chapter page has a unique title and description (for example "Genesis 1 — Hebrew & English (JPS 1917) | DrashX") that use the first verse, a canonical URL, hreflang only if translations are ever localized, and Open Graph and Twitter cards with a generated OG image (`next/og`) showing the book, chapter and an opening verse.
- **Pretty URLs:** readable, stable, shareable links: `/genesis/1`, `/genesis/1/1` or `/genesis/1#1` for a verse, `/genesis/1/1-5` for a range, `/matthew/5`; alias paths (`/bereishit/1`, `/gen/1`, `/mt/5`) redirect with a 301 to the canonical one; book browser paths like `/tanakh/torah/genesis`; projects at `/p/[project-slug]` with readable slugs instead of UUIDs; old `/read/...` links keep working through redirects.
- **Rich link previews:** every shareable URL (chapter, verse, verse range, published commentary, project invite and the home page) unfurls in iMessage, WhatsApp, X, Facebook, Slack, Discord and LinkedIn with a branded, marketing-quality card. That means a generated OG image (DrashX logo, the verse in Hebrew or Greek and English, book and chapter) and a title and description written to invite clicks. Invite links show "Austin invited you to collaborate on [Project]" without leaking private content. Check it with each platform's preview debugger.
- **Structured data:** JSON-LD `WebSite` with `SearchAction` (so Google can show a site search box), `BreadcrumbList` (Tanakh > Torah > Genesis > 1), and `Book`/`Chapter` where it fits.
- **Rendering:** the first chapter and its text are server-rendered HTML, not client-only, so crawlers see the scripture. Infinite scroll updates the URL (`history.replaceState`) to the chapter in view, and each chapter keeps a real crawlable link to the next and previous one.
- **Speed:** Core Web Vitals pass on mobile (LCP < 2.5s, CLS < 0.1, INP < 200ms). Fonts are subset and preloaded.
- **Analytics:** GA4 is set up with events for sign_up, login, project_created, invite_sent, commentary_saved, word_study_opened, search_used, export_started and subscription_started (L3). Vercel Web Analytics and Speed Insights are turned on. A cookie consent banner gates GA4 (consent mode v2), and the privacy policy (R2f) names Google Analytics.
- **Errors:** Sentry (free tier) or Vercel's log drains for client and server errors, with source maps uploaded and no user content in the error payloads.
- **Later:** Bing Webmaster Tools (it imports from Search Console), a Search Console and GA review routine (monthly: top queries, pages losing clicks, crawl errors), and public share pages for commentary that owners choose to publish (long-tail SEO, ties to L0).

**Schema and architecture.** No database changes. Environment variables `NEXT_PUBLIC_GA_MEASUREMENT_ID`, `GOOGLE_SITE_VERIFICATION` and `SENTRY_DSN` go in Vercel. Search Console and Analytics are also connected to Austin's Google account in Grok Bot, so property creation, sitemap submission and reporting can be done from there.

## R2h — Logo, favicon and brand basics

Added Dec 12, 2026 (Austin). Early, because the social profiles, link preview cards (R2g) and marketing page (L0) all need it.

**Scope.** A DrashX logo (wordmark plus a standalone mark), a favicon and app icon set, and a small brand sheet.

**Acceptance.**

- The logo comes in full color, one-color, and reversed versions for dark mode, as SVG plus PNG exports. The mark stays legible at 16 px.
- Favicons: `favicon.ico` (16/32/48), `icon.svg`, `apple-touch-icon.png` (180), Android/PWA icons (192/512, maskable) and `site.webmanifest`, using the Next.js `app/icon` conventions. They're checked on light and dark browser tabs.
- The site header, OG card template and emails use the logo. Austin picks the final logo from 3–4 concepts.
- The brand sheet covers the colors (light and dark), the type (Gentium Plus or Noto Serif Hebrew for scripture, plus a UI font), logo clear space and minimum size. It lives in `docs/BRAND.md`.
- Social kit: profile images and banners sized for X, Instagram, Facebook, YouTube, LinkedIn, TikTok and Bluesky.

**Schema and architecture.** No database changes. Assets go in `public/brand/` and `app/` icon files.

## R3 — Commentary and footnotes

**Scope.** On each verse, members with edit access write more than one commentary. Each commentary has its own footnotes. Viewers can read them and cannot change them.

Commentary is rich text: bullets, bold, italic, and underline. The stored body is structured JSON (a TipTap or ProseMirror document), not an HTML string, so the print export can map each mark onto the hardcover page.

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

## R3b — Share a commentary to social media

After R3. Every commentary gets a share icon so authors can market their work and the site in one tap.

- **Share text:** "**Genesis 1:1** | {commentary excerpt}. {Project title} | DrashX", plus a link back. The reference is bold where the platform supports it (Unicode bold for X, Threads and Bluesky, which have no markup) and plain elsewhere. The excerpt is trimmed on a word boundary to fit each platform's limit (X is 280 characters with the link counted as 23), and footnote markers and formatting are stripped.
- **Targets:** the native share sheet on phones (Web Share API), and on desktop a menu with X, Facebook, Threads, Bluesky, LinkedIn, WhatsApp, Reddit, email, Copy text and Copy link. Instagram and TikTok have no web share links, so they get **Download image**: a square and a 9:16 story card with the logo, the verse (original and English), the excerpt and the project title.
- **The link** opens a public share page for that one commentary (`/p/[project-slug]/genesis/1/1#c-[id]`) with a rich preview card (see R2g) showing the verse, the excerpt and the DrashX logo. It shows only the shared note and the verse, with a "Read more on DrashX" sign-up prompt, not the rest of the private project.
- **Permissions:** shown to project members with View or Edit access. Sharing a note from a private project asks once per project: "This makes this note publicly viewable at its link." The owner can turn off sharing for the project or revoke one shared link.
- **Tracking:** links carry UTM tags (`utm_source=x`, etc.) and a GA4 `share` event records the platform, so the marketing value is measurable (R2g).
- Phone layout and skeleton loaders as usual.

**Schema and architecture.** Add `shared_commentaries` (commentary id, public slug, created_by, created_at, revoked_at) with RLS: members can create rows for their projects, and anyone can read non-revoked rows through a SECURITY DEFINER function that returns only the shared note, verse and project title. Add a `projects.allow_sharing` boolean, default true. OG and story images come from `next/og` (`ImageResponse`). Depends on R3, R2g (pretty URLs and OG cards) and R2h (logo).

## Review — Comments on commentary

After R3. Collaborators talk about a commentary without changing the note that will be printed.

**Scope.** Viewers and editors comment on a commentary in threads: a comment, replies, and resolve or reopen. Comments are never exported. When someone comments on your commentary, or replies to your comment, an in-app notification appears: a bell, an unread count, and a realtime update. Email notifications come later.

**Acceptance.**

- A viewer and an editor can start a thread on a commentary, reply in that thread, and resolve it. A member of the project can reopen a resolved thread.
- A resolved thread stays visible and is marked resolved. It is not deleted.
- The PDF and DOCX exports do not include these threads.
- The header bell shows the unread count. Opening a notification marks it read and takes you to the thread. A new comment or reply updates the count without a reload.
- On a phone, the thread, the reply box, resolve, and the bell are usable.
- Email is not sent in this release.

**Schema and architecture.** New tables for threads, replies, and notifications, with row-level security matching project membership. Viewers can write comments and cannot edit the commentary itself. The Realtime publication includes notifications. Depends on R3, because a thread hangs on a commentary row. No change to the print composer. Email is a later release.

## R4 — Reorder, live

**Scope.** Drag commentaries into a new order inside one verse. A second open session sees the new order without a reload.

**Acceptance.**

- An editor can drag notes on one verse and the saved order matches the drop.
- Two editors on the same verse see the updated order and text through the Realtime publication.
- A viewer cannot reorder.
- A reorder is one transaction. Temporary duplicate `sort_order` values during that transaction are allowed. There is no unique constraint on commentary order.
- On a phone, move up and move down change the order. Dragging is the desktop control.

**Schema and architecture.** Uses `commentaries.sort_order` and the `supabase_realtime` publication, which already includes `commentaries`. Depends on R3. No schema change is required.

## R5 — Edit the project's translation

**Scope.** The project's English starts as a copy of JPS 1917 or the World English Bible and can then be edited verse by verse. Later imports do not overwrite those edits.

**Acceptance.**

- Adding a book to a project seeds `project_verse_translations` from the work's base translation.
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

## R6 — KDP hardcover export (choice of size and margins)

**Scope.** Export a print-ready PDF at the KDP hardcover trim of 7 × 10 inches. The user chooses what to export (the original language, the translation with its footnotes, the commentary with its footnotes), the range, which verses, and the layout, as described under Export options. Any non-empty combination of the three content choices is allowed, which covers the earlier set of translation only, commentary only (with its footnotes), commentary and translation, and original text, translation and commentary (with footnotes).

**Export options (Austin, Dec 13, 2026).** The user also picks:

- **Book size:** any KDP hardcover trim: 5.5 × 8.5, 6 × 9, 6.14 × 9.21, 7 × 10 (default, closest to the Stone Chumash) and 8.25 × 11 inches.
- **Margins:** **Standard** (default; the style guide's roomier book margins: 0.75 in outside, 0.75–0.85 in top and bottom, inside gutter 0.85 / 0.95 / 1.05 / 1.15 in by page-count band) or **Minimal** (KDP minimums, fewer pages and a lower print cost: 0.5 in outside, top and bottom, gutter 0.375 / 0.5 / 0.625 / 0.75 in by page-count band).

The user also chooses what goes into the book and how it is laid out:

1. **Original language:** on or off. Hebrew for the Tanakh, Greek for the New Testament.
2. **Translation, with its footnotes:** on or off. The project's edited English (R5), with its translation footnotes (R5).
3. **Commentary, with its footnotes:** on or off. Every commentary on the verse in its saved order (R3, R4), with each note's footnotes.
4. **Range:** the whole project, one book, or a chapter range within a book (for example Genesis 1–11). A range that crosses books is a later convenience.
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

**Schema and architecture.** Reads `verses.original_text`, `project_verse_translations`, `translation_footnotes` (R5), `commentaries`, and `commentary_footnotes`, limited by `project_books` and the chosen range, and sidenotes from `commentaries` rows with `kind = sidenote` (R3). `lib/print.ts` holds one preset per KDP hardcover trim, each with Standard and Minimal margin tables and the 75–550 page warning. The current `kdp-hardcover-7x10` minimum table becomes the 7 × 10 Minimal preset. `lib/print.ts` also names the four layouts (`stacked`, `facing-translation-original`, `facing-verses-commentary`, `facing-study-pages`) and which content each one needs. Front and back matter come from `project_pages`, `project_page_footnotes` and the `project-pages` image bucket (R5b). References come from `page_references` and the `pageReference` nodes (R5c), and the export checks for broken rows (`page_id` null or in another project) before composing; the composer keeps a map from each printed page id to its start page and letter for the second pass. All export settings (content, range, verses, layout, the commentary overflow mode, sidenotes, the commentary, footnote and verse column counts, size and margins, the title and copyright fields, the table of contents option, and the Include appendix, Include front matter and Include back matter switches) are saved per project as the default for the next export, in one `projects.export_settings` JSON column; members can read it and editors can change it. Page selection and order are not stored there; they live in `project_pages.include_in_export` and `project_pages.position`, which the dialog reads and writes. The page composer (measure-and-repeat in Chromium, then Playwright) is this release. Facing layouts compose one spread at a time, so both pages settle on the same verse range. Depends on R3 and R5 for the layers a full export includes, on R5b for front and back matter, which adds its own tables, and on R5c for page references.

## Later

These come after R6. R2b, the word-study popover, is part of the reader sequence above. Each item names what it needs.

### L0 — Marketing homepage and paid tiers

Added Dec 12, 2026 (Austin). After core functionality is in (R1–R6).

**Scope.** Rebuild the welcome page as a marketing page: real screenshots and short GIFs or looping videos of the reader, word study, commentary, collaboration and the KDP export, plus clear calls to sign up. Add a pricing page once the tiers below are decided. This feeds L3 (billing).

**Acceptance.**

- The hero shows the product in use (stacked reader with commentary), not stock art. There are at least four feature sections, each with a screenshot or GIF captured from the live app.
- The page loads fast on phones, so GIFs become compressed video with poster images.
- Social and brand presence: reserve the DrashX handle now (before launch) on X, Instagram, Facebook, Threads, YouTube, TikTok and LinkedIn, plus Bluesky. Consistent logo, banner and bio linking to drashx.com. The site footer links to them, and the JSON-LD `Organization` uses `sameAs`. Launch content: short clips of the reader and word study, a verse of the day post (could be automated from the site), and release notes. Austin creates the accounts himself, since they need his phone and email verification. DrashX Buddy drafts the bios, banners and posts.
- The pricing page lists Free and paid tiers with what each includes, matching what L3 enforces.

**Paid tiers.** Decided Dec 12, 2026 (Austin): Free includes only 1 collaborator, to push people toward subscribing. Exact prices are not set yet.

- Free: reading every loaded text, word study, search, a personal library, 1 project with 1 collaborator, commentary, comments, and PDF export with a watermark or limited pages.
- Pro (per project, monthly or yearly): unlimited collaborators, full KDP hardcover export (print-ready interior and cover template), clean PDF export, translation editing, intros, version history, and priority support.
- Possible add-ons: a one-time "print this book" export purchase instead of a subscription; a team or congregation plan covering many projects.

### L1 — PDF beyond the KDP limit

**Scope.** A PDF for a book that cannot be a KDP hardcover: under 75 pages, or over 550. Same choices as R6 for content, range, layout and front and back matter. This is the long-book path, not a second trim pretending to be hardcover.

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

### L4 — Offline foundation and installable web app (PWA)

Added Dec 14, 2026 (Austin, 1:20 AM). First item of the Apps phase, after L0 and L3. It is shared by the web app, the desktop app (L5) and the mobile apps (L6), so it ships before them.

**Scope.** The web app becomes installable and works offline. A signed-in user can download the books they choose, read them, and write commentary, footnotes, translation edits and book pages with no connection. Changes are kept on the device and synced to Supabase when the connection returns.

**Acceptance.**

- The site has a web app manifest and a service worker. Browsers that support installation offer an install prompt, and the installed app opens in its own window with the DX icon (R2h). The service worker caches the app shell and static assets, and updates without losing unsynced changes.
- A signed-in user can download one book, several books, or a whole project for offline use, with a size estimate before download and a way to remove a download. The download includes the original text (WLC or SBLGNT), the base translations (JPS 1917 and WEB), the project's translation and its footnotes, commentary, footnotes, sidenotes, introductions and book pages, plus word-study data for those books if R2b has shipped.
- Offline, the user can read downloaded books, use word study for them, and add, edit, reorder and delete commentary, footnotes, sidenotes and translation edits. Search works within downloaded books.
- Offline changes show as pending, and a sync status (offline, syncing, synced, or needs attention) is visible. When the connection returns, pending changes upload in order, and remote changes download.
- Conflicts: metadata (titles, order, settings, include flags) uses field-level last-writer-wins by server time. Rich text that two people changed while one was offline is merged when it can be merged without loss; otherwise both versions are kept, and the user is shown a "conflict copy" to choose or combine. No edit is silently lost.
- Permissions are checked again on sync. A change made offline by someone who has since lost Edit access, or been removed from the project, is rejected on sync, kept on the device as a local copy the user can read or copy out, and reported in the sync status.
- A signed-in session stays valid offline for a limited time (for example 30 days), so the user can keep writing without signing in again. Signing out, or the session ending, locks the offline data on that device until the user signs in again.
- Deleting a project, or removing a member, removes that project's offline data from the device on the next sync.
- Exports (R6) need a connection, except for local export in the desktop app (L5).
- Light and dark themes, phone layout and skeleton loaders as usual.

**Licensing.** Offline copies of the texts are allowed. Per `data/texts/NOTICE.md`, the WLC underlying text and JPS 1917 and WEB are public domain, and OSHB and SBLGNT are CC BY 4.0, which allows copying and redistribution with attribution. The offline download and the apps keep the attributions from `NOTICE.md`, in an About or Attributions screen. Word-study data (R2b) must be checked against its own sources' licenses before it is included in downloads.

**Schema and architecture.** The local store is IndexedDB on the web and in the installed PWA, through a library such as Dexie. L5 and L6 use SQLite on native, behind the same storage interface, so the sync engine is written once. The sync engine keeps an outbox of pending changes per device, each with a client change id so a retried upload is not applied twice. Synced rows carry `updated_at` and an integer `version`, incremented on each write, so the client can tell whether its copy is stale. Rich text merge uses a three-way merge of the TipTap JSON; if real-time collaborative editing with Yjs (CRDT) exists by then, the same Yjs documents are used for offline merges instead. Uploads go through Supabase with the user's session, so row-level security re-checks permissions. Downloads pull rows changed since the last sync time. No service role key is ever shipped to a client. Depends on R3, R4, R5, R5b and R5c for the data it stores, and on R2h for the app icons.

### L5 — Desktop app for offline writing

After L4.

**Scope.** A downloadable desktop app for Windows, macOS and Linux, so users can write offline in a dedicated window. It wraps the same Next.js UI as the web app.

**Acceptance.**

- Installers are available for Windows (installer), macOS (universal, Apple silicon and Intel) and Linux (AppImage or .deb). The download page on drashx.com links to them.
- The app uses the L4 offline store and sync engine, with SQLite on disk. Everything in L4's offline acceptance works in the app.
- The app can export the KDP PDF (R6) locally, without a connection, using the same print composer.
- A project can be saved as a backup file (`.drashx`) and opened again, including on another computer. The file holds the project's translations, commentary, footnotes, sidenotes, book pages and settings. Opening a backup creates a new project or restores into the same one, and never overwrites another project without asking.
- The app updates itself. Updates are signed, and an update does not lose unsynced changes.
- macOS builds are signed and notarized, and Windows builds are signed, so the operating systems do not warn that the app is from an unknown developer.
- Keyboard shortcuts for common actions, and native menus.

**Schema and architecture.** Built with Tauri, which is preferred because it uses the system web view and produces small installers. Electron is the fallback if the system web views render Hebrew, Greek or print layout differently across platforms. The Next.js app is exported as static assets where possible; features that need the server (auth callbacks, export on the web) call www.drashx.com. The `.drashx` file is a zip archive with a JSON manifest and the project data. Auto-update uses Tauri's updater with signed releases, published through GitHub Releases. Depends on L4.

### L6 — Android and iOS apps

After L4. Can be built alongside L5.

**Scope.** Android and iPhone/iPad apps, published on Google Play and the Apple App Store, for reading and for writing commentary and footnotes offline.

**Acceptance.**

- The apps are built and submitted to Google Play and the Apple App Store. Store listings, screenshots and privacy labels are complete (see blockers).
- The phone UI is reading-first: the reader opens first, with the verse, translation and commentary easy to move between, and a quick way to add or edit a commentary or footnote. Tablet layouts use the wider screen.
- The apps use the L4 offline store and sync engine, with SQLite on the device, and meet L4's offline acceptance.
- Signing in works in the app, including the offline session from L4.
- Optional: push notifications for collaborator activity (new commentary, comments, replies), using Firebase Cloud Messaging on Android and Apple Push Notification service on iOS, with notification settings on the profile.
- The apps show the text attributions (L4, Licensing).
- Pro purchase follows the decision below.

**Pro purchases.** Apple and Google have rules on selling digital subscriptions inside apps, and they charge a commission. Options: sell Pro only on the website and let the apps act as reader apps that show what the account already has, or offer in-app purchase. Rules change and differ by country. This is flagged as a decision for later, before submission. Until it is decided, the apps do not sell Pro and do not link to web checkout where the store rules forbid it.

**Schema and architecture.** Built with Capacitor, which is preferred because it wraps the same web app and reuses the L4 code. React Native or Expo is the fallback only if Capacitor cannot meet performance or platform needs. Push notifications need a device token table (`push_devices`: user id, platform, token, updated_at) and a server function that sends notifications from the existing notifications (Review release). Depends on L4 and, for push, on the Review release's notifications.

### Apps phase — blockers only Austin can clear

These are needed before L5 and L6 can be released publicly. Development can start without them.

- **Apple Developer Program** account (US$99 per year), for App Store submission, iOS signing, and macOS signing and notarization.
- **Google Play Console** developer account (US$25, one time), for Google Play submission.
- **Code-signing certificates:** a Windows code-signing certificate (OV, or EV for immediate trust with SmartScreen), and the Apple Developer ID certificate for macOS, which comes with the Apple Developer account.
- **App store listings and privacy:** app names, descriptions, screenshots, support URL, and privacy labels (Apple App Privacy and Google Play Data safety), based on the privacy policy (R2f).
- **Decisions:** the Pro purchase approach in the mobile apps (L6).

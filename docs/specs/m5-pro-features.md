# Milestone 5 — pro features

Paid tier: 2nd Opinion feed, voting and rankings, and Amazon author integrations. Billing and the Free/Pro boundary from the previous roadmap are included here.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #028 — Free and Pro tiers and pricing page

`[5][p2] [Planned] #028 (x1): Free and Pro tiers and pricing page`

**Acceptance.**

**Scope.** Rebuild the welcome page as a marketing page: real screenshots and short GIFs or looping videos of the reader, word study, commentary, collaboration and the KDP export, plus clear calls to sign up. Add a pricing page once the tiers below are decided. This feeds L3 (billing).

**Paid tiers.** Announced December 2026, not active. Free: reading every loaded text, word study and search, 1 project with 1 collaborator, commentary, comments, 50,000 characters per article, and PDF export with a watermark or limited pages. Pro: per-author account, $12/month or $120/year ($10/month equivalent, $24 saved, two months free); unlimited collaborators, full KDP hardcover export, clean PDF export, translation editing, articles (150,000 characters), personal images/full catalog, portable personal work, version history, and priority support. No current limits, billing, payment collection or waitlist intake change with the price announcement. Waitlist intake, public privacy disclosure and activation require separately reviewed release decisions.

## #032 — Pro subscription billed per author

`[5][p2] [Planned] #032 (x1): Pro subscription billed per author`

**Scope.** A future paid Pro subscription is tied to an individual author account, not a purchased project or all invitees. The pricing announcement does not enable it.

**Acceptance.** Cancellation preserves paid access until the term ends. Existing work and images remain readable/exportable; an above-Free-limit article may be edited without growing until it fits the normal Free cap. No new image uploads on Free, no retroactive truncation or deletion of work or previously imported copies. Billing, provider, commercial hosting and activation remain separate approved decisions. Current access and uncapped collaboration continue unchanged.

**Front and back matter (#021).** Any future Free/Pro boundary must preserve existing pages and exports, including generated title and copyright pages. Until plan enforcement is separately approved and shipped, every project can author them as before.

### Complimentary owner entitlement

The existing trusted app-metadata owner grant covers projects that account owns without charging or changing membership. It does not grant access to another owner's project or global administrative rights. Keep this separate from future account-level paid rules. Never trust user-editable metadata or email allowlists for entitlement.

## Added requests

These were not separate items in the previous roadmap. Each one is backlog.

## #071 — Public feed of 2nd Opinion posts

`[5][p3] [Backlog] #071 (x1): Public feed of 2nd Opinion posts`

**Scope.** Build the public "2nd Opinion" feed page where any user can browse and sort submitted commentary review posts.

## #072 — Request 2nd Opinion with a daily cap

`[5][p3] [Backlog] #072 (x1): Request 2nd Opinion with a daily cap`

**Scope.** Add a "Request 2nd Opinion" submission flow for Pro users enforcing a rate limit of 5 commentary posts per user per day and an audience visibility toggle (all users vs. same religion only).

## #073 — Lock consecutive 2nd Opinion replies

`[5][p3] [Backlog] #073 (x1): Lock consecutive 2nd Opinion replies`

**Scope.** Enforce turn-based reply locking on 2nd Opinion threads so Pro commenters cannot post a consecutive reply until the original post author responds.

## #074 — Delete your own 2nd Opinion posts

`[5][p3] [Backlog] #074 (x1): Delete your own 2nd Opinion posts`

**Scope.** Add delete controls allowing users to remove any of their own 2nd Opinion posts or replies.

## #075 — Pro upvotes and downvotes with daily cap

`[5][p3] [Backlog] #075 (x1): Pro upvotes and downvotes with daily cap`

**Scope.** Add upvote and downvote controls on 2nd Opinion comments for Pro users with backend enforcement of a 30-vote daily cap per user.

## #076 — Remove 2nd Opinion posts after 30 days

`[5][p3] [Backlog] #076 (x1): Remove 2nd Opinion posts after 30 days`

**Scope.** Create a scheduled background job to delete 2nd Opinion posts older than 30 days and trigger an in-app notification to the original author upon removal.

## #077 — Calculate user rank from community engagement

`[5][p4] [Backlog] #077 (x1): Calculate user rank from community engagement`

**Scope.** Implement backend scoring logic to calculate user rank from community engagement and quality metrics.

## #078 — Show earned rank on the public profile

`[5][p4] [Backlog] #078 (x1): Show earned rank on the public profile`

**Scope.** Display each user's earned rank badge/score on their public profile page.

## #079 — Link Amazon accounts for Pro users

`[5][p5] [Backlog] #079 (x1): Link Amazon accounts for Pro users`

**Scope.** Add Amazon account linking in Account/Profile settings for Pro users.

## #080 — Multiply rank using Amazon sales data

`[5][p5] [Backlog] #080 (x1): Multiply rank using Amazon sales data`

**Scope.** Integrate linked Amazon book sales and review ranking data into the user ranking service to apply a rank multiplier for verified Pro authors.

## #081 — Notify followers when an author publishes

`[5][p5] [Backlog] #081 (x1): Notify followers when an author publishes`

**Scope.** Trigger automated notifications to all followers via the Notification Center when an author publishes a new book on their linked Amazon account.

## GitHub #153, #156, #157, #159, #160, #166, #183–#188, #199, #201 — Project tools

**Where.** `/projects/[slug]/tools`, linked from the project page. Layout templates, the bibliography and edition records are in Export.

**Rules**
- Off until `private.project_tool_controls.enabled` is true. While off, nothing is stored and the pages return not found.
- Members can read the tools. Editors can change them. Only owners and admins approve chapters and verses or record editions. Version history is for editors only.
- Each list is saved whole with a revision number, so a second editor gets a conflict message instead of overwriting.
- Checks are advice and never change text. Approval does not lock or publish anything. Edition records cannot be changed.
- History keeps 20 versions of each commentary or translation entry and 10 of each article. Deleting an entry deletes its history. A restore uses the normal save rules and keeps the wording it replaces. It is refused if the entry changed after the version was opened. Editors can open one chapter's history from the reader; only the author or an admin restores commentary.

**Suggested edits (#154).** A suggestion rides on an ordinary reply, so notifications, blocking, resolving and deleting (withdrawing) work as they do for replies. The wording is kept in `private.commentary_suggestions` and shown only to its writer, the note’s author and project admins. Accepting names the version of the note that was shown, saves through `studio_save_commentary` and resolves the reply. Whole suggestions only.

**Suggested edits to articles (#154).** Anyone who can reply but not edit can propose wording; any project editor decides. The suggestion rides on a discussion note, which is resolved, never deleted, once it is accepted, declined, withdrawn or replaced. `private.article_suggestions` holds waiting wording only. Accepting keeps the replaced wording in version history and uses the accepting editor’s article length limit.

**Suggested edits to translations (#154).** Anyone who can reply but not edit the translation can propose a verse’s wording and footnotes, except in the Quran. Verses have no discussion, so `private.translation_suggestions` keeps the reason beside the wording, and only its writer and translation editors see it. Accepting goes through the ordinary checked save, so naming, editions and version history work as usual. A project with no named translation yet must edit one verse first. Editors get no notification yet.

**Citing.** Cite a source in the commentary, article and footnote editors adds plain text at the cursor: author and date in the text, the full reference in a footnote. Changing a source later does not change text already written.

**Verses.** Each chapter in Approvals opens to its verses, with the same steps and people. Verse and chapter statuses are separate. Needs `20261225090000_verse_reviews.sql`.

## GitHub #167 — Word manuscript import

Open it from the Articles page (`/projects/[slug]/articles/import`). It is a Pro feature for project owners and editors; `project_import_pro` is the Pro check (`20261225100000_project_import_pro.sql`). `lib/word-import.ts` reads the `.docx` in the browser: a size limit on every unpacked part, no document types, no repeated parts, nothing run or fetched. Headings, bold, italic, underline, lists, footnotes and endnotes, Hebrew and Greek are kept. Tables become paragraphs. Pictures, equations and comments are left out, and the page says so. One article is made for each main heading, or one for the whole file. Each is saved through the article editor's own save, so its permission and length rules apply. Existing articles never change, and an article over a limit is refused with the reason, never cut. Checked by `scripts/verify-word-import.ts` and with files made by Pandoc, LibreOffice and python-docx; not yet with a file saved by Microsoft Word itself.

## GitHub #191 — USFM and USX

`lib/scripture-exchange.ts` reads and writes both formats, following the public specification at docs.usfm.bible. No package or data was added. Importing needs Pro, checked in the database by `20261225100000_project_import_pro.sql`; exporting does not.

- **Export:** the export studio has Download USFM and Download USX. A file holds one book's translation and its footnotes; several books come as a ZIP. Pending credits do not block these files, because no credits are in them. Ten verses in Numbers, 1 Samuel, 1 Kings and 1 Chronicles have no exact place in English numbering, so those chapters ask for Hebrew numbering. USFM refuses a verse with a backslash, `~` or `//` and suggests USX.
- **Import:** the file becomes rows of the CSV translation template on the person's device, then uses the same preview, apply and undo routes and limits. A book over 1,000 verses is offered in parts. Footnotes, cross-references, headings and joined verses (such as 3-4) are left out and listed. Import still needs the project import switches.

Checked by `scripts/verify-scripture-exchange.ts`. All 66 books of the World English Bible in USFM (eBible.org, public domain) match eBible's plain-text copy apart from headings. Exported files pass the `usfm-grammar` checker. Neither is in the repository.

## GitHub #189 — Translation memory

The verse translation editor lists up to three edited translations from the same project whose original text is the same or nearly so.

- **Match:** at least 60% of the original words shared, in order, in the same language. Vowel points, accents and punctuation do not count. `translation_matches` finds candidates through the word index from #174, as the signed-in member, and `lib/translation-memory.ts` ranks them. No other project's text, outside service or added data is used.
- **Use:** fills the open draft only, with Undo. Footnote markers from the other verse are left behind, and a draft that has footnotes asks before removing them. Saving is a separate step.
- **Needs:** `20261225110000_translation_matches.sql`, after `20261224212000_word_search.sql`, and loaded word data. Without either, the list does not appear. Section texts and other named works are not covered.
- **Speed:** about 20 ms for a project with all 31,166 Tanakh and New Testament verses edited, on a local database.

Checked by `scripts/verify-translation-memory.ts` and `supabase/tests/translation_matches.sql`.

## GitHub #176 — Two passages

`/research/panels` shows two public chapters, side by side from 768px and one above the other on a phone. Each panel scrolls on its own.

- **Move together (on by default):** in the same book, scrolling or changing chapter in either panel moves the other to the same verse. In different books, verse numbers with a match in the other book are underlined, and pressing one opens that match. Matches are the lists behind Related passages (#173): Gospel parallels, then quotations, then cross-references. Scrolling never jumps between books.
- **Text:** original, English, both, or another edition available for that chapter.
- **Address:** holds both passages, both texts and whether they move together. No account, project text or saved data is used, and there is no migration.

Rules are in `lib/research-panels.ts`, checked by `scripts/verify-research-panels.ts`.

## GitHub #192 — Translations in other languages

Project tools > Languages adds up to 20 languages to a project. English stays the project's main translation and is not stored here.

- **Translate:** each verse shows the original and the project's English beside a box for the chosen language, in that language's direction. A verse saves when you leave it or pause typing. If someone else saved it first, their wording is shown and you choose which to keep.
- **Access:** members read; people who may edit translations write; project editors add and delete languages. Deleting states how many verses go, and stops if that number has changed.
- **Download:** one book as USFM, in the project's verse numbering. Untranslated verses are left empty, never filled with English.
- **Needs:** `20261225120000_project_languages.sql` after `20261224211000_project_tools.sql`, with project tools turned on.
- **Not covered:** footnotes, version history, PDF, Word and EPUB, public pages, and copying to another project with Import my work.

Checked by `supabase/tests/project_languages.sql` and `scripts/verify-project-languages.ts`.

## GitHub #190 — Back-translation

Project tools > Languages > Back-translate. A person who reads the translation writes in English what it says, so others can check its meaning.

- **Blind by default:** only the translated wording is shown. Compare opens the original and the project's English for that verse. DrashX never writes or scores a back-translation.
- **Changes:** the wording it was written from is kept. If the translation changes later, the verse shows the old wording and asks for an edit or "Still correct".
- **Access and saving:** the same people, saving and conflict rules as #192. Deleting a language deletes its back-translations. Clearing a translated verse hides its back-translation; translating the verse again brings it back.
- **Needs:** `20261225130000_back_translations.sql` after `20261225120000_project_languages.sql`. Without it the switch is not shown.
- **Not covered:** the project's own English translation, and exporting back-translations.

Checked by `supabase/tests/back_translations.sql`.

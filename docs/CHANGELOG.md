# DrashX changelog

Handoff for GrokBot (DrashX). Product priority and acceptance criteria live in [ROADMAP.md](ROADMAP.md) and the linked milestone specs. This log separates production releases from work that still needs a release or follow-up. Add entries newest first, with PR links, what changed, and how it was verified. Do not include private deployment credentials or user data.

## Not yet released

### Suggested edits to translations (#154) — switched off
People who can reply but not edit the translation can suggest new wording for a verse, with footnotes and a reason. Whoever can edit the translation compares and accepts or declines it. A verse that changed in the meantime is never overwritten. Lifting your finger after holding a verse on a phone no longer presses the menu that opens under it. Needs migration 20270102120000 and the project tools switch.

### Suggested edits to articles (#154) — switched off
- A project member who can reply, but not edit, can choose **Suggest an edit** on an article and send new wording with an optional reason. Any project editor sees only the changed paragraphs, title and footnotes, and accepts or declines. The article never changes until then.
- Accepting is refused if the article changed in between. The replaced wording stays in version history. Each person has one waiting suggestion per article.
- Editors are not notified yet: new discussion notes on articles do not send notifications today.
- Needs `20270102110000_article_suggestions.sql`, after `20270101223200`; follows the Project Tools switch.

### Read more under published work
AUS-363: a published commentary or article ends with up to five pieces from other public projects that list their works: the same displayed byline first, then the same chapter, the same book and the newest. The ranking does not infer account identity across projects; only visible publications can affect the results. Migration 20270102090100. Open: order by views or likes, and match religion and hashtags.

### A shared page names its public project
AUS-363, #72: a commentary or article shared by link shows the project it comes from, with a link to the project's public page, while that project is public. Both the author and owner must approve the new wording for that exact link. Older links and cached older forms remain unnamed; a private project is never named. Migration 20270102090000. Open: Unlisted or Public choice, view counts, Read more and project likes.

### A failed project save from a section is brought into view
#332: when a project started from a section cannot be saved, the page now scrolls to the message and focuses it, as it already did for a project started from a passage. Found by the review of #925. No migration.

### Footnotes in commentary no longer move the reader
#332: choosing a footnote number in the commentary panel moves that panel only and highlights the note. Before, it also moved the reader, by about 370 pixels on desktop and 310 on tablet. Footnotes in the reader's own text work as before. No migration.

### Suggested edits to commentary (#154) — switched off
- A project member who can reply, but not change someone else's commentary, can choose **Suggest an edit** and send new wording with an optional reason. The author or a project admin sees the changes marked and accepts or declines them. The note never changes until then.
- Accepting is refused if the note changed or its suggestion was resolved in between. Withdrawal only removes your still-waiting suggestion, never an ordinary reply or a settled edit. The replaced wording stays in version history.
- A suggestion is accepted or declined as a whole, one waiting suggestion per person for each note. Articles and translations are not covered yet.
- Version history no longer says formatting changed when only words did.
- Needs `20270101223200_commentary_suggestions.sql`; follows the Project Tools switch.

### Leave a shared project
AUS-240, #278: a collaborator can leave a project under People. A confirmation says that access ends and that their work stays with their name. Owners do not see it, and the database refuses them until ownership can be handed over (#236). Removing one's own work while leaving waits for the policy wording (#281). If the answer is lost, the page says it could not confirm, never that the person is still a member; trying again settles it. Leaving also clears the project as the active one and ends its notifications. Migration `20270101221500_leave_project.sql` (renumbered for chronological application). Open: migration, QA and release.

### Simpler share form
AUS-363, #72: sharing a commentary or article now asks for an Author name, filled in from the public profile, and has one Hashtags box with removable tags in place of separate project and religion boxes. A private profile's name and a private project's name are never filled in. The share sheet uses the same box. No migration. A share link keeps up to two hashtags for now. Open: Unlisted or Public choice, view counts, Read more and project likes, which need database changes.

### Shared timelines show a picture
#695: the link preview of a shared timeline now draws the timeline, with up to four dated events from the first to the last. Maps already draw their places and routes, and projects show their logo. Arabic titles on every share card now read in the right word order; the words were reversed. No migration. Publishing maps and timelines stays off. Open: QA and release.

### Guide previews can show a picture
AUS-307: when a guide has its own picture, its link preview shows that picture beside the title, category and DX mark. Guides without one keep the plain card. Pictures go in `public/guide-pictures` and are listed in `lib/guide-pictures.ts` with a description; a test checks their size and shape. No picture is added yet. No migration. Open: pictures, QA and release.

### Reader text size follows the visible language (#26, #426)
One Text size slider controls the visible language, or both when linked; separate sizes retain independent values. Original-only, English-only, and bilingual chapter and section readers share the same controls. No schema change.

### Architecture and release metadata reconciliation (#152)
Correct the shipped-state documentation, preserve published changelog IDs and RSS dates, and distinguish weekly changelog entries, deployment tags and package metadata. Regression checks only; no public release-history change.

### Import spreadsheet requests use the shared same-site check
#444: preview, import and undo had their own older copy, which refused real requests when the server sees a different address from the browser. They now use the same check as exports and reading marks. The browser test for importing matches the current buttons and the Past imports list. No migration. Open: QA and release.

### Two free PDF exports a month, ready for the Pro launch, off (#806)
When switched on, a Free account can download two finished 7 × 10 inch book PDFs each calendar month with a Created with DrashX line on the copyright or title page. Previews, failed builds, the same unchanged book again, Word and EPUB are not counted, and Pro is unlimited. Off until the Pro launch is approved. Each build holds its own place, a whole section-based work is counted only for a request from a DrashX page, and a daily fingerprint-removal job is scheduled only on databases where the scheduler is installed. Needs migration 20270101033500.

### Counts of how often each area is opened, off (#812)
Site admins will be able to see which broad areas, such as the Reader or Maps, are opened most, from daily totals our own server keeps. No cookie, outside service or details about readers, and refusals are respected. Nothing is counted until the privacy text in docs/feature-use-counts.md is reviewed and approved. Needs migration 20270101033400.

After Dot's review: only people with a current yes to analytics are counted, and only in production. Works read by section, such as the Quran, count in Reader, Project editor and Export like works read by chapter. A daily job can delete old days even when counting is off, once the database scheduler is installed and verified. A week under 10 is left out of every sum, so comparing reports cannot reveal it.

### Likes on published work (#271)
Readers can like a published commentary or article once and take it back. Authors see their own totals and choose whether others do. Nobody sees who liked a work. Limited to 30 a day, cleared when the work changes or is unpublished, and switched off until approved.

After Dot's review: a request made while likes are off, or that cannot become a like, stores nothing. Works published without a name never show a total to anyone but their author. A like or a setting also waits for any of the three switches, so none is saved after one goes off.

### Phone reader and Research follow your place and your religion
On a phone, the text above the half-open commentary sheet scrolls, on into the next chapter, and closing the sheet keeps the place reached. Verse text in a project no longer touches the right edge of its card. The Research tab and its timeline keep to the religion of the project or the reader: a Christian project keeps Tanakh and Jewish history and leaves out beliefs only another religion holds. Include other religions, in the Research filter, shows them all.

### Sources stay whole when a release is rolled back (#156)
Groundwork for essays, editors, translators, series and SBL style in project sources. This version reads, shows, edits, prints and keeps that data, and now offers it for new sources (`NEWER_SOURCES_OFFERED`). A stored source it cannot understand is named on the Sources page and in the export preview, and every save keeps it exactly as it was. No database change. Open.

### Word imports keep their tables
Importing a Word manuscript keeps tables as tables, up to 8 columns and 50 rows each; a longer table becomes several. Merged cells become separate cells, and footnotes, Hebrew and heading rows are kept. Linked to #167.

### Jaredites on the timeline (#695)
The Book of Mormon set is complete at 300 events. It adds 67 events from the book of Ether, one about Coriantumr after the war, and 11 from Jesus’ visit to the Nephites. The Jaredite events say “Unknown” and use an approximate editorial 2200–600 BCE grouping, with the historical source’s differing period explained in Sources. The registry migration `20270101033200_timeline_jaredites.sql` must run before the release. Open.

### Retired notification functions
Removed 15 superseded database notification functions and three unused private helpers. Current notification views and stored content are unchanged.

### Unknown dates in their own time on the timeline (#695)
An event whose exact date is unknown appears within its supported historical period; expanded cards explain the period, and open-ended periods do not invent an end year.

### Measurements in US and UK/metric units (#789)
Sourced size ranges now show separate US and UK/metric units, distinguishing dry and liquid volumes. Selected lengths and vessels have illustrative scale drawings; unverified coin photographs remain excluded.

### Reading edition order by collection (#59, #60, #61)
Choose a reading edition and up to four fallbacks for each collection and, optionally, each project. These choices affect only your own reader view, never the manuscript or other readers. Signed-in ranking preferences require the new private account storage; without it, options explain that the order lasts only while the page remains open.

### Copied bibliographies keep their italics
Copy bibliography and Copy citation in Project tools > Sources now carry italics and hanging lines into Word, Google Docs and email, with plain text for everything else. Linked to #157 and #166.

### Paste citations into Sources
Project tools > Sources has Paste citations: add many sources at once from BibTeX or RIS, pasted or as a file, which Zotero, EndNote, Mendeley and library catalogs can export. Repeats are skipped, and entries or details that cannot be used are named before saving, and more than the list has room for is said at once. Linked to #156 and #332.

### Essays, editors, translators and series in sources
Project sources can be an essay in a book, with editors, translators and a series, and a book can be filed under its editor. All three citation styles print them. Less common fields sit under More details. Linked to #156, #166 and #332.

### SBL citation style
Project sources can be printed as an SBL bibliography in PDF, Word and EPUB: italic titles, hanging lines, a dash for a repeated author, and a city only for books up to 1900. Cite a source in a footnote can write the full SBL note. Hebrew names with a comma now print in the right order in every bibliography style. Saved sources and written text are not changed. Linked to #156 and #332.

### Sub-terms in the subject index
In Export, a line that starts with a hyphen puts a sub-term under the entry above it, and lists only places that mention both. Word now indents second-level lines in the contents page and indexes, as PDF and EPUB already did. Linked to #198 and #332.

### Passages across chapters in the Scripture index
The printed Scripture index now lists a passage that runs into a later chapter, such as Genesis 1:1-2:3, in PDF, Word and EPUB. Hebrew ranges like א:א–ב:ג are no longer listed as the wrong passage. The export check also reads both ends of such a passage. One it cannot read in full, such as Genesis 1:1-2:3a, is left out and named there, never listed as a shorter passage. Linked to #197.

### Unused planning code removed
Six early planners that finished features replaced, the retired verse of the day's data, and a few exports nothing used are gone. Old verse-of-the-day links still open Resources.

### 201 more Book of Mormon events on the timeline (#695)
The timeline now follows the Book of Mormon’s own story from 600 BCE to 400 CE, dated by the book’s own count of years as George Reynolds worked it out in 1888. Every event is marked as a traditional or approximate date, filed under Latter-day Saint, and linked to its verses. Needs migration 20270101032700.

### 105 more Christian events on the timeline (#695)
The timeline gains 105 sourced events, most from 1602 to 1799, and seven from 1814 to 1850. One specific attack entry is withheld pending a broader contextual treatment. Needs migration 20270101032600.

### 65 more early church events on the timeline (#695)
The timeline gains 65 sourced events, most from 95 to 324, and a few on the later discovery of early Christian books and art. Uncertain dates and legends are marked as such. Needs migration 20270101032500.

### Articles at the beginning or end (#220)
An article can now sit at the beginning or the end of its project, book, chapter or portion, from the article's options. Exports follow it: project articles at the end print after the last book. Article headings stay with their text in PDFs, and the article options menu is no longer cut off in the side panel.

### Compare plans beside collaborator invites (#230)
Once someone has joined a project, its owner sees a Compare Free and Pro link under the invitation form. It is information only: invitations and access stay the same, and owners with Pro do not see it.

### Embed public commentary (#202)
Share on a published commentary has Copy embed code. Another site can then show the approved copy in a frame with a link back. The framed page has no scripts and no account access, and it is gone at the next load after unpublishing. Every other page still refuses to be framed.

### Invite someone from their profile (#71)
Project owners see Invite to project on a public profile. It lists only projects the person is not already in, and sends the same invitation as the project's People page. Needs `20270101032200_profile_invite_projects.sql`; the button stays hidden without it or while invitations are off.

### Resolved notifications (#65)
The filter on Notifications has a Resolved only switch, so settled replies can be found again. Needs `20270101032100_notifications_resolved_filter.sql`; the switch stays hidden without it.

### A shorter profile editor
AUS-239 (#574): the profile editor has fewer sections. Language, religion and interests are together under "About you". Everything that decides what others see is now one list in Privacy, "Show on my profile", including religion, bookstore and project titles, which used to be in other sections. Project names to choose from open only when project titles are on. Clearing a religion or tradition also ends its public choice, so one added later stays private until it is shown again; other saved choices do not change. No migration. Open: QA and release.

### Keep word-card references focused on desktop (#351)
Changing the book filter no longer switches the active word when a shorter result exposes scripture underneath the pointer. Explicit clicks, keyboard navigation, hover-only lookup and dismissal remain available. No database migration.

### Word references by book (#351)
The References tab of a word card says how often the word occurs in each book and can show one book at a time. Counts and matches stay inside the work the word came from, in passage order. On phones the last lines of a half-height word card can now be scrolled into view. Needs `20270101031900_word_reference_books.sql` before the code.

### English verses beside the right Greek (#136)
At Matthew 23:13–14 and Philippians 1:16–17 the World English Bible follows another order than the Greek text, so each English verse stood beside the wrong Greek one. They now match in the reader, guides, exports and offline copies. The Luther, Reina-Valera and Van Dyck texts had the same mismatch in Philippians and are fixed too. Wording, notes, links and project translations are unchanged. Needs `20270101031800_web_verses_beside_their_greek.sql`.

### Choose once whether to publish your profile (#375)
The first time you open a private Profile, DrashX asks whether to publish it and show it in search. The question lists exactly what would become public. Keep private, Close and Escape all keep it private, and it is not asked again. Anyone whose profile is or was public is never asked. Migration 20270101030000 adds the saved answer and an off switch: private.profile_publish_prompt_controls.enabled stays false until the release owner turns it on.

### Timeline: the Reformation from 1517 to 1600 (#695)
105 new events, from Luther before Cardinal Cajetan to Robert Browne: debates, church orders, Bibles and hymnbooks, and people put to death by Catholic and Protestant governments alike. Each has exact quotations from Schaff’s public-domain histories; views and counts that are his are attributed to him.

### Church history from 1296 to 1545 on the timeline (#695)
The timeline gains 120 events from church history, among them the end of the Templars, the popes at Avignon, three rival popes and the councils that replaced them, the Hussites heard at Basel, union attempts with the Greek, Armenian and Coptic churches, Savonarola’s Florence, the first bishops’ sees in the Americas and Thomas More’s Utopia. Dates that sources disagree on are marked approximate.

### Jewish history from 118 to 1290 on the timeline (#695)
The timeline gains 110 events from Jewish history, among them the end of Hadrian’s bans, Rome’s tax on the patriarch’s funds, the closing and reopening of Babylonia’s academies, the councils of Spain and France, crusader attacks and the communities that survived them, Maimonides’s letter to his translator and England’s Jews before their expulsion. Dates that sources disagree on are marked approximate.

### Church history from 595 to 1282 on the timeline (#695)
The timeline gains 91 events from church history, among them the exile of Pope Martin, the founding of Fulda and Corvey, the death of Cyril in Rome, Bishop Wazo's call for toleration, the first and only English pope, England's closed churches under King John and the letter to Prester John. Dates that sources disagree on are marked approximate.

### Islamic history from 1499 to 1881 on the timeline (#695)
The timeline gains 77 events from Ottoman, North African, Mughal and Persian history, among them the fall of Rhodes, Cervantes in Algiers, the explosion at the Parthenon, Nadir Shah in India, the blinding of Shah Alam II and Morocco's treaty with the United States. Dates that sources disagree on are marked approximate.

### Jewish history from 1621 to 1845 on the timeline (#695)
The timeline gains 62 events, among them the Whitehall meeting on letting Jews live in England, the death of Spinoza, the opening of Amsterdam's Portuguese synagogue, the expulsion from Prague, Mendelssohn's Jerusalem and the first laws that gave Jews equal rights. Dates that sources disagree on are marked approximate.

### Islamic history from 717 to 1269 on the timeline (#695)
The timeline gains 58 events, among them the Nilometer on Rawda island, the first Muslim landing in Sicily, the taking of the Black Stone from Mecca, the public lessons in Cairo, the castle of Alamut, the truce of Saladin and Richard I, and the repairs made in Jerusalem by Baybars. Dates that sources disagree on are marked approximate.

### Jewish history from 640 to 1037 on the timeline (#695)
The timeline gains 44 events, among them the move of the Kalonymos family to Mainz, Saadia's quarrel with the exilarch, the closing of the academy at Sura and the Khazar king's answer to Hasdai ibn Shaprut. Dates that sources disagree on are marked approximate.

### Christian history from 1049 to 1514 on the timeline (#695)
The timeline gains 74 events of medieval Christian history, among them the start of Cambridge University, the friars sent to the Mongols, the first archbishop of Beijing, the English law against the Lollards, the Compacts of Basel and the printing of the Complutensian New Testament. Each one quotes its source, and dates that sources disagree on are marked approximate.

### Jewish history, 1140–1511, on the timeline
Adds 51 sourced events to the timeline: scholars from Abraham ibn Ezra to Abravanel, charters and expulsions, the Paris disputation, the plague years, and the Reuchlin dispute over Hebrew books. Issue #695.

### Christian history, 107–583, on the timeline
Adds 46 sourced events to the timeline, from Ignatius of Antioch to Gregory of Tours: early writers and martyrs, church councils, monastic life, and the end of Roman rule in the West. Issue #695.

### Christian history, 604–999, on the timeline
Adds 42 sourced events to the timeline: the English mission from Bede's own history, the image and Eucharist debates, and Christianity among the Slavs and in Scandinavia. Issue #695.

### Private project tags (#262)
Commentary and articles can be tagged from their editor options. Tags stay inside the project: they never appear while reading, in published pages or in exports. Choose Tag as the search type to find everything with a tag.

### Separate reading settings for phone and computer (#47)
A signed-in account now keeps one set of reading settings for phones and one for computers and tablets, so larger text or a dark theme on one no longer changes the other. Both start from the settings you already have.

### Export from one verse to another (#200)
The chapter range in Export now has an optional first and last verse, so a selection can begin in the middle of one chapter and end in the middle of another. PDF, Word, EPUB, USFM and USX all follow it, in the project's own verse numbering. Leave the verses empty to export whole chapters, as before.

### Try again when a page is stuck (#446)
The notice after a page has not opened for 45 seconds now has a Try again button that opens it with a full load. The offer goes away as soon as you open another page, go back, or the page arrives late, so it never pulls you off the page you are on.

### Fewer database reads on every signed-in page (#452)
The agreement check downloaded the full Privacy Policy on every page and every link fetched ahead. Each server now remembers the published version for one minute. The memory may only confirm someone is up to date; any other answer is read again, and each person's own record is always read.

### Admin keeps keyboard focus (#430)
Marking an internal account or closing a message report no longer drops keyboard focus. Date ranges read 7, 30 and 90 days and 1 year, and long daily counts scroll in their own area.

### Find & Replace searches the original ASV text (#677)
Projects based on the American Standard Version can now find and replace in verses they have not edited, as JPS and WEB projects can. Verses the ASV lacks are counted, never filled from another edition. Run migration `20261231133000_find_replace_asv_source.sql` first; until then the search covers saved wording only and says so.

### Browse: a visible Sections label (#434)
The link beside Books shows the word Sections on phones and Works by section on wider screens, instead of an icon alone. No database change.

### GitHub #789: Weights, money and calendar
Resources has a new page explaining 79 ancient weights, coins, measures, months and festivals, each with its size or rule, passages and sources. Search finds them by any of their names, and a shared name such as "pound" lists every match. Unknown sizes are said to be unknown, and no modern prices are given. No migration or flag.

### Replace your own edits from an import, and undo earlier imports (#444)
- When a row in an imported translation differs from one you saved yourself, the review shows the two side by side. Select **Replace my edit**, or replace all of them. Other people's translations and any with footnotes are never replaced.
- A corrected file can keep its source IDs.
- **Past imports** lists your last 20, and each can be undone. Undo puts replaced wording back.
- Needs migration `20270101010000`. Importing itself is still switched off.

### Recommendations on public project pages
A public project page now shows the same "Recommended for you" list as a public profile: up to four people and four other projects, beside the page on a wide screen and after it on a phone. Issue #576, AUS-350.

### Site-wide UX audit (AUS-371 to AUS-374, #426–#429)
- The local audit checked 69 addresses at four sizes, 306 delayed taps and 115 menus/dialogs; findings, coverage and exclusions are documented in `docs/qa/ux-audit-2026-12-31.md`. The fixes are in AUS-368.
- Sign-in browser test repaired; sweep script available at `scripts/ux-audit-sweep.mjs`.

### Taps answer sooner (AUS-368, #446)
- Opening a verse on a phone and flipping a switch reduce page-wide restyles. On a slowed test phone, opening a verse took about 280 ms, down from about 380 ms.
- **Edit avatar** opens its window straight away on a slow connection, with **Try again** if the download fails.
- Removed **Live preview** from the profile form on phones and tablets. It jumped to the preview directly beneath it.
- Two local checks: `scripts/tap-feedback-sweep.mjs` and `scripts/overlay-focus-sweep.mjs` measure tap feedback and Escape/focus behavior.

### Less work on signed-in pages
Signed-in pages no longer fetch rarely followed pages in advance. Each of those fetches repeated the account checks.

### Share cards for maps and timelines
A published map or timeline now has its own preview picture, link details and Share button. The picture shows the places and routes, or the first events in date order. Removing public access also removes the picture and share details.

### Maps open sooner
The Maps page now opens with the map and its first 16 places, and loads the rest behind them. If the rest cannot load, the page says so and offers Try again.

### Clearer names for screen readers
On phones, the full-screen commentary editor keeps its name for screen readers. A new check confirms that every verse action names its passage when several chapters are open.

### Component comparison refreshed
The list of designed components is compared again with the code of 1.0.22, with a map from the sheet's colors and shapes to the app's shared roles and a short list of duplicates to merge next. Independent QA matched all 137 current sheet IDs/names and regenerated the current component registry; the status table is not a new visual audit. Documentation only.

### Loading screens match their pages
Settings, Notifications, Articles and Export now show their title at once and keep the same frame and columns while they load. Project pages no longer wait for a second membership check before drawing.

### Translation checks find punctuation slips and link to every verse
Translation checks now also look for extra spaces, missing or repeated punctuation, repeated words, unmatched brackets and mixed quotation marks in the verses a project has edited, for one chapter or a whole book. Every finding links to its verse, and one check can be shown at a time. Issue #183, AUS-358.

### Compare two saved versions
Version history can now compare any two saved versions of the same verse, commentary or article, as well as a saved version with the current wording. Issue #186, AUS-359.

### User Guide matches the current screens
The User Guide now names every tool in Resources, explains two and three panes in the editor, and says where Move up and Move down are for commentary and articles. Issue #586, AUS-345.

### Jewish history 225–1103 on the timeline (#695, AUS-237)
Adds 58 sourced events: the Talmud academies, Roman and Visigothic laws, the Jews of Medina, the Geonim, and early Spain, France and Germany. Follows the Muslim empires batch. One ids-only migration, 20261231125000. No interface change.

### Muslim empires on the timeline (#695, AUS-237)
Adds 73 sourced events, 1514–1911: the Ottomans, North Africa, Mughal India, Egypt, the Sudan and Abdelkader's Algeria. Follows the Jews of Poland and Russia batch. One ids-only migration, 20261231124000. No interface change.

### Jews of Poland and Russia on the timeline (#695, AUS-237)
Adds 103 sourced events, 1113–1913, from Simon Dubnow's three-volume history: charters and expulsions, rabbis and books, Hasidism, the Pale of Settlement, the pogroms and early Zionism. Every date is in a quoted sentence. One ids-only migration, 20261231123000, must run with the release. No interface change.

### Project glossary notes and tags
Glossary terms can carry a note and tags, and search covers terms without vowel points, translations, notes and tags. Closing the form returns the keyboard to the button that opened it, in the glossary, style guide and sources. Readers see terms without edit controls. The tool stays behind the project tools switch (AUS-336, #184).

### Missing text checks
Translation checks now list verses saved with no text, verses with no translation, and places where a project does not line up with its base edition, for one chapter or a whole book. Each verse is a link straight to it in the editor. Checking never changes text, and the tool stays behind the project tools switch (AUS-335, #185).

### Article references and footnotes
Articles can now link to another article in the project from the caret, with the same icon-only Insert article reference and Add footnote tools as commentary. Footnote numbers in an article lead to the note and back. Titles refresh on save, a deleted article is named before saving, and PDF, Word and EPUB keep the words without a private link. Needs migration `20261231121000_article_references.sql` after the article tables migration (AUS-334, #285).

### Skeletons instead of the "Opening page…" pill
AUS-312: when a page or a tab takes longer than 150 ms, its shape is drawn in place of the old content. The pill at the top and the small spinner inside tabs are gone. It covers every link and script that changes page, through Next's `instrumentation-client.ts` navigation hook. The header, rail and bottom bar stay in use, the old page stays underneath (drafts and scroll position survive), and a quick page shows nothing extra. Saved marks, saved passages and word references also show rows instead of "Loading…" text. No migration or flag.

### Phone sheets keep their Close button in view
AUS-314 (#498): the title and Close button of the Projects, Profile, More and profile card sheets no longer scroll away on short screens. The Reader options popover stays inside an 800 px high window. The reported iOS case (Reader options sheet) was already fixed by the shared dialog. Removed the account menu's unreachable phone and rail versions. How to move another sheet: `docs/qa/aus-314-sheets.md`. No migration or flag.

### Unknown analytics answers stay off
AUS-313 (#447): checked frame by frame that no privacy notice appears for someone who already answered or accepted; the blinking popup was fixed in #591. One gap closed: when the answer kept with an account cannot be read, that page asks nothing and counts nothing, even if this browser holds an older yes. No policy text, migration or flag change, and analytics stays off.

### Replies are written where they belong
(AUS-317, #571) Choosing Reply in commentary or an article discussion now opens the one reply box right under that reply, instead of at the end of the thread. Choosing another reply moves the box and keeps what was typed; Cancel returns to the reply. No migration.

### Browse opens on your religion, whichever it is
(AUS-318, #448) Books already opened on the project's religion, then your own, with one way back to the others. It missed people who chose Islam, or Latter-day Saint, in their profile; it now uses the same rule as the Timeline. Looking at another religion changes no setting. No migration.

### Long articles always show their count
(AUS-321, #282) An article longer than your current limit always shows its character count, not only near the limit. The 50,000 (Free) and 150,000 (Pro) limits are built and tested, and stay off until the switch in `private.article_limit_controls` is turned on. No migration.

### Tables in articles
AUS-322 (#284): the article editor can insert a table, with a heading row, on Free and Pro. Tab moves between cells and adds a row at the end; one button adds or deletes rows and columns. A table holds up to 8 columns and 50 rows, and its text counts toward the article limit. Wide tables scroll on their own on a phone. In a PDF a long table continues on the next page with its headings repeated; Word and ebook files keep real tables. Needs migration 20261231100000 before the release; until then saving a table fails and the draft stays.

### Settings sections and shorter account lists
AUS-319 (#573). Each Settings section has its own address, so a reload or shared link opens the same one. Log out stays in place on wide screens. Follower and referral counts are one line each, the referral code field is gone because Copy referral link already gives it, and Legal lists Request account deletion. The loading outline matches the page. No permission, privacy or password change.

### Project page: fewer repeats
AUS-320 (#575): Copy link, Share and Make private stand in one row, without the address, which appears only if it could not be copied. The Pending invites card is hidden only when no current or previous invitations or loading errors exist. The link beside Latest update is named Manage announcements, like the section it opens, and that section's row is the same height as Visibility.

### Lighter timeline page
AUS-323, #695: the timeline page carries only what a closed card, the filters and the year search need. An event's longer text, sources and verses load when its card opens, with a held place, a message and Try again if that fails; they are kept while the site is open. Words are now looked for on the server, in titles, texts and source names. The page is 97 KB compressed instead of 198 KB with the same 1,022 events, and has room for 2,300. No migration or switch.

### One search in the header
AUS-328, #578: the separate Browse books button beside the desktop search is gone, with the book browser it opened there. Library and the chapter picker in the reader lead to the books, and typing a chapter still opens it.

### Smaller avatar in the desktop sidebar
AUS-330, #774: the head-only avatar beside Profile in the desktop sidebar is 20px, the size of the icons around it, open and collapsed. The phone bar and every other avatar stay as they were.

### Checks for import review and credit roles
AUS-331, #583 and AUS-333, #378: a browser test now holds two finished features in place. After a review, the import page moves to the result, keeps the chosen file and saves nothing. Export credits use one role box that suggests only the roles of that project.

### Open a finished PDF on a phone
AUS-332, #435: after Build preview, phones show Open PDF beside Download. It opens the same finished file in a new tab without building again, and disappears when settings change or a new build starts. Tablets and computers keep the preview in the page.

### One error message, with a way forward
AUS-326, #432: a form that comes back with an error now shows one message, beside the form, in view and focused, instead of the same words twice. This covers project details, access changes, invitations, new projects and passwords. Expanded commentary shows its error once as well. A failed Undo of an unfollow or unblock and sources that did not load now offer Try again, and a timeline that could not load more says so beside its button.

### Secondary buttons all come from one place
AUS-327, #565: the remaining hand-made edit, save, cancel, undo and clear buttons, in settings, project details, translation names, footnotes, book credits, export book choice, Scripture search and the reader, now use the shared button, with the same hover, focus ring and 44px target. The contributor tag and keyboard shortcut keys use the shared tag. A check stops new hand-made ones.

### A wrong field looks wrong
AUS-325, #497: a text box with a problem now has a red outline, and its message sits right under it and is read with it. The shared field does this by itself. It is used for notebook names, note passages, edition details and resetting a password.

### 1.0.19 combined candidate — local verification in progress
AUS-237: 232 net new sourced dates, independent source review and duplicate exclusion, bounded chronological browsing, full-catalog search and year jumps, no unnecessary map payload on Timeline. Local response budget described in `docs/qa/aus-237-next-history-source-review.md`. AUS-300: notebook hierarchy with stale-editor safeguards across container rename/deletion and legacy citation preservation. AUS-271, AUS-302–305, AUS-308–311 and AUS-235 combined on the current public 1.0.18 base. No production activation or release yet.

### 62 more events of Islamic history
AUS-237 (#695): from the wars of Abu Bakr (633) to Muhammad Abduh (1905): scholars, poets, Sufi teachers, dynasties and battles. The timeline registry now has 1,015 events; a duplicate already-covered Uhud event was omitted. Every event quotes its source word for word (Nicholson, Muir, Lane-Poole). Needs the migration `20261231090000_timeline_more_islamic_history.sql` before the code. Not live yet.

### 170 more events of church and Latter-day Saint history
AUS-237 (#695): 115 events from Justin Martyr (165) to the Union of Brest (1596), and 55 of Latter-day Saint history from 1831 to 1907. The timeline now has 953 events. Every event quotes its source word for word (Kurtz's Church History, Schaff, Joseph Fielding Smith, Linn). Dates that are traditional or debated, such as Patrick in Ireland and the baptism of Clovis, are marked. Needs the migrations `20261231070000_timeline_earlier_church_history.sql` and `20261231080000_timeline_more_latter_day_saint_history.sql` before the code, so the new events can be copied into projects.

### Notebooks that hold notes
AUS-300: a private notebook is now a name and an optional description, and holds any number of notes. Each note keeps its own passages and source, can move between notebooks, and stays in My notes without one. Deleting a notebook keeps its notes. Existing notebook names become notebooks and no note is changed. Needs migration `20261231060000_notebook_containers.sql` before the code. Verified with the schema test and `scripts/verify-research-notebooks-browser.mjs` at 320, 390, 768 and 1280.

### Family tree
AUS-271 (#332): a new page at `/research/family-tree` opens on Adam and shows one person at a time with parents, partners, children and siblings, and a folded path back to Adam. 1,824 parent links come from the STEPBible file we already credit, plus Quran and Book of Mormon families read from the bundled texts. Every link has its verse. After Dot's source review each passage was checked: plainly worded links are stated, 344 less plain passages were read by hand, inferred links are marked uncertain, and 193 links no passage supports are held back. Unnamed parents and groups never make a line or siblings, whatever the link's note (Appaim, whom the source files as a people, is one man in 1 Chronicles 2:30–31 and is corrected), and Martha, Mary and Lazarus stand as siblings without an invented father. Differing accounts, such as Terah and Azar, stand side by side. Search tells namesakes apart, and a filter by text counts who it hides. People in the Encyclopedia link to it. No migration or flag. A Timeline view sorts 3,139 people into the eight periods the source names, outlines the open person's line, and lists people without a line from Adam as "Unlinked in this period". It shows no years. Still open on the ticket: adding people to a project.

### Sidebar: grid icon for Resources, pin above Profile and Settings
AUS-305: Resources has the four-square icon everywhere it appears. The button that pins Resources to the sidebar is a thumbtack right above the line over Profile and Settings, named "Pin resources to sidebar". Without a project, Profile now stands below that line too, as it does in a project. Pins already chosen stay. No migration. Checked with `verify-global-navigation-browser.mjs`; `docs/qa/aus-305-sidebar.webp`.

### Article cards take one row
AUS-303: in the reader's Articles panel each article is one row: the title, a chevron and the options menu. The chevron opens the preview under the row, with a small "Preview" label inside. Move up and Move down are now in the options menu, as on the article's own page, so a long title keeps its room on a phone. No migration. Checked with `verify-article-title-ui.mjs --controls`; `docs/qa/aus-303-article-card.webp`.

### The reader's panel on phones, and its keys
AUS-235, fourth part: on a phone the panel now rises from the bottom over half the screen, with the chosen verse above it. Drag its bar up, down or away, or press it to change the height, which this device keeps. Writing, articles, maps and reviews use the whole screen, and closing returns to the same place in the text. Ctrl or Command + . opens and closes the panel at every width and takes the focus along. Help tips no longer show behind an open panel. No migration. Checked with `verify-reader-panes-browser.mjs`; `docs/qa/aus-235-phone-panel.webp`.

### A larger map or timeline, and back
AUS-235, third part: Enlarge in the middle pane shows the open place or event over the text; the arrow or Esc goes back. Beside it stands one narrow strip with the verse, Notes and Commentary, for writing while you look. Going back restores the panes, tab, widths, scroll position, focus and unsaved words. On tablets the end of the side panel no longer sits under the bottom bar. No migration. Checked with `verify-verse-research-browser.mjs` and `verify-research-notebooks-browser.mjs`; `docs/qa/aus-235-large-view.webp`.

### The reader keeps its layout
AUS-235, second part: a panel closed beside the text stays closed after a reload, in every chapter, and is closed from the first paint. Pane widths, two or three panes and the middle view were already kept. Choosing a verse opens the panel at its kept width; a link to commentary, an article or a review opens it without changing the kept choice. Under 1440px three panes become two and return with the room. No migration. Checked with `verify-reader-panes-browser.mjs`; `docs/qa/aus-235-kept-layout.webp`.

### The chosen verse across the panes
AUS-235, first part: with a map or timeline beside the text, choosing a verse fills every pin the verse names and marks the events that cite it, without a page change or a jump in the text. A timeline already open moves to the verse's event and is not loaded again. Pressing a place or event marks its verses in the text with a soft gray and a dot, and says so to screen readers; closing it takes the marks back. Archaeology and textual variants are not included, because no published data lists them by verse. No migration. Checked with `verify-verse-research-browser.mjs`; `docs/qa/aus-235-synced-selection.webp`.

### View menu, three panes, and commentary from two passages
AUS-304, AUS-302: a "View" button in the reader chooses 2 panes or 3. The middle pane shows Research, Notes, Map, Timeline, a second passage or Resources, can be resized and closed, and is kept on the device; commentary always stays on the right. It needs a window of 1440 px or more; below that the menu says so and the tabs stay. A verse chosen on the map, timeline or second passage opens its commentary without moving the text. On Two passages, any verse on either side opens the open project's commentary, research and notes, as a sheet on phones; a draft waits on its verse. The paragraph signs פ and ס stay on the line of the word before them. Text typed in a passage box while a chapter loads is no longer lost. No migration. Checked with `verify-reader-panes-browser.mjs`, `verify-verse-research-browser.mjs` and `verify-hebrew-display.ts`; `docs/qa/aus-304-view-menu.webp`.

### Independent source audit for later timeline additions
AUS-237: independently checked all 392 original book quotations for the 230 newly added events, corrected identified date and description discrepancies, and introduced separately located original factual summaries as supplementary evidence. See `docs/qa/aus-237-later-history-source-review.md`. Local only; release pending.

### Research tab: own religion, filter, credits with each entry
AUS-301: related passages in the reader's Research tab stay within the scriptures of the project's religion, then the reader's own. Without a chosen religion a Hebrew Bible verse shows Hebrew Bible passages only, and a New Testament verse shows both. A filter on the right shows any of People, Places, Events and Related passages, and is kept on the device. The block of credits at the end is gone: each passage names its source and license, each person or place links to its sources, and the full credits stay on the Attributions page.

### Church history from 1600 to 1881 on the timeline
AUS-237 (#695): 82 events from Giordano Bruno to the start of Christian Endeavor, such as the King James Bible, the Thirty Years' War, Dort, Westminster, the Quakers, Pietism, the Old Believers, Methodism, missions to India, China, Uganda and Greenland, the church in America, Lourdes and the First Vatican Council. Dates come from Kurtz, Bacon, Arnold and Schaff; Kurtz and Bacon are newly listed as sources, with the view each writer held. Every quotation was found in the books. Codex Sinaiticus notes that the monastery calls it a loan and not a gift. Migration `20261231030000_timeline_later_church_history.sql` registers the ids.

### Later Islamic history on the timeline
AUS-237 (#695): 58 events from the founding of Timbuktu to 1898, such as the first Mongol ruler to become Muslim, the start and growth of the Ottoman state, Islam in China, Java, Sulu, Kashmir and Hausaland, and the Sanusi order. Dates come from Arnold, Gibbons and Snouck Hurgronje; the last two are newly listed as sources. Every quotation was found in the books, and dates that are rough, traditional or disputed are marked approximate. Needs `20261231020000_timeline_later_islamic_history.sql`, which only adds these events to the registry.

### Jewish history after the Second Temple on the timeline
AUS-237 (#695): 90 events from the fixed calendar of 359 to 1873, such as the Babylonian Talmud, the Geonim, Rashi, Judah Halevi, Maimonides, the expulsions from England, France, Spain and Portugal, Safed, Shabbetai Zvi, Hasidism and emancipation. Each has two or three sentences, categories, event types and, where a place is known, its region. Dates come from Graetz, whose volumes 3, 4 and 5 are newly listed as sources; every quotation was found in the books, and dates that are only roughly known are marked approximate. Needs `20261231010000_timeline_later_jewish_history.sql`, which only adds these events to the registry.

### Guests can write beside a verse
AUS-292: a visitor without an account can write commentary and notes beside a verse. The words stay in that browser; nothing is sent and no account is made. The first save says so once and offers a free account; later saves only show a small count that can be hidden. Drafts can be edited, copied and deleted, and a change in another tab arrives by itself. After signing up, the owner of a private project is asked once whether to import them, with a review first: commentary goes to the project, notes go to the private notebook. Skip is remembered, with a way back in the Notes tab. A draft leaves the browser only after its import is confirmed, and trying again never adds it twice. Off until `DRASHX_GUEST_READER_DRAFTS_ENABLED=1` and `private.guest_reader_import_controls.enabled`. Migration `20261230230500_guest_reader_import.sql`. Open: migration, QA, both switches and release.

### First-visit tips
AUS-299: on the first visit, the reader, map, timeline and project editor each show two to four short steps in a small card that points at the control it describes, with "1 of 4" and Next. Guests see them too. Nothing is dimmed, blocked or moved, and using the control itself also moves on. The card can be closed, and "Hide all tips" turns off the rest. A step whose control is not on the page is left out. "Reset screen tips" is in Settings, under Help. A project that was just created keeps its own welcome instead. Kept on the device; no request or database change. Open: QA and release.

### Pin Resources to the desktop sidebar
AUS-294: "Customize" in the desktop sidebar opens a short list where up to five Resources, such as Maps, Timeline and Encyclopedia, can be pinned as shortcuts. Guests and signed-in readers both have it. The main destinations are not in the list, so they cannot be hidden, and phones and tablets are unchanged. Pins stay in the browser; nothing is sent or stored on the server.

### Map or timeline over the text
AUS-298 (AUS-235): the map and timeline buttons in the Research tab now open over the text instead of leaving the page. The map shows the places the chapter names; the timeline opens at the chosen event with what came before and after, and each event keeps its dating basis and sources. The verse stays under them, in the edition and translation the reader was showing, and choosing another place or event shows the verse that names it. Commentary, notes and unsaved drafts stay beside it on tablets and desktops. Closing gives back the same verse, scroll position, tab and focus. On phones it opens inside the panel. New public endpoints: `/api/research/places` and `/api/research/events`, published data only. Open: QA and release.

### Research in its own column on wide screens
AUS-297 (AUS-235): from 1440px a button moves Research out of the tabs into a third column beside commentary or notes; another puts it back. Two panes stay the default. Both side columns can be resized by pointer or arrow keys, and the choice and widths are kept on the device and applied before the page is painted. Below 1440px the reader always shows two panes. Opening, closing and resizing any pane now keeps the selected verse where it was on the screen. Open: QA and release.

### Private notes beside the text
AUS-296 (AUS-235): signed-in readers have a Notes tab next to Commentary and Research. It lists their own notebook notes that name the selected verse, then the rest of the chapter, whichever spelling of the book the note uses. A note can be written, changed or deleted there; one without a title takes its first line. A note in progress is kept through tab, verse, panel and chapter changes, a dot on the tab marks it, and closing or reloading the page warns first. The notebook page uses the same editor. In a narrow panel the unselected tabs are icons. Open: QA and release. Guest notes are AUS-292.

### Research beside the text
AUS-295 (AUS-235): the reader's side panel and phone sheet have a Research tab next to Commentary. For the selected verse it lists people and places, timeline events with whose dating they follow, and related passages, each opening in place without leaving the verse. The panel can be resized by dragging or with the arrow keys; its width and the last tab are kept on the device. An unsaved note stays while the reader looks something up, and leaving from the Research tab still asks first. Beside the text, the tabs stay visible while writing; on phones the editor still covers them. Open: QA and release.

### Several religions at once on the timeline
AUS-236 (#724): the timeline's religion and event category filters now take any number of choices, with "World history" for events that belong to no one religion. Picks within a filter add up; different filters narrow each other. Every filter and the calendar are kept in the page address, so a reload, Back or a shared link shows the same events, and the signed-in reader's or project's religion is still only the starting point. On the map, "Show all" brings every added place into view. No database change.

### Regions and event types on the timeline
AUS-279: the timeline filters now include regions, grouped so that one box takes a whole area or its arrow opens the places inside, and seven event types in place of the older categories. Every event has at least one type, and every event with a stated place has its regions, except Book of Mormon places, Ararat, Sodom, the sea crossing and the Moon, where no region is claimed. What is on shows as removable pills above the events, and the filter shows how many events remain. Open: archaeology appears once events of that type are added, and QA and release.

### Second Temple events
AUS-237 (#695): 26 events from about 420 BCE to 73 CE, such as Mattathias at Modin, Herod taking Jerusalem, the census of Quirinius, Pilate's recall and the temple in Egypt, each with two or three sentences and categories. Dates come from Graetz and Schaff and accounts from Josephus; every quotation was found in the books. Dates on which sources differ are marked approximate, and one story of Alexander has no date. Needs `20261230230000_timeline_second_temple.sql`, which only adds these events to the registry. Gemini's Phase 2 list is reviewed in `docs/research/timeline-phase2-review.md`.

## 1.0.15 — December 30, 2026 (live)

Released in #869 after exact protected staging QA and cleanup, then production checks. [GitHub Release v1.0.15](https://github.com/austinmjames/drashx/releases/tag/v1.0.15) matches the verified live commit. Code-only release: no production SQL, flags, email template, billing or tracking change. The saved-layout templates and new email template remain held.

### Three new writing guides
AUS-282: guides for turning sermon notes into a book, doing a Bible word study and writing a family Scripture book for grandchildren, using the approved articles, metadata and questions. Every guide now carries a "By DrashX" line. Tables stack into rows on a phone. Sitemap entries come from the guide list.

### Shared help examples
AUS-283: the user guide, import guide and commentary template use Hebrew Bible examples only. Supported collections and book codes are unchanged.

### Research pages in search results
AUS-253 (#826): search engines may list Resources, Topics, Maps, Timeline and 21 topic, person and place pages, each with its own title, description and canonical address in a separate sitemap. Searches and filters on those pages stay out of the index. 595 books and chapters link to the pages that cite them.

### Compare translations
AUS-290 (#170): a new Resources page lines up two to four versions of a chapter by verse, including the Hebrew or Greek and the Arabic, German, Spanish and French Bibles. Columns on larger screens, stacked verses on phones. The address keeps the passage and the versions. Verse pages link to it.

### Site-wide UX audit: project maps and timelines
AUS-266 (#332): 71 pages checked signed out (light) and signed in (dark) at 390 and 1280px, plus the menus on 25 main pages and the create, edit and save flows. Project maps and Project timelines now put the add button in the page title row like the other project pages, with one plain empty message in place of an empty side panel, and both go back to the project. After creating, saving or canceling, keyboard focus moves to the next useful control where it used to be lost. A map with no points or routes no longer shows empty headings. No database change. Verified with the maps and timeline browser checks at 320, 390, 768 and 1280px, 233 package checks and a production build.

### Word and EPUB checks, and editable layout templates
AUS-238 (#200, #199, #332): Word and EPUB downloads already looked for references to verses that do not exist, links to deleted or excluded articles, footnote markers with no footnote, and books with nothing to print, but never showed the result. They now list them with links to each place, as the PDF preview does. A saved layout template can be renamed, and after changing its settings one button updates it, with Undo. Word/EPUB notices are live; saved templates remain disabled behind the project tools switch. No database change. Verified with `scripts/verify-export-checks-browser.mjs` (owner and viewer, 390, 768 and 1280px), 233 package checks and a production build.

### Reliable signup confirmation and simpler resend
AUS-293 (#864): support direct signup token-hash links, preserve exact passage returns, and offer an inline resend after explicit unconfirmed-password feedback. The code-only signup and resend improvements shipped after protected QA, including a real delayed token-hash confirmation from a controlled provider-issued token and replay denial. The new provider email template did not persist in staging and was not activated in production; rendered-template verification remains open.

## 1.0.14 — December 30, 2026 (live)

Released in #860 after protected staging and cleanup, then production checks. [GitHub Release v1.0.14](https://github.com/austinmjames/drashx/releases/tag/v1.0.14) matches the verified production commit. Individual work and link sharing are enabled; no work was automatically published. No new migration, billing or tracking change.

### Full-library scripture search
AUS-288: responsive full-text search, paginated results and exact verse links passed protected and live checks. Guest project-access denial was verified.

### Faster first full-library English scripture search
AUS-267 (#858): build a compact server-side normalized index from the bundled public corpus so a cold unfiltered English search can avoid loading every source book. Original text, verse order, pagination and exact fallback behavior stay unchanged. Scoped and original-language searches use the existing matcher; no user queries are retained. Local parity, cold-start measurements, build-file tracing, protected QA and live checks passed. No field latency or cost-savings claim.

### Static approved share card and clean link
AUS-273 (#859): one action copies the approved PNG and clean URL, including a rich representation for compatible editors; download and copy-link alternatives remain available. The card is fetched fresh and unavailable or withdrawn copies fail closed. Local clipboard read-back, real download, four responsive widths and visibility tests passed. Protected positive checks and cleanup passed; approved work and link sharing are now enabled. Substack paste behavior and physical iOS have not been verified.

## 1.0.13 — December 30, 2026 (live)

Released in #856 after protected staging, exact cleanup and mobile/desktop production verification. [GitHub Release v1.0.13](https://github.com/austinmjames/drashx/releases/tag/v1.0.13) matches the verified production commit. The signed-in, opt-in waitlist is active; guest capture, paid Pro billing and individual public work sharing are not enabled. One additive waitlist migration was applied once.

### Optional Pro early-access waitlist
AUS-285: signed-in authors can voluntarily join with their existing confirmed account email and choose an optional predefined feature interest. No payment, subscription, guest-address storage, new visitor tracking or outbound emails. They can leave at any time. Admin totals and feature interests exclude explicitly marked internal/test accounts; remaining accounts are not independently verified as external. Privacy/consent wording and protected QA passed; the waitlist was activated after production approval. No changes to Free access.

### Grouped reader coverage colors
AUS-291 (#855): five vibrant, five pastel and three gray choices, with compact horizontal scrolling for both coverage lanes. Prior selections remain valid through stable keys or nearest-hue aliases; collisions preserve the separately chosen lane. Theme-adjusted thin coverage rails meet 3:1 contrast. Local palette checks passed at 320/390/768/1280; protected and live checks passed.

### More reliable commentary refresh
AUS-287 (#857): keep the latest saved commentary and coverage indicators visible when the reader receives another server-rendered snapshot of unchanged content. Content and permission changes still invalidate stale panels, and later mutations cannot revive an earlier panel. Local database-backed insert/delete and reply tests passed at mobile and desktop widths. Protected QA and live checks passed; the separate pre-existing delayed-prepend scroll-anchor issue remains queued.

## 1.0.12 — December 30, 2026 (live)

Released in #853 after protected staging run qa112-20261230-1511 and mobile/desktop production checks. Both additive migrations applied once. [GitHub Release v1.0.12](https://github.com/austinmjames/drashx/releases/tag/v1.0.12) matches the verified production commit. Public work sharing and Pro waitlist remain disabled.

### Start writing from the passage you found
AUS-274: an exact passage link can take a guest through account creation and back to its commentary panel. Safe internal return targets preserve verse, query and fragment through email and social sign-in, legal acceptance and profile details. No project is created automatically. Quiet writing links on public verses, approved commentary and word results are guest-only. Free ownership and editable Word export copy remains explicit. An optional additional “Typeset with DrashX” website link can appear on an existing PDF title or copyright page without adding a page; editable formats and planned Free/Pro credit policy are unchanged. No new attribution tracking, billing, shared-notebook or public-reply feature is enabled.

### More useful regional maps
AUS-280 (#849): Water names and Mountains work independently outside Israel, with 551 source-linked physical names and generalized modern shaded relief across the Mediterranean, Middle East and surrounding region. Existing detailed Israel/Jordan layers remain intact. No paid map API or historical-boundary claims.

### Internal-account reporting
AUS-277 (#847): Admins can explicitly mark known test/internal accounts and switch between aggregate all-account and external-account totals. No automatic account classification, new visitor tracking or collection. Additive SQL and protected QA passed; no accounts automatically marked.

### Less unnecessary reader and asset traffic
AUS-267 (#848, #850, #851, #852): avoid unnecessary proxy handling of exact public static files and speculative chapter requests from dense grids. Use an indexed read-only book-edition availability lookup with a compatibility fallback, and load verse word tokens in one request while preserving published catalog rights and existing error handling. The availability RPC passed additive SQL and protected validation; no field cost or timing promise.

## 1.0.11 — December 30, 2026 (live)

Released in #844 after protected staging and production checks. Sharing remains disabled pending separate positive protected QA and activation.

### Google reads the right address for every page
Branch `claude/google-canonical-head` (#823, AUS-262). No migration or flag. Chapter and verse pages sent Google their canonical address in the page body, where Google does not accept it; Bing already got it in the head. `next.config.ts` now adds Googlebot to the crawlers that receive titles, descriptions and canonical addresses in the head. Readers' pages do not change. `npx tsx scripts/verify-crawler-head.mjs` checks 16 public pages for both crawlers. After release, use "Validate fix" in Search Console for "Duplicate without user-selected canonical".

### Clean verse links on public pages
Branch `claude/verse-page-links` (#823, #332, AUS-262). No migration. Verse pages, topic and passage lists and Strong's results link to the clean chapter address with the verse as a fragment; a click still opens the public reader at that verse. Book of Mormon verse pages name their two editions, 1830 and 1920, instead of "English & English". Old `?v=` links work as before. Still to do: which verse pages stay in search, and the same links on people, places, maps and search redirects. Check: `scripts/verify-verse-pages-browser.mjs`.

### Compact coverage color choices
Eight more vibrant colors, horizontal palettes and no redundant reset controls. Existing saved choices remain compatible.

### Lighter homepage photography
Responsive public hero images use the same artwork and crop with smaller files for common screens. No image transformation function or additional provider.

### Branded commentary and article share previews
AUS-273: approved published and unlisted work previews use the neutral DrashX card style, local Unicode fonts and bounded text. Unavailable or withdrawn snapshots return no image, and all cards remain uncached. Underlying publication and consent controls are unchanged.

## Not yet released (next consolidated candidate)

### Writing guides, audience pages and honest free-plan language
PR #832 (AUS-264). Public guidance pages and examples for authors, readers and translators, with explicit current free access and planned Free/Pro print limits. Editable Word and access to saved work remain free. Responsive local browser checks, including 200% text enlargement; copy approval and exact protected QA pending. No billing or entitlement change.

### Source-backed chapter study notes
PR #835 (AUS-263). Thirteen short chapter studies with exact passage links, clear source attribution, related scripture, and an open-in-project action that preserves the selected chapter. Independent source checks and local browser coverage of all 276 published chapter pages; copy approval and exact protected QA pending. No user commentary or source-text import.

### Avoid redundant QA-only production builds
Draft PR #838 (AUS-250). The Vercel ignore guard skips narrowly defined QA/docs-only pushes on main when the documented previous successful deployment commit is a valid ancestor. Runtime, data, configuration, security, ambiguous or unknown paths still build; protected previews remain unchanged. Twenty-two disposable local guard cases passed. No hosted setting or release change.

### Book and collection pages have their own titles for search engines
PR #831 (#822, AUS-261). No migration. Every browse page is built by name, providing its own initial title, description, canonical address, introduction and chapter links. Local validation checks all 208 built and served pages and mobile/desktop canonical stability; exact protected host QA still required.

### Outline sections link to chapters
PR #829 (#159, AUS-241). No migration. Existing outlines are unchanged; sections can link to a chapter or add nested sections. Remains off with other project tools, pending scoped protected staging QA.

### Bibliography lists all or only cited sources
PR #833 (#157, AUS-242). No migration. Export bibliography can include all saved sources or only sources cited in the selected printable content, with empty/omitted-source notices. Locally verified PDF, editable Word, and EPUB. The project tools source editor remains off in production; requires scoped protected staging QA before release.

### Project dashboard aggregation and database least privilege
PR #834 (AUS-267, AUS-268). Two additive migrations pending scoped staging and production approval. Local differential tests preserve the project progress response and authorization; five redundant hosted service-role grants identified for removal while retaining intended authenticated/public access. No hosted changes.

## December 28, 2026

### PDF preview warnings
Branch `claude/pdf-preflight` (#200, #332). No migration. Not released. Build preview now names what to fix and links to it. Warnings: references to verses that do not exist, links to deleted or excluded articles, footnote markers with no footnote, footnotes over a quarter of the page, passages that jump a page and leave a gap, and maps or timelines with nothing on them. Blocking: a deleted map or timeline (one button removes it), an unverified place or event, images, page links, and any passage too long for a page, all named at once. A reference is wrong only if neither Hebrew nor English numbering has it (`data/versification/counts.json`, built from the bundled texts). Fixes a "too long for one page" message that never reached the page, and a failed read that looked like a deleted map. Word positions are identical to before in five layouts. Checked: `verify-export-preflight.ts`, `verify-export-preflight-pdf.mts`, and the research export browser flow at 390 and 1280. Word and EPUB show the blocking messages only.

### Chapter history and restoration
Branch `claude/chapter-history` (#153, #332), on top of the reader fix below. Needs `20261229010000_chapter_history.sql`. Not released, and off with the other project tools. Editors open Version history from the chapter they are in, or choose One chapter on the history page: commentary, articles and translation together, with who changed each and when. Opening a version compares its title, text and footnotes with the current wording. Restoring uses normal save rules, keeps the author, keeps the wording it replaces, and is refused if the entry changed since it was shown. Edits to footnotes alone are now kept, and a verse reset to the base text can be put back. Checked by the schema suite and `scripts/verify-chapter-history-browser.mjs` at 390, 768 and 1280 px. Not tested on staging.

### Project editor stays on the chapter you opened
Branch `claude/reader-chapter-jump`. No migration. Not released. Opening a chapter in the project editor could blank the reader for a moment and then land on the previous chapter, changing the address too. The previous chapter now appears only once it is ready, and the opened one keeps its place. Regression check at phone and desktop widths in `scripts/verify-project-commentary-search-browser.mjs`.

### Start with one chapter (local candidate, not released)

#267/#804: New project has an optional starting chapter picker (search by book or chapter, or choose a book then a chapter). A valid choice opens the new project reader directly; it does not restrict the project to one chapter. Existing reader-originated passage and section creation, named translation starts and explicit auth return paths are unchanged. Invalid submitted choices are refused rather than creating an unintended generic project. Guide describes single-chapter export using the existing Chapter range; the newly created owner's reader/overview points directly to the existing invitation controls, with no automatic invitation. No migration or account/entitlement changes.

### Private research notebooks (local candidate, not released)

#161: signed-in Resources → Private notebooks; create, find, reopen, update, delete and download personal text notes. Notebook names and optional passage/source fields organize research. Account-owned data is isolated from project members, site-admin UI, book exports, public shares, indexing and analytics. Stale edits are refused, with a text-copy option for unsaved work; saving never publishes anything. Migration `20261228190500_private_research_notebooks.sql` requires protected QA and release approval.

### Admin project totals (local candidate, not released)

The Admin overview shows the current total project count beside registered and confirmed users, plus projects created in the selected date range. Uses the existing authorized aggregate response, without a new query, migration or tracking.

### Writing audience clarity (local candidate, not released)

At commentary and article writing entry points, explain that manuscript writing may be included in selected book exports and saving is not online publication. Reply composers and article Project discussion show that authorized project members may read them and they are excluded from book exports and public shares. Export setup repeats the boundary. No data, permissions, publication, or export format changes. Author-only research notebooks are a separate feature (#161); project discussion remains member-visible. Local build, package checks, shared printable projection exclusion, and responsive commentary/article/reply/export audience workflows pass. Protected QA pending.

### Contextual project milestones (local candidate, not released)

#813: optional owner collaboration/publication guidance, early support after 30 retained commentary notes, and share review for an actual note when enabled. The project export action makes preview discoverable after any commentary. No implied book completeness, automatic communication/publication or payment. Private preference migration `20261228181000_project_milestone_preferences.sql` adds explicit snooze/dismiss only; no analytics. Local production build, types, scoped lint, full package chain, 142 migrations + 72 sequential schema fixtures, and actual 320/390/768/1280px reminder flows pass. Protected release pending.

### Longer timeline descriptions, last set
Branch `claude/timeline-details-4` (#695). Two or three sentences for the 67 events that had one line and a source to draw on: 17 founding events of Islam and the Latter-day Saints, 16 from the first Jewish set, and 34 from Alexander to the Babylonian academies. The last group quotes volumes 1 and 2 of Graetz, newly listed as sources, with the Talmud (Bava Batra 21a, Gittin 56b, Ketubot 106a) for the schools, Yavneh and Sura, and Josephus for Pompey, his own surrender and Masada. Details that rest on one writer or tradition name it. Seven Islamic events keep their one line, because the books in hand support nothing more. No new events and no migration. Every quotation was found in its book. Not released yet.

### Faster attention counts
(#737) Migration `20261228050000_attention_counts.sql`: the count of replies needing attention, read on every signed-in page, checks membership once per project instead of again for each reply. The navigation no longer reads a second count it did not use. On a disposable database with 30 projects and 3,000 replies the count fell from 0.5–1.3 s to about 10 ms; that is not a live measurement. Counts matched the previous functions exactly on random data in all three reply modes. Who may read what is unchanged.

### Profile badges
Needs `20261228060000_profile_badges.sql`, which only adds tables and functions; without it the pages work as before and show no badges. People can show Founder, Staff, VIP and Pro badges on their public profile. Edit profile lists only the ones they qualify for, all off at first, and the database checks again on every read. Site admins give and remove VIP by username under Admin, VIP. Founder covers accounts registered before May 1, 2027 in any time zone. Checked with the schema test and a browser test at 320/390/768/1280 in light and dark, right to left and 200% text. Not yet run on staging. (#647)

## December 27, 2026

### Expanded timeline descriptions across religious traditions
226 existing events have additional source-backed narrative when expanded: 51 early Christian, 56 Islamic, 41 Latter-day Saint and 78 church-history events. Where a source did not support further detail, the existing short description is retained. No new IDs or SQL, and the Dates filter is unchanged. (#792, #794)

### Compare timeline dating systems
The Dates filter separates linked Jewish traditional and historical date cards while retaining events with only one dating and undated beliefs. Both is the default; the calendar selector changes display only. Paired cards carry plain-text dating labels, and historical counterparts stay available when Jewish religion is selected. Following an alternative date restores Both when necessary. (#791)

### Kings and prophets on the timeline
Branch `claude/timeline-kings-prophets`, stacked on `claude/timeline-two-dates` (#695). 28 events in `data/research/kings-and-prophets.json`, from Saul to Nehemiah, among them Elijah, Amos, Jeremiah and Ezekiel. Dates are historical and approximate: a reign from the cited tables, or counted from one by the years a verse gives. An event known only to fall in a reign shows the whole reign. Josiah's death moves from 608 to 609 BCE and Jehoiachin's exile from 596 to 597 BCE, following the same tables. Covered by Austin's approval of all batches on December 27. Migration `20261228040000` adds the 28 ids to the registry.

### Two dates for the kings
Branch `claude/timeline-two-dates`, stacked on #786 (#695). The live timeline mixes the Hebrew count with historical dates, so Ahab (853 BCE) comes before the kingdom divides (798 BCE). Austin chose to show both as separate cards. `jewish-events-5.json` adds the Jewish count for nine later events, counted back from the destruction of the First Temple by the reigns in 2 Kings. `historical-kings.json` adds historical dates for 13 events from David to Josiah, each linked to its Jewish-count card by `differs`. Approved by Austin on December 27, to be released once the "Dates" filter requested from Dot is ready. Migration `20261228030000` adds the 22 ids to the registry.

### More Hebrew Bible events
Branch `claude/timeline-bible-events`, stacked on `claude/timeline-descriptions` (#695). 33 events in `data/research/jewish-events-4.json`, from the end of the flood to Shishak's raid. Each year is counted from a live event by the number of years a verse gives, except the binding of Isaac, where Ginzberg gives Isaac's age. Topics came partly from the owner's master list; none of its text or dates was used. Approved by Austin on December 27. Migration `20261228020000` adds the 33 ids to the registry, so apply it before or with the release, after `20261228010000`.

### Longer timeline descriptions, first set
Branch `claude/timeline-descriptions` (#695). Two or three sentences for 44 Jewish and biblical events, each with the verses that support it, in `data/research/event-details.json`, and one new undated rabbinic account, Bava ben Buta and Herod (Bava Batra 3b–4a). Approved by Austin on December 27. The one-line description stays the preview; #782 shows the longer `detail` in an opened card. Migration `20261228010000` adds the new event's id, so apply it before or with the release. Checks: every verse exists, every Talmud quotation was found in the source, and each event can be copied, exported and published.

### Map sizes and a drawn timeline in exports
Branch `claude/research-print-layouts`, stacked on `claude/maps-timeline-release`. No migration. A project map prints as a half page (default), a full page, or a full page turned sideways, framed and zoomed to its places. Only places whose names are not on the map are listed under it. A timeline prints as a line down the page, continuing over as many pages as it needs, with titles and dates (default) or full details. Coordinates, notes and sources gather in one "Map and timeline sources" section at the back. PDF, Word and EPUB share the choices; Word prints the timeline as dated lines, and EPUB keeps maps upright. Verified by `verify-project-research-print.ts`, `verify-world-map.ts`, `verify-research-events.ts` and `verify-printed-research-appendices.mjs`, and by real exports from the export page. (#724, #332)

### Add a timeline event to a project
Branch `claude/timeline-add-to-project`, stacked on `claude/timeline-compact-cards`. A plus button on each event copies it to a timeline in any project the person may edit, or to a new one, without changing the current project. The copy keeps the event's id, source, tradition and uncertainty, and trying again never adds it twice. Migration `20261227040000` keeps the list of approved events that project timelines may point to, and adds an event in one step so two saves at once stay one copy. Apply it first. Shown only while `DRASHX_PROJECT_TIMELINES_ENABLED=1`. (#724, #695)

### Compact timeline cards
Branch `claude/timeline-compact-cards`, stacked on `claude/timeline-church-history`. No migration. Each event is one row with its date, title and labels. The row opens the details, and several can stay open. The arrow sits at the far edge. Sources open from a labelled button inside the open card. (#695, #332)

### Church history from 600 to 1600 on the timeline
Branch `claude/timeline-church-history`, stacked on `claude/timeline-filter`. No migration. 76 Christian events and 2 about the Shia imams in `data/research/church-history-events.json`, approved by Austin on December 27; the list is in `docs/qa/timeline-batch-6.md`. (#695)

### Timeline filter and opening religion
Branch `claude/timeline-filter`, stacked on `claude/timeline-latter-day-saint`. No migration. The timeline opens on the current project's religion, then the reader's own, then everything. One filter button holds religion, time, calendar and matters of belief, and stays under the header with the search box. Checked by `scripts/verify-timeline-religion-browser.mjs` and `scripts/verify-maps-timelines-browser.mjs`. Project settings offer only Judaism and Christianity today, so Islam and Latter-day Saint come from the reader's profile until more are added there. (#695)

### More Latter-day Saint events on the timeline
Branch `claude/timeline-latter-day-saint`, stacked on `claude/timeline-islamic`. No migration. Austin approved the 41 events in `data/research/latter-day-saint-events.json`, 20 from the Book of Mormon and 21 from church history to 1919, so they show with nothing to switch on; the list is in `docs/qa/timeline-batch-5.md`. (#695)

### More Islamic events on the timeline
Branch `claude/timeline-islamic`, stacked on `claude/timeline-christian`. No migration. Austin approved the 63 events in `data/research/islamic-events.json`, from 615 to 1610 CE, so they show with nothing to switch on; the list is in `docs/qa/timeline-batch-4.md`. (#695)

### Christian events on the timeline
Branch `claude/timeline-christian`, stacked on `claude/timeline-second-temple`. No migration. Austin approved the 51 events in `data/research/christian-events.json`, from the birth of Jesus to 597 CE, so they show with nothing to switch on; the list is in `docs/qa/timeline-batch-3.md`. (#695)

### Kings to the Mishnah on the timeline
Branch `claude/timeline-second-temple`, stacked on `claude/timeline-jewish`. No migration. Austin approved the 48 events in `data/research/jewish-events-2.json`, so they show with nothing to switch on; the list is in `docs/qa/timeline-batch-2.md`. Early kings use the Jewish count, because Graetz's dates for them are decades off. (#695)

### Jewish count of years and "Before creation" on the timeline
Branch `claude/timeline-jewish`, stacked on `claude/timeline-events`. No migration. Austin approved the 46 events in `data/research/jewish-events.json`, so they show with nothing to switch on; the list is in `docs/qa/timeline-batch-1.md`. Each year is worked out from the verse that gives it, and a test checks the sums and the quotations. Matters of belief carry a theology label, and events dated differently link to each other. The first tab now reads "By date". (#695)

### Islamic and Latter-day Saint events on the timeline
Branch `claude/timeline-events`, stacked on `claude/map-view`. No migration. Austin approved the 17 researched events (8 Islamic, 9 Latter-day Saint). They now show with a tradition filter, traditional dates are marked, and `DRASHX_TIMELINE_INVENTORY_ENABLED` is gone, so there is nothing to switch on. (#695, #495)

### Map layers, full screen and remembered view
Branch `claude/map-view`, stacked on `claude/timeline-search`. No migration. The research map has one Layers button in place of the Terrain button: Terrain, Place names, Regions, Mountains and Water names each have a switch. Listed and added places are now named on the map where there is room. Full screen gives the map the whole window; on a phone the list keeps to the bottom part. The map opens where it was left, with the same layers, in this browser only. Checked with the map and project map browser tests at 320/390/768/1280. (#724)

### Timeline search and Hebrew years
Branch `claude/timeline-search`, on top of `claude/map-save`. No migration. Find events by words, or jump to a year; the calendar menu shows Hebrew years. The period buttons are gone, since search covers them. The 17 researched Islamic and Latter-day Saint events, with tradition and traditional-date pills, stay hidden until the owner has reviewed them (`DRASHX_TIMELINE_INVENTORY_ENABLED=1`). (#695, #495)

### Save places from the research map to a project
Branch `claude/map-save`, on top of `claude/map-workspace`. No migration. Shown only where project maps are switched on (`DRASHX_PROJECT_MAPS_ENABLED`). Add places while searching, see them stay on the map, remove or undo, then save them as a private map in a project you can edit. The list is kept in this browser, also through sign-in. Trying again after a lost answer never makes a second map. (#724)

### Bigger research map
Branch `claude/map-workspace`, from main. No migration. Slice 1 of #724. On a computer the map now fills the page, with search and places in a panel beside it that can be hidden. On a phone it is larger and spans the page. Search, terrain, sources and the project map editor work as before. Later slices: added locations, label switches, saving to a project, timeline search. (#724)

### Softer text boxes and dropdowns, awaiting review
Branch `claude/soft-fields`, from main. No migration. Text boxes, dropdowns and their menus now have the same soft shape and 44px height as search, everywhere in the app. Text areas keep space above the first line. Styling only: no field, label or save changed. (#332)

### No empty Copyright page in exports, awaiting review
Branch `claude/export-empty-copyright`, from main. No migration. PDF, Word and EPUB leave the Copyright page out when it has no credits or rights to print, as with a Book of Mormon project. Bible exports keep their source credits. (#193, #195)

### Hebrew and English paragraphs each keep their own side, awaiting review
Branch `claude/paragraph-direction`, from main. No migration. In articles and commentary, each paragraph, heading and list starts on the right or left by the script most of its letters use, while writing, reading and in PDF, Word and EPUB. Before, the first letter of the whole text decided, and an English note opening with a Hebrew word could turn right-to-left. Saved text is unchanged. (#332)

### Word search finds words beside punctuation, awaiting review
Branch `claude/word-search-punctuation`, from main. Migration `20261227060000_word_search_punctuation.sql` rebuilds three indexes, about 10 seconds on a full local copy. Exact spelling now finds the 19,623 Greek New Testament words stored with a comma, full stop or bracket beside them, and the spelling list no longer repeats a word for its punctuation, chant marks or Greek grave. Word search itself stays off until the owner turns it on. (#174, #175)

### Public page reflow at enlarged text, awaiting review
Branch `dot/26-public-text-reflow` from main. No migration. On phones with text at 200%, the footer community links, homepage, Library loading placeholders and User Guide now wrap within the viewport without losing actions, links or keyboard access. Real optimized browser regression: five guest routes at 320/390/1280, 100/200% and LTR/RTL; baseline failed 27 assertions, corrected candidate passes all 60 cases. (#26, #332)

### Faster signed-in pages and chapters, awaiting review
Branch `claude/faster-page-checks`, from main. No migration. The sign-in checks before every signed-in page now run together instead of one after another, and so do most reads behind a project chapter. What is read, who may read it and what happens when a check fails are unchanged. Opening a reply from Notifications took about 27% less time in local tests (2.6 to 1.9 s, and 6.2 to 4.5 s with slow database answers). (#452)

## December 26, 2026

### First tap on a verse, awaiting review
Branch `claude/first-tap`, from main. No migration. On a phone, a tap on a verse just after a chapter opens now always opens Commentary. Before, about 3 in 25 quick taps only selected the verse. (#734)

### Commentary panel at double text size, awaiting review
Branch `claude/large-text-commentary`, from main. No migration. On a phone with text at 200%, the Commentary panel and its editor now wrap instead of running off the side of the screen. Normal size looks the same. (#731)

### Quran, Book of Mormon and hadith credits, awaiting review
Branch `claude/text-credits`, from main. No migration, and no new legal version, so nobody is asked to accept anything. The Attributions page now names the exact editions, sources and licenses of the Quran (Arabic and English), the Book of Mormon (1830 and 1920) and, where it is switched on, the hadith collection. The legal test fails if an imported text is ever missing from the page. (#500)

## December 25, 2026

### Google Analytics with countries, devices and returning visitors, awaiting review
Branch `claude/analytics-tag`, from main. **Migration `20261226050000_analytics_choices.sql`, then the app, then publish `supabase/publish/2026-12-26.1-privacy.sql`.** Steps and Google settings: [analytics](analytics-privacy-review.md).

- Google's own tag replaces the server-only counter, which could never report country, device, engagement or returning visitors. (#388, #142)
- The answer is remembered for a year in a longer-lasting cookie, and with a member's account across devices. The earlier answer covered less, so everyone is asked once more. (#388)
- Everyone is asked first: Allow all, Basic only or No thanks. Only Allow all uses Google signals and advertising cookies. Global Privacy Control keeps it off, and private pages silence it.
- Google never receives the book, passage, search, project or person. Ad personalization is always off.
- Removed the server relay, its request budget code and the build step that checked it.

### One notifications list, awaiting review
Branch `claude/one-notifications-list`, from main. **Run migration `20261226020000_one_notifications_list.sql` first**; it adds functions only. It works with the reply branch and review filter switches on or off, and changes neither.

- Replies, mentions, project updates and public comments are one list, newest first. The separate Project updates page now leads here.
- This project or All projects, and a Needs attention switch for replies that are not resolved. All projects opens first and shows the same number as the badge.
- A filter icon opens Person, Project, Type and Unread only. Each choice applies at once.
- Each row shows who, their picture with a small reply or mention icon, the place, and how long ago. All projects adds each project's icon.
- Resolving a reply settles every reply under it: none of them count as unresolved, in the list or the badge, whichever switches are on. No one can add a reply under it until it is reopened, in commentary or articles. (#449)
- Resolved replies leave the list and sit behind a check icon with their count, beside the open count, in commentary and article notes. Resolving one subreply moves only it and what is under it, with one line of the message it answered; the rest of the thread stays open. (#449)
- A resolved reply shows a Resolved pill. Pressing it asks before marking it unresolved. Until then it and everything under it are read-only, enforced in the database. (#449)
- What was resolved stays resolved, keeps its place in the thread and never counts, even if nested replies or article resolving are later switched off.
- Escape in a menu inside the phone commentary panel closes only that menu, not the whole panel.
- Saving or resolving a reply no longer loads the whole chapter twice. If the panel cannot be read again, what was open stays, with a message and Reload, instead of looking as if there were no commentary.
- The badge counts from the database, like the list, and shows no number when that count cannot be read.
- Opening a row marks it read and goes to the exact reply; the way back returns to the same view.
- Removed: the separate All people menu, Show resolved, and four older versions of the page kept for databases that no longer exist. (#700)

### Translating more than the Bible, awaiting review
Branch `claude/collection-translations`, from main. **Run migration `20261226030000_collection_translation_editing.sql` first**.

- One list now says which texts a project can translate and from which edition. It replaces the Bible-only checks repeated in thirteen database functions.
- Only the Tanakh and New Testament are on, so nothing changes for anyone yet. The Book of Mormon (1920 edition) is listed and off.
- An edition whose license forbids changes, such as ClearQuran, cannot be switched on. Base texts are never written.
- A direct request can no longer store an edit on a read-only text. The editor never offered this, but the database accepted it. The translation and footnote tables now refuse it too, not only the save functions.
- Not included yet: Find & Replace for other collections, and starting a project from one (#670). (#502)

### Start a project from your own translation, awaiting review
Branch `claude/start-from-translation`, from main. **Run migration `20261226010000_start_from_translation.sql` after `20261226000000` first**; without it New project is unchanged. It appears only while import (#280) and named translations (#456) are both on, and only with Pro.

- New project has an optional "Start from" list of the named translations in projects you own.
- It copies the verses you wrote, their footnotes, the name and the original base. Verses others worked on are left out, and the form says how many.
- The new project is private and separate. The old one does not change. (#670)

### Search opens a collection by name, awaiting review
Branch `claude/collection-search`, from main. No migration.

- Typing "Book of Mormon", "Torah", "New Testament", "Quran" and similar names offers that collection at its first chapter, and Enter opens it. Inside a project it stays in the project.
- Common other names work, including Hebrew and Arabic. A book, verse or Torah portion still comes first, and texts that are not loaded are not offered.

### Public page headers, awaiting review
Branch `claude/public-headers`, from main. **Run migration `20261225210000_public_headers.sql` first**; without it the pages work, but show no joined date and no project Edit.

- Public people and project pages share one flat header: picture, name, username, a line of facts, and actions. The profile no longer sits in a large tile.
- People show when they joined, as a date only and only while their profile is public.
- Edit shows only to the person, or to a project's owner and administrators, just before Follow. (#668)
- Larger artwork on the left (72px on phones, 96px above), with the name, status and short public facts beside it and everything longer below. Nothing is said twice, and nothing newly public is shown. (#679)
- A Share icon just after Follow: the device's share sheet, else the copied link. It shares only the page's own public address, and private pages have none. (#678)

### Avatar refresh, awaiting review
Branch `claude/avatar-refresh`, from main. **Run migration `20261225190000_avatar_second_colors.sql` first**; it only widens what counts as a valid avatar and changes no saved one.

- "None" is a gray crossed circle everywhere in the avatar and project icon makers, and every set of colors is one row that scrolls sideways.
- Clothes, hats and glasses have a color and a second color. Beards have their own color, and lips can be colored. Sidelocks moved to Hair and match it.
- Avatars: blush goes further, each step larger, redder and stronger. A new mouth, Full lips. Lip color is now Lipstick, starts at None with the crossed circle, and is thinner on smiles. The name tag comes in white and in black. Glasses end at the head instead of on the ear. The tallit is redrawn, and there is a new open jacket over an unbuttoned shirt. Four mustaches join: thick, thin and scruffy ones that meet a beard, and a handlebar. A scruffy beard matches the scruffy mustache. No migration. (#332)
- Redrawn: beards (with five o’clock shadow and gruff; no beard draws a mustache, so any mustache goes with any beard), mustaches, jackets, cardigan, hoodie, tichel (and a long one), a larger kiss, earrings on the ears, bow tie, cigar and one name tag without words. A yellow glow replaces the halo. Nine more kinds of eyes, two more outfits, browline and cat-eye frames.
- Avatars saved earlier keep every choice that still exists; the rest go back to the starting look. (#332)

### Local candidate, awaiting review
Branch `claude/search-citations-approvals`, built on #589, which must merge first. Nothing here is applied to the hosted database.

- Notifications has two tabs. **Project** holds replies and mentions and starts on the current project, with a line saying what waits in others. **Social** holds status updates from people you follow, project updates and their comments. Needs attention moved into the filter. Migration `20261227010000`, after `20261227000000`. (#727)
- Add commentary sits beside the verse in the Commentary panel instead of on its own row. It moves below only where there is no room, such as the narrow tablet panel. No migration. (#721)
- Printed maps with numbered places no longer stack the numbers. A crowded number moves to clear space, with a thin line back to its place. No migration. (#494)
- Library > Resources > Maps shows measured hills, valleys, lakes and rivers around Israel and Jordan, with their names, and zooms ten times closer there. A distance bar shows on every map view past the first zoom, and one Terrain button hides the ground. The pictures load only when someone zooms in: about 250 KB from the region down to the closest view of Jerusalem, 2 MB for everything. Heights are NASA/USGS SRTM, public domain, measured in 2000; the map says the ground is modern, rivers are approximate and area names have no exact borders. Built by `scripts/build-map-terrain.py`. No migration. (#716)
- On desktop, the reader, project reader and Browse no longer jump aside when the side rail arrives: its place is kept while the page streams. The logo row no longer jumps with it. The homepage, which has no rail, is unchanged. `scripts/verify-page-frame.ts` guards it. No migration. (#713)
- Library > Resources > Maps opens on the whole world, and 0 or an empty search returns there. Choosing or searching a place still moves to it. Pins that cover each other spread out on the first press. No migration. (#492)
- Unavailable controls look the same everywhere: shared buttons turn gray and are no longer faded a second time, and every other control uses one strength instead of seven. `scripts/verify-design-primitives.ts` keeps it that way. No migration. (#332)
- Project icon, profile card and the referral notice open on their title, not on a button, so a tap no longer shows a ring around Close. Tab still rings Close, and closing returns to what was tapped. No migration. (#332)
- The phone and tablet navigation bar shows icons only and is shorter (54px). Names stay for screen readers, on hover, and beside the icon in keyboard focus. On desktop the DX mark sits over the side rail's icons, open or closed. On tablets, notices and the analytics question no longer cover the bar. The User Guide names the current places: Library, Articles, Notifications and Profile. No migration. (#332, #390, #584, #586, #587)
- Page titles start at the same height on every ordinary page, with one frame (`pageFrame`), one header with Back, one empty panel (`EmptyState`) and one fold-out row (`DisclosureSummary`). Extra title icons, a second Back style, the browser's own triangles and repeated sign-up explanations are gone, and maps use neutral land and water. `scripts/verify-page-frame.ts` keeps it that way. Word study leaves out fields the lexicon does not have instead of listing "Not available". No migration. (#332)
- A project chapter opens without the rich-text editor, which was most of its code. The editor downloads at the first tap, click or key on the page, so it is normally ready by the time someone writes. If it cannot load, the panel says so with Try again and Cancel. Live note order connects after the page is ready instead of with it. Shared `onDemand` and `useWarmOnUse` in `app/components/on-demand.tsx`. No migration. (#452)
- Ordinary pages load about 117 KB less: Hebrew, Greek and monospace fonts arrive only where their text is shown, and the reader still asks for scripture fonts early so its text does not move. Two unused fonts are gone. The project list in the top menu is built when it opens, not twice on every page, and footer links no longer load ten pages ahead. Retired code is removed: the religion-based library and its server actions, writing goals, commentary templates, the old project book picker, old homepage panels, two old project rename actions, and starter icons. `scripts/verify-no-dead-ui.ts` fails when an interface file has no route. Library tables and their saved rows are untouched. No migration. (#452, #332)
- One Name, for the profile, project collaborators and comments. The separate collaboration name form is gone; Name saves with the rest of the profile, both places or neither. Names that already differ stay as they are until their owner turns on "Use this name instead". Registration asks for one Name, and a new account no longer stores a second, private one; accounts that have one still see it under Settings. Usernames, publication credits and who can see a profile are unchanged. Choosing an avatar no longer clears other unsaved profile edits (since #543). **Run migration `20261225180000_one_name.sql` first**; it adds one always-empty column and a trigger and changes no saved data. (#221, #332)
- Edit profile has one Save bar that appears only with unsaved changes and stays above the phone navigation. A refused or offline save keeps everything typed and says why in the bar. Visibility reads Private, Unlisted or Public; choosing Private and saving replaces the Unpublish button. A Contributions section shows your own totals, and the public counts of published commentary, articles and projects are separate, off by default, and saved with the rest. Switches that are off no longer show a check mark. No migration. (#574, #270)
- The project icon maker uses the owner's line artwork (`design/project-icon-parts.svg`, built into `data/project-icon-parts.json`): 16 shapes, 9 frames, 10 accents and 43 study and faith symbols, beside 36 everyday ones and any single letter. Icons are drawn in the standard icon color, dark in light mode and light in dark mode. A Fill switch under Shape fills the shape and inverts the lines. There are no colors. Small icons in lists leave out the frame and accent so they stay clear. Chai now reads right to left, the ichthys has its tail, and the check mark and padlock are left out because they would claim something about a project. **Run migration `20261225150000_project_icons.sql` first.** New icons go in their own table; old badges stay as they are, so the previous app version keeps working before and after it. (#332)
- Shorter explanations across Settings, projects, export, import, research and join pages; text about privacy, consent, licences and lost data is unchanged. On phones the project tabs put the icon above the label, as Settings does. No migration. (#332)
- One avatar maker and one project icon maker, shared by Profile, registration and Projects. Avatars use the owner's layered artwork (`design/avatar-parts.svg`, built into `data/avatar-parts.json`): 26 questions, with sliders for age, blush, nose, eye, brow and mouth size, and a small cached picture at `/avatars/<code>.svg`. The artwork loads only when the maker opens. The old makers and their art are removed from the app. **Run migration `20261225140000_avatar_looks.sql` first.** New avatars go in their own column; everyone starts on the default, and old avatars stay stored and private as they were. Going back is only a redeploy. (#332)
- The phone and tablet navigation bar shows icons only and is shorter (54px). Names stay for screen readers, on hover, and beside the icon in keyboard focus. On desktop the DX mark sits over the side rail's icons, open or closed. On tablets, notices and the analytics question no longer cover the bar. The User Guide names the current places: Library, Articles, Notifications and Profile. No migration. (#332, #390, #584, #586, #587)
- Project icon, profile card and the referral notice open on their title, not on a button, so a tap no longer shows a ring around Close. Tab still rings Close, and closing returns to what was tapped. No migration. (#332)
- Find & Replace, project timelines, the map editor and the export studio use the shared lists, switches, segments and search box, with the explanatory text cut down. Find & Replace now reports a lost connection instead of stopping silently. No migration. (#332)
- Project religion, verse numbering and base translation share one list with a check beside it. The check waits for a change, and lists are locked while their form saves. No migration. (#616)
- Fields freeze while their form saves, so nothing typed late is lost: sources, glossary, style guide, timelines, maps, shared translation names, announcements, credits, profile, new project and registration. A failed save keeps the text and gives focus back. In Approvals only the button that was pressed shows progress. No migration. (#614, #615)
- Blue is kept for the main action, underlined links and focus. Small text and icon buttons, counts, unread dots and result titles are neutral. Verse numbering, project religion and base translation save with a round check beside the choice. Explanations in Settings, Profile and Projects are cut to what someone needs in order to decide; who can see what is still said. No migration. (#332)
- Profile card: its actions stay in one row, View profile has only the person icon, and Block has an icon and comes first under More. No migration. (#652, #451)
- Buttons keep their size and name while they work: a small ring covers the words, so nothing moves. A small action reports beside itself in one line, with an outlined red icon only for an error. A page or section that failed says so once, with Try again. Repeated "Saving…" lines are gone where the button already shows it. No migration. (#332)
- Edit profile: Public profile details and Public counts show only when the profile is Unlisted or Public. A private profile keeps the choices. The save pill is one button that reads Save changes. No migration. (#654, #640)
- Maps open on the biblical places and move the way any map does: scroll or pinch or double-tap to zoom, drag to move, arrow keys and plus, minus or 0 from a keyboard. The region, zoom and move buttons are gone. Scrolling carries on down the page once the map is fully zoomed out. No migration. (#332)
- Public project scope: a long list of books scrolls inside its own area, so the total and the collapse button stay in view. Short lists keep their natural height. No migration. (#653, #417)
- One search box is used everywhere: a pill with the magnifier at its end and an example inside, with no separate label or button. (#332)
- Every text editor is one compact card: title, one row of matching tools, the text, then options, word count, cancel and save in one row. The tools scroll sideways with quiet chevrons when they do not fit. "New commentary", "Insert after the last note" and similar lines are gone; the place is named only when it is not the usual one. Filters and sorting use a quiet dropdown. No migration. (#332, #497)
- Choices in a row share one pill track with one gray pill for the choice: reader options, settings, review filters, project tabs, articles, import, maps, timelines, research and profile visibility. Buttons look slimmer, 36px, inside the same 44px target, and have no shadow. Dark mode is charcoal instead of navy, in the offline reader too. No migration. (#332, #497)
- Save, Send and Search are round icon buttons with one icon each (check, arrow, magnifier), through the shared `IconAction`. Names for screen readers and hover hints are unchanged. The button keeps keyboard focus while it works. Publish, delete, access, payment and sign-in keep their words. No migration. (#332, #497)
- Neutral controls everywhere: chosen tabs, segments, chips and navigation are gray in Light, Dark and Sepia, and so are switches, checkboxes, radio buttons and sliders. Blue stays for the main action, links and focus. The offline reader uses the same colors. No migration. (#332, #497)
- One `ExpandCollapse` control for the sidebars, the commentary and articles panel, and project scope: a small arrow in a 44px target that mirrors in Hebrew. `scripts/harness/primitives-entry.tsx` shows the shared controls in every state, size and theme. (#332, #497)
- Direct messages: text typed while a reply is still sending stays in the box instead of being erased. While a first message sends, the box is read-only. Branch `claude/message-draft`, built on main. No migration. (#272)
- Two passages: when the matches cannot be loaded, the page says so and offers Try again, instead of saying there are none. Both passages stay where they are. No migration. (#624, #176)
- Analytics: page views now carry the session number and engagement value Google needs, so visitors should be counted, not only page views. The visitor number lasts for the browser tab, so a reload is not a new visitor. Not yet confirmed in Google's reports. (#142, #388)
- Analytics popup: it stays until answered on every page except sign-in and acceptance, for members and guests alike, and a failed policy read no longer hides it. Members sent from Home to their project saw it appear and vanish. (#142, #388)
- Cite a source from the commentary, article and footnote editors: short in the text, in full in a footnote. (#156)
- Approve single verses under each chapter in Approvals. Chapter and verse statuses do not change each other. Needs `20261225090000_verse_reviews.sql`. (#160)
- Import a Word manuscript from the Articles page, a Pro feature. It keeps headings, bold, italic, underline, lists, footnotes, Hebrew and Greek, makes one article for each main heading, and shows a preview first. It lists anything left out, such as pictures and comments. The file is read on the person's device, and existing articles never change. (#167)
- Languages > Back-translate: write what a translated verse says in English without seeing the original, then compare. If the translation changes later, the verse says so. Needs `20261225130000_back_translations.sql`. (#190)
- Project tools > Languages: translate verses into languages other than English beside the original, saved as you go, and download each book as USFM. Needs `20261225120000_project_languages.sql`; it follows the project tools switch. (#192)
- Library > Resources > Two passages reads two chapters in two panels, in the original, English or another edition. In one book they stay on the same verse; in different books, an underlined verse number opens its listed match. The address keeps the pair. No migration. (#176)
- While translating a verse, see how the project already translated similar verses, with the original words that differ. Use fills in your draft and can be undone; nothing is saved until you save. Needs `20261225110000_translation_matches.sql`. (#189)
- USFM and USX, the file formats Bible translation tools share. Download a project's translation with its footnotes from Export, one file for each book. Import a USFM or USX file on the existing import page, with the same preview, conflict protection and undo as the CSV template. Import is available only where project import is switched on. (#191)
- Importing into a project is a Pro feature, for spreadsheets, USFM, USX and Word files. The database refuses it without Pro. An earlier import can still be undone. Needs `20261225100000_project_import_pro.sql`. (#167, #191)
- Numbered lists show their numbers again on saved article pages.
- Ctrl+K or ⌘K goes to search from anywhere.
- Reader options use the shared switch. (#497)

Verification: full test suite, local schema and access tests, production build, and signed-in local runs at 320, 390, 768 and 1280px.

## December 24, 2026

### Released to production
Pull request #589, on `main` at `542ecb8`. Its nine migrations are applied and the public pages were checked. Project tools, direct messages and own-work import stay off until each is switched on.

- Reader options: the title and Close button stay on screen while the options scroll, including on short phones and phones held sideways. Languages, Layout and Theme each use one shared single-row control. (#497, #498)
- Measured signed-in pages, dark theme and taps on a local copy. All pages meet the load target. Selecting a verse on desktop responds in about half the time; on a phone it is still over target. See `docs/qa/performance-baseline.md`. (#452)
- Notices for something that could not be loaded now have a working Try again button instead of asking for a page reload. Unfollowing or unblocking someone in Settings offers Undo. (#432)
- Every dialog, phone sheet and menu now shares one look. Deleting a commentary uses the shared dialog. The avatar builder is flatter and simpler, with a neutral selected tab and color dots that stay visible in dark mode. The project icon editor's artwork and controls are left to #570. (#498)
- One shared on/off switch in Profile, credits and Review, and one text box style in maps and export. The translation name, edit-as-admin, analytics and share dialogs now use the shared dialog. (#497, #498)
- Compared all 137 rows of the Components Library sheet with the code, with a short list of what to share next. See `docs/COMPONENT-CROSSWALK.md`. (#496)
- Added an Admin page for site administrators, reached from Settings, with open and closed message reports. The database decides who is an administrator, and nobody is until the owner adds an account. See `docs/qa/direct-messages.md`. (#272)
- Prepared Privacy Policy 2026-12-24.1, covering following, blocking, messages, reports and importing your own work. Not published: run `supabase/publish/2026-12-24.1-privacy.sql` after the app is live. (#272, #280)
- Added Arabic, French, German and Spanish Bibles to the reader’s translation list. (#210)
- #495: a source-linked inventory of 17 Islamic and Latter-day Saint events, each with a quotation, a note on how its date is known and whose account it is (`data/research/event-inventory.json`). Not shown in the app; awaiting owner review. The scripture loader no longer stops on books the parser knows but the library does not hold.
- Added Related passages: cross-references, Tanakh quotations and side-by-side Gospel parallels for any verse, also offered when a verse is typed in search. (#171, #177, #178)
- Added Topics: verses for 140 subjects. (#179)
- Commentary author names no longer break mid-word on tablets. (#332)
- Prepared read-only Gemini issue triage, switched off until the owner adds a key. See `docs/qa/gemini-setup.md`. (#536)
- Added Import my work: start a new private project from your own commentary, translations and articles, including projects you leave. A Pro feature, checked by the database. Switched off until the owner turns it on. See `docs/qa/work-import.md`. (#280)
- Added private messages between people, switched off until the owner turns them on. Each person chooses who can write to them, and the first message is a request they accept or decline. Includes mute, block, report and limits. See `docs/qa/direct-messages.md`. (#272)
- Simplified the whole app: one page title row, one icon per meaning with one line width, blue only for actions and selections, and far fewer words (project page 179 to 53). Library starts with Books or Resources, phones keep Notifications in the bottom bar, and controls that could not be used are gone. See `docs/qa/ux-audit-2026-12-24.md`. (#332)
- Added Word search for Hebrew and Greek: find by dictionary form, root or spelling, narrow by grammar and book, and see counts by book. Needs `20261224212000_word_search.sql`, then `DRASHX_WORD_SEARCH_ENABLED=1`. (#174, #175)
- Added public pages for authors, translators and readers, linked from the footer and sitemap. Samples use public Scripture and labelled example writing. (#241)
- Public project pages can show Preview work cards. The owner picks up to eight published pieces under Publications; withdrawn or hidden work disappears at once. Needs `20261224213000_project_previews.sql`. (#577)
- Public samples and preview cards now use the same commentary card as projects. The guest side nav matches the project rail, with Settings at the bottom, and no longer appears on the audience pages. (#332)
- Added one shared dialog, form field set and page loading layout, and a generated component list in `docs/COMPONENTS.md` with what is left to move over. Article delete is the first dialog moved. Plain "Loading…" text is gone from publications, share links, credits and Review. (#496, #497, #498, #499)
- Removing a collaborator can now also delete their commentary and replies and undo their translation edits, with counts first and a second confirmation. The default still keeps everything, and articles always stay. Cleanup options appear once `20261224214000_member_cleanup.sql` is applied. (#279)
- Export can now set paragraph styles for headings, commentary and articles, and quotes: text size, lettering, alignment, first-line indent and space after. They apply to PDF, Word and EPUB, and save with the export settings and layout templates. Scripture, chapter titles and footnotes do not change. No database change. (#163)
- Fixed Hebrew glossary and style rules, which did not match the catalog's Biblical Hebrew language code.
- Added Project tools: sources with author-date or numbered citations, a manuscript outline, glossary, style guide, word alignment, translation checks, chapter approvals, and version history with restore. Export can print a bibliography, reuse saved layout templates, and keep a permanent record of each edition's title and copyright details. Off by default. Needs `20261224211000_project_tools.sql`, then `private.project_tool_controls.enabled` set to true. (#153, #156, #157, #159, #160, #166, #183, #184, #185, #186, #187, #188, #199, #201)
- Export can add a contents page and Scripture, subject and author indexes, and download Word and EPUB files. Print problems are listed before you download. (#193, #195, #196, #197, #198, #200)
- Project maps use one zoomable world map with draggable pins, Fit all, and optional names on the map. On-map names need `20261224210000_project_map_labels.sql`. (#492, #493, #494)
- If the policy check fails to load, Try again now retries in place and keeps the page you were going to. (#588)
- Added planned map work to the roadmap: automatic travel paths (#084) and more map types (#102).

Verification: full test suite, local schema and access tests, production build, and synthetic screens at 320, 390, 768 and 1280px in Light, Dark and Sepia. Hosted checks with real accounts are still open.

## December 23, 2026

### Local candidate, awaiting review
- Imported the Book of Mormon verse catalog (#483): 15 books, 239 chapters, and 6,604 verses, with the 1830 Palmyra text as original and the 1920 edition as the editable translation. Alma 9:33 and Alma 46:17 are present from the pinned BYU OpenScripture 1830 witness. 1981/2013 Church headings and footnotes were excluded. Verified with the Book of Mormon inventory script, `tsc --noEmit`, and scripture/library/text checks.
- Prepared multi-tradition scripture collections and Arabic RTL foundation (#481). Book of Mormon, Doctrine and Covenants, Pearl of Great Price, and Quran metadata and picker groups stay hidden until texts are imported. Arabic search folding, RTL verse-card rendering, section/surah verse units, and public-domain/CC BY editable-rights catalog fields are in place. Texts were not imported. Verified with `tsc --noEmit`, collection/reference/library/text/SEO/search tests, and Genesis/Matthew reader, picker, browse, and search checks at 390px and 1280px.

### Local candidate, activation held
- Prepared advanced project Find & Replace (#158), scoped to a named editable category/edition, with Unicode-safe literal preview, selected/all replacement, atomic audit and Undo; protected source, rich structure, footnotes and other projects remain untouched. Exact local SQL/ACL, optimized browser at four widths, and actual PDF checks passed; activation still requires protected QA. See [QA notes](qa/manuscript-find-replace.md).

## December 22, 2026

### Local candidate, held for independent security and protected QA
- Added owner-managed user blocks in Profile and Settings, with bidirectional restrictions for directed replies, selected mentions and invitation acceptance while preserving existing shared writing and membership. New block creation remains off by default; previously saved blocks survive disabling creation. (#69, dependent #413)
- Added private follow/unfollow and mutual follows using the same block model; blocking removes both directional follows without restoring them on unblock. Private own counts only; public counts remain scoped to #269. (#70)
- Added project-scoped Review status and collaborator filters applied before pagination, with resolved history and stable exact return links. Retained one project selector; separate default-off filter capability. (#41)

## December 17, 2026

### Prepared for release
- Added a keyboard shortcut link that moves focus past site navigation to the reader or editor. Missing pages now explain how to get back to DrashX or browse texts without revealing private profiles. (#211, #212)

## December 16, 2026

### Prepared for release
- Prepared a public RSS feed backed by reviewed changelog entries. Isolated staging and production release are still pending. (#243)
- Fixed the Add commentary editor opening above a scrolled list. Cancel restores the list position and focus; the original insertion position is preserved. Awaiting isolated staging and release. (#245)

## December 15, 2026

### Prepared for release
- Reconciled first-note full-pane editing and positional insertion with granular project access. Creating notes and moving existing notes remain separate permissions.
- Project owners can choose Hebrew Bible numbering or Standard English Bible numbering. Project search, chapter selection, and reader labels use the choice without changing permanent verse links. PDF inherits the setting unless explicitly overridden; existing in-text citations are kept as written. This needs its own verified database rollout.
- PDF can show scoped articles inline or on separate pages before the section. The group heading remains even when an individual article title is hidden.
- Introduction articles require a title and have an unchecked Hide title option. Hidden titles remain searchable in the project but do not appear as PDF headings or running titles. Article text is unchanged. Pending database migration and hosted checks.
- Added one typed header search for verse references and text, project articles and commentary, and opted-in public profiles. The reader displays the current chapter in search; the collection heading appears only at the start of a book. The religion selected in your profile changes reader and picker labels without changing references or access.
- Keep the mobile header placeholder at the final layout height during loading. Local mobile lab runs show less startup movement; production performance budgets are not yet verified. (#55)
- Removed retired sitelinks search-box metadata. The site's own search and direct verse links are unchanged. (#135)
- Added accessible X and Discord links to the shared footer and the same destinations to the homepage Organization metadata. No social accounts were created or claimed. (#53)
- Commentary reordering syncs open project reader sessions through the existing private commentary Realtime feed. Updates trigger a fresh member-checked order read; no schema or permission change. Local subscription and route checks passed; hosted two-session Realtime requires release verification.
- Project chapter loading keeps the desktop commentary column in place while the reader loads. Phone loading remains a single column. Verse placeholders follow the continuous page without divider lines.
- Export Studio offers a standard print PDF below 75 or above 550 pages. The hardcover warning still explains the KDP limit, and standard downloads have a distinct label and filename. Content, range, layout, and front/back matter use the same settings. (#63) Export previews and default saves show progress. Failed saves show a brief bottom notice and keep the reason beside the controls. The User Guide explains standard and hardcover downloads.
- Commentary cards omit blank headings and show a short preview for long notes, preserving formatting, links and footnotes on expansion. Move cards with up/down arrows; failed moves restore the previous order. Saved project translations are marked Edited for viewers and editors, never for base or reset translations.
- Moved the private name, sign-in email, and password tools into the Settings → Account disclosure. The profile menu now contains only Profile, Settings, and Log out; the redundant Settings Profile section is gone. The phone’s Account tab and old Account links open the disclosure directly. Name and password feedback return to the same section, and password changes still verify the current credential.
- Every project in the top-bar picker now has an ellipsis shortcut to that project’s Details. The project name still switches the reader at the current passage, and viewing Details keeps the last writing session.
- Updated the User Guide for the shared reader, Project Details, introductions, expanded commentary editor, and mobile invite links. Major releases now include a guide maintenance check.
- Project collaboration uses Admin, Editor, Consultant, Viewer, and Custom. Editors and Consultants can only edit or remove their own eligible posts. Only the original commentary author can resolve replies, unless a project Admin moderates the thread. Viewer is read-only, Editor is the invitation default, and ownership and invite management remain protected. A non-admin cannot remove someone else’s replies by deleting the parent commentary. Existing invites and memberships continue to work. Database and reader permissions are checked separately.
- Owners can create, copy, and revoke existing role-based invite links on phones and desktop. Collaborators use the same email-matched sign-in and acceptance flow. Nothing is emailed automatically; no database or membership permissions changed.
- Commentary and introduction editors explicitly enable native browser spellcheck. Suggestions follow the user’s browser and keyboard settings; DrashX does not add a spelling provider.
- Project Details can show complimentary Pro on projects owned by an account with a verified grant. No billing or role changes, and no collaborator cap added. Access applies to existing tools and future Pro features when released, not to features still in development. Added tests for verified grants, scope, and revocation.
- Project owners and editors can rename a project from Details on phones and desktop. The project URL and description stay the same, and viewers stay read-only. No database migration is required.
- The phone’s Read tab now opens the shared book browser at All religions if no supported religion is selected from anywhere, including within an open project, instead of jumping to Genesis. Expand a collection, choose a division and book, and open a chapter without leaving the project. The desktop book control still opens the current book when reading.
- Unified the header’s passage search and hierarchical book picker. It follows the visible chapter, keeps typing intact while scrolling, and preserves the open project. The icon, input and book button have separate space on mobile. Removed the duplicate chapter picker from the reader body; Reader options remains available.
- Project Details shows start date, commentary totals, and unresolved commentary replies, plus commentary coverage and translation completion by book. The reader’s project menu links directly to Details. Commentary counts include valid verse spans without double-counting; translation completion counts only saved edits, not defaults. The read-only RPC requires membership. The database update is verified; the Project Details interface still awaits deployment.

### Reader, project studio, and QA
- Reader options now show a Translation edition selector only for a book with loaded alternate public-domain English text. The choice stays on this browser and book, missing translations visibly fall back to the usual default, and project edits remain authoritative. Supports cataloged public-domain database editions and a curated bundled ASV edition where available.
- The word study card now separates Info from References. Browse paginated verses matching the selected indexed word and choose the original or bundled public translation. Reference links keep the open project, and the card labels the indexed corpus instead of claiming complete occurrence coverage.
- Pre-release QA: Removed a phone-only dead end by correctly hiding the desktop PDF action on Project Details, and removed a redundant accessible Close button from the mobile Profile menu backdrop.
- Pending release: Create project, rename, save description, and create or revoke invites show immediate progress, prevent duplicate submission, and confirm at the bottom of the screen. Failed saves show a one-time toast while inline errors remain visible.
- Project reading now continues into adjacent chapters in either direction, preserving the same verse commentary and translation controls. Each chapter has one Introductions button; the side panel tabs separate Project, Book, Chapter and (for Torah) Parshah. Editors can add, edit, delete or reorder introductions in their scope. Prior introductions and review threads are preserved.
- Fixed an export edge case found in the first audit: a chapter with a pinned introduction no longer disappears from a commentary-only PDF when no verses have notes. Private introduction review notes are still excluded.
- Added a separate, opt-in public Profile. It supports a display name, image, bio, status, primary language, author and organization sites, individually disclosed religion/denomination, selected project titles, and 18 selectable study interests. Religious dropdowns support dependent traditions and custom entries. Updated only the Privacy Policy version to explain publication and redaction; Account identity and project contents stay private.
- Separated the private Account screen from public Profile settings. Account shows the sign-in email and full name and offers a password change that requires the current password. Removed the duplicate account destination from Settings.
- Removed the duplicate keyboard shortcut labels next to Theme and Layout in Reader options. Both shortcuts still work; the Keyboard Shortcut Guide remains in Settings → Need Help.
- Chapter Introductions can contain multiple pinned articles with optional titles, a full-page rich-text editor, and private project notes and replies. Authors can attach a selected quote to a note. Existing chapter introductions are preserved; stacked PDF exports the ordered articles without private notes.
- Touching a verse number no longer draws a box around it, including after the mobile commentary sheet returns focus. The gray verse highlight remains; keyboard navigation still shows a focus indicator.
- [#104](https://github.com/austinmjames/drashx/pull/104): Added a single collapsed Pro preview in project details instead of seven upgrade cards. It distinguishes tools available now from planned features, with one plan comparison link. Pricing now explains that the proposed tiers do not restrict current access. No checkout, entitlement, or role changes.
- [#101](https://github.com/austinmjames/drashx/pull/101): Added the web app manifest and 192px/512px icons using the same supplied DX mark already in the header, favicon, and touch icon. Documented which assets to use. No homepage redesign or offline-reading changes.
- [#18](https://github.com/austinmjames/drashx/pull/18): Removed the redundant personal project record from Attributions, both on the page and in the existing non-acceptance database document. Preserved third-party credit and license text, the document version, and legal acceptance requirements. Migration: `20261215053000_remove_attributions_project_record.sql`.
- [#105](https://github.com/austinmjames/drashx/pull/105): Keep a neutral highlight on the selected word until the lexicon card or phone sheet is dismissed. Returning focus does not reopen the card or take focus from another control. Includes desktop light/dark and phone interaction coverage.
- [#22](https://github.com/austinmjames/drashx/pull/22): The shared reader now uses the configured base translation first and falls back per verse when it is blank or missing. Regression coverage exercises precedence, partial coverage, whitespace, and no available translation. Restored the roadmap, milestone 1 spec, and changelog accidentally emptied in #20.
- [#20](https://github.com/austinmjames/drashx/pull/20): Shipped matching Material 3 loading placeholders for Projects list, detail, creation, and Invite; aligned Browse. Verified slow-response fixtures at 390px and 1280px. Other loading surfaces remain in #002.
- [#21](https://github.com/austinmjames/drashx/pull/21): Published the keyboard shortcut guide and linked both guides from Settings → Need Help. Verified the listed theme/layout keyboard chords against the shipped interface.

- [#126](https://github.com/austinmjames/drashx/pull/126): Added drag-to-reorder for commentary on a verse, with keyboard arrows and existing menu actions as alternatives. The server applies each order atomically and keeps it scoped to the authorized project and verse.
- Make reply writes discoverable with a visible Post reply action and Save reply for edits. Successful changes show a brief bottom toast, including on the phone’s commentary panel, rather than a persistent success box.
- Commentary can expand to fill its pane without losing the draft. Formatting and Add footnote remain at the top; desktop scripture remains visible.
- [#124](https://github.com/austinmjames/drashx/pull/124): Began the site-wide Material 3 application redesign with paired light/dark color roles, Roboto UI typography, filled/tonal buttons, a Material app bar and navigation, and revised reader, project, account and settings surfaces. Commentary actions moved into the card overflow; replies stay private in compact threads. The homepage redesign is intentionally last, with its existing content and captures intact.
- [#19](https://github.com/austinmjames/drashx/pull/19): Published the User Guide for the shared reader, top-bar project menu, same-passage creation, translation editing and commentary permissions. Help-menu links remain separate.
- The home page shows Start writing to reopen the last authorized project and passage in this browser. View-only members see Open project; people without a project see Start a project.
- Simplified the top bar to the DX mark, verse search, and an icon-led projects dropdown with switching and creation. Desktop retains a separate Profile icon for account options. Reader chapter and view settings stay in their own toolbar.
- Unified the scripture and commentary reader: both use the same chapter picker, preferences and Hebrew/Greek presentation. Selecting a verse applies only a subtle gray background and opens commentary. The inline pencil stays next to English for authorized editors. The separate Public reader option is gone; existing passage links work, and users without a project can create one from the selected verse.

- [#120](https://github.com/austinmjames/drashx/pull/120): Added a visible Project label on narrow reader screens; removed the extra clock-based database probe on successful chapter reads while preserving committed-text fallback. Fixed a homepage lint error. Verified main build, keyboard focus restoration, and viewport checks from 320 to 1280px.
- [#119](https://github.com/austinmjames/drashx/pull/119): Switch between public reading and an authorized project without losing the passage. Open, search, and browse all available books; no book setup before creating or using a project. Kept existing project/book data and scoped write permissions. Verified phone/desktop fixtures, database role checks, and the live production deployment. Migration: `20261215150000_project_reader_all_books.sql`. Export selection is still open.
- [#118](https://github.com/austinmjames/drashx/pull/118): The verse card opens commentary independently of its inline edit control. The pencil edits translation in place. Commentary has title/body/footnote controls and an Advanced gear for type and ending verse. Verified phone/tablet/desktop paths and production.
- [#117](https://github.com/austinmjames/drashx/pull/117), [#114](https://github.com/austinmjames/drashx/pull/114), [#113](https://github.com/austinmjames/drashx/pull/113): Shipped an explicit hierarchical Hebrew-first book picker and zero defaults. The required creation step was subsequently removed by #119; reuse the hierarchy for explicit export selection rather than restoring the creation step.
- [#116](https://github.com/austinmjames/drashx/pull/116): Added labeled iOS-style phone tabs, active states, and safe-area spacing. Verified the commentary drawer still opens and the main deployment passed.
- [#115](https://github.com/austinmjames/drashx/pull/115): Shipped desktop scripture/commentary panes and a phone slide-over, rich commentary, gray brace footnote markers, and inline project English. Added private avatar/initials replies: only the reply author can edit; the author or project owner can delete; only the commentary author can resolve/reopen. Verified role fixtures and launch. Migration: `20261215140000_project_reader_studio.sql`.
- [#111](https://github.com/austinmjames/drashx/pull/111) and [#110](https://github.com/austinmjames/drashx/pull/110): Fixed a project creation sequencing failure without loosening access. Prominent labeled notices now use red error, green success, and orange warning icons. Verified mobile creation and did not change production database permissions.
- [#109](https://github.com/austinmjames/drashx/pull/109) and [#107](https://github.com/austinmjames/drashx/pull/107): Refreshed reader/chapter picker and browsing; enabled basic project creation and per-verse edits on phones without moving bulk or member administration off desktop. Verified responsive flows, keyboard behavior, and live deployments.
- [#91](https://github.com/austinmjames/drashx/pull/91) and [#90](https://github.com/austinmjames/drashx/pull/90): Shipped the original layered commentary/footnote persistence and project English overrides with reseed protection; verified role-scoped database behavior before release.

### Public pages, navigation, and text coverage

- The Material 3 audit now checks for fewer steps, clearer action hierarchy, and contextually useful controls. Removed a repeated project hint and hid unavailable reorder actions.
- [#125](https://github.com/austinmjames/drashx/pull/125): Applied Material 3 surfaces to pricing, legal/acceptance, invites, text discovery, word study, footer, and status notices without changing legal copy, billing, or permissions. The homepage’s existing design is unchanged.
- Moved Supabase session initialization to the actual request boundary so authenticated prefetches no longer emit the prerender timing warning.
- Replaced the homepage’s illustrative reader frame with desktop and dark-mode phone product screenshots, captured against isolated fictional commentary. A restrained blue tint frames the images only. Reader view settings and familiar commentary controls use icons with hover and accessible labels.
- [#121](https://github.com/austinmjames/drashx/pull/121): Simplified the public catalog to one list of available collections and removed personal-library controls, reset prompts, and redundant signup/profile fields. Existing text links and stored legacy data are preserved. Public browsing no longer reads account library preferences.

- [#112](https://github.com/austinmjames/drashx/pull/112): Unified pricing, legal, and shared shell styling. Existing prices, terms, and consent behavior did not change. Verified responsive links/layouts and production.
- [#108](https://github.com/austinmjames/drashx/pull/108) and [#106](https://github.com/austinmjames/drashx/pull/106): Shipped the Apple-inspired landing page, supplied responsive DX mark, favicon and touch icon, plus shared icon-led login/registration. The initial illustrative reader panel was later replaced by real screenshots.
- [#99](https://github.com/austinmjames/drashx/pull/99): Added nested section reader infrastructure. Production migration verified; additional corpus imports were not part of the release.
- QA cadence: full QA and iOS design review after every 20 PRs merged to main. Review duplicate destinations, unnecessary form fields, and misleading access controls. A full audit does not replace targeted release verification.

### Export

- [#93](https://github.com/austinmjames/drashx/pull/93): Stacked KDP PDF export now chooses published books and ranges explicitly at export. Older book picks are preserved as defaults when available; an empty set cannot silently become the whole canon. Added responsive Material controls and validated the five trim sizes and a browser-assisted preview from a book not previously attached to the project. This release does not add facing layouts.

### Still open
- Align the public privacy copy with retired library personalization in a separately reviewed legal update. This catalog change does not amend the legal text or trigger re-acceptance.

- Facing layouts, additional print acceptance, and larger bookmaking features remain separate from the stacked export.
- Continue the remaining site-wide design review. Public corpus imports, expanded release media/brand distribution, and the remaining advanced commentary/export acceptance are separate work.

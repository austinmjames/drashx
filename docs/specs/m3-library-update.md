# Milestone 3 — library update

Catalog expansion adding books and collections driven by early usage. The open text browser shipped as #008. It lists available texts without personal-library setup.

Phone layout (#001) and skeleton loaders (#002) still apply. Their acceptance is an invariant in AGENTS.md.

## #030 — Import verse-shaped corpora still unloaded

`[3][p2] [Planned] #030 (x1): Import verse-shaped corpora still unloaded`

**Acceptance.**

- Only collections with available verse-shaped text appear in the main catalog. Previously published empty links can still show an honest empty state.

**Schema and architecture.**

**Schema and architecture.** Add `categories` (id, parent_id, slug, name, sort) as a tree, with `works` and `books` linked to a category. The Tanakh splits into Torah, Nevi'im and Ketuvim, and the New Testament into Gospels, Acts, Epistles and Revelation. Retain stored legacy preference rows; they do not filter discovery. Each new corpus needs a text with a license we can publish: Apocrypha from KJV/WEB, the Didache, Pirkei Avot (Sefaria CC sources), the Talmud (Sefaria, William Davidson edition, CC BY-NC; check the terms), a public-domain Quran translation, and the 1830 Book of Mormon plus D&C (public domain). Corpora that don't fit book/chapter/verse (Talmud) wait on L2's `sections` tree. The browser ships first with the Tanakh and NT, plus whatever verse-shaped corpora are loaded.

## #031 — Talmud-style sections of any depth

`[3][p3] [In Progress] #031 (x1): Talmud-style sections of any depth`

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

## #182 — Project maps and timelines

- Keep catalog resources read-only and support mobile zoom/pan. Project editors can create their own titled maps and timelines, import attributed location/event alternatives selectively, add custom points and labeled travel routes, specify uncertainty/opinions, and compare dates in BCE/CE or Hebrew calendar with estimates clearly labeled.
- Project owner explicitly reviews a public snapshot; private source notes, unreviewed edits and identifiers stay private. Hiding/transfer withdraws access. Export explicitly selected map/timeline to actual PDF with grayscale-safe symbols, legends, readable labels, and no unintended defaults. Respect project authorization and #332 design contract.

## #084 — Automatic travel paths on project maps

Extends #182. Today a route is straight lines between the stops an editor picks. The editor can instead ask for an automatic path.

**Scope**
- Each automatic path declares how it travels: **Land**, **Water**, or **Both**.
- **Land** follows the natural walking path between stops: around seas and lakes, and along passable terrain instead of a straight line over mountains.
- **Water** draws a curved path from port to port that stays on the water.
- **Both** joins land and water parts at the ports where the traveler boards and lands.
- Show the estimated distance in kilometers or miles, whichever the person chooses.
- Show the estimated travel time for walking, caravan and sailing. Land parts use walking or caravan; water parts use sailing. A path that uses both shows each part and the total.

**Acceptance**
- The path, distance and times are labeled as estimates, and the speeds used are shown with their source.
- An editor can still draw or adjust a route by hand. Existing routes do not change unless an editor asks for an automatic path.
- If no path can be found, such as a land path to an island, the editor says so and keeps the hand-drawn route.
- Land and water parts differ by line style and label, not color alone, on screen and in grayscale print. The route list gives the same facts as text.
- Works at phone, tablet and desktop widths, and follows the permission and publication rules in #182.

**Needs first:** openly licensed terrain and port data, with source, version and attribution recorded. The bundled Natural Earth coastlines can separate land from water, but hold no terrain or ports.

## #102 — More map types

Extends #182. Project maps have one style today: a world outline with lakes and rivers. Offer a few more, from less detail to more.

**Scope**
- Let the editor choose a map type for each project map. Suggested set, to confirm before building:
  - **Outline:** coastlines only, for simple printed maps.
  - **Standard:** today's map. This stays the default.
  - **Detailed:** finer coastlines, more rivers and lakes, and labels for seas and regions.
  - **Terrain:** shaded hills and valleys. Uses the same terrain data as the land paths in #084.
- Pins, routes and labels stay where they are when the type changes.

**Acceptance**
- Existing maps keep their current look until an editor changes the type.
- The chosen type is used on screen, in the public snapshot and in the PDF. Every type reads clearly in light, dark, sepia and grayscale print.
- Detailed data loads only when that type is chosen, so other maps do not get slower.
- Each type records its data source, version, license and attribution. Only public-domain or compatible openly licensed data is used.

## GitHub #695 — Timeline expansion (backlog, not for launch)

2,300 events: 300 Jewish by the Orthodox dating (year 0 is Creation, to 300 CE), 300 Christian (6 BCE to 600 CE), 300 Islamic, 300 Book of Mormon, 400 on councils, schisms, denominations, wars and major figures, 100 each Roman (300 BCE to 300 CE), Greek, Persian, Indian and Asian, and Babylonian, and 200 ancient American to early settlers.

- Search and jump to a year, event or person. Switch between Gregorian and Hebrew years. Filter by region and religion.
- Differing dates, such as Herod's death in 4 BCE or 1 BCE, are separate linked cards.
- A section before creation shows ∞ in place of a year, with Jewish and Latter-day Saint teachings first.
- Religious claims carry a "{religion} theology" pill, such as "Jewish theology" or "Mormon theology".
- Every event has a source and is marked historical, traditional or approximate. Format first, then search and filters, then the events in reviewed batches.

## GitHub #696 — Map places (backlog, not for launch)

900 fixed places, 500 places tied to regions whose outlines changed (needs #475), modern borders and markers, and Jewish sites from David's kingdom and both Temple periods.

- Every place has a source, coordinates and a certainty: certain, probable, traditional or disputed. Disputed sites show each proposed location.
- Modern borders are a separate, dated layer, off by default. The year control from #475 also filters places.
- Existing places are reused. No invented coordinates or outlines, and no paid services.

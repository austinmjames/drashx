# AUS-237 next timeline intake (Dec 31, 2026)

This is local candidate QA, not release authorization. Original source head is
`fec733457fa5503cd3ba895a28e43343e56d3528` (#902 stacked on #901).
The existing live registry and record IDs are untouched.

- Independently retrieved the cited full public-domain editions: Project
  Gutenberg 51489, 51490 (Kurtz), 45054 and 2443 (LDS history), 37985,
  72386, 37223 (Islamic history); CCEL full downloadable texts for Schaff
  volumes II–VIII. All 237 proposed source quotations matched (118 church,
  56 LDS, 63 Islamic), with Unicode/whitespace and Gutenberg emphasis marks
  normalized. This establishes quotation existence, not historical accuracy
  or complete coverage by the short quotations.
- Removed the duplicate Battle of Uhud (new `event:islam-battle-of-uhud`);
  preserved canonical `event:uhud` including its existing source. The
  unshipped draft registry migration and type facet omit just that duplicate.
  Net 232 additions; 1,015 total registry entries (115 church, 55 LDS,
  62 Islamic). No existing published registry rows are modified.
- Supplemental descriptions and dates use original factual summaries and
  separately identified modern scholarship (no excerpts). Source notes:
  - Church of the East: [Iranica, Āfrīd](https://www.iranicaonline.org/articles/afrid-5th-cent-christian-bishop-of-sagastan/);
    [Afrahāṭ](https://www.iranicaonline.org/articles/afrahat-name-attested-in-syriac-frht-of-a-number-of-iranian-christian-churchmen/).
    Earlier administrative independence and later theological separation,
    rather than a single break in 498.
  - Lithuania: [1387 royal charter for Vilnius cathedral](https://unesco.lt/images/UNESCO_Recording_history_catalog_EN_FINAL.pdf#page=13).
    Distinct from Jogaila's 1386 baptism and marriage.
  - First LDS conference in Missouri: [Church history, lesson 8](https://www.churchofjesuschrist.org/study/manual/latter-day-saint-history-1815-1846-teacher-material/lesson-8?lang=eng).
    Kaw Township rather than Independence; temple dedication distinct.
  - Ibn al-Muqaffa and al-Khalil: [Iranica](https://www.iranicaonline.org/articles/kalila-wa-demna-iii/);
    [scholarly edition note 308](https://www.ncbi.nlm.nih.gov/books/NBK622612/?report=reader).
    Approximate deaths, not unsupported publication/start dates. Likewise
    titles for Muslim and al-Hariri now match the cited death dates.
  - [Mihna decree chronology](https://www.mdpi.com/2077-1444/16/4/430):
    847 accession distinct from 849 termination.
  - [Norman capture of Palermo, 1071–1072](https://doi.org/10.18148/tmh/2020.2.2.30):
    not conquest of most of Sicily in 1071.
  - [Al-Kindi, §1.1](https://plato.stanford.edu/entries/al-kindi/): death
    around 870, not Nicholson's earlier 850 estimate.
  - [Iranica, Hārūn al-Rashīd](https://www.iranicaonline.org/articles/harun-al-rasid/):
    Aghlabid autonomy in Ifriqiya with tribute, not all of North Africa.
  - Ibn Khallikan: existing cited passage describes the first draft, not
    completion of the entire work.

Detailed historical claims not independently covered by the quoted excerpts
are not represented as comprehensive independent fact-checks. No overseas
edition rights or later source text are added.

## Local response budget (#332, AUS-237)
Same optimized local Next build configuration and the exact 1,016-registry
incoming head versus corrected 1,015-registry candidate; HTTP response bytes
and gzip size are measured using the same local guest settings.

| Route | Earlier raw / gzip | Candidate raw / gzip |
| --- | ---: | ---: |
| Timeline | 5,836,166 / 485,454 | 1,417,475 / 194,986 |
| Maps | 1,838,219 / 366,356 | 853,303 / 216,713 |
| Legacy combined | 5,992,700 / 527,843 | 2,146,990 / 380,502 |

The Timeline initial HTML has 73 event cards instead of 1,023: at most
64 dated cards plus the much smaller before-creation and undated groups.
Full-catalog filtering, word/long-description search, year jumps, alternative
date navigation and source details remain local; no added detail endpoints,
fetches, cloud services or Vercel function costs. Earlier/Later controls are
keyboard-accessible and preserve chronological order. Dedicated Maps no
longer serializes timeline data, and dedicated Timeline no longer serializes
map geometry or full place records. The local browser budget is 1.75 MB
uncompressed / 235 KB gzip, and 80 first-render cards, so future expansion
requires measuring again and further reducing the serialized data if needed.

Combined 1.0.19 production-mode local build, same fixture settings: 1,418,302
raw bytes / 198,192 gzip, below the budget. The four-width timeline layout
test exercises initial 64-date limit, Earlier/Later focus, full search,
alternative date filters, source dialog and late-event hash navigation,
including keeping a newer search after switching to the map and back.

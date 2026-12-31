# AUS-145 — Ginza Rabba source-first research packet

**Research only. Do not import, label as DXT, ship, or expose as scripture.**

## Historical edition and evidence

Mark Lidzbarski, *Ginzā: Der Schatz oder das grosse Buch der Mandäer*, Göttingen (Vandenhoeck & Ruprecht) and Leipzig (J. C. Hinrichs'sche Buchhandlung), 1925. Scan A p.6 (PDF ordinal) visibly includes the translator, publishers and year. [Wikimedia Commons](https://commons.wikimedia.org/wiki/File:LidzbarskiGinza.pdf) marks that exact historical scan public domain (matching SHA-1, page count and byte count); both SHA-256 checksums are in the JSON. Scan B is another physical scan of the same typesetting, not a second manuscript, translation, text witness or independent review. Its title leaf is missing, and the historical edition is identified by comparison with scan A.

Both scans were read for every included book heading and selected excerpt. The 21 book-level anchors cover 18 Right and 3 Left books in Lidzbarski's arrangement. Each book has one limited **English working excerpt independently rendered from the German** and its visually checked German passage. This is **not** a direct Classical Mandaic translation or a complete translation. German editorial small-type introductions, footnotes, indexes, and embedded reference numbers are not scripture. Editorial punctuation and transliteration are retained where possible; footnote markers and bracketed source-page numbers are excluded from the passage, not their significance. Parenthetical supplied words and uncertainty remain. NN is a printed placeholder, never an invented person. The German line references indicate locations, not chapter:verse identifiers. No canonical verse alignment is asserted. The section map adds 145 explicit numbered Stück headings across ten subdivided books: R2 (4), R5 (5), R9 (2), R12 (7), R15 (20), R16 (11), R17 (2), L1 (4), L2 (28), L3 (62). Each heading was visually checked in both copies. This maps headings, not the exact translated-text boundary after each heading, and does not impose section numbers on the other books.

## Reliable page recovery

The page map lists every unique printed text-area page (Right pp.3–419; Left pp.423–596), including editorial introductions and notes, not solely translated scripture. The two OCR text layers are noisy, particularly names, diacritics and non-Latin scripts. Their word-set overlap is useful for identifying corresponding pages, **not** for validating translation or native text. All 590 paired page candidates exceed 0.56 overlap (median 0.9268); 591 unique printed pages in scan A. These are not 591 manually proofread pages.

- Scan B skips printed p.23 (B38=p22, B39=p24), which scan A contains at A44. Visually confirmed. For that one leaf, a second-copy read is pending.
- Scan A repeats printed pp.584–587 at PDF pp.609–612, after their first appearances on pp.605–608; p.588 occurs on PDF p.613. Visually confirmed. Use the first copy, not both.
- Scan A repeats register pp.604–605 at PDF pp.633–634 after the first copy pp.629–630; the register is excluded. No constant page offset across these discontinuities.
- Separate Right/Left part title leaves and blank verso are not content; the printed glossary near pp.597–603, register and corrections pp.618–619 are separate editorial apparatus, not scripture.
- Headings at unnumbered opening leaves are assigned the logical printed page from adjacent pagination. The excerpt locator retains the exact scan ordinal so this is reproducible.

## Rights and textual integrity holds

- [Petermann's 1867 Dextra](https://api.digitale-sammlungen.de/iiif/presentation/v2/bsb10622506/manifest) has a NoC-NC rights statement on the MDZ digital object. [Petermann's Sinistra at Kulturpool](https://kulturpool.at/objekte/53c86141-8a63-463d-ab80-24d93ec59760), from the Austrian National Library, is also marked NoC-NC. These are **metadata-only leads**. Neither restricted digital object supplied text or images for this packet. The old edition and access/scan terms are separate questions.
- [Google Books text volume](https://books.google.com/books?id=iGQVAAAAYAAJ) is a catalog/full-view lead; the observed legitimate download returned HTTP 429, so no content was obtained. No workaround.
- Lidzbarski's own introduction pp.XIV–XV explains his historical source basis and limitations, including his use of the Paris manuscripts and some Leiden readings. It also criticizes Norberg's early Syriac-normalized transcription. No Norberg text, modern translation, 2007 edition additions, or corpus from the [Comprehensive Aramaic Lexicon](https://cal.huc.edu/automated-access.html) is used.
- Claims in scripture, particularly cosmological durations and descriptions of other religions, are not independent historical findings. The source's historical editor is not a neutral modern authority. Neither source chronology nor polemic is imported into timeline or encyclopedia data.
- Need permitted original-script edition source, documented territorial and digitization-rights review, independent German and English second pass, complete translation and footnote segmentation, canonical source-reference model, specialist semantic review, and actual reader/RTL/export QA. All ingest flags remain false.
- No runtime assets, database, feature flags, staging/prod or hosted build changes.

## Files and verification

- `ginza-lidzbarski-1925-audit.json`: source manifest, 21 book headings, 21 selected German/English draft excerpts and explicit holds.
- `ginza-lidzbarski-1925-page-map.json`: 591 printed-page locators, not a transcription.
- `ginza-lidzbarski-1925-section-map.json`: 145 page- and heading-position-located explicit section headings, not invented verses.
- `scripts/verify-ginza-lidzbarski-1925-audit.py`: structural and fail-closed checks; optional exact PDF hash checks. Run from the repo root. Structural success is NOT scholarly or legal clearance.

Local verification: both PDF fingerprints and byte sizes matched; structural checks passed for all 21 book excerpt rows, 591 page locators, 145 section headings, and 12 intentional invalid-input cases rejected. No independent second review completed.

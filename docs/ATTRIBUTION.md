# Attribution

DrashX shows the Hebrew Bible and the Greek New Testament, then a lexicon popover for each word. The popover is filled by `scripts/load-tokens.ts`. A field is stored only when that source has it.

## Reading text

| Text | Source | License |
| --- | --- | --- |
| Hebrew | [Open Scriptures Hebrew Bible](https://github.com/openscriptures/morphhb), Westminster Leningrad Codex | OSHB is CC BY 4.0. The codex is public domain. |
| Greek | [SBL Greek New Testament](https://github.com/LogosBible/SBLGNT) | CC BY 4.0. Copyright 2010 Society of Biblical Literature and Logos Bible Software. |
| JPS 1917 | Sefaria | Public domain. |
| World English Bible | [TehShrike/world-english-bible](https://github.com/TehShrike/world-english-bible) | Public domain. |

Verse alignment: DrashX retains the original wording of the imported editions but presents it at the corresponding Greek-base verse anchors. The WEB's printed Matthew 23:13–14 and Philippians 1:16–17 have a different order; these four passages are mapped to the matching Greek-base verse numbers, not retranslated. The same Philippians alignment applies to Luther 1912, Reina-Valera 1909 and Van Dyck; Segond 1910 already has the Greek order. Source references: [WEB Matthew 23](https://ebible.org/engwebp/MAT23.htm), [WEB Philippians 1](https://ebible.org/engwebp/PHP01.htm), [Luther Philippians 1](https://ebible.org/deu1912/PHP01.htm), [Reina-Valera Philippians 1](https://ebible.org/spaRV1909/PHP01.htm), [Van Dyck Philippians 1](https://ebible.org/arb-vd/PHP01.htm), [Segond Philippians 1](https://ebible.org/fraLSG/PHP01.htm).

The reading-text credit also lives in `data/texts/NOTICE.md`.

## Word study

| Data | What it supplies | License |
| --- | --- | --- |
| OSHB morphology | Hebrew morph codes, prefixes, suffixes, and Strong's numbers on each word | CC BY 4.0, same Open Scriptures Hebrew Bible release as the reading text. |
| Strong's Hebrew | Lemma, gloss, and root when the entry names one | The dictionary (James Strong, 1894) is public domain. The transcription is `lexicon.xml` from the Open Scriptures Hebrew Lexicon, CC BY 4.0. Credit the Open Scriptures Hebrew Bible project. |
| MorphGNT | Greek part of speech, parsing code, and lemma for the SBLGNT | Morphological parsing and lemmatization are CC BY-SA 3.0. Tauber, J. K., ed. (2017) _MorphGNT: SBLGNT Edition_. Version 6.12. https://github.com/morphgnt/sblgnt DOI: 10.5281/zenodo.376200. The SBLGNT wording itself stays under CC BY 4.0. |
| Dodson | Greek gloss and Strong's number, matched from the MorphGNT lemma | Public domain. John Jeffrey Dodson released the lexicon into the public domain in 2010. The XML used here is the [biblicalhumanities/Dodson-Greek-Lexicon](https://github.com/biblicalhumanities/Dodson-Greek-Lexicon) conversion, dedicated CC0 1.0. |

Brown-Driver-Briggs is public domain as well. The popover uses Strong's Hebrew for the gloss because that transcription already pairs a short definition with the Strong's number OSHB prints on the word. The full BDB article is not copied into the popover.

Dodson is the Greek gloss. Strong's Greek (public domain; an Open Scriptures JSON transcription of it is marked CC BY-SA) is not loaded. Where a MorphGNT lemma matches more than one Dodson entry, the gloss is left empty rather than picking one.

OpenGNT was in the previous site's history and was not used. Its sample is tied to NA28, which this project does not ship.

MorphGNT's repository still describes the morphology as CC BY-SA 3.0, not CC BY 4.0. The share-alike terms stay on that morphological data. The application code and the SBLGNT text are separate.

### Strong’s concordance (#173)

The direct concordance uses the existing, attributed public verse-token index. H identifiers are restricted to the canonical Hebrew Bible and G identifiers to the canonical Greek New Testament. Compound IDs are searched separately; lexical forms/glosses come only from exact-ID token metadata within the same corpus. Results use committed original and English text (JPS 1917 or WEB), with canonical verse anchors and page counts, not an unverified corpus total. No new data import is required.

### Biblical people and places research (#181)

Adapted from STEPBible.org TIPNR, created based on work at Tyndale House Cambridge, CC BY 4.0; and OpenBible.info Bible Geocoding Data, CC BY 4.0. Exact source versions, license evidence, source hashes, transformations and exclusions are documented in data/research/NOTICE.md, with the family links shown on the Family tree page. Eligible modern point coordinates derive from specifically identified Wikidata structured data (CC0). No source raw file, OpenStreetMap geometry, third-party map tile, or image is redistributed. Source identifications and references remain attributed, and ambiguous or unmapped canonical references are never guessed.

### Maps and selected historical timelines (#182)
Modern physical land outlines adapted from [Natural Earth 1:50m land](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_50m_land.geojson), public domain under its [terms](https://www.naturalearthdata.com/about/terms-of-use/). Projected and clipped to three regions, rounded for compact delivery; not an ancient political map. Also includes modern [lakes](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_50m_lakes.geojson) and [river centerlines](https://github.com/nvkelso/natural-earth-vector/blob/ca96624a56bd078437bca8184e78163e5039ad19/geojson/ne_50m_rivers_lake_centerlines.geojson) from the same pinned public-domain release. Source SHA256: land `e874b27a51d146452be360cafb3cc50c86001074a67d534113e6534682f9826b`, lakes `d350b75978b26fe839b797c2c529b2fb8f47fb3983c03f4964e36d5df9378a52`, rivers `f286e0ce978fde999ca2d7a78c764be08542e19b63cded52b05c12d5173ccc51`. Reproduce using `python scripts/import-research-map.py path/to/land.geojson path/to/ne_50m_lakes.geojson path/to/ne_50m_rivers_lake_centerlines.geojson`. No tiles or external map API. Existing #181 place names and associations retain their STEP/OpenBible CC BY 4.0 and Wikidata CC0 attribution. For Jerusalem only, OpenBible exact ancient `a15257a` → modern `m66c5b8` links the Old City article; the independent [Wikidata Q213274 rev 2585320642](https://www.wikidata.org/w/index.php?title=Q213274&oldid=2585320642) structured coordinate matches the recorded point and is CC0 (download SHA256 `5390f93f8e44044d023716d6f3d2bba60501ec6de4afe0604ee83d38997a9897`). This supplemental modern point is not ancient city-boundary evidence. No copied third-party geometry or Wikipedia prose.

Selected historical anchors cite the Metropolitan Museum of Art's Heilbrunn Timeline and Achaemenid essay plus the British Museum Lachish resource at each entry. Historical dates are facts, with independent DrashX wording and explicit disputed year ranges; no source prose or artwork reproduced. Narrative sequence has no imposed absolute dates. Related Scripture links identify relevant passages, not proof of dates.

### Public offline reading (#62)

Optional device-local downloads include only the existing CC BY 4.0 OSHB/SBLGNT source text and public-domain JPS 1917/WEB editions listed above, with edition credit and source links stored with each public book. Bundled Hebrew and Greek font licenses are available in the offline shell. No new text editions, private project content, notification subscription, or writing/sync capability are included in this slice.

Regional generalized hillshade and physical names: [Natural Earth shaded relief](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/) and [physical labels](https://www.naturalearthdata.com/downloads/10m-physical-vectors/10m-physical-labels/), public domain; exact archive/vector hashes and source IDs in data/research/NOTICE.md and data/research/map-physical-names.json. Modern geography, not ancient terrain.

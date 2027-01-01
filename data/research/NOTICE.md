# People and places adapted catalog (DrashX)

## Source and license

- STEP Bible TIPNR — Translators Individualised Proper Names with all References. Data created by STEPBible.org based on work at Tyndale House Cambridge. CC BY 4.0 ([license](https://creativecommons.org/licenses/by/4.0/), [pinned original file](https://github.com/STEPBible/STEPBible-Data/blob/5de0a47f35f0fc13dfe1430d104e5db8a4285f9c/Proper%20Nouns/TIPNR%20-%20Translators%20Individualised%20Proper%20Names%20with%20all%20References%20-%20STEPBible.org%20CC%20BY.txt)). The file's opening notice requests using its central source rather than reposting the raw file; this repository contains only a transformed subset.
- OpenBible.info Bible Geocoding Data, CC BY 4.0 ([pinned readme and license](https://github.com/openbibleinfo/Bible-Geocoding-Data/blob/7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f/readme.md)). The separate OpenStreetMap geometry and photographs have separate terms and are **not included**.
- The eligible modern point coordinates are specifically identified in that dataset as Wikidata values. Wikidata structured data is [CC0](https://www.wikidata.org/wiki/Wikidata:Licensing); the derived geographic crosswalk remains attributed to OpenBible.info. No external map tiles, geometry or imagery are used.

## Exact sources and transformations

The generated catalog uses STEP commit 5de0a47f35f0fc13dfe1430d104e5db8a4285f9c and OpenBible commit 7eb18a5ee62f27b9b93bd6689ea272d76dd23b8f. The complete-download hashes are pinned by scripts/import-research-entities.ts. The script reads pinned local source files tipnr.txt, ancient.jsonl, modern.jsonl and geo-source.jsonl; it performs no network requests or hosted mutations. The exact public URLs are in the source credits and the appropriate OpenBible data directory.

Adaptation: structured PERSON(s)/PLACE records only; stable IDs derived from exact source keys; name/variant and original-language-form extraction; source-recorded verse references mapped using existing English-to-canonical numbering and exact bundled non-omitted anchors; deduplicated references sorted in the application's canonical order. Unmapped anchors are reported separately rather than guessed. Ten ambiguous PLACE+PERSON records, unrelated OTHER records, private-marked tail, freeform articles/brief prose, family assertions (kept apart, see Family links), Google Maps and PalOpenMaps links, and LXX-only rows are omitted. Source metadata is not a claim that each identification is historically certain or that an exact name occurs in every text edition.

Geography: use the explicit OpenBible STEP-ID crosswalk and the source's exact OpenBible-name hint plus exact source name/reference identity; no fuzzy match on names. Allow only unique supported ancient record identifications. Keep all eligible modern candidate points only when the OpenBible resolution and modern point coordinates agree and the coordinates are explicitly identified as Wikidata structured data. Coordinates denote possible modern locations, not exact ancient borders or certainty. No OSM-derived geometry, images, or other coordinate sources are copied.

Output: 3,129 people/group records, 996 places, 29,781 verified canonical verse anchors, 87 unlinked source references, 805 place evidence links, and 490 places with at least one eligible coordinate point. These counts describe the transformed catalog at the pinned versions, not an independent historical census.

Reproduce locally: npm exec -- tsx scripts/import-research-entities.ts /absolute/path/to/source-files. This rewrites entities.json.gz deterministically. Source hashes and output identities are checked in tests.

## Family links (`family-links.json`, `family-tree-additions.json`)

`family-links.json` is adapted from the parents, siblings, partners and offspring columns of the same pinned STEPBible TIPNR file, CC BY 4.0. The file is the source of the relationship; the passage stored with each link is our separate check of it against the bundled texts. A link is shown as stated only when the passage plainly words it, or when a person read the passage and recorded that in `family-links-reading.json`. The passage may use another name the source gives the person, a pronoun, or a relative's description, so it does not always spell both names. Links that rest on inference, on an identification the text does not make, or that the source marks, are shown as uncertain. A person known only through a relative ("a daughter of Putiel") appears only where the passage mentions them, and never carries a line of descent or makes brothers and sisters. 193 links that no passage supports are listed as held, with the reason, and never shown. A new link in a later source version is held until it is read. Reproduce locally: npm exec -- tsx scripts/import-family-links.ts /absolute/path/to/source-files.

`family-tree-additions.json` is DrashX's own reading of the bundled Quran and Book of Mormon, the places where the texts name different parents, three Bible links the source file leaves out or states without a verse that names both people, and brothers and sisters a passage names as such without naming their parent. Every row carries its verse, checked in tests.

## Related passages and topics (`related/`)

Built by `scripts/import-related-passages.ts` from files downloaded 24 December 2026. Only references are stored.

| Data | Source | License |
| --- | --- | --- |
| Cross-references | [OpenBible.info](https://www.openbible.info/labs/cross-references/), file dated 2026-12-21 | CC BY |
| Topics | [OpenBible.info](https://www.openbible.info/topics/), file dated 2026-12-21 | CC BY |
| Tanakh quotations | Notes in the [World English Bible](https://ebible.org/web/), eBible.org | Public domain |
| Gospel parallels | A. T. Robertson, *A Harmony of the Gospels* (1922), [Project Gutenberg 36264](https://www.gutenberg.org/ebooks/36264) | Public domain in the United States |

Changes: links with fewer than 3 votes were dropped, at most 12 are kept for each verse, and English verse numbers were converted to DrashX numbering. Topics are a chosen list; five passages voted into topics they do not speak to were removed (`scripts/topic-choices.ts`). Robertson's section titles and notes are not used. He died in 1934.

## Weights, money and calendar (`ancient-measures.json`)

Entries and explanations are original DrashX summaries. Quoted words come from William Smith, *A Dictionary of the Bible* (1884 edition) and M. G. Easton, *Illustrated Bible Dictionary* (third edition, 1897), both public domain, in the transcriptions of the [Christian Classics Ethereal Library](https://www.ccel.org/). Their money values in the prices of their own day are left out. Newer measurements are short factual summaries that link to where they were read; those pages are not reproduced.

Ranges run from the lowest to the highest figure in the sources for an entry. Where only a relation is known, the range follows from that relation. `scripts/verify-ancient-measures.ts` checks that related units agree and that every verse exists.

## Terrain (`public/maps/terrain/v1/`)

Built by `scripts/build-map-terrain.py` on 26 December 2026 from SRTM 1 arc-second heights (NASA/USGS, public domain, [doi:10.5066/F7PR7TFT](https://doi.org/10.5066/F7PR7TFT)), received through the [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) open data set. SHA-256 sums of the 15 source files are in `terrain.json`.

Terrain Tiles combines sources. The `.hgt` files carry no source list, but the same data set's picture tiles do: all 782 at zoom 10 and 11 over this region were checked on 26 December 2026, and list only these three.

| Source | Used for | License |
| --- | --- | --- |
| SRTM 1 arc-second, NASA/NGA/USGS | Land heights | [Public domain](https://data.usgs.gov/datacatalog/data/USGS:EROS5e83a3ee1af480c5) |
| GMTED2010, USGS | Coarse backing under SRTM, mostly at the coast | Public domain |
| ETOPO1, NOAA | Seabed, which DrashX leaves out | Public domain |

SRTM and GMTED2010 data courtesy of the U.S. Geological Survey. ETOPO1 from the NOAA National Geophysical Data Center. No European, national or commercial source is listed for this region.

Coverage is 34–37°E, 29–34°N at about 62 m a pixel. Shading exaggerates height so hills can be read. The Dead Sea (north basin) and the Sea of Galilee are the level surfaces measured in 2000. The southern evaporation ponds are left as land. Eight rivers follow the measured ground downhill from a chosen point on each; they are approximate, may leave out headwaters, and are not ancient courses. Area names in `lib/map-terrain.ts` are placed by hand for reading and have no boundary. Peaks use Wikidata (CC0) or Natural Earth points.

## Encyclopedia reviewed pilot (#726)

The 22-entry layer keeps the 4,125 original catalog identities and their exact anchors and geography intact. The owner-provided private v1.1.0 draft informed the choice of subjects, but was not imported as historical fact. These concise editorial summaries are original wording drawn from cited biblical passages, Quran passages, specified rabbinic passages, documented site histories, and the institutional collection records listed on each entry. Scripture and tradition establish the content of the account, not independent verification of an event. The source texts, translations, photographs, and maps on linked external sites are not copied into this layer. All 46 claimed draft images and all unreviewed claims remain excluded; no new geographic points are inferred. The reviewed type or perspective applies only to the specific reviewed entry; entries lacking such a section are not assumed to lack a religious interpretation. Explicit relationships are proposals, not alias-based merges.

Source locators are checked against canonical anchors and existing source IDs by `scripts/verify-encyclopedia.ts`. Review date: 28 December 2026. Independent protected staging and editorial QA remain required before release.

## Regional atlas relief and physical names (AUS-280)

Made with Natural Earth, [public domain terms](https://www.naturalearthdata.com/about/terms-of-use/).
Regional modern generalized relief covers 15°W–90°E, 5–60°N, using the Natural Earth [1:10m Shaded Relief](https://www.naturalearthdata.com/downloads/10m-raster-data/10m-shaded-relief/) low-resolution archive at https://naturalearth.s3.amazonaws.com/10m_raster/SR_LR.zip, whose bundled version file says 2.0.0. Archive SHA-256: e3aa47b13aff26e1b4b3792a94100d8667d3147046aeac7840be00a15f839d18; WGS84 TFW, 45 pixels/degree. Built by scripts/build-map-regional-physical.py into two levels of transparent quantized WebP shadow tiles; these depict generalized modern relief, not contour heights or ancient shorelines. Existing high-resolution SRTM detail remains unchanged in Israel/Jordan. No external map service or API keys.

Physical labels use the Natural Earth 10m vector files pinned at ca96624a56bd078437bca8184e78163e5039ad19: marine polygons, geographic region polygons and elevation points, lakes, and river/lake centerlines. Exact filenames, SHA-256 and source feature IDs (or zero-based source row for un-IDed rivers) are bundled in data/research/map-physical-names.json. The anchors are sourced feature interiors or line points, not surveyed points for areas. Large features may have several candidate anchors but appear only once per view. Label depths and collisions are DrashX cartographic choices; lakes and rivers reflect modern geography; reservoir names are excluded.

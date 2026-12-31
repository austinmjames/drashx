# AUS-138: Samaritan source intake — review only

This packet is not an imported edition, a complete collation, a complete Memar Marqah, a translation of the Samaritan Torah, or an approval to publish. The JSON file records 50 selected comparison candidates across Genesis, Exodus, Leviticus, Numbers and Deuteronomy and 3 short independent English drafts from an old German intermediary. The public reader should remain unchanged.

## Primary source evidence

- [August von Gall, 1918 collected edition (McMaster University scan)](https://archive.org/details/vonGall_SamaritanPentateuch): title leaf at PDF page 4, original Hebrew main text with critical apparatus. The selected printed Arabic-numbered pages are reversed in this scan. The final text correction list is printed XCIV, PDF page 109. The relevant corrections at pp. 157–158 concern the apparatus, not the quoted main-text fragments.
- [Von Gall, 1914 Genesis part (Harold B. Lee Library scan)](https://archive.org/details/derhebrischepent01gall): second physical scan of the same edited text. Also separately verified the University of Toronto fascicles [Exodus, 1914](https://archive.org/details/derhebris00gall), [Leviticus, 1915](https://archive.org/details/derhebrische00gall), [Numbers, 1916](https://archive.org/details/derhebr00gall) and [Deuteronomy, 1918](https://archive.org/details/derhebrischep00gall); the original dated title leaves and selected passages are visible. All 50 fragments checked against the collected edition and the corresponding individual fascicle. These check transcription/layout; they are not independent manuscript witnesses.
- Masoretic comparator: the repository’s actual reading text from the Open Scriptures Hebrew Bible, CC BY 4.0, with underlying Westminster Leningrad Codex in the public domain. Original work of the Open Scriptures Hebrew Bible available at https://github.com/openscriptures/morphhb. All 50 anchors and 50 MT fragments match the exact known base commit; SHA-256 digest per original verse is included. The base uses qere where marked; consonantal differences alone do not establish different vocalization or meaning.
- [M. Heidenheim, Bibliotheca Samaritana III, Weimar, 1896 (University of Toronto scan)](https://archive.org/details/bibliothecasamar03heid): title page (PDF 7) directly verifies 1896 even though archive series metadata says 1884. It contains Samaritan Aramaic typeset in square Hebrew, a German translation, notes and appendices. The title specifies books I, II, IV and excerpts of III and VI, not six complete books. The native p.30 begins the same Eden incipit as German p.44, despite the contents page apparently printing “50–55” for book II. Appendices and their exact book attributions still need review. The German and native page numbering reset; preserve physical PDF page and printed section together. Three curated opening excerpts are drafts from the 1896 German translation, **not** independent Aramaic translations. The 1896 corrigenda at p.212/PDF382 remains part of the specialist review.

The actual PDFs are not checked into this repository; archive locations, byte sizes and SHA-256 digests are in the packet. No modern electronic text or modern English translation was consulted for readings.

## Scope and categories

The 50 rows include Cain's spoken invitation (Gen 4:8); 24 age/duration differences; the spelling of the land name in Gen 22:2; the sojourn span in Exod 12:40; selected Decalogue differences; grammatical fragments in Leviticus and Numbers; the chosen-place forms and Gerizim reading. These are comparisons to the *main text of von Gall's eclectic edition*, not a claim that all Samaritans, manuscripts, or other historical traditions share each reading. The numeric differences are not historical calendar assertions.

Non-1:1 verse numbering is explicit. For example, Gall's Deut 5:18a–b corresponds to the MT coveting context at 5:21, not MT 5:18. Long additions are represented by short located fragments, not fabricated complete replacement verses. A fragment anchored after a verse must never replace the canonical MT verse in the reader.

## Licensing fence

The underlying print editions are pre-1931 and the historical source material is U.S. public-domain eligible. Consult the U.S. Copyright Office [Circular 22](https://www.copyright.gov/circs/circ22.pdf) and [Circular 15A](https://www.copyright.gov/circs/circ15a.pdf). This is not a global legal clearance; scan terms, territorial rights, editorial provenance and exact publication review remain necessary. Only short research fragments and new independently written summary/translation drafts are checked in. No archive images or modern transcriptions are redistributed.

The following are excluded:
- [DT-UCPH/SP](https://github.com/DT-UCPH/sp): its text/annotations are CC BY-NC 4.0.
- [Tal and Florentin 2024](https://doi.org/10.11647/OBP.0415): CC BY-NC 4.0, not a commercial derivation source.
- [SWORD SP](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=SP) and [SPVar](https://www.crosswire.org/sword/modules/ModInfo.jsp?modName=SPVar): copyrighted digital editions with noncommercial distribution only.
- Tsedaka/Sullivan (2013) and Macdonald (1963): modern copyrighted editions, not used. The historical partial Heidenheim edition is a distinct source.

## Verification and next gates

Run `python scripts/verify-samaritan-source-audit.py` from the repository root. If the seven exact historical source scans were lawfully downloaded into a local directory under their pinned filenames, add `--scan-dir /path/to/scans` to verify bytes and hashes. The validator checks the actual MT data, row uniqueness, canonical refs, reference scope, licenses, chronology arithmetic, scan locators, and fail-closed review flags; it does not claim to OCR or independently translate the historical texts.

Before any app import: independent scholar/source review of every main-text reading and its apparatus/errata, explicit versification mapping, independent Aramaic and German alignment for excerpts, full rights review, duplicate/canonical collision checks, correct DXT editorial conventions, UI/RTL/PDF accessibility and actual protected staging QA/cleanup. All ingest flags remain false.

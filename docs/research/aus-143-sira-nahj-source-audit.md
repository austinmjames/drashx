# AUS-143 — Ibn Ishaq / Ibn Hisham and Nahj al-Balagha: historical-source pilot

**Research only. Not approved for ingestion, edition activation, or publication.**

This pilot contains 50 distinct Arabic excerpts with newly drafted English renderings (25 Sira and 25 Nahj al-Balagha), direct PDF/printed-page citations and context. It is deliberately **not** a full translation, a critical edition, a scholarly authenticity determination, or a set of independently reviewed verses. No modern translation was consulted or used. The historical witnesses are five exact PDFs of two pre-1931 editions (two Toronto parts and one Chicago preservation copy of Sira, two digitizations of the same Nahj impression).

## Verified source details and significant findings

| Source | Exact PDF | Physical title and pagination evidence |
|---|---|---|
| Sira, Wüstenfeld, part 1 | [Toronto / Internet Archive](https://archive.org/details/p1daslebenmuhamm01ibnhuoft), 552 pages | Title PDF 5: Göttingen, 1858, Volume I, Text, Part I. Arabic reading order runs backward in scan. PDF 546 is the unnumbered opening, PDF 545 explicitly p.4, PDF 7 p.540. |
| Sira, Wüstenfeld, part 2 | [Toronto / Internet Archive](https://archive.org/details/pt2daslebenmuham01ibnh), 498 pages | Title PDF 5: Göttingen, 1859, Volume I, Text, Part II. PDF 492 is the unnumbered opening before printed p.544 at PDF 491; final p.1026 at PDF 7. |
| Sira, Wüstenfeld, alternate preservation copy | [University of Chicago Library](https://storage.lib.uchicago.edu/pres/2007/pres2007-0301.pdf), 1,392 pages | PDF 4 confirms text part I title dated 1858; PDF 6 confirms Volume II introduction, notes and index dated 1860. Arabic part II then part I, each ascending. All 25 selected Sira spans matched to their alternate exact PDF pages. |
| Nahj, Muhammad Abduh's annotated edition, scan A | [Bibliotheca Alexandrina / Internet Archive](https://archive.org/details/AAlexandrina-027913), 436 pages | Title PDF 16, Beirut, al-Matbaʿa al-Adabiyya, 1885. Preliminary table p.1 at PDF 6; part I sermon starts at PDF 24 / printed p.9. Part II table p.1 PDF 274; second title at PDF 282; part II p.151 PDF 432. |
| Nahj, same edition, scan B | [Bibliotheca Alexandrina / Internet Archive](https://archive.org/details/AAlexandrina-076454), 439 pages | Title PDF 18: same 1885 imprint, different library identification and scan; part I p.9 PDF 26; part II final p.151 PDF 434. |

- The two Toronto Sira text-part title pages are dated **1858** and **1859**; the Chicago preservation scan confirms the separate 1860 Volume II title for introduction, notes and index. This explains the broader 1858–1860 range. The actual 1860 index (PDF 364 / printed 285) independently confirms the farewell pilgrimage headings at 966, 967 and 968. The second scan corrected three initial excerpt locators from 948/949 to 968/969 and clarified two Arabic readings (Sira-005 passive construction verb, Sira-025 love rather than companionship). Keep exact part identifiers. Neither fixed PDF-offset assumption is safe across the entire part; only the 89 explicitly checked anchors are represented in the manifest.
- Both Nahj title pages say **al-Sayyid al-Murtada**. The footnote in both final colophons (part II, p.151) identifies the compiler as al-Sharif al-Husayni known as al-Radi, Muhammad ibn al-Husayn, and explains the additional epithet al-Murtada by reference to his ancestor Ibrahim. Record both bibliographic details; do not incorrectly attribute the compilation to a different individual purely on the title page. This remains an editorial attribution, not proof that all sayings are contemporaneous records of Ali.
- The Nahj page numbers reset for each part and its tables. The alternate scan comparisons for all 50 excerpts confirm the **same respective editions**, not independent textual traditions or independent reviewer agreement. The main text and Abduh's printed apparatus are visibly separated. Numbered note callouts have been stripped from these selected draft texts rather than silently blending commentary with the base.
- The 1885 colophon reserves printing rights in the historical edition. The underlying printed edition predates 1931, but that statement, the age of publication, and archive availability are not a standalone modern scan licence. Review current archive terms, attribution and any relevant territory before publication. Do not redistribute facsimile images in the application.
- The Qatar National Library catalog corroborates relevant historical editions but is not used as a scan source in the excerpt draft. Its 1885 entry is marked copyright not evaluated; access to the 1895–96 alternate bookreader image was denied, so no content from it was used. The Michigan/Google alternate is not used. The [Chicago Library preservation service](https://www.lib.uchicago.edu/about/directory/departments/pres/full-book-digitization-service/) describes its public-domain book-digitization program; its actual PDF was used for a second same-edition visual check only, not for facsimile redistribution. Modern English translations—including Guillaume (1955), Jafery and Raza—are excluded entirely.

## Scope and editorial method

- Sira: editorial preface, birth tradition and nursing, alliance of al-Fudul, Khadija and commerce, Kaaba mediation, accounts of revelation, migration to Abyssinia and dialogue before the Negus, the transmitted Medina document, prayer and companionship, farewell sermon, later biographical reports. The 1859 part is represented by six excerpts.
- Nahj: first sermon (theology, Adam and prophets), letters to the judge Shurayh, Uthman ibn Hunayf, tax collectors and governors, the letter to Malik al-Ashtar, and selected sayings on ethics, learning and worship. Ten short complete sayings and selected longer contiguous passages; modern numbering is deliberately not assumed.
- Each Arabic draft is based on direct visual reading of its exact historical facsimile page. The Arabic is normalized text (not diplomatic), with most diacritics and printed apparatus markers omitted, and spelling/spacing normalization recorded. The English translation is a fresh working rendering from that Arabic; this is a first pass with an additional same-edition visual comparison of each excerpt. Some terms require more specialized philological review. Each context note distinguishes the source's claim, attributed report or doctrine from contemporary independently established fact.
- This is a selective pilot, not a representation of the entire historical work or the range of its views. In particular, the complete surrounding sermons, letters and historical narratives remain outside the excerpt. Do not market the collection as the full texts, an authenticated hadith collection or a complete historical edition.

## Independent review gate

Use the JSON locators and source fingerprints. An independent qualified reviewer should compare every Arabic word to the image, mark uncertainty and note omissions, check the English independently against the base, then resolve chapter/letter/saying mapping against a separately authorized source. Verify edition attribution, historical/public-domain scope, archive usage, and region-specific publication rights. Do not claim an edition is clear merely because the checksum or structural validation succeeds.

Keep source-native identifiers stable and retain source part + printed page + exact PDF page + incipit. Do not substitute modern canonical numbers for the original locators, join the two parts by assuming consecutive printed pagination, or conflate attributed author, compiler and editor. A future reviewed import needs consistent Arabic RTL, on-screen/export callout and note behavior, accessible references, collection classification and protected staging cleanup proof before activation.

## Reproduction

The exact source URLs, bytes, SHA-256, 89 observed anchors, all 50 working records and release holds are in `aus-143-sira-nahj-source-audit.json`. The manifest contains **no PDF image files**, no modern translation and no runtime resource.

```sh
python scripts/verify-aus-143-source-audit.py --self-test
# Optional exact input recheck after obtaining the five files directly from their source URLs:
python scripts/verify-aus-143-source-audit.py --self-test --pdf-dir /path/to/historical-pdfs
```

The validator checks source fingerprints when requested, identifier uniqueness, source and printed-page locators, paired-scan identity, Unicode normalization, text separation and ingest gates. It intentionally **does not** establish textual or translation accuracy. At this checkpoint, independent Arabic and English reviews remain 0/50; approved imports remain 0/50.

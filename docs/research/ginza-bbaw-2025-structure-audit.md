# AUS-145 — BBAW Left Ginza, separate attributed edition candidate

**Metadata only, not a text import or a release approval.** The historical Lidzbarski 1925 PD source packet in this branch remains unchanged. This is a different, modern scholarly edition of the **Left** Ginza, not a public-domain text or a source for the Right Ginza.

## Primary rights evidence and exact version

The publisher's [Ginzā Rabbā digital edition](https://ginza.bbaw.de/) labels its site contents **CC BY 4.0** and gives the following citation elements: *Ginzā Rabbā [Digitale Edition]*, edited by Bogdan Burtea, issued by the Berlin-Brandenburg Academy of Sciences and Humanities, Berlin 2025. The exact homepage returned that statement on 2026-12-31. Its official data loader requests `/data/ginza_smala_manuscripts.xml` and `/data/ginza_smala_translation_de.xml`. These two exact publicly served files were downloaded read-only to a temporary local audit workspace, fingerprinted, and structurally inspected; their body text was not copied into this repository, application, or database.

The [official TELOTA repository](https://github.com/telota/ginza_digitale_edition), commit `5d18715d4f46f976cadbe8cdf613458a5f86140d`, is an older snapshot than the deployed edition. Its MIT licence applies to the software; the live publisher's data/content declaration is the relevant permission evidence for the text. Both XML headers identify BBAW but have no standalone TEI licence/availability declaration. Treat the site statement and the exact official data URLs together as strong source-level license evidence, **not** proof that all third-party manuscript images or external cited works can be reused. Confirm source-specific exception handling and attribution before ingestion. No new permission message or other external contact sent.

| Component | Github snapshot | Live publisher file |
|---|---:|---:|
| Manuscript XML bytes | 2,694,184 | 3,282,222 |
| Lemma/apparatus nodes | 8,687 | 10,780 |
| Variant readings | 14,006 | 17,201 |
| German XML bytes | 382,397 | 392,952 |
| Native page markers | 110 | 138 |
| German page markers | 137 | 138 |
| German named chapter sections | 94 | 94 |

These are substantively different XML versions, not encoding or newline changes. The homepage, data loader, edition-about XML, converter and utility file match the repo snapshot exactly, but the two text XMLs, data parser and rendering-page script do not. The research manifest records each exact live URL, SHA-256, bytes and old GitHub hash. Do not silently replace the old repo XML with unsourced or modified content or substitute its earlier counts for today's actual site.

### Attribution and free access

[CC BY 4.0](https://creativecommons.org/licenses/by/4.0/) allows commercial sharing and adaptation subject to its conditions, including appropriate credit, a license link, marking modifications, and no additional legal/technological restrictions on reuse. Candidate attribution (retain editor, year, publisher, source, license and exact version/retrieval date):

> Bogdan Burtea (ed.), *Ginzā Rabbā [Digital Edition]*, Berlin-Brandenburg Academy of Sciences and Humanities, Berlin, 2025. Source: https://ginza.bbaw.de/ — CC BY 4.0. Retrieved 2026-12-31. Adapted for DrashX: [accurately state the changes, including segmentation, script conversion or translation if actually made].

The source attribution is **not** a removable DrashX marketing credit. If eventually imported, preserve it in edition information, public views, editable exports, PDF/EPUB/Word/source manifests and any adapted translation regardless of Free/Pro plan. Do not describe the edition as DrashX-authored, exclusive, PD, or as endorsed by BBAW. Do not impose product-specific restrictions on the CC-licensed content itself. Keep user-authored materials and licensed text separable; actual product license/rights implications still require review.

## Structural findings from the live XML

The edition's documentation describes the oldest Paris manuscript A as the base manuscript, represented in transliteration, with variants from other witnesses and possible preferred readings in the edited text. It describes German rendering as generally following the original line where possible. This is a *critical edition*, not a facsimile transcription of a single manuscript and not a direct native-script file. The primary text tree contains Latin-based transliteration, one Mandaic punctuation sign, nested apparatus, and additional marks. Display in Mandaic script is a software conversion, not untouched native manuscript text. The exact source converter demonstrably preserves unsupported forms (e.g. synthetic ā, ū, ḥ, ȧ and bracketed tokens) rather than automatically resolving them. Preserve transliteration; don't claim every rendered codepoint is native, round-trippable, or separately source-verified. The upstream Noto Sans Mandaic font has an OFL file, independent of the content license. Any actual font/RTL/diacritic/PDF proof must be tested separately.

- Native structure: three text books and a separately marked colophon, 138 page breaks, 3,383 raw line markers, 10,780 app/lemma nodes, 17,201 readings, 13 declared witnesses. Every apparatus has exactly one direct lemma, but 652 apps are nested within lemmas. Never use generic XML `itertext()` on the native edition: that would blend the alternate readings into the base text. Keep source line/marker order, selected lemma, nested markup, variant, original witness IDs, and editorial distinctions. Five native line markers occur inside structured elements (including one inside a lemma).
- German structure: three books, 94 named chapters (4, 28, 62), 138 page breaks, 3,380 raw line markers, and a colophon. Its header label refers to chapter 2 despite containing all three books; use the actual structure, not that title string.
- Native and German page labels both span 1–138 but their XML book divisions differ on pages 37, 38 and 74. Pages 38 and 74 contain chapter transitions in German; page 137 mixes final text and colophon, and p138 remains colophon. No chapter, book or verse mapping by arithmetic.
- Raw marker counts mismatch on pages 34, 61, 108. Running the **actual downloaded live source parser** with jsdom 26.1.0 (local DOM emulation, no browser claim, no network, no source text persisted) found 3,382 rendered native line keys and 3,380 German keys. On p34 the source renderer skips the empty native raw ordinal 17 and its resulting key count matches German, but we have **not** independently aligned the later words on that page. On p61 native key 25 lacks a German key; on p108 native key 24 lacks German. Hold these slices rather than auto-shift or fabricate translation.
- p117 includes 12 explicit suffixed keys 6a–6l in both sources. German chapter 37 starts at 6a (after numeric 6); chapter 38 starts at 7 (after string 6l). Source renderer has special-case handling for these lettered lines. Retain the exact string and document order, never `parseInt`-coerce the reference, renumber or add one to an alphanumeric label.
- The two Left Ginza editions have 94 sections in corresponding book order, which provides 94 historical heading candidates against the Lidzbarski 1925 printed section map. This does **not** demonstrate content equivalence, direct original/translated line identity or canonical verse numbering. All rows have `alignmentApproved:false` and chapter `ingestApproved:false`.
- Nine reading references contain the undeclared literal `witness`. Two cause values contain apparent typos (`transpostition`, `âddition`); four `noValue` causes and 24 readings with absent cause require review, not fabricated corrections. Nested apparatus paths and raw source identifiers are retained, no witness invented. Colophon is a separate record type and not a scripture chapter.

## Implementation and QA requirements (later, separately scoped)

1. Develop source adapter with the exact live content hashes and a controlled revision policy, not automatically updated upstream main. Keep rights/attribution records separate from 1925 PD base and from future native Right Ginza. Rights holder/source terms and any third-party restrictions must be reviewed before ingestion.
2. Parse TEI into a lossless internal reading model: separate selected lemma from apparatus, do not lose nested content/tails or nontext marks, test raw versus rendered line order and skip cases. Preserve source XML page/line labels as strings (including suffixed markers), distinct book/section boundaries and colophon.
3. Verify native selected reading and transliteration conversion against actual edition content with an independent qualified review; no direct-Mandaic translation claims for the historical German-based drafts. Verify the 94 section crosswalk semantically and the exceptional page alignments manually.
4. Explicitly mark language and data editions; render RTL with Mandaic font, preserve brackets and glyphs, test search, copying/selection, passage references, reading, comparison and exports on mobile/desktop. Skip missing German lines with a visible honest unavailable state, not guessed text.
5. Do not activate any collection or edition without passing source, rights, export and protected QA gates. No new DB writes, migrations, pricing, provider changes or hosted builds were made.

## Reproducibility

- `ginza-bbaw-2025-structure-audit.json`: metadata-only exact source manifest, 138 page markers, 94 German section locators, 13 witness IDs, nested and anomalous reading locators, structural flags; no scripture text.
- `ginza-bbaw-2025-render-audit.json`: source parser counts/key gaps and chapter boundary metadata, synthetic conversion probes only.
- `scripts/audit-ginza-bbaw-2025.py`: stdlib structural regeneration with an explicit local source directory of exact fingerprints; static metadata validation without sources. Verifies chronology of markers, flags, candidate IDs, matching historical headings, parser counts, suffix handling, and synthetic lemma projection (nested alternate readings/editorial notes excluded); 20 negative cases rejected.
- `scripts/audit-ginza-bbaw-2025-render.mjs`: optional test-only DOM emulator using an isolated externally installed jsdom 26.1.0. No added DrashX dependencies. Pass the exact source directory, local jsdom module path and output filename. It writes metadata only and does not import or publish text.

Example verification: `python scripts/audit-ginza-bbaw-2025.py`; use `--source-dir /path/to/exact-publisher-files` for equality against source. All hashes and structural checks passed from the exact downloaded public files. Native browser was not available in this audit environment; no browser/semantic/legal clearance claimed.

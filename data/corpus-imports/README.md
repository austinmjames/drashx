# #205 LDS historical corpus preparation

The verse-card Book of Mormon catalog (`data/texts/book-of-mormon/`) is imported from pinned BYU OpenScripture `5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d`: 1830 original and 1920 translation, 15 books, 239 chapters, 6,604 verses. BomDB remains a comparison witness and is not the imported 1830 text. Doctrine and Covenants is still blocked.

The 1830 Palmyra Book of Mormon and 1921 Salt Lake City Doctrine and Covenants are promising historical witnesses. **The 1830 and 1921 D&C digital corpora remain blocked. A distinct 1920 Book of Mormon candidate has been prepared for local QA only; no hosted corpus is approved.** Historical-public-domain status is not evidence of a faithful transcription, worldwide rights for later editorial additions, or the correctness of a modern reference alignment. See `lds-review.json` for precise source and rights evidence, pinned candidate and comparison commits, documented defects, and the present block.

## Reproduce the review locally

Obtain the publicly accessible, pinned BomDB repository (`d220841ee4eef60b3c9008dfba738d5f0a18c80d`) outside the DrashX tree. The verifier checks the exact `contents.json`, `verses.json` and MIT license bytes, consumes ONLY the 1830 witness, and validates every mapped book/chapter/verse slot before offering a research-only export. No 1992 or other modern text is copied. The modern reference labels are not the original 1830 chapter numbering. One reference slot has no text and another is punctuation-only; the former is contradicted by printed 1830 page 248. Never infer that these are historical omissions, silently fill from another edition, or represent the unverified digital file as a faithful facsimile.

```sh
python scripts/prepare-lds-corpora.py --source-dir /path/to/pinned-bomdb --review-json /tmp/lds-unqualified-review.json
python scripts/compare-lds-witnesses.py /path/to/pinned-bomdb /path/to/pinned-byu-openscripture
python scripts/verify-lds-corpus-preparation.py
```

For the comparison only, pin BYU-ODH/OpenScripture at `5bb892306b4cf27e6aabd2f675fb67bbbc57eb5d`. Its 1830 column is used solely to quantify discrepancies; the exact revision now includes CC BY 4.0 license and its independent 1920 column is a separate historical candidate. A total of 1,486 modern reference slots differ in letter sequence across all 15 books. These are not all established errors; some may be textual alignment, orthography or incomplete review. They establish the need for a primary-source fidelity audit before the actual import. The separately released 2026 1920 Reader’s Edition has explicit public reuse language but is a distinct revision and has malformed/missing verse labels in the pinned digital copy; it is not accepted as an exact 1920 witness.

## Safe synthetic verification

```sh
python scripts/prepare-lds-corpora.py --fixture-sql /tmp/lds-fixture.sql
# With an existing disposable PGlite module and app built against the loopback fixture endpoint:
DRASHX_PGLITE_MODULE=/path/to/pglite/index.js DRASHX_LDS_FIXTURE_SQL=/tmp/lds-fixture.sql \
DRASHX_TEST_API_PORT=4948 DRASHX_TEST_PORT=4949 node scripts/verify-lds-corpus-browser.mjs
```

The fixture is exclusively original English fictional text and `qa-lds-historical-fixture`. It proves the native section work/book/chapter schema, numbered reference display, original-only role, existing public read permission, and denial of write access. It installs neither real work. The legacy 1830/D&C SQL output option explicitly fails closed without producing a file. Do not run the fixture against hosted databases.

## Separate 1920 candidate for local QA

BYU OpenScripture at the pinned revision includes a CC BY 4.0 license requiring attribution to WordCruncher and BYU Office of Digital Humanities. Only the historical 1920 column is extracted; no later version, editorial notes or cross-edition gap filling is included. The independent 1920 scan (printed copyright 1920, Internet Archive identifier bookofmormonacco00bookuoft) was checked for reference and source fidelity; the OCR comparison is useful but not proof of perfectly corrected transcription. The displayed attribution identifies the digitization and its uncertainty, licenses, exact revision, historical scan and transformations. The two source verse strings with leading/trailing whitespace are preserved; no wording normalization is used.

```sh
python scripts/prepare-bom-1920.py /path/to/pinned-byu-openscripture /path/to/pinned-bomdb --bundle /tmp/bom-1920-qa.json --sql /tmp/bom-1920-qa.sql
# optional additional corpus validation, with existing synthetic fixture + browser command above:
# DRASHX_BOM_1920_BUNDLE=/tmp/bom-1920-qa.json DRASHX_BOM_1920_SQL=/tmp/bom-1920-qa.sql
```

Expected bundle SHA256 `57ae26f56e624c3de4915443494033ba023f901649c9188e4f114812c189facf` and SQL SHA256 `71da83592f7f84d493ab40b6819352c2066d6c0661c0fa60f3644ffdc475d3e6`. The SQL is not a migration, rejects duplicate work identity, and must never be executed against hosted data without distinct explicit approval. Use `book-of-mormon-1920` in the available-only LDS Browse registry and preserve the 1830 slug for future review. No modern edition claim; use the precise historical title.

## Remaining release gates

- Continue independent review of 1920 transcript caveats and obtain hosted import approval, or locate a reliable 1830 transcription, and locate a 1921 (or separately identified earlier) Doctrine and Covenants transcription. Review any source/license changes, and transcribe corrections only from the chosen original printed witness with page-level evidence. Compare all references; adjudicate significant discrepancies, confirm book/chapter/verse sequences and dates, and retain original language and attribution. Do not load newer LDS editorial additions without rights approval.
- For the 1921 D&C, distinguish its 136 sections and historical Official Declaration 1 from later additions. Do not invent modern verse mapping or treat unsourced Wikisource text as a particular historical edition.
- Once rights and source fidelity are verified, issue a reviewed version-specific data hash and import artifact with exact source, provenance and licensing. Apply only after explicit hosted import approval and protected QA, never as a deployment migration. Keep unavailable collections hidden from the available-only Browse list until actual data exists. Historical original English is original, not a fabricated Hebrew/Greek translation.

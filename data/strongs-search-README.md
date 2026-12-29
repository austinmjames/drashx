# Strong’s lexical search data

The four JSON files are derived search data, separate from application code and
the exact canonical reader text. They do not import or replace Scripture or
stored word tokens. A match is a lexical lead, not a theological interpretation.
The occurrence list still uses the existing indexed canonical token lookup.

## Source and license

- `strongs-search-he.json`: James Strong's public-domain dictionary (1894),
  transcribed by the Open Scriptures Hebrew Lexicon (CC BY 4.0;
  https://github.com/openscriptures/HebrewLexicon,
  https://creativecommons.org/licenses/by/4.0/). Credit Open Scriptures Hebrew
  Bible project. The XML already used by DrashX is retained in the DrashX
  repository at commit `d6a76a5ba070587e3891e9bf3805571f9881e281:lexicon.xml`.
  SHA-256: `b2dfe6c061f4adfa01fa4743667b764aab5d718adfd0a6e705d49ffd1efbd94b`.
  Parsed lemma, source gloss/usage and supplied transliteration; derived
  DrashX romanization is an additional search aid.
- `strongs-search-grc.json`: John Jeffrey Dodson (2010), public-domain
  lexicon; biblicalhumanities XML conversion CC0 1.0
  (https://github.com/biblicalhumanities/Dodson-Greek-Lexicon,
  https://creativecommons.org/publicdomain/zero/1.0/), pinned commit
  `74f70358d4acfaf2f980bf2feb58ab7115cbbcbc`.
  XML SHA-256: `39c6cb8053ef0adeffac7bbec1d1bc4f96c69424f8e6668f19b4244d3f234639`.
  Lemmas, brief/full definitions and derived romanization only.
- `strongs-search-forms-he.json`: Open Scriptures Hebrew Bible, CC BY 4.0
  (https://github.com/openscriptures/morphhb, commit
  `db6c5c9b46b8f39346f10915ddb1a70dcd429901`). Modification: token alignment to
  the DrashX reader's existing canonical text and normalization into unique
  native/romanized word-form keys with explicitly mapped lexical IDs.
- `strongs-search-forms-grc.json`: Tauber, J. K., ed., MorphGNT: SBLGNT
  Edition (https://github.com/morphgnt/sblgnt, commit
  `aaed91e57c8e4a8dc9a2383e129ca5e75fe6393d`; version 6.12 DOI
  https://doi.org/10.5281/zenodo.376200). Morphological data and lemmas CC
  BY-SA 3.0 (https://creativecommons.org/licenses/by-sa/3.0/); original
  SBLGNT text is subject to its own license. This separate modified
  morphology-derived lookup file is CC BY-SA 3.0, not the application.
  Modification: align to existing canonical Greek reader verses; exact or
  unambiguous lexicon matches only; normalize unique word-form keys and map to
  credited Dodson identifiers. No connected verse text or sequence is included.

Use the four files as data; don't merge share-alike data into proprietary
application source. The public Attributions page gives the full credits.

## Reproduce

Place the pinned source files and Git checkouts under one directory:
`lexicon.xml`, `dodson/`, `morphhb/`, `sblgnt/`. Run
`node --import tsx scripts/build-strongs-search-index.ts <directory>`.
The script verifies source commits and XML hashes and only uses the canonical
reader files already in the repo. It does not contact Supabase. Unknown,
unmapped, misaligned, ambiguous compound, and omitted tokens are not guessed. Where a source ID has multiple distinct lemma spellings, direct lemma and definition search remain available, but the UI does not infer which lemma an inflected form belongs to.

Generated coverage: 8,673 Hebrew/Aramaic lexical IDs, 5,408 Greek IDs (5,410
distinct records), 46,176 Hebrew and 16,697 Greek normalized attested form
keys, derived from 219,092 and 136,161 indexed candidate tokens respectively.
An unindexed or unsupported form may not be searchable; a lexicon entry may
have no occurrence in the current canonical corpus.

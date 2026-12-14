# Attribution

DrashX shows the Hebrew Bible and the Greek New Testament, then a lexicon popover for each word. The popover is filled by `scripts/load-tokens.ts`. A field is stored only when that source has it.

## Reading text

| Text | Source | License |
| --- | --- | --- |
| Hebrew | [Open Scriptures Hebrew Bible](https://github.com/openscriptures/morphhb), Westminster Leningrad Codex | OSHB is CC BY 4.0. The codex is public domain. |
| Greek | [SBL Greek New Testament](https://github.com/LogosBible/SBLGNT) | CC BY 4.0. Copyright 2010 Society of Biblical Literature and Logos Bible Software. |
| JPS 1917 | Sefaria | Public domain. |
| World English Bible | [TehShrike/world-english-bible](https://github.com/TehShrike/world-english-bible) | Public domain. |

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

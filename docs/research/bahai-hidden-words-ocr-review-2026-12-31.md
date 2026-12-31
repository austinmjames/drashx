# AUS-142 — Hidden Words transcription review packet (not an edition)

This research packet is a **manual transcription aid**, not a publication-ready
corpus, DXT translation, source-text import, or verification of semantic equivalence.
It uses the two exact historic facsimiles already pinned in the
[edition audit](./bahai-edition-source-audit-2026-12-31.md). No modern text
or translation is used or reconstructed.

## Deliverables

- [Source locator manifest](./bahai-hidden-words-source-locators-v0.1.json):
  independently reviewed numbered starts, 71 Arabic-derived and 82
  Persian-derived units.
- [OCR review packet](./bahai-hidden-words-ocr-review-v0.1.json.gz): 98 page
  crops' metadata (52 English, 46 Arabic/Persian); two recognized-text
  passes per page; English primary OCR line coordinates and 153 numbered-start
  candidates; native-language **page-level** review windows in Cairo physical
  order. Includes source PDF SHAs, crop and pass metadata, OCR model SHAs,
  raw OCR text fingerprints and paratext references. The packet retains raw
  OCR defects intentionally. Its 153 numbered rows contain **zero verified
  transcriptions** and all ingestion eligibility flags are false.
- [Manual reviewer worksheet](./bahai-hidden-words-manual-review-v0.1.csv):
  one row per unit, printed page/PDF sheet/side, source numbering and candidate
  page windows; blank verified text/end-locator/semantic/rights/reviewer
  fields. It is a work queue, not an import template.
- [Packet builder/verifier](./build-bahai-hidden-words-review.py):
  `python docs/research/build-bahai-hidden-words-review.py` checks the
  packet in place without network calls or app changes. It also validates the
  pinned source PDF/model files and rebuilds the packet with
  `--source-dir /path/to/local/ocr-artifacts`.

## OCR method and limits

Historic PDF scans were rendered in grayscale at matrix scale 4, English
horizontal crop 6–95% and vertical 8.5–95% of the page half; native horizontal
7–94.5% and vertical 5–95%. The packet records the exact PDF crop coordinates.
English pages were processed on those full crops using Tesseract 5.5.0
`eng`, PSM 6, best and fast models. Native handwritten pages used
`ara` (pp. 3–16) and `fas` (pp. 17–48), PSM 6; the best model was given a
border-trimmed horizontal crop (full vertical extent, exact pixel bounds
recorded), and fast was given the full crop. To regenerate from the recorded
coordinates, render the exact PDF sheet after verifying its SHA, apply the
recorded PDF clip and scale, then the primary native pixel crop if applicable.
Each OCR pass emitted TXT and TSV together with
`-c tessedit_create_txt=1 -c tessedit_create_tsv=1`. The builder expects
`en-03.raw-best.txt/.tsv` etc.; primary native uses
`native-03.candidate-best.txt/.tsv`; alternate always `raw-fast`.
The source PDF and model file names and fingerprints are enforced by the
builder. Raw line confidence is an OCR measurement, never a proof of correctness.

A rough OCR quality screen (token confidence, not character accuracy):

| Pass | Tokens | Median confidence | Tokens below 60 |
|---|---:|---:|---:|
| English best | 9,295 | 96.2 | 3.2% |
| English fast | 9,324 | 96.4 | 4.2% |
| Native best | 5,802 | 54.2 | 55.3% |
| Native fast | 7,459 | 53.1 | 56.7% |

**Native OCR is unusable as a verified transcription.** Do not compare OCR
body text as if it were the original, infer a specific source unit from a
misread numeral, use automatic transliteration/translation, or normalize
the handwriting into invented text. English OCR also visibly misreads some
numbers and headings, including on pages 30, 39, 43, 48 and 53. The anchor
heuristic was constrained to the known printed start counts and manually
disambiguated at those five pages. Its line ID and y-coordinate are search
aids, not new verified source boundaries. Candidate windows include the next
numbered-start page to aid review of page continuation; no candidate window
is an exact verified end span. Both scans may contain material outside
the OCR crop, and the source facsimile remains authoritative.

## Manual review gate

1. Review each of the 153 English entries against the actual 1929 scan;
   fill verified text, headings, punctuation, capitals, hyphenation, start
   and end source coordinates. Keep the unnumbered opening/closing separate.
2. Have Arabic and Persian readers transcribe each corresponding 1921 unit
   from the source scan (not the unreliable OCR attempts), preserving native
   spelling and meaningful diacritics; fill exact ends and separate paratext.
3. Confirm body-level meaning and boundaries across editions, including Cairo
   Arabic logical 45 printed 54 (distinct from actual 54), Persian canonical
   35 relocated to Cairo 82, canonical 36–82 mapped to Cairo 35–81, and the
   Cairo 82 / unnumbered conclusion split across pp. 47–48.
4. Independent second review records corrections and signed review state.
   Keep any uncertain span held rather than fill it by inference. Resolve
   territorial rights, attribution, and exact edition identity separately
   before enabling any reader import. No default-religion or Bible OSIS
   changes are approved by this audit.

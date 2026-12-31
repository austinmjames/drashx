# AUS-142 — Iqán historical English page comparison

**Candidate collation only, not a completed textual or rights review.** Reacquired the exact 1907 and 1915 facsimiles (hashes in the [section locator audit](./bahai-iqan-source-audit-2026-12-31.md)); both match. Every historical printed page 1–190 was compared by corresponding PDF sheet (1907 PDF13–202 / 1915 PDF7–196).

The 1907 PDF's embedded text was extracted using PyMuPDF 1.26.6. The 1915 facsimile was rendered at 2.8x grayscale, then processed with Tesseract 5.5.0 English PSM6. The *normalized ASCII lexical-token* sequence comparison uses NFKC/casefold, removes common digitizer strings, joins hyphenated line breaks, and applies SequenceMatcher without auto-junk. It retains only counts, scores, and normalized-text hashes; neither raw OCR nor full transcriptions are committed. This deliberately does not compare exact punctuation, capitalization, diacritics or semantic interpretation.

| Check | Result |
| --- | ---: |
| Body pages compared | 185/185 |
| Body median token agreement | 0.99413 |
| Body weighted token agreement | 0.99288 |
| Minimum body agreement | 0.96825 |
| Body pages at least 0.98 | 174/185 |
| Exact normalized sequence | 38/185 |
| Blank / glossary | 1 / 4 |
| Targeted visual page pairs, including earlier start/boundary/end review | 17 |

Every body page under 0.98 (11 pages: 22, 32, 64, 67, 68, 80, 102, 114, 143, 160, 185) was inspected against both facsimiles. On the lowest pages, line-wrap splitting, noisy scanned type, punctuation, small footnotes, and OCR recognition account for observed differences. The 1915 page 32 contains visible ink marks; p143 has a tiny footnote; neither scan's machine extraction should be treated as an authoritative transcription. Chapter II p68 and final p185 visibly correspond. On the blank after p185, two OCR tokens are noise, not missing body. All four glossary pages are separate; pp188–190 actually have differing running headers between editions (1907: Glossary; 1915: The Book of Ighan), so do not merge them or infer edition identity from high scores.

See [metadata-only comparison](./bahai-iqan-english-ocr-candidate-v0.1.json). There is no page-offset anomaly detected by the candidate comparison. A high lexical overlap is not full collation: uninspected punctuation, typographical differences, and OCR errors remain; exact edition IDs must stay separate. Independent native-language alignment, exact paragraph and note boundary verification, human English proofing, and distribution/scan rights remain held. Every ingest and semantic/rights clearance flag stays false. No modern edition or corpus import, no app/runtime/DB/host changes.

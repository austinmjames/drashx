# AUS-142 — Iqán historical section locator audit

**Research only; not ingest-ready.** Three exact dated historical facsimiles have been acquired and hashed. This adds a reproducible section-boundary and English pagination candidate, not a transcription or an edition publication decision.

## Exact witnesses

- [Bombay 1893 original-language witness](https://archive.org/details/Kitab-i-iqan1893Edition), 213 PDF sheets. Persian text with Arabic passages (catalog language alone is insufficient). Final sheet shows Bombay and the 1310 AH Dhu al-Qi'dah colophon. The first sheet is unnumbered; printed p3 starts PDF2, and p214 is PDF213. Do not treat the colophon as body text. SHA-256 `06a98d013fa309fe68038448cc1c6b5e73fa06dded4ede59626144154e3794b3`.
- [Chicago 1907 second edition](https://archive.org/details/bookofighan00bahiala), Ali Kuli Khan assisted by Howard MacNutt, September 1907, 208 sheets. Body printed pp1–185 = PDF13–197; inferred blank p186 = PDF198; glossary pp187–190 = PDF199–202. SHA-256 `9baa6c2603ca049b560c6a5be7d889d2e5c1f09a6a9ed79417dc6561ecfd04fa`.
- [Chicago 1915 third edition](https://bahai-library.com/bahaullah_ali-kuli-khan_macnutt_iqan), same named translators, February 1915, 196 sheets. Body printed pp1–185 = PDF7–191; inferred blank p186 = PDF192; glossary pp187–190 = PDF193–196. SHA-256 `dfa39534c69b501ffa0e171c2fab2aae6dff44879081fb62246726c963985451`.

All three downloads match the recorded byte counts and SHA-256. Archive rights labels offer a historical evidence route, not worldwide reuse clearance; keep edition and scan rights separate. Do not import the modern 1931/1950 translation or later digital editions on the basis of these witnesses.

## New section boundary

The English editions both print Chapter II at p68 (1907 PDF80; 1915 PDF74), after the p67 ending of Chapter I. Visual comparison confirms the headings and opening anchor on both pages. The native witness has its candidate corresponding section boundary **within printed p75 (PDF74)**, lower third, beginning inline with the Arabic incipit referring to the second section and the sun of reality, rather than at a page break. The following native sheet, p76/PDF75, continues this passage and then the Persian exposition. This is a direct facsimile locator for subsequent bilingual review; it is not proof of equivalent wording, full paragraph alignment, or an independently reviewed reading. Section I begins on the unnumbered native opening sheet and at printed p1 in both English witnesses.

The candidate English page map covers p1–190 with exact PDF offsets observed at the opening, boundary, ending, blank and glossary sample pages. The samples p1, 67, 68, 185, 186, 187 and 190 were inspected side-by-side; the two editions show corresponding readable layout/anchors, while p186 is a blank body-to-glossary separator. Full English collation is outstanding. Page equality does not establish textual equality. Retain each edition's independent identifier; OCR is not authoritative.

## Handoff and gates

See [metadata-only manifest](./bahai-iqan-source-locators-v0.1.json). Native OCR is only an aid for candidate anchors. Next: full historical English page comparison and manual inspection of differences, native-language independent review of both section starts and all body/paragraph boundaries, then semantic comparison of source and translation; preserve Arabic/Persian language runs and historical spelling. Do not convert printed pages to Bible verses or modern paragraph IDs; distinguish translator glossary, front matter, notes and colophon. Exact source rights, human review, canonical coverage, and reader/import QA remain required. Every ingest/rights/semantic review flag is false. No modern copyrighted edition or text was copied to the repository.

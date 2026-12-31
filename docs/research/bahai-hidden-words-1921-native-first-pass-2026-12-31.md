# AUS-142 — Cairo 1921 native first-pass research packet

**Held; not a text edition, not ingest-ready, not a release.** This is a visual working transcription of the exact dated Cairo witness, made directly from its historic facsimile. It is not the modern official Arabic/Persian edition and must not be used to populate a reader or export.

- Source: Jean Stannard Cairo edition, 1921, historical Arabic/Persian text in the back of the volume; [catalogue](https://bahai-library.com/bahaullah_hidden-words_early_translations), [facsimile](https://bahai-library.com/pdf/b/bahaullah_hidden-words_1921_reduced.pdf).
- Original scan: 58 PDF sheets, 3,962,146 bytes, SHA-256 `df1093b46f778beb0675f888c458c288e0730474e3e95de9f4d540ab8db527f4`.
- Draft packet: `bahai-hidden-words-1921-native-first-pass-v0.1.json.gz`, 46,455 bytes, SHA-256 `08fc075447c96150e9f86980afefad20861c2d311b25f86b35226c9a65972382`.
- 46 printed source pages (3–48), 71 Arabic and 82 Persian numbered starts, plus seven separate unnumbered opening, prelude and closing segments. All 188 working draft lines are represented once; rows retain the printed page, sheet and side locators and document the prior numbering audit's exceptions.
- Native Cairo Arabic logical 45 is printed 54; the true logical 54 is separately recorded. Persian physical 35–81 correspond to London 1929 numbered 36–82; physical 82 maps to London 35, not 83. The closing continuation on printed page 48 is unnumbered. Physical 52/canonical 53 has a distinct native prelude: do not silently merge its text into the English witness or fabricate a separately numbered paragraph.

The draft preserves uncertainty rather than filling difficult or faded characters from a later edition. Arabic base letters/hamza/diacritics and Persian letter shapes/spacing are normalized on a first pass; draft line positions are *not* printed line positions. The packet's eight uncertainty registers contain the original working-review flags. All 153 units require an independent native review; **zero** have passed that review, full English semantic alignment, or release authorization. The pre-1931 date and source identity establish historical research provenance, not a clearance for global distribution or scan-host terms.

Run:
```sh
python docs/research/verify-bahai-1921-native-first-pass.py --negative-tests
python docs/research/verify-bahai-1929-first-pass.py
python docs/research/verify-bahai-source-locators.py
```

Next gate: an independent Arabic/Persian reviewer must read the original scan and adjudicate every doubtful word, exact heading/paragraph separation, and body-level alignment against the already isolated exact 1929 London English draft, including all numbering exceptions and unnumbered fragments. Global/source-distribution permissions and canonical product identifiers remain unresolved. No modern edition, manuscript scan with research-only terms, database rows, feature activation or Vercel deployment is included.

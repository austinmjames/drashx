# AUS-142 — exact historical draft crosswalk / reviewer packet

**Research only; held.** This is a candidate correspondence aid, neither a verified edition, independent review, a new translation, nor a basis for ingestion. The separately preserved Cairo 1921 Arabic/Persian draft and London 1929 English draft are unchanged. All independent-review, semantic-alignment and ingest-ready flags remain false.

- `bahai-hidden-words-draft-crosswalk-v0.1.json.gz`: 54,638 bytes, SHA-256 `54f3fabe9e6c13bef91285b788caf25bce42fae12110fbbd608863dbdba308b3`. Anchored to exact gzip files and source-locator manifest, with 153 distinct numbered candidate pairs (71 Arabic and 82 Persian). Each has an individual body/heading and canonical-row SHA-256, physical printed/PDF locator, draft line references, and a distinctive broad correspondence note.
- Re-fetched both exact dated facsimiles: Cairo 1921 (3,962,146 bytes; SHA-256 `df1093b46f778beb0675f888c458c288e0730474e3e95de9f4d540ab8db527f4`) and London 1929 (1,851,887 bytes; `040e8911371f62632500ce57a24b1473b11cfb0ffe02d00ad258a8d88ce67d82`). Direct visual review of 15 targeted numbered pairs, including their affected page continuations, is distinct from independent review. No modern reference edition used.
- Two new *unapplied* possible corrections to earlier native drafts: A18 initial letter of a verb on Cairo p6, and P29 clause on Cairo p28. Preserve previous strings and candidate readings side by side with exact locators; require independent adjudication. Other differences are not automatically errors: curse/confound, humility/gracious visitation, source possessives, dawn/midnight, and passing away/poverty.
- Seven native vs six separate English paratext rows are explicitly mapped. Native Persian opening p17 second draft line corresponds to London P1 heading plus first-call line (p23 draft lines 4–7). Native prelude before Cairo physical 52/Persian 53 corresponds to English P52 final sentence (p43 draft lines 5–8, starting mid-line at Open). Native physical 56/P57's warning and vocative reverse heading/body roles in English: retain both. Persian native physical82/canonical35 relocation and unnumbered closing preserved, as is Arabic logical45 printed54 anomaly.
- A18/P29 remain proposals rather than claims of corrected verified source text. P19 archaic orthography, P2 unvocalized wording and P68 uncertain source cluster require specialist adjudication; do not invent missing letters or normalize against downstream translations. The native uncertainties from prior first-pass research remain active for every row.

Run:
```sh
python docs/research/verify-bahai-draft-crosswalk.py --negative-tests
python docs/research/verify-bahai-1921-native-first-pass.py --negative-tests
python docs/research/verify-bahai-1929-first-pass.py
python docs/research/verify-bahai-source-locators.py
```

The verifier detects drift and premature release claims, not linguistic accuracy. Twenty-four new negative test cases exercise hash, locator, boundary, proposal, and release safeguards. No database write, app import, runtime or feature switch. Independent language/source review, exact full-body comparison, rights/territory/scan clearance, canonical product identifiers and real reader/RTL/print QA remain required.

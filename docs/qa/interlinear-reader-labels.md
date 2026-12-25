# Compact interlinear labels (#172)

The reader displays one complete, short primary lexical sense rather than the
opening fragment of a long dictionary article. A compound rendered word may retain
one complete sense per lexical piece. The detailed word-study card still uses the
original full gloss. A missing or unsuitable concise sense is not invented, and
alignment still requires the exact original surface and position.

Hebrew labels are extracted from the primary definition or first standalone usage
of the existing Strong lexicon in Git (`d6a76a5:lexicon.xml`, James Strong 1894,
public domain, Open Scriptures Hebrew Lexicon transcription CC BY 4.0, [source](https://github.com/openscriptures/HebrewLexicon),
[license](https://creativecommons.org/licenses/by/4.0/)). Six Genesis labels were
reviewed against the source. Greek labels select the first complete concise sense
of the stored Dodson brief gloss (CC0). This is lexical guidance, not a contextual
translation. The generated JSON is used only by the server token API; the
browser receives just each requested token's label.

Regression: `node --import tsx scripts/verify-interlinear.ts` and, after an optimized build using the synthetic local Supabase URL, `node scripts/verify-interlinear-short-browser.mjs`. The latter tests the actual token API and responsive reader at 320, 390, 768 and 1280px.

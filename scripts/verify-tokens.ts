import { readFileSync } from "node:fs";
import path from "node:path";
import { tokenHasEntry } from "../lib/lexicon-types";
import { decodeGreekMorph, decodeHebrewMorph } from "../lib/morph";
import { renderedWords } from "../lib/rendered-words";
import { repairGlossSpacing } from "../lib/gloss-spacing";
import { parseDodsonXml, parseHebrewStrongXml } from "./lexicon-sources";
import { parseOshbReadings } from "./parse-sources";
import {
  alignIndexes,
  greekAlignKey,
  hebrewAlignKey,
  parseMorphgntLines,
  strongsFromLemmaAttr,
  tokensFromGreek,
  tokensFromHebrew,
} from "./token-draft";
import type { BookFile } from "./text-types";

function fail(message: string): never {
  throw new Error(message);
}

function assert(condition: boolean, message: string) {
  if (!condition) fail(message);
}

const GENESIS_1_1 = `<?xml version="1.0" encoding="UTF-8"?>
<osis>
  <verse osisID="Gen.1.1">
    <w lemma="b/7225" morph="HR/Ncfsa">בְּ/רֵאשִׁ֖ית</w>
    <w lemma="1254 a" morph="HVqp3ms">בָּרָ֣א</w>
    <w lemma="430" morph="HNcmpa">אֱלֹהִ֑ים</w>
    <w lemma="853" morph="HTo">אֵ֥ת</w>
    <w lemma="d/8064" morph="HTd/Ncmpa">הַ/שָּׁמַ֖יִם</w>
    <w lemma="c/853" morph="HC/To">וְ/אֵ֥ת</w>
    <w lemma="d/776" morph="HTd/Ncfsa">הָ/אָֽרֶץ</w>
    <seg type="x-sof-pasuq">׃</seg>
  </verse>
</osis>`;

const HEBREW_LEXICON_XML = `<?xml version="1.0" encoding="utf-8"?>
<lexicon xmlns="http://openscriptures.github.com/morphhb/namespace">
  <entry id="H1">
    <w>אָב</w>
    <source>a primitive word;</source>
    <meaning><def>father</def>, in a literal and immediate sense</meaning>
  </entry>
  <entry id="H2">
    <w>אַב</w>
    <source>(Aramaic) corresponding to <w src="H1">1</w></source>
    <usage>father.</usage>
  </entry>
  <entry id="H1254">
    <w>בָּרָא</w>
    <source>a primitive root;</source>
    <meaning><def>to create</def></meaning>
  </entry>
  <entry id="H7225">
    <w>רֵאשִׁית</w>
    <source>from the same as <w src="H7224">7224</w>;</source>
    <meaning><def>the first</def>, in place, time, order or rank</meaning>
  </entry>
  <entry id="H7224">
    <w>רֹאשׁ</w>
    <source>a primitive root;</source>
    <meaning><def>to shake</def></meaning>
  </entry>
  <entry id="H853">
    <w>אֵת</w>
    <source>apparently contracted from <w src="H226">226</w> in the demonstrative sense of entity</source>
    <meaning>properly, self</meaning>
  </entry>
</lexicon>`;

const DODSON_XML = `<?xml version="1.0" encoding="UTF-8"?>
<TEI xmlns="http://www.crosswire.org/2008/TEIOSIS/namespace">
  <entry n="βίβλος | 0976">
    <orth>βίβλος, ου, ἡ</orth>
    <def role="brief">book</def>
    <def role="full">a written book, roll, or volume</def>
  </entry>
  <entry n="λόγος | 3056">
    <orth>λόγος, ου, ὁ</orth>
    <def role="brief">word</def>
  </entry>
  <entry n="ἄλλος | 0243">
    <def role="brief">other</def>
  </entry>
  <entry n="ἀλλός | 0244">
    <def role="brief">another</def>
  </entry>
</TEI>`;

const MATT_1_1 = [
  "010101 N- ----NSF- Βίβλος Βίβλος βίβλος βίβλος",
  "010101 N- ----GSF- γενέσεως γενέσεως γενέσεως γένεσις",
  "010101 N- ----GSM- Ἰησοῦ Ἰησοῦ Ἰησοῦ Ἰησοῦς",
  "010101 N- ----GSM- χριστοῦ χριστοῦ Χριστοῦ Χριστός",
  "010101 N- ----GSM- υἱοῦ υἱοῦ υἱοῦ υἱός",
  "010101 N- ----GSM- Δαυὶδ Δαυὶδ Δαυίδ Δαυίδ",
  "010101 N- ----GSM- υἱοῦ υἱοῦ υἱοῦ υἱός",
  "010101 N- ----GSM- Ἀβραάμ. Ἀβραάμ Ἀβραάμ Ἀβραάμ",
].join("\n");

function main() {
  const verb = decodeHebrewMorph("HVqp3ms").segments[0];
  assert(verb?.role === "head", "verb role");
  assert(verb?.partOfSpeech === "Verb", `verb pos ${verb?.partOfSpeech}`);
  assert(verb?.tenseOrStem === "Qal perfect", `verb stem ${verb?.tenseOrStem}`);
  assert(verb?.person === "3rd" && verb.gender === "Masculine" && verb.number === "Singular", "verb agreement");

  const prefixed = decodeHebrewMorph("HR/Ncfsa");
  assert(prefixed.language === "Hebrew", "hebrew language");
  assert(prefixed.segments[0]?.role === "prefix" && prefixed.segments[0].partOfSpeech === "Preposition", "bet prefix");
  assert(prefixed.segments[1]?.role === "head" && prefixed.segments[1].partOfSpeech === "Noun", "noun head");
  assert(prefixed.segments[1]?.gender === "Feminine" && prefixed.segments[1].number === "Singular", "noun agreement");
  assert(prefixed.segments[1]?.person == null, "noun has no person");

  const heavens = decodeHebrewMorph("HTd/Ncmpa");
  assert(heavens.segments[0]?.partOfSpeech === "Article" && heavens.segments[0].role === "prefix", "article prefix");
  assert(heavens.segments[1]?.gender === "Masculine" && heavens.segments[1].number === "Plural", "heavens agreement");

  const object = decodeHebrewMorph("HC/To");
  assert(object.segments[0]?.partOfSpeech === "Conjunction" && object.segments[0].role === "prefix", "vav prefix");
  assert(object.segments[1]?.partOfSpeech === "Object marker", "object marker");
  assert(object.segments[1]?.gender == null && object.segments[1].number == null, "object marker has no agreement");

  const participle = decodeHebrewMorph("HVqrmsa").segments[0];
  assert(participle?.tenseOrStem === "Qal active participle", `participle ${participle?.tenseOrStem}`);
  assert(participle?.person == null && participle?.gender === "Masculine", "participle has no person");

  const aramaic = decodeHebrewMorph("AVqp3ms").segments[0];
  assert(decodeHebrewMorph("AVqp3ms").language === "Aramaic", "aramaic language");
  assert(aramaic?.tenseOrStem === "Peal perfect", `aramaic stem ${aramaic?.tenseOrStem}`);

  const adverb = decodeHebrewMorph("HD").segments[0];
  assert(adverb?.partOfSpeech === "Adverb", "adverb");
  assert(adverb?.gender == null && adverb.person == null && adverb.tenseOrStem == null, "adverb omits missing fields");

  const unknown = decodeHebrewMorph("HZfoo").segments[0];
  assert(unknown?.partOfSpeech == null && unknown?.gender == null, "unknown code is not guessed");

  const suffixed = decodeHebrewMorph("HNcmsc/Sp3fs");
  assert(suffixed.segments[0]?.role === "head" && suffixed.segments[0].partOfSpeech === "Noun", "suffixed noun");
  assert(suffixed.segments[0]?.person == null, "noun person stays empty when only the suffix has person");
  assert(suffixed.segments[1]?.role === "suffix" && suffixed.segments[1].partOfSpeech === "Pronominal suffix", "suffix");
  assert(suffixed.segments[1]?.person === "3rd" && suffixed.segments[1].gender === "Feminine", "suffix agreement");

  const greekNoun = decodeGreekMorph("N-", "----NSF-");
  assert(greekNoun.partOfSpeech === "Noun" && greekNoun.gender === "Feminine" && greekNoun.number === "Singular", "greek noun");
  assert(greekNoun.person == null && greekNoun.tenseOrStem == null, "greek noun omits verb fields");

  const greekVerb = decodeGreekMorph("V-", "3AAI-S--");
  assert(greekVerb.partOfSpeech === "Verb" && greekVerb.person === "3rd" && greekVerb.number === "Singular", "greek verb");
  assert(greekVerb.tenseOrStem === "Aorist active indicative", `greek tense ${greekVerb.tenseOrStem}`);
  assert(greekVerb.gender == null, "finite verb has no gender in this code");

  const article = decodeGreekMorph("RA", "----ASM-");
  assert(article.partOfSpeech === "Article" && article.gender === "Masculine" && article.number === "Singular", "article");
  assert(decodeGreekMorph("C-", "--------").partOfSpeech === "Conjunction", "conjunction");
  assert(decodeGreekMorph("ZZ", "--------").partOfSpeech == null, "unknown greek pos is omitted");

  assert(strongsFromLemmaAttr("b/7225") === "H7225", "prefixed strongs");
  assert(strongsFromLemmaAttr("1254 a") === "H1254", "homograph strongs");
  assert(strongsFromLemmaAttr("c/d/8064") === "H8064", "stacked prefix strongs");
  assert(strongsFromLemmaAttr(null) == null, "missing lemma attr");

  const hebrewLexicon = parseHebrewStrongXml(HEBREW_LEXICON_XML);
  const father = hebrewLexicon.get("H1");
  assert(father?.lemma === "אָב", `H1 lemma ${father?.lemma}`);
  assert(father?.gloss === "father, in a literal and immediate sense", `H1 gloss ${father?.gloss}`);
  assert(father?.root == null, "primitive word is not stored as a root");
  assert(hebrewLexicon.get("H2")?.root == null, "Aramaic correspondence is not a root");
  assert(hebrewLexicon.get("H2")?.gloss === "father.", "usage gloss when meaning is absent");
  assert(hebrewLexicon.get("H1254")?.root === "בָּרָא", "primitive root uses the entry lemma");
  assert(hebrewLexicon.get("H7225")?.root === "רֹאשׁ", `H7225 root ${hebrewLexicon.get("H7225")?.root}`);
  assert(hebrewLexicon.get("H853")?.root == null, "a source that does not begin with from is not a root");

  const spacedLexicon = parseHebrewStrongXml(`<?xml version="1.0" encoding="utf-8"?>
<lexicon>
  <entry id="H9001">
    <w>רֵאשִׁית</w>
    <meaning>the <def>first</def>, in place, time, order or rank (specifically, a <def>firstfruit</def>)</meaning>
  </entry>
  <entry id="H9002">
    <w>בָּרָא</w>
    <meaning>(absolutely) to <def>create</def>; (qualified) to <def>cut down</def> (a wood), <def>select</def>, <def>feed</def> (as formative processes)</meaning>
  </entry>
</lexicon>`);
  const firstGloss = "the first, in place, time, order or rank (specifically, a firstfruit)";
  const createGloss = "(absolutely) to create; (qualified) to cut down (a wood), select, feed (as formative processes)";
  assert(spacedLexicon.get("H9001")?.gloss === firstGloss, `spaced first gloss ${spacedLexicon.get("H9001")?.gloss}`);
  assert(spacedLexicon.get("H9002")?.gloss === createGloss, `spaced create gloss ${spacedLexicon.get("H9002")?.gloss}`);
  const gluedFirst = "thefirst, in place, time, order or rank (specifically, afirstfruit)";
  const gluedCreate = "(absolutely) tocreate; (qualified) tocut down(a wood),select,feed(as formative processes)";
  assert(repairGlossSpacing(gluedFirst) === firstGloss, "render-time repair of thefirst");
  assert(repairGlossSpacing(gluedCreate) === createGloss, "render-time repair of tocreate");
  assert(repairGlossSpacing(repairGlossSpacing(gluedFirst)) === firstGloss, "gloss repair is idempotent");
  assert(repairGlossSpacing(firstGloss) === firstGloss, "already spaced gloss stays");
  assert(repairGlossSpacing("stout(-hearted)") === "stout(-hearted)", "optional Strong's suffix keeps its parenthesis");
  assert(repairGlossSpacing("apart") === "apart", "a gloss that is also an English word is not split");
  assert(repairGlossSpacing(null) === null, "missing gloss stays empty");

  const genesisFile = JSON.parse(
    readFileSync(path.join(process.cwd(), "data", "texts", "tanakh", "genesis.json"), "utf8"),
  ) as BookFile;
  const storedGen = genesisFile.verses.find((verse) => verse.osisId === "Gen.1.1");
  if (!storedGen) fail("Missing Gen.1.1");
  const reading = parseOshbReadings(GENESIS_1_1, "Gen").get("1.1");
  if (!reading) fail("Fixture did not parse Gen.1.1");
  const readingText = reading.map((word) => word.surface).join(" ");
  assert(readingText === storedGen.original, `fixture drifted from stored Gen.1.1:\n${readingText}\n${storedGen.original}`);

  const hebrewTokens = tokensFromHebrew(storedGen.original, reading, hebrewLexicon);
  assert(hebrewTokens.exact && hebrewTokens.aligned, "Gen.1.1 tokens match the stored words");
  assert(hebrewTokens.tokens.map((token) => token.surface).join(" ") === storedGen.original, "surfaces are the rendered words");
  assert(renderedWords(storedGen.original).length === 7, "Gen.1.1 has 7 rendered words");

  const first = hebrewTokens.tokens[0];
  assert(first.prefixes === "בְּ", `prefix ${first.prefixes}`);
  assert(first.partOfSpeech === "Noun" && first.gender === "Feminine" && first.number === "Singular", "first word grammar");
  assert(first.lemma === "רֵאשִׁית" && first.gloss?.startsWith("the first") === true, "first word lexicon");
  assert(first.lexiconId === "H7225" && first.morphCode === "HR/Ncfsa", "first word ids");
  assert(first.person == null && first.tenseOrStem == null && first.suffixes == null, "first word omits empty fields");
  assert(first.root === "רֹאשׁ", "first word root comes from Strong's source");

  const created = hebrewTokens.tokens[1];
  assert(created.partOfSpeech === "Verb" && created.tenseOrStem === "Qal perfect", "created grammar");
  assert(created.person === "3rd" && created.prefixes == null, "created has no prefix");
  assert(created.gloss === "to create" && created.root === "בָּרָא", "created lexicon");

  const marker = hebrewTokens.tokens[3];
  assert(marker.partOfSpeech === "Object marker" && marker.gender == null, "et has no gender");
  assert(hebrewTokens.tokens[4].prefixes === "הַ" && hebrewTokens.tokens[4].partOfSpeech === "Noun", "heavens article");
  assert(hebrewTokens.tokens[4].gloss == null && hebrewTokens.tokens[4].lexiconId === "H8064", "missing gloss stays empty");
  assert(hebrewTokens.tokens[5].prefixes === "וְ" && hebrewTokens.tokens[5].partOfSpeech === "Object marker", "and et");
  assert(hebrewTokens.tokens[6].surface.endsWith("׃"), "sof pasuq stays on the last word");
  assert(hebrewTokens.tokens[6].prefixes === "הָ", "earth article");

  const maqqefXml = `<?xml version="1.0"?><osis><verse osisID="Gen.1.2">
    <w lemma="5921" morph="HR">עַל</w><seg type="x-maqqef">־</seg><w lemma="6440" morph="HNcmsc/Sp3ms">פְּנֵי/ו</w>
  </verse></osis>`;
  const maqqef = parseOshbReadings(maqqefXml, "Gen").get("1.2");
  if (!maqqef) fail("maqqef verse missing");
  assert(maqqef.length === 1, "maqqef produces one rendered word");
  assert(maqqef[0].surface === "עַל־פְּנֵי/ו".replaceAll("/", ""), `maqqef surface ${maqqef[0].surface}`);
  const maqqefTokens = tokensFromHebrew(maqqef.map((word) => word.surface).join(" "), maqqef, new Map());
  assert(maqqefTokens.tokens.length === 1, "one rendered word for a maqqef phrase");
  assert(maqqefTokens.tokens[0].partOfSpeech === "Preposition · Noun", `maqqef pos ${maqqefTokens.tokens[0].partOfSpeech}`);
  assert(maqqefTokens.tokens[0].suffixes != null && maqqefTokens.tokens[0].person == null, "suffix letters do not invent person on the phrase");
  assert(maqqefTokens.tokens[0].lexiconId === "H5921 · H6440", `maqqef ids ${maqqefTokens.tokens[0].lexiconId}`);

  const qereXml = `<?xml version="1.0"?><osis><verse osisID="Gen.1.3">
    <w lemma="1" morph="HNcmsa" type="x-ketiv">כתב</w>
    <note type="variant"><rdg type="x-qere"><w lemma="2" morph="HNcmsa">קרי</w></rdg></note>
  </verse></osis>`;
  const qere = parseOshbReadings(qereXml, "Gen").get("1.3");
  if (!qere) fail("qere verse missing");
  assert(qere.map((word) => word.surface).join(" ") === "קרי", `qere text ${qere.map((word) => word.surface).join(" ")}`);
  const qereTokens = tokensFromHebrew("קרי", qere, hebrewLexicon);
  assert(qereTokens.tokens[0].lexiconId === "H2" && qereTokens.tokens[0].lemma === "אַב", "qere uses the read form");

  const shifted = tokensFromHebrew(`א ${storedGen.original}`, reading, hebrewLexicon);
  assert(shifted.tokens[0].surface === "א" && !tokenHasEntry(shifted.tokens[0]), "unaligned word keeps the surface and has no entry");
  assert(shifted.aligned === false, "extra word is not called aligned");

  const greekLexicon = parseDodsonXml(DODSON_XML);
  assert(greekLexicon.lookup("βίβλος")?.gloss === "book", "dodson brief gloss");
  assert(greekLexicon.lookup("βίβλος")?.id === "G976", `dodson id ${greekLexicon.lookup("βίβλος")?.id}`);
  assert(greekLexicon.lookup("Βίβλος")?.gloss === "book", "accent-insensitive dodson match");
  assert(greekLexicon.lookup("ἄλλος")?.gloss === "other", "exact dodson lemma wins");
  assert(greekLexicon.lookup("αλλος") == null, "ambiguous folded lemmas are omitted");

  const matthew = JSON.parse(
    readFileSync(path.join(process.cwd(), "data", "texts", "nt", "matthew.json"), "utf8"),
  ) as BookFile;
  const storedMatt = matthew.verses.find((verse) => verse.osisId === "Matt.1.1");
  if (!storedMatt) fail("Missing Matt.1.1");
  const morphRows = parseMorphgntLines(MATT_1_1).get("1.1");
  if (!morphRows) fail("MorphGNT fixture missing");
  const greekTokens = tokensFromGreek(storedMatt.original, morphRows, greekLexicon);
  assert(greekTokens.exact && greekTokens.aligned, `Matt.1.1 did not match MorphGNT:\n${storedMatt.original}`);
  assert(greekTokens.tokens[0].surface === "Βίβλος", "greek surface keeps the reader spelling");
  assert(greekTokens.tokens[0].lemma === "βίβλος" && greekTokens.tokens[0].gloss === "book", "greek lemma and gloss");
  assert(greekTokens.tokens[0].partOfSpeech === "Noun" && greekTokens.tokens[0].gender === "Feminine", "greek noun fields");
  assert(greekTokens.tokens[0].prefixes == null && greekTokens.tokens[0].root == null, "greek omits prefix and root");
  assert(greekTokens.tokens[0].lexiconId === "G976" && greekTokens.tokens[0].morphCode === "N- ----NSF-", "greek ids");
  assert(greekTokens.tokens[7].surface === "Ἀβραάμ.", "punctuation stays on the rendered word");
  assert(greekTokens.tokens[2].gloss == null && greekTokens.tokens[2].lemma === "Ἰησοῦς", "missing dodson gloss is omitted");

  const empty = tokensFromGreek("", [], greekLexicon);
  assert(empty.tokens.length === 0, "omitted greek verse has no tokens");
  const alone = tokensFromGreek("λόγος", [], greekLexicon);
  assert(alone.tokens.length === 1 && alone.tokens[0].surface === "λόγος" && !tokenHasEntry(alone.tokens[0]), "no morph row");

  assert(alignIndexes(["a", "c"], ["a", "b", "c"]).join(",") === "0,2", `align ${alignIndexes(["a", "c"], ["a", "b", "c"]).join(",")}`);
  assert(greekAlignKey("⸂Βόες⸃") === greekAlignKey("Βόες"), "critical sigla do not split a Greek word");
  assert(greekAlignKey("κατʼ") === greekAlignKey("κατ’"), "elision marks align across apostrophe code points");
  assert(greekAlignKey("Ἰδὼν") === greekAlignKey("ἰδὼν"), "Greek alignment ignores case");
  assert(hebrewAlignKey("הָאָֽרֶץ׃") === hebrewAlignKey("הָאָֽרֶץ"), "sof pasuq is ignored when aligning");
  assert(hebrewAlignKey("׆") === "׆", "a paragraph mark stays its own word");

  const withEntry = hebrewTokens.tokens[0];
  assert(tokenHasEntry(withEntry), "decoded word counts as an entry");
  assert(!tokenHasEntry(null), "missing row is not an entry");

  console.log("Token and morphology checks passed.");
}

main();

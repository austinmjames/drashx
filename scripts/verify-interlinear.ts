import { compactInterlinearGloss, interlinearWords, chapterTokenKey } from "../lib/interlinear";
import {
  DEFAULT_READER_PREFS,
  parseReaderPrefsInput,
  readerPrefsFromStored,
} from "../lib/reader-prefs";
import type { LexiconToken } from "../lib/lexicon-types";

function assert(condition: boolean, message: string) {
  if (!condition) throw new Error(message);
}

function token(position: number, surface: string, gloss: string | null): LexiconToken {
  return {
    position,
    surface,
    lemma: null,
    root: null,
    prefixes: null,
    suffixes: null,
    partOfSpeech: null,
    gender: null,
    number: null,
    person: null,
    tenseOrStem: null,
    gloss,
    lexiconId: null,
    morphCode: null,
  };
}

const hebrew = "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים";
const aligned = interlinearWords(hebrew, [
  token(0, "ignored", "beginning"),
  token(1, "ignored", null),
  token(2, "ignored", "God"),
  token(8, "extra", "unused"),
]);
assert(aligned.length === 3, "interlinear keeps the rendered word count");
assert(aligned[0]?.word === "בְּרֵאשִׁ֖ית", "the original spelling and marks stay on the word");
assert(aligned[0]?.gloss === "beginning", "a stored gloss stays with its position");
assert(aligned[1]?.gloss === null, "a missing gloss is not replaced with a guessed translation");
assert(aligned[2]?.word === "אֱלֹהִ֑ים" && aligned[2]?.gloss === "God", "later words stay in order");

const greek = interlinearWords("Ἐν ἀρχῇ", [token(1, "ἀρχῇ", "beginning")]);
assert(greek[0]?.gloss === null && greek[1]?.gloss === "beginning", "Greek words align by position");
assert(compactInterlinearGloss(null) === null, "a missing gloss stays empty");
assert(
  compactInterlinearGloss("(absolutely) to create; (qualified) to cut down (a wood), select, feed (as formative processes)") === "(absolutely) to create",
  "the reader gloss keeps the first stored sense",
);
assert(
  compactInterlinearGloss("the sky (as aloft; the dual perhaps alluding to the visible arch)") === "the sky",
  "a parenthetical note stays off the interlinear line",
);
assert(
  compactInterlinearGloss("a vacuity, i.e. (superficially) an undistinguishable ruin") === "a vacuity, i.e. (superficially) an undistinguishable ruin",
  "a lead-in gloss keeps the stored phrase after i.e.",
);
assert(
  compactInterlinearGloss("illumination or (concrete) luminary (in every sense, including lightning, happiness, etc.)")
    === "illumination or (concrete) luminary (in every sense, including lightning, happiness, etc.)",
  "a gloss that continues after or keeps the stored phrase",
);
assert(compactInterlinearGloss("birth, lineage") === "birth, lineage", "a short Greek gloss stays intact");
assert(aligned[0]?.gloss === "beginning", "compacting does not change the stored alignment gloss");

assert(chapterTokenKey("Gen.1.1")?.book === "Gen" && chapterTokenKey("1Cor.13.4")?.chapter === 13, "chapter keys keep numeric book prefixes");
assert(chapterTokenKey("not-a-verse") === null, "an invalid verse id has no chapter key");

const legacy = { ...DEFAULT_READER_PREFS };
delete (legacy as { interlinear?: boolean }).interlinear;
assert(readerPrefsFromStored(legacy)?.interlinear === false, "saved settings without interlinear stay off");
assert(parseReaderPrefsInput(legacy)?.interlinear === false, "an older settings write still saves");
assert(parseReaderPrefsInput({ ...DEFAULT_READER_PREFS, interlinear: true })?.interlinear === true, "interlinear can be saved");
assert(parseReaderPrefsInput({ ...DEFAULT_READER_PREFS, interlinear: "yes" }) === null, "a non-boolean interlinear value is rejected");

console.log("interlinear checks passed");

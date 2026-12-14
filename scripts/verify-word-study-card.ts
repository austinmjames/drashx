import { formatAffix, grammarLine, studyAffixes, type CardSource } from "../lib/word-study-card";

function fail(message: string): never {
  throw new Error(message);
}

function assert(condition: boolean, message: string) {
  if (!condition) fail(message);
}

function source(patch: Partial<CardSource> & Pick<CardSource, "lang">): CardSource {
  return {
    morphCode: null,
    partOfSpeech: null,
    tenseOrStem: null,
    person: null,
    gender: null,
    number: null,
    prefixes: null,
    suffixes: null,
    ...patch,
  };
}

const verb = grammarLine(source({ lang: "he", morphCode: "HVqp3ms" }));
assert(
  verb === "Verb, Qal, Perfect (completed action, usually past), 3rd person, Masculine, Singular",
  `qal perfect ${verb}`,
);

const imperfect = grammarLine(source({ lang: "he", morphCode: "HVqi2fs" }));
assert(
  imperfect === "Verb, Qal, Imperfect (ongoing or future), 2nd person, Feminine, Singular",
  `imperfect ${imperfect}`,
);

const noun = grammarLine(source({ lang: "he", morphCode: "HR/Ncfsa" }));
assert(noun === "Noun, Feminine, Singular, Absolute", `noun ${noun}`);

const construct = grammarLine(source({ lang: "he", morphCode: "HNcmsc" }));
assert(construct === "Noun, Masculine, Singular, Construct", `construct ${construct}`);

const greekVerb = grammarLine(source({ lang: "grc", morphCode: "V- 3AAI-S--" }));
assert(greekVerb === "Verb, Active, Aorist, Indicative, 3rd person, Singular", `greek verb ${greekVerb}`);

const greekNoun = grammarLine(source({ lang: "grc", morphCode: "N- ----NSF-" }));
assert(greekNoun === "Noun, Feminine, Singular, Nominative", `greek noun ${greekNoun}`);

assert(grammarLine(source({ lang: "he", morphCode: null, partOfSpeech: "Noun", gender: "Feminine", number: "Singular" })) === "Noun, Feminine, Singular", "fallback keeps stored fields and skips empty ones");
assert(grammarLine(source({ lang: "he" })) === null, "nothing stored produces no grammar line");

const bet = studyAffixes(source({ lang: "he", morphCode: "HR/Ncfsa", prefixes: "בְּ" }));
assert(bet.length === 1 && formatAffix(bet[0].role, bet[0].form, bet[0].description) === "Prefix בְּ — preposition: in", `bet ${bet[0]?.description}`);

const article = studyAffixes(source({ lang: "he", morphCode: "HTd/Ncmpa", prefixes: "הַ" }));
assert(
  article.length === 1 && formatAffix(article[0].role, article[0].form, article[0].description) === "Prefix הַ — definite article: the",
  `article ${article[0]?.description}`,
);

const vav = studyAffixes(source({ lang: "he", morphCode: "HC/To", prefixes: "וְ" }));
assert(
  vav.length === 1 && formatAffix(vav[0].role, vav[0].form, vav[0].description) === "Prefix וְ — conjunction: and",
  `vav ${vav[0]?.description}`,
);

const suffix = studyAffixes(source({ lang: "he", morphCode: "HNcmsc/Sp3ms", suffixes: "וֹ" }));
assert(
  suffix.length === 1 &&
    formatAffix(suffix[0].role, suffix[0].form, suffix[0].description) === "Suffix וֹ — his / him (3rd masc. sing.)",
  `suffix ${suffix[0]?.description}`,
);

const hers = studyAffixes(source({ lang: "he", morphCode: "HNcfsc/Sp3fs", suffixes: "ָהּ" }));
assert(hers[0]?.description === "her (3rd fem. sing.)", `hers ${hers[0]?.description}`);

const ours = studyAffixes(source({ lang: "he", morphCode: "HNcmsc/Sp1cp", suffixes: "נוּ" }));
assert(ours[0]?.description === "our / us (1st common plur.)", `ours ${ours[0]?.description}`);

assert(studyAffixes(source({ lang: "grc", morphCode: "N- ----NSF-", prefixes: "ὁ" })).length === 0, "greek omits prefix rows");
assert(studyAffixes(source({ lang: "he", morphCode: "HNcfsa" })).length === 0, "a word with no affix code has no affix row");

console.log("Word-study card checks passed.");

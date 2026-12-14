import { decodeGreekMorph, decodeHebrewMorph, type HebrewSegment } from "./morph";

/**
 * Compact word-study lines. Every phrase comes from the stored morph code
 * or from the prefix and suffix forms. A code that does not decode is left out.
 */

export type StudyAffix = {
  role: "Prefix" | "Suffix";
  form: string;
  description: string;
};

const HEBREW_MARKS = /[\u0591-\u05C7]/g;

const HEBREW_STEMS = [
  "Hithpalpel",
  "Hithpolel",
  "Hishtaphel",
  "Hithpael",
  "Hithpoel",
  "Qal passive",
  "Nithpael",
  "Nithpalel",
  "Nithpoel",
  "Hithaphel",
  "Ishtaphel",
  "Ithpalpel",
  "Ithpolel",
  "Ithpaal",
  "Ithpeel",
  "Ittaphal",
  "Hephal",
  "Hophal",
  "Hiphil",
  "Niphal",
  "Pual",
  "Piel",
  "Polel",
  "Polal",
  "Poel",
  "Poal",
  "Palel",
  "Pulal",
  "Pilpel",
  "Polpal",
  "Pealal",
  "Pilel",
  "Hothpaal",
  "Tiphil",
  "Tiphel",
  "Nithpalel",
  "Peal",
  "Peil",
  "Pael",
  "Aphel",
  "Haphel",
  "Saphel",
  "Shaphel",
  "Palpel",
  "Qal",
].sort((left, right) => right.length - left.length);

const PREPOSITIONS: Record<string, string> = {
  ב: "in",
  כ: "as, like",
  ל: "to, for",
  מ: "from",
};

const SUFFIX_GLOSS: Record<string, string> = {
  "3rd|Masculine|Singular": "his / him",
  "3rd|Feminine|Singular": "her",
  "3rd|Masculine|Plural": "their / them",
  "3rd|Feminine|Plural": "their / them",
  "2nd|Masculine|Singular": "your / you",
  "2nd|Feminine|Singular": "your / you",
  "2nd|Masculine|Plural": "your / you",
  "2nd|Feminine|Plural": "your / you",
  "1st|Common|Singular": "my / me",
  "1st|Common|Plural": "our / us",
  "1st||Singular": "my / me",
  "1st||Plural": "our / us",
};

const GREEK_VOICE: Record<string, string> = { A: "Active", M: "Middle", P: "Passive" };
const GREEK_TENSE: Record<string, string> = {
  P: "Present",
  I: "Imperfect",
  F: "Future",
  A: "Aorist",
  X: "Perfect",
  Y: "Pluperfect",
};
const GREEK_MOOD: Record<string, string> = {
  I: "Indicative",
  D: "Imperative",
  S: "Subjunctive",
  O: "Optative",
  N: "Infinitive",
  P: "Participle",
};
const GREEK_CASE: Record<string, string> = {
  N: "Nominative",
  G: "Genitive",
  D: "Dative",
  A: "Accusative",
  V: "Vocative",
};

export type CardSource = {
  lang: "he" | "grc";
  morphCode: string | null;
  partOfSpeech: string | null;
  tenseOrStem: string | null;
  person: string | null;
  gender: string | null;
  number: string | null;
  prefixes: string | null;
  suffixes: string | null;
};

export function formatAffix(role: "Prefix" | "Suffix", form: string, description: string): string {
  return form.length > 0 ? `${role} ${form} — ${description}` : `${role} — ${description}`;
}

export function grammarLine(source: CardSource): string | null {
  if (source.lang === "grc") {
    const parsed = greekGrammar(source.morphCode);
    if (parsed) return parsed;
  } else {
    const parsed = hebrewGrammar(source.morphCode);
    if (parsed) return parsed;
  }
  return fallbackGrammar(source);
}

export function studyAffixes(source: CardSource): StudyAffix[] {
  if (source.lang !== "he" || !source.morphCode) return [];
  const notes: StudyAffix[] = [];
  for (const code of hebrewPieces(source.morphCode)) {
    const decoded = decodeHebrewMorph(code);
    const prefixes = decoded.segments.filter((segment) => segment.role === "prefix");
    const suffixes = decoded.segments.filter((segment) => segment.role === "suffix");
    notes.push(...zipAffixes("Prefix", prefixes, splitForms(source.prefixes), prefixDescription));
    notes.push(...zipAffixes("Suffix", suffixes, splitForms(source.suffixes), suffixDescription));
  }
  return notes;
}

function fallbackGrammar(source: CardSource): string | null {
  const person = source.person ? `${source.person} person` : null;
  return joinLine([source.partOfSpeech, source.tenseOrStem, person, source.gender, source.number]);
}

function hebrewGrammar(morphCode: string | null): string | null {
  if (!morphCode) return null;
  const lines = hebrewPieces(morphCode)
    .map((code) => decodeHebrewMorph(code))
    .flatMap((decoded) => decoded.segments.filter((segment) => segment.role === "head").map((segment) => headLine(segment)));
  const present = lines.filter((line): line is string => line != null);
  return present.length > 0 ? present.join("; ") : null;
}

function headLine(segment: HebrewSegment): string | null {
  const { stem, rest } = splitStem(segment.tenseOrStem);
  const placed = rest ? placeHebrewForm(rest) : { tense: null, mood: null };
  const state = hebrewState(segment.code);
  return joinLine([
    segment.partOfSpeech,
    stem,
    placed.tense,
    placed.mood,
    segment.person ? `${segment.person} person` : null,
    segment.gender,
    segment.number,
    state,
  ]);
}

function placeHebrewForm(rest: string): { tense: string | null; mood: string | null } {
  if (rest === "perfect") return { tense: "Perfect (completed action, usually past)", mood: null };
  if (rest === "imperfect") return { tense: "Imperfect (ongoing or future)", mood: null };
  if (rest === "sequential perfect" || rest === "sequential imperfect") {
    return { tense: titleWords(rest), mood: null };
  }
  return { tense: null, mood: titleWords(rest) };
}

function splitStem(value: string | null): { stem: string | null; rest: string | null } {
  if (!value) return { stem: null, rest: null };
  for (const stem of HEBREW_STEMS) {
    if (value === stem) return { stem, rest: null };
    if (value.startsWith(`${stem} `)) return { stem, rest: value.slice(stem.length + 1) };
  }
  return { stem: null, rest: value };
}

function hebrewState(code: string): string | null {
  const kind = code[0];
  if (kind !== "N" && kind !== "A") return null;
  let index = 1;
  const type = code[1];
  if (kind === "N" && (type === "c" || type === "p" || type === "g")) index = 2;
  if (kind === "A" && (type === "a" || type === "c" || type === "o" || type === "g")) index = 2;
  if (isGenderLetter(code[index])) index += 1;
  if (isNumberLetter(code[index])) index += 1;
  if (code[index] === "a") return "Absolute";
  if (code[index] === "c") return "Construct";
  if (code[index] === "d") return "Determined";
  return null;
}

function isGenderLetter(letter: string | undefined): boolean {
  return letter === "m" || letter === "f" || letter === "b" || letter === "c" || letter === "x";
}

function isNumberLetter(letter: string | undefined): boolean {
  return letter === "s" || letter === "p" || letter === "d" || letter === "x";
}

function greekGrammar(morphCode: string | null): string | null {
  if (!morphCode) return null;
  const match = /^(\S+)\s+(\S+)$/.exec(morphCode.trim());
  if (!match) return null;
  const decoded = decodeGreekMorph(match[1], match[2]);
  const code = match[2].toUpperCase();
  const at = (index: number) => (code[index] && code[index] !== "-" ? code[index] : "");
  return joinLine([
    decoded.partOfSpeech,
    GREEK_VOICE[at(2)] ?? null,
    GREEK_TENSE[at(1)] ?? null,
    GREEK_MOOD[at(3)] ?? null,
    decoded.person ? `${decoded.person} person` : null,
    decoded.gender,
    decoded.number,
    GREEK_CASE[at(4)] ?? null,
  ]);
}

function prefixDescription(code: string, form: string): string | null {
  const letter = consonants(form)[0] ?? "";
  if (code === "C" || code.startsWith("C")) return letter === "ו" ? "conjunction: and" : "conjunction";
  if (code.startsWith("Td")) return "definite article: the";
  if (code.startsWith("Ti")) return "interrogative";
  if (code === "R" || code.startsWith("R")) {
    const gloss = PREPOSITIONS[letter];
    return gloss ? `preposition: ${gloss}` : "preposition";
  }
  const decoded = decodeHebrewMorph(`H${code}`).segments[0];
  if (decoded?.partOfSpeech === "Preposition") {
    const gloss = PREPOSITIONS[letter];
    return gloss ? `preposition: ${gloss}` : "preposition";
  }
  if (decoded?.partOfSpeech === "Conjunction") return letter === "ו" ? "conjunction: and" : "conjunction";
  if (decoded?.partOfSpeech === "Article") return "definite article: the";
  return null;
}

function suffixDescription(code: string): string | null {
  if (code.startsWith("Sd")) return "directional he";
  if (code.startsWith("Sh")) return "paragogic he";
  if (code.startsWith("Sn")) return "paragogic nun";
  const decoded = decodeHebrewMorph(`H${code}`).segments[0];
  if (!decoded || decoded.partOfSpeech !== "Pronominal suffix") return decoded?.partOfSpeech?.toLowerCase() ?? null;
  const gloss = SUFFIX_GLOSS[`${decoded.person ?? ""}|${decoded.gender ?? ""}|${decoded.number ?? ""}`];
  const detail = pronounDetail(decoded.person, decoded.gender, decoded.number);
  if (gloss && detail) return `${gloss} (${detail})`;
  return "pronominal suffix";
}

function pronounDetail(person: string | null, gender: string | null, number: string | null): string | null {
  if (!person || !number) return null;
  const who = person.toLowerCase();
  const count = number === "Singular" ? "sing." : number === "Plural" ? "plur." : number === "Dual" ? "dual" : null;
  if (!count) return null;
  const kind = gender === "Masculine" ? "masc." : gender === "Feminine" ? "fem." : gender === "Common" ? "common" : null;
  return kind ? `${who} ${kind} ${count}` : `${who} ${count}`;
}

function zipAffixes(
  role: "Prefix" | "Suffix",
  segments: HebrewSegment[],
  forms: string[],
  describe: (code: string, form: string) => string | null,
): StudyAffix[] {
  const notes: StudyAffix[] = [];
  for (let index = 0; index < segments.length; index += 1) {
    const form = forms.length === segments.length ? forms[index] : forms.length === 1 && segments.length === 1 ? forms[0] : "";
    const description = describe(segments[index].code, form);
    if (!description) continue;
    notes.push({ role, form, description });
  }
  return notes;
}

function consonants(form: string): string {
  return form.normalize("NFC").replace(HEBREW_MARKS, "");
}

function splitForms(value: string | null): string[] {
  if (!value) return [];
  return value.split(/\s+/).filter((part) => part.length > 0);
}

function hebrewPieces(morphCode: string): string[] {
  return morphCode
    .split(/\s+/)
    .map((part) => part.trim())
    .filter((part) => part.startsWith("H") || part.startsWith("A"));
}

function titleWords(value: string): string {
  return value.replace(/(^|\s)([a-z])/g, (_match, space: string, letter: string) => `${space}${letter.toUpperCase()}`);
}

function joinLine(parts: Array<string | null>): string | null {
  const present = parts.filter((part): part is string => part != null && part.length > 0);
  return present.length > 0 ? present.join(", ") : null;
}

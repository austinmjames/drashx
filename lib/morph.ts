/**
 * Decodes OSHB and MorphGNT codes into the fields stored on verse_tokens.
 * A letter the code does not contain stays null. Nothing here is inferred.
 *
 * Hebrew codes: https://hb.openscriptures.org/parsing/HebrewMorphologyCodes.html
 * Greek codes: https://github.com/morphgnt/sblgnt
 */

export type HebrewSegment = {
  code: string;
  role: "prefix" | "head" | "suffix";
  partOfSpeech: string | null;
  gender: string | null;
  number: string | null;
  person: string | null;
  tenseOrStem: string | null;
};

export type DecodedHebrew = {
  language: "Hebrew" | "Aramaic" | null;
  segments: HebrewSegment[];
};

export type DecodedGreek = {
  partOfSpeech: string | null;
  gender: string | null;
  number: string | null;
  person: string | null;
  tenseOrStem: string | null;
};

const HEBREW_STEMS: Record<string, string> = {
  q: "Qal",
  N: "Niphal",
  p: "Piel",
  P: "Pual",
  h: "Hiphil",
  H: "Hophal",
  t: "Hithpael",
  o: "Polel",
  O: "Polal",
  r: "Hithpolel",
  m: "Poel",
  M: "Poal",
  k: "Palel",
  K: "Pulal",
  Q: "Qal passive",
  l: "Pilpel",
  L: "Polpal",
  f: "Hithpalpel",
  D: "Nithpael",
  j: "Pealal",
  i: "Pilel",
  u: "Hothpaal",
  c: "Tiphil",
  v: "Hishtaphel",
  w: "Nithpalel",
  y: "Nithpoel",
  z: "Hithpoel",
};

const ARAMAIC_STEMS: Record<string, string> = {
  q: "Peal",
  Q: "Peil",
  u: "Hithpeel",
  p: "Pael",
  P: "Ithpaal",
  M: "Hithpaal",
  a: "Aphel",
  h: "Haphel",
  s: "Saphel",
  e: "Shaphel",
  H: "Hophal",
  i: "Ithpeel",
  t: "Hishtaphel",
  v: "Ishtaphel",
  w: "Hithaphel",
  o: "Polel",
  z: "Ithpoel",
  r: "Hithpolel",
  f: "Hithpalpel",
  b: "Hephal",
  c: "Tiphel",
  m: "Poel",
  l: "Palpel",
  L: "Ithpalpel",
  O: "Ithpolel",
  G: "Ittaphal",
};

const ASPECTS: Record<string, string> = {
  p: "perfect",
  q: "sequential perfect",
  i: "imperfect",
  w: "sequential imperfect",
  h: "cohortative",
  j: "jussive",
  v: "imperative",
  r: "active participle",
  s: "passive participle",
  a: "infinitive absolute",
  c: "infinitive construct",
};

const GENDER: Record<string, string> = {
  m: "Masculine",
  f: "Feminine",
  b: "Both",
  c: "Common",
};

const NUMBER: Record<string, string> = {
  s: "Singular",
  p: "Plural",
  d: "Dual",
};

const PERSON: Record<string, string> = {
  "1": "1st",
  "2": "2nd",
  "3": "3rd",
};

const GREEK_POS: Record<string, string> = {
  "A-": "Adjective",
  "C-": "Conjunction",
  "D-": "Adverb",
  "I-": "Interjection",
  "N-": "Noun",
  "P-": "Preposition",
  RA: "Article",
  RD: "Demonstrative pronoun",
  RI: "Interrogative pronoun",
  RP: "Personal pronoun",
  RR: "Relative pronoun",
  "V-": "Verb",
  "X-": "Particle",
};

const GREEK_TENSE: Record<string, string> = {
  P: "Present",
  I: "Imperfect",
  F: "Future",
  A: "Aorist",
  X: "Perfect",
  Y: "Pluperfect",
};

const GREEK_VOICE: Record<string, string> = {
  A: "active",
  M: "middle",
  P: "passive",
};

const GREEK_MOOD: Record<string, string> = {
  I: "indicative",
  D: "imperative",
  S: "subjunctive",
  O: "optative",
  N: "infinitive",
  P: "participle",
};

const GREEK_NUMBER: Record<string, string> = {
  S: "Singular",
  P: "Plural",
};

const GREEK_GENDER: Record<string, string> = {
  M: "Masculine",
  F: "Feminine",
  N: "Neuter",
};

type Grammar = {
  partOfSpeech: string | null;
  gender: string | null;
  number: string | null;
  person: string | null;
  tenseOrStem: string | null;
};

const EMPTY: Grammar = {
  partOfSpeech: null,
  gender: null,
  number: null,
  person: null,
  tenseOrStem: null,
};

function named(map: Record<string, string>, letter: string | undefined): string | null {
  if (!letter || letter === "x" || letter === "-") return null;
  return map[letter] ?? null;
}

function parseVerb(code: string, language: "Hebrew" | "Aramaic" | null): Grammar {
  const stems = language === "Aramaic" ? ARAMAIC_STEMS : HEBREW_STEMS;
  const stem = named(stems, code[1]);
  const aspect = named(ASPECTS, code[2]);
  let index = 3;
  let person: string | null = null;
  const personLetter = code[index];
  if (personLetter === "1" || personLetter === "2" || personLetter === "3" || personLetter === "x") {
    person = named(PERSON, personLetter);
    index += 1;
  }
  const gender = named(GENDER, code[index]);
  if (gender || code[index] === "x") index += 1;
  const number = named(NUMBER, code[index]);
  const tenseOrStem = [stem, aspect].filter((part) => part != null).join(" ") || null;
  return { partOfSpeech: "Verb", gender, number, person, tenseOrStem };
}

function parseNoun(code: string): Grammar {
  const type = code[1];
  const partOfSpeech = type === "p" ? "Proper noun" : type === "g" ? "Gentilic" : type === "c" ? "Noun" : null;
  let index = partOfSpeech ? 2 : 1;
  const gender = named(GENDER, code[index]);
  if (gender || code[index] === "x") index += 1;
  const number = named(NUMBER, code[index]);
  return { ...EMPTY, partOfSpeech, gender, number };
}

function parseAdjective(code: string): Grammar {
  const type = code[1];
  const partOfSpeech =
    type === "a" ? "Adjective" : type === "c" ? "Cardinal number" : type === "o" ? "Ordinal number" : type === "g" ? "Gentilic" : null;
  let index = partOfSpeech ? 2 : 1;
  const gender = named(GENDER, code[index]);
  if (gender || code[index] === "x") index += 1;
  const number = named(NUMBER, code[index]);
  return { ...EMPTY, partOfSpeech, gender, number };
}

function parsePronoun(code: string): Grammar {
  const type = code[1];
  const partOfSpeech =
    type === "d"
      ? "Demonstrative pronoun"
      : type === "f"
        ? "Indefinite pronoun"
        : type === "i"
          ? "Interrogative pronoun"
          : type === "p"
            ? "Personal pronoun"
            : type === "r"
              ? "Relative pronoun"
              : null;
  let index = partOfSpeech ? 2 : 1;
  let person: string | null = null;
  if (code[index] === "1" || code[index] === "2" || code[index] === "3" || code[index] === "x") {
    person = named(PERSON, code[index]);
    index += 1;
  }
  const gender = named(GENDER, code[index]);
  if (gender || code[index] === "x") index += 1;
  const number = named(NUMBER, code[index]);
  return { ...EMPTY, partOfSpeech, gender, number, person };
}

function parseParticle(code: string): Grammar {
  const type = code[1];
  const partOfSpeech =
    type === "a"
      ? "Affirmation particle"
      : type === "d"
        ? "Article"
        : type === "e"
          ? "Exhortation particle"
          : type === "i"
            ? "Interrogative particle"
            : type === "j"
              ? "Interjection"
              : type === "m"
                ? "Demonstrative particle"
                : type === "n"
                  ? "Negative particle"
                  : type === "o"
                    ? "Object marker"
                    : type === "r"
                      ? "Relative particle"
                      : null;
  return { ...EMPTY, partOfSpeech };
}

function parseSuffix(code: string): Grammar {
  const type = code[1];
  const partOfSpeech =
    type === "d"
      ? "Directional he"
      : type === "h"
        ? "Paragogic he"
        : type === "n"
          ? "Paragogic nun"
          : type === "p"
            ? "Pronominal suffix"
            : code.startsWith("S")
              ? "Suffix"
              : null;
  let index = 2;
  let person: string | null = null;
  if (code[index] === "1" || code[index] === "2" || code[index] === "3" || code[index] === "x") {
    person = named(PERSON, code[index]);
    index += 1;
  }
  const gender = named(GENDER, code[index]);
  if (gender || code[index] === "x") index += 1;
  const number = named(NUMBER, code[index]);
  return { ...EMPTY, partOfSpeech, gender, number, person };
}

function parseSegment(code: string, language: "Hebrew" | "Aramaic" | null): Grammar {
  const kind = code[0];
  if (kind === "V") return parseVerb(code, language);
  if (kind === "N") return parseNoun(code);
  if (kind === "A") return parseAdjective(code);
  if (kind === "P") return parsePronoun(code);
  if (kind === "T") return parseParticle(code);
  if (kind === "S") return parseSuffix(code);
  if (kind === "R") return { ...EMPTY, partOfSpeech: "Preposition" };
  if (kind === "C") return { ...EMPTY, partOfSpeech: "Conjunction" };
  if (kind === "D") return { ...EMPTY, partOfSpeech: "Adverb" };
  return { ...EMPTY };
}

function assignRoles(codes: string[]): Array<"prefix" | "head" | "suffix"> {
  const roles: Array<"prefix" | "head" | "suffix"> = codes.map((code) =>
    code.startsWith("S") ? "suffix" : "head",
  );
  let head = -1;
  for (let index = roles.length - 1; index >= 0; index -= 1) {
    if (roles[index] !== "suffix") {
      head = index;
      break;
    }
  }
  if (head === -1) {
    if (roles.length > 0) roles[roles.length - 1] = "head";
    return roles;
  }
  for (let index = 0; index < head; index += 1) roles[index] = "prefix";
  return roles;
}

export function decodeHebrewMorph(morph: string): DecodedHebrew {
  let body = morph.trim();
  let language: DecodedHebrew["language"] = null;
  if (body.startsWith("H")) {
    language = "Hebrew";
    body = body.slice(1);
  } else if (body.startsWith("A")) {
    language = "Aramaic";
    body = body.slice(1);
  }
  const codes = body.split("/").map((part) => part.trim()).filter((part) => part.length > 0);
  const roles = assignRoles(codes);
  return {
    language,
    segments: codes.map((code, index) => ({
      code,
      role: roles[index] ?? "head",
      ...parseSegment(code, language),
    })),
  };
}

export function decodeGreekMorph(pos: string, parse: string): DecodedGreek {
  const key = pos.trim().toUpperCase();
  const code = parse.trim().toUpperCase();
  const at = (index: number) => (code[index] && code[index] !== "-" ? code[index] : "");
  const tense = GREEK_TENSE[at(1)] ?? null;
  const voice = GREEK_VOICE[at(2)] ?? null;
  const mood = GREEK_MOOD[at(3)] ?? null;
  const tenseOrStem = [tense, voice, mood].filter((part) => part != null).join(" ") || null;
  return {
    partOfSpeech: GREEK_POS[key] ?? null,
    person: PERSON[at(0)] ?? null,
    gender: GREEK_GENDER[at(6)] ?? null,
    number: GREEK_NUMBER[at(5)] ?? null,
    tenseOrStem,
  };
}

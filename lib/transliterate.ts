import { stripCantillation } from "./hebrew-display";

/**
 * Readable romanization. Hebrew follows SBL general-purpose spelling
 * (no vowel macrons; sh, ts, kh; ' for ayin). Greek uses h for rough
 * breathing, e for eta, and o for omega. Cantillation is ignored.
 * The source rows do not store a transliteration, so this is derived.
 */

const PUNCT = /[\u05BE\u05C0\u05C3\u05C4\u05C5\u05C6־׃׀]/g;

const BEGADKEFAT: Record<string, { hard: string; soft: string }> = {
  ב: { hard: "b", soft: "v" },
  ג: { hard: "g", soft: "g" },
  ד: { hard: "d", soft: "d" },
  כ: { hard: "k", soft: "kh" },
  ך: { hard: "k", soft: "kh" },
  פ: { hard: "p", soft: "f" },
  ף: { hard: "p", soft: "f" },
  ת: { hard: "t", soft: "t" },
};

type VowelName =
  | "sheva"
  | "hataf-segol"
  | "hataf-patah"
  | "hataf-qamats"
  | "hireq"
  | "tsere"
  | "segol"
  | "patah"
  | "qamats"
  | "qamats-qatan"
  | "holam"
  | "qubuts";

type HebrewLetter = {
  cons: string;
  dagesh: boolean;
  shin: "shin" | "sin" | null;
  vowels: VowelName[];
  furtive: boolean;
};

const VOWEL: Record<string, VowelName> = {
  "\u05B0": "sheva",
  "\u05B1": "hataf-segol",
  "\u05B2": "hataf-patah",
  "\u05B3": "hataf-qamats",
  "\u05B4": "hireq",
  "\u05B5": "tsere",
  "\u05B6": "segol",
  "\u05B7": "patah",
  "\u05B8": "qamats",
  "\u05C7": "qamats-qatan",
  "\u05B9": "holam",
  "\u05BA": "holam",
  "\u05BB": "qubuts",
};

export function transliterateHebrew(input: string): string {
  const letters = parseHebrew(stripCantillation(input).replace(PUNCT, ""));
  let out = "";
  for (let index = 0; index < letters.length; index += 1) {
    out += renderHebrewLetter(letters, index);
  }
  return out.replace(/'+/g, "'");
}

export function transliterateGreek(input: string): string {
  const marks = input.normalize("NFD").replace(/\u0345/g, "");
  let out = "";
  for (let index = 0; index < marks.length; index += 1) {
    const char = marks[index];
    if (isGreekAccent(char) || char === "\u0313" || char === "\u0314") continue;
    const base = GREEK[char];
    if (base == null) continue;
    const rough = hasRough(marks, index);
    if (char === "ρ" || char === "Ρ") {
      out += rough ? "rh" : "r";
      continue;
    }
    if ((char === "γ" || char === "Γ") && gammaNasal(marks, index)) {
      out += "n";
      continue;
    }
    if (rough && isGreekVowel(char)) out += "h";
    out += base;
  }
  return out;
}

export function transliterate(input: string, lang: "he" | "grc"): string {
  return lang === "he" ? transliterateHebrew(input) : transliterateGreek(input);
}

export type SegmentRole = "prefix" | "stem" | "suffix";

export type DisplaySegment = {
  role: SegmentRole;
  text: string;
  transliteration: string;
};

/**
 * Split a stored surface into OSHB prefix, stem, and suffix pieces.
 * Prefix and suffix strings are what verse_tokens already saved; the '/'
 * boundaries are recovered by matching those pieces onto the surface.
 */
export function segmentSurface(
  surface: string,
  prefixes: string | null,
  suffixes: string | null,
  lang: "he" | "grc",
): DisplaySegment[] {
  if (lang === "grc") {
    return [{ role: "stem", text: surface, transliteration: transliterateGreek(surface) }];
  }
  const pieces = sliceHebrew(surface, splitPieces(prefixes), splitPieces(suffixes));
  return pieces
    .filter((piece) => piece.text.length > 0)
    .map((piece) => ({
      ...piece,
      transliteration: transliterateHebrew(piece.text),
    }))
    .filter((piece) => piece.text.length > 0);
}

function splitPieces(value: string | null): string[] {
  if (!value) return [];
  return value.split(/\s+/).filter((part) => part.length > 0);
}

function sliceHebrew(surface: string, prefixes: string[], suffixes: string[]): Array<{ role: SegmentRole; text: string }> {
  const whole = () => [{ role: "stem" as const, text: surface }];
  const { plain, starts } = indexBases(surface);
  // Never guess at a partial segmentation or drop a mark on malformed input.
  // The index uses BMP offsets; retain unusual supplementary characters whole.
  if (!plain || starts[0] !== 0 || /[\uD800-\uDFFF]/.test(surface)) return whole();
  let cursor = 0;
  const prefixTexts: string[] = [];
  for (const prefix of prefixes) {
    const target = indexBases(stripCantillation(prefix)).plain;
    if (!target || !plain.startsWith(target, cursor)) return whole();
    const next = cursor + target.length;
    prefixTexts.push(surface.slice(starts[cursor], starts[next] ?? surface.length));
    cursor = next;
  }
  let end = plain.length;
  const suffixTexts: string[] = [];
  for (const suffix of [...suffixes].reverse()) {
    const target = indexBases(stripCantillation(suffix)).plain;
    if (!target || end - target.length < cursor || plain.slice(end - target.length, end) !== target) return whole();
    const start = end - target.length;
    suffixTexts.unshift(surface.slice(starts[start], starts[end] ?? surface.length));
    end = start;
  }
  if (cursor >= end) return whole();
  const stem = surface.slice(starts[cursor] ?? surface.length, starts[end] ?? surface.length);
  const result = [
    ...prefixTexts.map((text) => ({ role: "prefix" as const, text })),
    { role: "stem" as const, text: stem },
    ...suffixTexts.map((text) => ({ role: "suffix" as const, text })),
  ];
  return result.map(piece => piece.text).join("") === surface ? result : whole();
}

function indexBases(input: string): { plain: string; starts: number[] } {
  let plain = "";
  const starts: number[] = [];
  for (let index = 0; index < input.length; index += 1) {
    const char = input[index];
    if (isHebrewMark(char) || /\p{M}/u.test(char)) continue;
    starts.push(index);
    plain += char;
  }
  return { plain, starts };
}

function isHebrewMark(char: string): boolean {
  const code = char.codePointAt(0) ?? 0;
  return (code >= 0x0591 && code <= 0x05c7) || char === "\u05BE" || char === "\u05C0" || char === "\u05C3";
}

function parseHebrew(input: string): HebrewLetter[] {
  const letters: HebrewLetter[] = [];
  for (const char of input) {
    if (VOWEL[char]) {
      letters.at(-1)?.vowels.push(VOWEL[char]);
      continue;
    }
    if (char === "\u05BC") {
      const last = letters.at(-1);
      if (last) last.dagesh = true;
      continue;
    }
    if (char === "\u05C1" || char === "\u05C2") {
      const last = letters.at(-1);
      if (last) last.shin = char === "\u05C1" ? "shin" : "sin";
      continue;
    }
    if (/\p{L}/u.test(char)) letters.push({ cons: char, dagesh: false, shin: null, vowels: [], furtive: false });
  }
  for (const letter of letters) {
    if (letter.cons === "ו" && letter.dagesh && letter.vowels.length === 0) {
      letter.vowels.push("qubuts");
      letter.dagesh = false;
    }
  }
  markFurtivePatah(letters);
  return letters;
}

function markFurtivePatah(letters: HebrewLetter[]) {
  const last = letters.at(-1);
  const prev = letters.at(-2);
  if (!last || !prev) return;
  const guttural = last.cons === "ח" || last.cons === "ע" || (last.cons === "ה" && !last.dagesh);
  if (!guttural) return;
  if (last.vowels.length !== 1 || last.vowels[0] !== "patah") return;
  if (prev.vowels.length === 0) return;
  last.vowels = [];
  last.furtive = true;
}

function renderHebrewLetter(letters: HebrewLetter[], index: number): string {
  const letter = letters[index];
  let consonant = consonantOf(letter, index > 0);
  if (shouldDouble(letter, index)) consonant += consonant;
  const vowel = vowelOf(letters, index);
  if (letter.furtive) return `a${consonant}`;
  if (letter.cons === "א") return vowel;
  if (letter.cons === "י" && letter.vowels.length === 0 && !letter.dagesh && letters[index - 1]?.vowels.includes("hireq")) {
    return "";
  }
  if (letter.cons === "ע") return `'${vowel}`;
  if ((letter.cons === "ו" || letter.cons === "י") && vowel.length > 0 && isMater(letter, vowel)) {
    return vowel;
  }
  if (letter.cons === "ה" && index === letters.length - 1 && index > 0 && !letter.dagesh) return `${vowel}h`;
  return consonant + vowel;
}

function consonantOf(letter: HebrewLetter, afterVowel: boolean): string {
  if (letter.cons === "ש") return letter.shin === "sin" ? "s" : "sh";
  if (letter.cons === "ס") return "s";
  if (letter.cons === "צ" || letter.cons === "ץ") return "ts";
  if (letter.cons === "ח") return "kh";
  const pair = BEGADKEFAT[letter.cons];
  if (pair) return letter.dagesh || !afterVowel ? pair.hard : pair.soft;
  const plain: Record<string, string> = {
    א: "",
    ב: "b",
    ג: "g",
    ד: "d",
    ה: "h",
    ו: "v",
    ז: "z",
    ט: "t",
    י: "y",
    כ: "k",
    ך: "kh",
    ל: "l",
    מ: "m",
    ם: "m",
    נ: "n",
    ן: "n",
    ע: "'",
    פ: "p",
    ף: "f",
    ק: "q",
    ר: "r",
    ת: "t",
  };
  return plain[letter.cons] ?? "";
}

function shouldDouble(letter: HebrewLetter, index: number): boolean {
  if (!letter.dagesh || index === 0) return false;
  return Boolean(BEGADKEFAT[letter.cons]);
}

function vowelOf(letters: HebrewLetter[], index: number): string {
  const letter = letters[index];
  let value = "";
  for (const name of letter.vowels) {
    if (name === "sheva") value += vocalSheva(letters, index) ? "e" : "";
    else if (name === "qamats") value += qamatsIsO(letters, index) ? "o" : "a";
    else value += VOWEL_LETTER[name];
  }
  return value;
}

const VOWEL_LETTER: Record<VowelName, string> = {
  sheva: "",
  "hataf-segol": "e",
  "hataf-patah": "a",
  "hataf-qamats": "o",
  hireq: "i",
  tsere: "e",
  segol: "e",
  patah: "a",
  qamats: "a",
  "qamats-qatan": "o",
  holam: "o",
  qubuts: "u",
};

function vocalSheva(letters: HebrewLetter[], index: number): boolean {
  if (index === 0) return true;
  const previous = letters[index - 1];
  if (previous.vowels.includes("sheva")) return true;
  if (letters[index].dagesh && index > 0) return true;
  return false;
}

function qamatsIsO(letters: HebrewLetter[], index: number): boolean {
  const next = letters[index + 1];
  if (!next || next.cons === "א") return false;
  const silentSheva = next.vowels.length === 1 && next.vowels[0] === "sheva" && !vocalSheva(letters, index + 1);
  if (silentSheva) return true;
  if (next.vowels.length > 0 || index + 1 !== letters.length - 1) return false;
  return !letters.slice(0, index).some((letter) => letter.vowels.some((name) => name !== "sheva"));
}

function isMater(letter: HebrewLetter, vowel: string): boolean {
  if (letter.cons === "ו" && letter.vowels.length === 1 && letter.vowels[0] === "holam") return vowel === "o";
  if (letter.cons === "ו" && letter.vowels.length === 1 && letter.vowels[0] === "qubuts") return vowel === "u";
  return false;
}

const GREEK: Record<string, string> = {
  α: "a",
  Α: "a",
  β: "b",
  Β: "b",
  γ: "g",
  Γ: "g",
  δ: "d",
  Δ: "d",
  ε: "e",
  Ε: "e",
  ζ: "z",
  Ζ: "z",
  η: "e",
  Η: "e",
  θ: "th",
  Θ: "th",
  ι: "i",
  Ι: "i",
  κ: "k",
  Κ: "k",
  λ: "l",
  Λ: "l",
  μ: "m",
  Μ: "m",
  ν: "n",
  Ν: "n",
  ξ: "x",
  Ξ: "x",
  ο: "o",
  Ο: "o",
  π: "p",
  Π: "p",
  ρ: "r",
  Ρ: "r",
  σ: "s",
  ς: "s",
  Σ: "s",
  τ: "t",
  Τ: "t",
  υ: "u",
  Υ: "u",
  φ: "ph",
  Φ: "ph",
  χ: "ch",
  Χ: "ch",
  ψ: "ps",
  Ψ: "ps",
  ω: "o",
  Ω: "o",
};

function isGreekAccent(char: string): boolean {
  return "\u0300\u0301\u0304\u0306\u0308\u0312\u0342".includes(char);
}

function isGreekVowel(char: string): boolean {
  return "αεηιουωΑΕΗΙΟΥΩ".includes(char);
}

function hasRough(marks: string, index: number): boolean {
  for (let cursor = index + 1; cursor < marks.length; cursor += 1) {
    const char = marks[cursor];
    if (char === "\u0314") return true;
    if (char === "\u0313") return false;
    if (!isGreekAccent(char) && char !== "\u0345") break;
  }
  return false;
}

function gammaNasal(marks: string, index: number): boolean {
  for (let cursor = index + 1; cursor < marks.length; cursor += 1) {
    const char = marks[cursor];
    if (isGreekAccent(char) || char === "\u0313" || char === "\u0314") continue;
    return "γκξχΓΚΞΧ".includes(char);
  }
  return false;
}

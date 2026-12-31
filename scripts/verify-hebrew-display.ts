import { displayHebrew, stripCantillation, stripVowels } from "../lib/hebrew-display";

function fail(message: string): never {
  throw new Error(message);
}

function assert(condition: boolean, message: string) {
  if (!condition) fail(message);
}

const sheva = "\u05B0";
const dagesh = "\u05BC";
const shinDot = "\u05C1";
const sinDot = "\u05C2";
const qamatsQatan = "\u05C7";
const tsere = "\u05B5";
const cantillationStart = "\u0591";
const cantillationEnd = "\u05AF";
const meteg = "\u05BD";
const rafe = "\u05BF";
const maqaf = "\u05BE";
const paseq = "\u05C0";
const sofPasuq = "\u05C3";
const upperDot = "\u05C4";

const sample = `ב${dagesh}${sheva}ר${tsere}${shinDot}${sinDot}${qamatsQatan}${cantillationStart}${cantillationEnd}${meteg}${rafe}${maqaf}ץ${paseq}${sofPasuq}${upperDot}`;

const vowelsOff = displayHebrew(sample, { vowels: false, cantillation: true });
const cantillationOff = displayHebrew(sample, { vowels: true, cantillation: false });
const bothOff = displayHebrew(sample, { vowels: false, cantillation: false });
const bothOn = displayHebrew(sample, { vowels: true, cantillation: true });

assert(bothOn === sample, "both settings on leave the word unchanged");
assert(sample.includes(maqaf) && sample.includes(sofPasuq), "fixture includes maqaf and sof pasuq");

for (const mark of [sheva, dagesh, shinDot, sinDot, qamatsQatan, tsere]) {
  assert(!vowelsOff.includes(mark), `vowels off removes ${mark.codePointAt(0)?.toString(16)}`);
  assert(cantillationOff.includes(mark), `cantillation off keeps vowel ${mark.codePointAt(0)?.toString(16)}`);
}

for (const mark of [cantillationStart, cantillationEnd, meteg, rafe]) {
  assert(vowelsOff.includes(mark), `vowels off keeps cantillation ${mark.codePointAt(0)?.toString(16)}`);
  assert(!cantillationOff.includes(mark), `cantillation off removes ${mark.codePointAt(0)?.toString(16)}`);
  assert(!bothOff.includes(mark), `both off removes ${mark.codePointAt(0)?.toString(16)}`);
}

for (const kept of [maqaf, paseq, sofPasuq, upperDot, "ב", "ר", "ץ"]) {
  assert(vowelsOff.includes(kept), `vowels off keeps ${kept}`);
  assert(cantillationOff.includes(kept), `cantillation off keeps ${kept}`);
  assert(bothOff.includes(kept), `both off keeps ${kept}`);
}

assert(!bothOff.includes(sheva) && !bothOff.includes(cantillationStart), "both off strips vowels and cantillation");
assert(stripVowels(sample) === vowelsOff, "stripVowels matches vowels off");
assert(stripCantillation(sample) === cantillationOff, "stripCantillation matches cantillation off");

const stored = sample;
displayHebrew(stored, { vowels: false, cantillation: false });
assert(stored === sample, "stripping does not change the stored string");

const earth = "הָאָֽרֶץ׃";
assert(displayHebrew(earth, { vowels: true, cantillation: false }).includes("\u05B8"), "qamats stays when only cantillation is off");
assert(!displayHebrew(earth, { vowels: true, cantillation: false }).includes(meteg), "meteg leaves with cantillation");
assert(displayHebrew(earth, { vowels: false, cantillation: false }).endsWith(sofPasuq), "sof pasuq stays on the earth");
assert(displayHebrew(`עַל${maqaf}פְּנֵי`, { vowels: false, cantillation: false }).includes(maqaf), "maqaf stays between words");

// Genesis 1:5 ends with the open paragraph sign, which never starts a line of its own (AUS-302).
const shown = { vowels: true, cantillation: true };
assert(displayHebrew("יוֹם אֶחָד׃ פ", shown) === "יוֹם אֶחָד׃\u00A0פ", "a paragraph sign stays with the verse");
assert(displayHebrew("א ס ב", shown) === "א\u00A0ס ב", "also inside a verse");
assert(displayHebrew("פרי עץ סוס", shown) === "פרי עץ סוס", "words that begin with the letter are left alone");

console.log("Hebrew display checks passed.");

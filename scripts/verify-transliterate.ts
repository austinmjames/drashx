import { segmentSurface, transliterate } from "../lib/transliterate";

function fail(message: string): never {
  throw new Error(message);
}

function assert(condition: boolean, message: string) {
  if (!condition) fail(message);
}

const WORDS: Array<[string, "he" | "grc", string]> = [
  ["בְּרֵאשִׁית", "he", "bereshit"],
  ["אֱלֹהִים", "he", "elohim"],
  ["הַשָּׁמַיִם", "he", "hashamayim"],
  ["בָּרָא", "he", "bara"],
  ["אֶרֶץ", "he", "erets"],
  ["וַיֹּאמֶר", "he", "vayomer"],
  ["מֶלֶךְ", "he", "melekh"],
  ["דָּבָר", "he", "davar"],
  ["רוּחַ", "he", "ruakh"],
  ["בַּיִת", "he", "bayit"],
  ["שָׁלוֹם", "he", "shalom"],
  ["יִשְׂרָאֵל", "he", "yisrael"],
  ["תּוֹרָה", "he", "torah"],
  ["מֹשֶׁה", "he", "mosheh"],
  ["עֶבֶד", "he", "'eved"],
  ["בְּרִית", "he", "berit"],
  ["כֹּהֵן", "he", "kohen"],
  ["דִּבֶּר", "he", "dibber"],
  ["λόγος", "grc", "logos"],
  ["ἀρχῇ", "grc", "arche"],
  ["θεός", "grc", "theos"],
  ["ὁ", "grc", "ho"],
  ["ἐν", "grc", "en"],
];

for (const [word, lang, expected] of WORDS) {
  const actual = transliterate(word, lang);
  assert(actual === expected, `${word} → ${actual}, expected ${expected}`);
}

const pointed = "בְּרֵאשִׁ֖ית";
assert(transliterate(pointed, "he") === "bereshit", "cantillation is ignored");

const earth = segmentSurface("הָאָֽרֶץ׃", "הָ", null, "he");
assert(earth.map((part) => part.role).join(",") === "prefix,stem", `earth roles ${earth.map((part) => part.role)}`);
assert(earth[0]?.transliteration === "ha", `earth prefix ${earth[0]?.transliteration}`);
assert(earth[1]?.text.includes("אָ"), "earth stem keeps the noun");

const beginning = segmentSurface("בְּרֵאשִׁית", "בְּ", null, "he");
assert(
  beginning.map((part) => `${part.role}:${part.transliteration}`).join(" ") === "prefix:be stem:reshit",
  `beginning segments ${beginning.map((part) => part.transliteration).join("-")}`,
);

const suffixed = segmentSurface("דְּבָרוֹ", "דְּ", "וֹ", "he");
assert(suffixed.map((part) => part.role).join(",") === "prefix,stem,suffix", `suffix roles ${suffixed.map((part) => part.role)}`);

const logos = segmentSurface("λόγος", null, null, "grc");
assert(logos.length === 1 && logos[0]?.role === "stem" && logos[0].transliteration === "logos", "greek stays one stem");

const heaven = "הַשָּׁמַ֖יִם";
const heavenParts = segmentSurface(heaven, "הַ", null, "he");
assert(heavenParts.length === 2 && heavenParts[0].text === "הַ" && heavenParts[1].role === "stem", "heaven affix boundary");
assert(heavenParts.map(piece => piece.text).join("") === heaven, "preserve every vowel and cantillation mark");
for (const [surface,prefixes,suffixes] of [
  ["הַשָּׁמַיִם","הַ בְּ",null],
  ["דְּבָרוֹ","דְּ","נוּ"],
  ["הַ","הַ",null],
  ["ַהַשָּׁמַיִם","הַ",null],
] as const) {
  const parts = segmentSurface(surface,prefixes,suffixes,"he");
  assert(parts.length === 1 && parts[0].role === "stem" && parts[0].text === surface,"uncertain affix falls back to intact whole word");
}
for(const parts of [heavenParts,earth,beginning,suffixed]) {
  assert(parts.every(part=>!/^\p{M}/u.test(part.text)), "no combining mark detached from base");
}
console.log("Transliteration checks passed.");

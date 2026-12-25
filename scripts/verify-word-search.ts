import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { decodeGreekMorph, decodeHebrewMorph } from "../lib/morph";
import { occurrenceKey } from "../lib/occurrence-aggregation";
import { markWords, parseWordQuery, parseWordResults, WORD_FILTERS, wordFilterValues, wordQueryState, wordSearchHref } from "../lib/word-search";

// Letters choose the language; unknown values are dropped rather than widening or breaking a search.
const query = parseWordQuery({ word: "  λόγος ", lang: "he", stem: "Aorist", gender: "Dual", match: "nope", after: "-4", book: "../x" });
assert.deepEqual(query, { language: "grc", word: "λόγος", match: "lemma", filters: { stem: "Aorist" }, book: null, after: 0 });
assert.equal(parseWordQuery({ word: "x".repeat(500) }).word.length, 100);
assert.equal(wordQueryState(parseWordQuery({})), "empty");
assert.equal(wordQueryState(parseWordQuery({ word: "logos" })), "unreadable");
assert.equal(wordQueryState(parseWordQuery({ word: "ְָ" })), "empty");
assert.equal(wordQueryState(parseWordQuery({ stem: "Qal" })), "empty");
assert.equal(wordQueryState(parseWordQuery({ stem: "Qal", book: "genesis" })), "ready");
const full = parseWordQuery({ word: "חסד", match: "root", stem: "Qal", form: "perfect", book: "1-samuel", after: "44" });
assert.deepEqual(parseWordQuery(Object.fromEntries(new URL(wordSearchHref(full), "https://x.test").searchParams)), full);

// Every offered choice is a label the loader really writes.
const seen = { he: new Set<string>(), grc: new Set<string>() };
const add = (language: "he" | "grc", item: object) => Object.values(item).forEach(value => typeof value === "string" && value.split(" ").concat(value).forEach(part => seen[language].add(part)));
for (const stem of "qNpPhHtorm") for (const aspect of "pqiwhjvrsac") for (const person of "123x") for (const gender of "mfcb") for (const number of "spd") decodeHebrewMorph(`HV${stem}${aspect}${person}${gender}${number}`).segments.forEach(part => add("he", part));
for (const code of ["HNcmsa", "HNpm", "HNgmsa", "HAamsa", "HAcmsa", "HAomsa", "HD", "HR", "HC", "HPp3ms", "HPdxms", "HPi", "HTr", "HTn", "HTi", "HTo", "HTj"]) decodeHebrewMorph(code).segments.forEach(part => add("he", part));
for (const tense of "PIFAXY") for (const voice of "AMP") for (const mood of "IDSONP") for (const person of "123") for (const number of "SP") for (const gender of "MFN") add("grc", decodeGreekMorph("V-", `${person}${tense}${voice}${mood}-${number}${gender}-`));
for (const pos of ["A-", "C-", "D-", "I-", "N-", "P-", "RA", "RD", "RI", "RP", "RR", "X-"]) add("grc", decodeGreekMorph(pos, "--------"));
for (const language of ["he", "grc"] as const) for (const key of WORD_FILTERS) for (const value of wordFilterValues(language)[key]) assert(seen[language].has(value), `${language} ${key} ${value} never occurs`);

// Marking keeps the verse exactly as published and finds pointed, joined words.
const verse = "וַיֹּ֥אמֶר אֱלֹהִ֖ים יְהִ֣י א֑וֹר וַֽיְהִי־אֽוֹר׃";
const marked = markWords(verse, ["א֑וֹר", "אֽוֹר"]);
assert.equal(marked.map(part => part.text).join(""), verse);
assert.equal(marked.filter(part => part.found).length, 2);
assert.equal(markWords("ἐν ἀρχῇ ἦν ὁ λόγος, καὶ", ["λόγος"]).filter(part => part.found)[0].text, "λόγος,");
assert(markWords(verse, []).every(part => !part.found));

const rows = Array.from({ length: 21 }, (_, i) => ({ id: i + 1 }));
assert.equal(parseWordResults({ verses: rows, summary: null })?.next, 20);
assert.equal(parseWordResults({ verses: rows.slice(0, 20) })?.next, null);
assert.equal(parseWordResults({ error: true }), null);

// The database folds words the same way as occurrenceKey.
const sql = readFileSync("supabase/migrations/20261224212000_word_search.sql", "utf8");
assert(sql.includes("0591-\\05C7\\0300-\\036F\\200B-\\200F\\202A-\\202E\\2066-\\2069\\FEFF"));
assert.equal(occurrenceKey("ΛΌΓΟΣ"), occurrenceKey("λογος"));
console.log("Word search: addresses, filters, language choice and word marking passed.");

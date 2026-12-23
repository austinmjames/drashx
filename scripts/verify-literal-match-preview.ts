// Claude (#158): synthetic tests for the read-only literal match preview.
import { DEFAULT_MAX_MATCHES, HARD_MAX_MATCHES, MAX_QUERY_LENGTH, previewLiteralMatches, type TextFragment } from "../lib/literal-match-preview";

function assert(condition: boolean, message: string): asserts condition {
  if (!condition) throw new Error(message);
}
const j = (value: unknown) => JSON.stringify(value);
const f = (id: string, text: string): TextFragment => ({ id, text });
const ranges = (fragments: TextFragment[], query: string) => previewLiteralMatches(fragments, query).matches.map(m => `${m.fragmentId}:${m.start}-${m.end}`).join();

// Basics: ranges slice back to the query.
const basic = previewLiteralMatches([f("a", "In the beginning the earth"), f("b", "nothing here"), f("c", "the end")], "the");
assert(j(basic.matches) === j([{ fragmentId: "a", start: 3, end: 6 }, { fragmentId: "a", start: 17, end: 20 }, { fragmentId: "c", start: 0, end: 3 }]), "ranges across fragments");
assert(basic.total === 3 && basic.fragmentsWithMatches === 2 && !basic.truncated && basic.skippedSplitMatches === 0 && !basic.reason, "counts");
assert(basic.matches.every(m => ["In the beginning the earth", "", "the end"].some(t => t.slice(m.start, m.end) === "the")), "each range slices back to the query");

// Repeated terms: left to right, non-overlapping.
assert(ranges([f("a", "aaaa")], "aa") === "a:0-2,a:2-4" && ranges([f("a", "aaa")], "aa") === "a:0-2", "repeats do not overlap");
assert(ranges([f("a", "abab abab")], "ab") === "a:0-2,a:2-4,a:5-7,a:7-9", "adjacent repeats");
assert(ranges([f("a", "x"), f("b", "x"), f("a", "x")], "x") === "a:0-1,b:0-1,a:0-1", "fragments keep their order and repeated ids are separate fragments");
assert(ranges([f("a", "ab")], "ab") === "a:0-2" && ranges([f("a", "a")], "ab") === "", "query as long as, or longer than, the text");

// Empty selection and bad queries.
assert(previewLiteralMatches([f("a", "text")], "").reason === "empty-query" && !previewLiteralMatches([f("a", "text")], "").matches.length, "empty query finds nothing");
assert(previewLiteralMatches([], "x").total === 0 && !previewLiteralMatches([], "x").reason, "no fragments is an empty, valid result");
assert(previewLiteralMatches([f("a", "")], "x").total === 0 && previewLiteralMatches([f("a", "")], "").reason === "empty-query", "empty text");
assert(previewLiteralMatches([f("a", "x")], undefined as unknown as string).reason === "empty-query" && previewLiteralMatches([f("a", "x")], 5 as unknown as string).reason === "empty-query", "non-string query");
assert(previewLiteralMatches([f("a", "x")], "\ud83d").reason === "invalid-query" && previewLiteralMatches([f("a", "x")], "\ude00").reason === "invalid-query", "lone surrogate query");
assert(previewLiteralMatches([f("a", "x")], "x".repeat(MAX_QUERY_LENGTH)).reason === undefined && previewLiteralMatches([f("a", "x")], "x".repeat(MAX_QUERY_LENGTH + 1)).reason === "query-too-long", "query length limit");
assert(previewLiteralMatches([null, 5, { id: 1, text: "x" }, { id: "a" }, f("ok", "x")] as unknown as TextFragment[], "x").matches.length === 1, "bad fragments are skipped");
assert(previewLiteralMatches(undefined as unknown as TextFragment[], "x").total === 0, "non-list fragments");

// Hebrew: points and cantillation stay attached.
const bereshit = "בְּרֵאשִׁ֖ית בָּרָ֣א אֱלֹהִ֑ים"; // ב+dagesh+sheva is one cluster
const whole = previewLiteralMatches([f("h", bereshit)], "בְּרֵאשִׁ֖ית");
assert(whole.total === 1 && whole.matches[0].start === 0 && whole.matches[0].end === "בְּרֵאשִׁ֖ית".length, "a full pointed word matches");
const bare = previewLiteralMatches([f("h", bereshit)], "ב");
assert(bare.total === 0 && bare.skippedSplitMatches > 0, "a bare base letter does not match inside a pointed letter, and the skips are counted");
assert(previewLiteralMatches([f("h", "אבגב")], "ב").total === 2 && previewLiteralMatches([f("h", "אבגב")], "ב").skippedSplitMatches === 0, "unpointed text matches normally");
assert(previewLiteralMatches([f("h", "ב\u05b0א")], "ב").total === 0 && previewLiteralMatches([f("h", "ב\u05b0א")], "ב\u05b0").total === 1, "base plus a single point");
assert(previewLiteralMatches([f("h", bereshit)], "בָּרָ֣א").total === 1, "a word later in the text");
assert(previewLiteralMatches([f("h", "\u200fאבג\u200f")], "אבג").total === 1 && previewLiteralMatches([f("h", "\u200fאבג\u200f")], "\u200fא").total === 1, "direction marks are literal characters, not ignored");
// Greek.
const greek = "Ἐν ἀρχῇ ἦν ὁ λόγος";
assert(ranges([f("g", greek)], "λόγος") === "g:13-18" && greek.slice(13, 18) === "λόγος", "Greek word range");
assert(previewLiteralMatches([f("g", "α\u0301β")], "α").total === 0 && previewLiteralMatches([f("g", "α\u0301β")], "α\u0301").total === 1, "decomposed accent stays with its letter");
assert(previewLiteralMatches([f("g", "ά")], "α\u0301").total === 0 && previewLiteralMatches([f("g", "ά")], "ά").total === 1, "no normalization: composed and decomposed forms are different text");
assert(previewLiteralMatches([f("g", "ΛΌΓΟΣ λόγος")], "λόγος").total === 1, "no case folding");

// Surrogate pairs and emoji sequences.
const smile = "a😀😀b";
assert(ranges([f("e", smile)], "😀") === "e:1-3,e:3-5", "astral characters match as whole characters");
assert(previewLiteralMatches([f("e", "👨\u200d👩\u200d👧")], "👨").total === 0 && previewLiteralMatches([f("e", "👨\u200d👩\u200d👧")], "👨").skippedSplitMatches === 1, "part of a ZWJ sequence is not a match");
assert(previewLiteralMatches([f("e", "👨\u200d👩\u200d👧")], "👨\u200d👩\u200d👧").total === 1, "the whole sequence is");
assert(previewLiteralMatches([f("e", "🇮🇱🇬🇷")], "🇮🇱").total === 1 && previewLiteralMatches([f("e", "🇮🇱🇬🇷")], "🇱🇬").total === 0, "flag pairs split on the right boundary");
assert(previewLiteralMatches([f("e", "a\ud83d")], "a").total === 1 && previewLiteralMatches([f("e", "a\ud83dxb")], "b").total === 1, "a lone surrogate in the text does not break searching");
// A skipped hit does not hide a later real hit.
assert(ranges([f("m", "בְּ ב")], "ב") === "m:4-5", "search continues after a skipped hit");

// Literal only: regex syntax is just text; nothing is executed.
const syntax = previewLiteralMatches([f("r", "cost (a+b)* .* [x] ^$ \\d")], ".*");
assert(syntax.total === 1 && syntax.matches[0].start === 12, "regex metacharacters are literal");
for (const q of ["(", "[", "\\", "*", "a(?=b)", "(?<x>"]) { previewLiteralMatches([f("r", "text ( [ \\ * a(?=b) (?<x>")], q); }
assert(ranges([f("n", "line1\nline2\r\nline3")], "\n") === "n:5-6" && ranges([f("n", "a\r\nb")], "\r\n") === "n:1-3" && previewLiteralMatches([f("n", "a\r\nb")], "\r").total === 0, "newlines are literal and CRLF is one cluster");

// Limits.
const many = Array.from({ length: 5 }, (_, i) => f(`f${i}`, "x x x x"));
const capped = previewLiteralMatches(many, "x", { maxMatches: 7 });
assert(capped.matches.length === 7 && capped.total === 7 && capped.truncated && capped.fragmentsWithMatches === 2, "maxMatches truncates and says so");
assert(!previewLiteralMatches(many, "x", { maxMatches: 20 }).truncated && previewLiteralMatches(many, "x", { maxMatches: 20 }).total === 20, "exactly at the limit is not truncated");
assert(previewLiteralMatches([f("a", "x".repeat(DEFAULT_MAX_MATCHES + 5))], "x").matches.length === DEFAULT_MAX_MATCHES, "default limit");
for (const bad of [0, -1, 1.5, NaN, "5" as unknown as number]) assert(previewLiteralMatches([f("a", "x".repeat(DEFAULT_MAX_MATCHES + 5))], "x", { maxMatches: bad }).matches.length === DEFAULT_MAX_MATCHES, `bad maxMatches ${String(bad)} uses the default`);
assert(previewLiteralMatches([f("a", "x".repeat(HARD_MAX_MATCHES + 5))], "x", { maxMatches: 999_999 }).matches.length === HARD_MAX_MATCHES, "hard cap");

// Read-only and deterministic; large input is fast.
const frozen = Object.freeze([Object.freeze(f("a", bereshit)), Object.freeze(f("b", greek))]);
assert(j(previewLiteralMatches(frozen, "α")) === j(previewLiteralMatches(frozen, "α")) && frozen[0].text === bereshit, "deterministic, input untouched");
const big = [f("big", "בְּרֵאשִׁית ".repeat(20_000))];
const started = Date.now();
assert(previewLiteralMatches(big, "בְּרֵאשִׁית", { maxMatches: 10_000 }).total === 10_000 && Date.now() - started < 3000, "240k characters preview quickly");
const worst = [f("w", "a".repeat(200_000))];
const t2 = Date.now();
assert(previewLiteralMatches(worst, "a".repeat(499) + "b").total === 0 && Date.now() - t2 < 3000, "no pathological slowdown");

console.log("literal match preview checks passed");

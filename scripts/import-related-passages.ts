/**
 * Builds the reference data behind Related passages and Topics (#171, #177, #178, #179).
 * Usage: tsx scripts/import-related-passages.ts <source folder>
 * The folder holds: cross_references.txt and topic-scores.txt (OpenBible.info, CC BY),
 * web/*.usfm (World English Bible, eBible.org, public domain), harmony.txt (Gutenberg 36264, 1922).
 * Every address is converted to DrashX numbering and must exist in the loaded text.
 * Only references are kept: no harmony headings, no notes and no Bible text.
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { validateGospelParallels } from "../lib/gospel-parallel-links";
import { parseReference } from "../lib/references";
import { formatSpan, spansOverlap, type Span } from "../lib/related-passages";
import { validateTanakhNtCitations } from "../lib/tanakh-nt-citations";
import { buildTopicIndex } from "../lib/topic-index";
import { canonicalVerseAddresses } from "../lib/verse-numbering";
import { NT_BOOKS, TANAKH_BOOKS } from "./catalog";
import { TOPIC_CHOICES, TOPIC_EXCLUDED } from "./topic-choices";

const source = process.argv[2];
if (!source) throw new Error("Name the source folder.");
const out = join(process.cwd(), "data/research/related");
const PER_VERSE = 12, MIN_VOTES = 3, PER_TOPIC = 20, MIN_TOPIC_SCORE = 2;
const books = [...TANAKH_BOOKS.map(book => ({ ...book, work: "tanakh" })), ...NT_BOOKS.map(book => ({ ...book, work: "nt" }))];
const loaded = new Set<string>(), order = new Map<string, number>();
for (const book of books) for (const verse of JSON.parse(readFileSync(`data/texts/${book.work}/${book.slug}.json`, "utf8")).verses as { chapter: number; number: number }[]) {
  const key = `${book.osis}.${verse.chapter}.${verse.number}`;
  loaded.add(key); order.set(key, order.size);
}
const skipped: Record<string, number> = {};
const skip = (why: string) => { skipped[why] = (skipped[why] ?? 0) + 1; return null; };

/** English numbering in, DrashX numbering out. Null when the text here has no such verse. */
function place(osis: string, chapter: number, verse: number, last = false) {
  const found = canonicalVerseAddresses("english", osis, { chapter, verse }).filter(at => loaded.has(`${osis}.${at.chapter}.${at.verse}`));
  return (last ? found.at(-1) : found[0]) ?? null;
}
function span(osis: string, c1: number, v1: number, c2 = c1, v2 = v1): Span | null {
  const from = place(osis, c1, v1), to = place(osis, c2, v2, true);
  if (!from || !to) return skip("verse not loaded");
  const a = order.get(`${osis}.${from.chapter}.${from.verse}`)!, b = order.get(`${osis}.${to.chapter}.${to.verse}`)!;
  if (b < a) return skip("range runs backwards");
  return { osis, chapter: from.chapter, verse: from.verse, endChapter: to.chapter, endVerse: to.verse };
}
function osisSpan(text: string): Span | null {
  const [from, to] = text.split("-").map(part => /^([1-3]?[A-Za-z]+)\.(\d+)\.(\d+)$/.exec(part));
  if (!from || (text.includes("-") && !to)) return skip("unreadable");
  if (to && to[1] !== from[1]) return skip("range crosses books");
  return span(from[1], +from[2], +from[3], +(to ?? from)[2], +(to ?? from)[3]);
}
const label = (at: Span) => `${books.find(book => book.osis === at.osis)!.title} ${at.chapter}:${at.verse}${at.endVerse === at.verse ? "" : `-${at.endVerse}`}`;
const save = (name: string, value: unknown) => writeFileSync(join(out, name), gzipSync(JSON.stringify(value), { level: 9 }));
rmSync(out, { recursive: true, force: true }); mkdirSync(out, { recursive: true });

// Cross-references: strongest first, only links readers voted for.
const crossLines = readFileSync(join(source, "cross_references.txt"), "utf8").trim().split("\n");
const cross = new Map<string, { to: string; votes: number }[]>();
for (const line of crossLines.slice(1)) {
  const [from, to, votes] = line.split("\t");
  if (+votes < MIN_VOTES) { skip("too few votes"); continue; }
  const a = osisSpan(from), b = osisSpan(to);
  if (!a || !b) continue;
  const key = `${a.osis}.${a.chapter}.${a.verse}`, target = formatSpan(b);
  if (key === target) { skip("points to itself"); continue; }
  const list = cross.get(key) ?? cross.set(key, []).get(key)!, same = list.find(item => item.to === target);
  if (same) same.votes = Math.max(same.votes, +votes); else list.push({ to: target, votes: +votes });
}
let links = 0;
for (const book of books) {
  const file: Record<string, string> = {};
  for (const [key, list] of cross) if (key.startsWith(`${book.osis}.`)) {
    const best = list.sort((x, y) => y.votes - x.votes || (x.to < y.to ? -1 : 1)).slice(0, PER_VERSE);
    file[key.slice(book.osis.length + 1)] = best.map(item => item.to).join(" "); links += best.length;
  }
  save(`${book.osis}.json.gz`, file);
}

// Tanakh passages behind New Testament verses, as the World English Bible's own notes name them.
// The notes do not say which are word-for-word, so they are all recorded as the weaker "allusion".
const USFM: Record<string, string> = Object.fromEntries("MAT MRK LUK JHN ACT ROM 1CO 2CO GAL EPH PHP COL 1TH 2TH 1TI 2TI TIT PHM HEB JAS 1PE 2PE 1JN 2JN 3JN JUD REV".split(" ").map((code, i) => [code, NT_BOOKS[i].osis]));
const pairs = new Map<string, [Span, Span]>();
for (const name of readdirSync(join(source, "web"))) {
  const osis = USFM[/^\d+-(...)eng-web\.usfm$/.exec(name)?.[1] ?? ""];
  if (!osis) continue;
  for (const note of readFileSync(join(source, "web", name), "utf8").matchAll(/\\x \+ \\xo (\d+):(\d+)[^\\]*\\xt ([^\\]*)\\x\*/g)) {
    const at = span(osis, +note[1], +note[2]);
    let book = "", chapter = 0;
    if (at) for (const part of note[3].split(/;|(?<=\d),\s*(?=\d+:)/).map(text => text.trim()).filter(Boolean)) {
      const read = /^(?:([1-3]? ?[A-Za-z ]+?) )?(\d+):([\d,\s\-–]+)$/.exec(part.replace(/^See /, "").replace(/[.]$/, ""));
      if (!read) { skip(`note not a verse: ${part}`); continue; }
      if (read[1]) { const parsed = parseReference(`${read[1]} 1`); if (!parsed) { skip(`note names another book: ${read[1]}`); book = ""; continue; } book = parsed.osis; }
      chapter = +read[2];
      if (!TANAKH_BOOKS.some(item => item.osis === book)) { skip("note points outside the Tanakh"); continue; }
      for (const piece of read[3].split(",").map(text => text.trim()).filter(Boolean)) {
        const [v1, v2 = v1] = piece.split(/[-–]/).map(Number), from = span(book, chapter, v1, chapter, v2);
        if (from) pairs.set(`${formatSpan(at)} ${formatSpan(from)}`, [at, from]);
      }
    }
  }
}
const quotes = [...pairs.values()];
const checked = validateTanakhNtCitations(quotes.filter(([, b]) => b.chapter === b.endChapter).map(([a, b], i) => ({ id: `web-${i + 1}`, tanakh: label(b), newTestament: label(a), kind: "allusion", attribution: "World English Bible" })));
if (checked.issues.length) throw new Error(`Quotations: ${JSON.stringify(checked.issues.slice(0, 5))}`);
save("quotations.json.gz", quotes.map(([a, b]) => [formatSpan(a), formatSpan(b)]));

// Gospel parallels: Robertson's printed groupings, references only.
const GOSPELS: Record<string, string> = { "Matt.": "Matt", Mark: "Mark", Luke: "Luke", John: "John" };
const text = readFileSync(join(source, "harmony.txt"), "utf8"), start = text.indexOf("ANALYTICAL OUTLINE OF THE HARMONY\r\n\r\n") + 1 || text.indexOf("ANALYTICAL OUTLINE OF THE HARMONY\n\n") + 1;
const outline = text.slice(start).split(/\r?\n/), groups: Span[][] = [];
let refs = "";
const finish = () => {
  const spans: Span[] = []; let gospel = "", bad = false;
  for (const raw of refs.replace(/\.$/, "").split(/;/).map(part => part.trim()).filter(Boolean)) {
    const named = /^(Matt\.|Mark|Luke|John)\s+(.*)$/.exec(raw); if (named) gospel = GOSPELS[named[1]];
    let chapter = 0;
    if (named && !named[2].includes(":")) { // Whole chapters, such as "Matt. 24, 25".
      const [first, last = first] = named[2].split(/[-,]/).map(Number), end = Math.max(...[...loaded].filter(key => key.startsWith(`${gospel}.${last}.`)).map(key => +key.split(".")[2]));
      const at = span(gospel, first, 1, last, end); if (at) spans.push(at);
      continue;
    }
    for (const piece of (named ? named[2] : raw).split(",").map(part => part.trim())) {
      const read = /^(?:(\d+):)?(\d+)(?:-(?:(\d+):)?(\d+))?$/.exec(piece);
      if (!read || !gospel || (!read[1] && !chapter)) { bad = true; continue; }
      chapter = +(read[1] ?? chapter); const endChapter = +(read[3] ?? chapter);
      const at = span(gospel, chapter, +read[2], endChapter, +(read[4] ?? read[2])); if (at) spans.push(at);
      chapter = endChapter;
    }
  }
  if (bad) skip(`harmony line: ${refs}`);
  if (new Set(spans.map(at => at.osis)).size > 1) groups.push(spans);
  refs = "";
};
let sections = 0;
for (const line of outline) {
  const trimmed = line.trim();
  if (/^Sect\. 184/.test(trimmed)) sections = 184;
  if (/^(Matt\. |Mark |Luke |John )\d/.test(trimmed)) { if (refs) finish(); refs = trimmed; }
  else if (refs && /^[\d:;,.\-\s]+$|^(\d.*;)|^(Matt|Mark|Luke|John)/.test(trimmed) && trimmed) refs += ` ${trimmed}`;
  if (refs.endsWith(".") && !refs.endsWith("Matt.")) { finish(); if (sections === 184) break; }
}
if (sections !== 184) throw new Error("The harmony outline did not end where expected.");
const unique = [...new Map(groups.map(group => [group.map(formatSpan).join(" "), group])).values()];
const simple = unique.filter(group => group.length <= 8 && group.every(at => at.chapter === at.endChapter));
const gospel = validateGospelParallels(simple.map((group, i) => ({ id: `robertson-${i + 1}`, passages: group.map(label), source: "Robertson 1922", uncertainty: "probable" })));
if (gospel.issues.length) throw new Error(`Parallels: ${JSON.stringify(gospel.issues.slice(0, 5))}`);
const rank = ["Matt", "Mark", "Luke", "John"];
save("parallels.json.gz", unique.map(group => [...group].sort((a, b) => rank.indexOf(a.osis) - rank.indexOf(b.osis)).map(formatSpan)));

// Topics: a short chosen list, best-voted passages.
const votes = new Map<string, { at: Span; score: number }[]>();
const wanted = new Set(TOPIC_CHOICES.map(([, , key]) => key));
for (const line of readFileSync(join(source, "topic-scores.txt"), "utf8").trim().split("\n").slice(1)) {
  const [topic, osis, score] = line.split("\t");
  if (!wanted.has(topic) || +score < MIN_TOPIC_SCORE) continue;
  const at = osisSpan(osis); if (!at) continue;
  (votes.get(topic) ?? votes.set(topic, []).get(topic)!).push({ at, score: +score });
}
const firstVerse = (at: Span) => order.get(`${at.osis}.${at.chapter}.${at.verse}`)!;
const topics = TOPIC_CHOICES.map(([id, name, key, aliases]) => {
  const kept: Span[] = [];
  for (const { at } of (votes.get(key) ?? []).sort((a, b) => b.score - a.score || firstVerse(a.at) - firstVerse(b.at)))
    if (!TOPIC_EXCLUDED.has(formatSpan(at)) && !kept.some(other => spansOverlap(at, other))) kept.push(at); // "6:19" adds nothing beside "6:19-20".
  return { id, label: name, aliases, passages: kept.slice(0, PER_TOPIC).map(formatSpan) };
});
const thin = topics.filter(topic => topic.passages.length < 4).map(topic => topic.id);
if (thin.length) throw new Error(`Topics with too few passages: ${thin.join(", ")}`);
const index = buildTopicIndex(topics.map(topic => ({ id: topic.id, label: topic.label, aliases: topic.aliases, passages: ["Gen 1:1"] })));
if (index.issues.length) throw new Error(`Topics: ${JSON.stringify(index.issues)}`);
save("topics.json.gz", topics);

console.log({ versesWithLinks: cross.size, links, quotations: quotes.length, parallels: unique.length, topics: topics.length, skipped });

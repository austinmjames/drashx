// The listed research pages exist, and every book and chapter link leads to a page that cites that place (#826).
// Run with --write after changing data/indexable-research.ts.
import assert from "node:assert/strict";
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { indexableEntities, indexableTopics } from "../data/indexable-research";
import { encyclopediaEntry } from "../lib/encyclopedia";
import { parseSpan, type Topic } from "../lib/related-passages";
import type { ResearchEntity } from "../lib/research-entities";
import { findCatalogBook } from "../lib/scripture";

const file = "data/indexable-research-links.json", most = 3;
const read = <T,>(name: string) => JSON.parse(gunzipSync(readFileSync(`data/research/${name}.json.gz`)).toString("utf8")) as T;
const topics = new Map(read<Topic[]>("related/topics").map(topic => [topic.id, topic]));
const entities = new Map(read<{ entities: ResearchEntity[] }>("entities").entities.map(entity => [entity.id, entity]));
const score = new Map<string, Map<number, number>>();
const count = (osis: string, chapter: number, page: number, weight: number) => {
  const book = findCatalogBook(osis); if (!book) return;
  for (const place of [book.slug, `${book.slug}/${chapter}`]) {
    const row = score.get(place) ?? new Map<number, number>(); row.set(page, (row.get(page) ?? 0) + weight); score.set(place, row);
  }
};
indexableTopics.forEach((id, page) => {
  const topic = topics.get(id); assert(topic && topic.label.toLowerCase() === id && topic.passages.length >= 9, id);
  // One passage on a topic says as much about a chapter as several mentions of a name.
  for (const text of topic.passages) { const at = parseSpan(text); assert(at, text); count(at.osis, at.chapter, page, 3); }
});
indexableEntities.forEach(({ id, name }, index) => {
  const entity = entities.get(id); assert(entity && entity.name === name && encyclopediaEntry(id)?.claims.length, id);
  for (const [, osis] of entity.references) { const [book, chapter] = osis.split("."); count(book, Number(chapter), indexableTopics.length + index, 1); }
});
const links = Object.fromEntries([...score].map(([place, row]) => [place, [...row].filter(([, value]) => value >= 2)
  .sort((a, b) => b[1] - a[1] || a[0] - b[0]).slice(0, most).map(([page]) => page)] as const).filter(([, pages]) => pages.length).sort((a, b) => a[0] < b[0] ? -1 : 1));
const text = `{\n${Object.entries(links).map(([place, pages]) => `${JSON.stringify(place)}:${JSON.stringify(pages)}`).join(",\n")}\n}\n`;
if (process.argv.includes("--write")) writeFileSync(file, text);
assert.equal(readFileSync(file, "utf8"), text, `${file} is out of date. Run this script with --write.`);
const linked = new Set(Object.values(links).flat());
assert.equal(linked.size, indexableTopics.length + indexableEntities.length, "every listed page is linked from a book or chapter");
console.log(`${linked.size} listed research pages, linked from ${Object.keys(links).length} books and chapters PASS`);

/** Family links from the pinned STEPBible TIPNR file, the same file as `import-research-entities.ts` (AUS-271).
 * Offline and deterministic: `npx tsx scripts/import-family-links.ts /path/to/pinned-source-files`.
 * A link is kept only when a passage in the bundled texts names both people and uses a family word. The rest are listed as
 * held, with the reason, and are never shown. The raw file is not copied into the repository. */
import { createHash } from "node:crypto";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gunzipSync } from "node:zlib";
import type { ResearchCatalog } from "../lib/research-entities";
import type { TextCatalog, BookFile } from "./text-types";

const dir = process.argv[2]; if (!dir) throw Error("Usage: tsx scripts/import-family-links.ts /path/to/pinned-source-files");
const bytes = readFileSync(join(dir, "tipnr.txt")), catalog = JSON.parse(gunzipSync(readFileSync("data/research/entities.json.gz")).toString("utf8")) as ResearchCatalog;
if (createHash("sha256").update(bytes).digest("hex") !== catalog.sources.step.sha256) throw Error("Pinned source hash mismatch");
const raw = bytes.toString("utf8"), end = raw.indexOf("1 = below this, is PRIVATE"); if (end < 0) throw Error("Missing source private-tail boundary");

const texts = new Map<string, string>(), order = new Map<string, number>();
for (const book of (JSON.parse(readFileSync("data/texts/catalog.json", "utf8")) as TextCatalog).books)
  for (const verse of (JSON.parse(readFileSync(`data/texts/${book.work}/${book.slug}.json`, "utf8")) as BookFile).verses) { order.set(verse.osisId, order.size); texts.set(verse.osisId, verse.translation ?? ""); }
const verseList = [...order.keys()];
const kin = { parent: /\b(sons?|daughters?|child(ren)?|fathers?|mothers?|begot|begat|born|bore|bare|firstborn|first-born|seed|generations|descendants?|became the father|house|brethren|brothers?|sisters?)\b/i, partner: /\b(wife|wives|husband|concubines?|married|bore|bare|mothers?|handmaid|took|gave|knew|bride)\b/i };
/** The farthest apart, in verses, that two names in one list may stand. */
const reach = 12;
const people = new Map(catalog.entities.filter(entity => entity.kind === "person").map(entity => [entity.sourceKey, entity]));

/** Words that say one person is the child of another. A verse with only "house" or "brother" leaves the link uncertain. */
const child = /\b(begot|begat|became the father|bore|bare|born|sons?|daughters?|child|children|father|mother|firstborn|first-born)\b/i;
const plain = (key: string) => key === "Israel@Gen.25.26-Rev" ? "Jacob" : key.slice(0, key.indexOf("@"));
/** "the sons of A: … B", "A begot B", "B the son of A", "A … B his son". */
function states(text: string, a: string, b: string): boolean {
  const [x, y] = [a, b].map(name => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
  return new RegExp(`\\b(sons?|daughters?|children) of ${x}\\b[^.;]*\\b${y}\\b|\\b${x}\\b[^.;]*\\b(begot|begat|bore|bare|father of|father to|mother of)\\b[^.;]*\\b${y}\\b|\\b${y}\\b,? (the |a )?(son|daughter)s? of ${x}\\b|\\b${x}\\b[^.;]*\\b${y},? (his|her|thy) (son|daughter|first)|\\b(his|her) (sons?|daughter),? ${y}\\b`, "i").test(text);
}
/** Links the file infers rather than quotes, read by hand. "hold" keeps one out, "?" shows it as uncertain, and a passage names a better one. */
const read: Record<string, string> = {
  "David@>Adonijah@": "1Chr.3.1-1Chr.3.2",
  "Nahash@2Sa.17.25>David@": "hold", "Ephrathah@>Ram@": "hold",
  "Ahinoam@1Sa.14.50>": "?", "Ahab@>Joash@": "?", "Ahaz@>Maaseiah@": "?", "Hacaliah@>Hanani@": "?", "Rapha@>": "?", "Philip@Mat.14.3>": "?", "a_wife_of_Lot@>": "?", "a_wife_of_Eliphaz@>": "?",
  ...Object.fromEntries(["Azarel", "Gilalai", "Hanani", "Shemaiah", "Milalai", "Maai", "Nethanel", "Judah"].map(name => [`Jonathan@Neh.12.35>${name}@`, "?"])),
};
const reading = (a: string, b: string) => { for (const [key, verdict] of Object.entries(read)) { const [from, to] = key.split(">"); if (a.startsWith(from) && b.startsWith(to)) return verdict; } return a.startsWith("Unnamed") || b.startsWith("Unnamed") ? "hold" : ""; };

function passage(a: string, b: string, words: RegExp): string | null {
  const verses = (key: string) => people.get(key)!.references.map(([, osis]) => osis), second = new Set(verses(b));
  const shared = verses(a).filter(osis => second.has(osis)), said = shared.filter(osis => words.test(texts.get(osis)!));
  // First a verse whose English says one is the child of the other, then one that spells both names. Other spellings still count.
  const spelled = (osis: string) => [a, b].filter(key => texts.get(osis)!.includes(plain(key))).length, clear = (osis: string) => (states(texts.get(osis)!, plain(a), plain(b)) ? 4 : 0) + (child.test(texts.get(osis)!) ? 1 : 0) + spelled(osis);
  if (said.length) return said.reduce((top, osis) => clear(osis) > clear(top) ? osis : top);
  let best: [string, string] | null = null, width = reach + 1;
  for (const from of verses(a)) for (const to of second) {
    if (from.slice(0, from.lastIndexOf(".")) !== to.slice(0, to.lastIndexOf("."))) continue;
    const [first, last] = order.get(from)! <= order.get(to)! ? [from, to] : [to, from], size = order.get(last)! - order.get(first)!;
    if (size >= width) continue;
    if (verseList.slice(order.get(first)!, order.get(last)! + 1).some(osis => words.test(texts.get(osis)!))) { best = [first, last]; width = size; }
  }
  return best && (best[0] === best[1] ? best[0] : best.join("-"));
}
const names = (value?: string) => (value ?? "").split(/[,+]/).map(item => item.trim()).filter(item => item.includes("@")).map(item => ({ key: item.replace(/\([^)]*\)/g, "").trim(), marks: (item.match(/\(([^)]*)\)/g) ?? []).join("") }));
type Found = { a: string; b: string; marks: string };
const parents = new Map<string, Found>(), partners = new Map<string, Found>();
const add = (map: Map<string, Found>, a: string, b: string, marks: string) => { const id = a + "\t" + b, old = map.get(id); map.set(id, { a, b, marks: (old?.marks ?? "") + marks }); };
for (const line of raw.slice(0, end).split(/\r?\n/)) {
  const head = /^([^\s–@=][^\t=]*@[^\t=]+)=[^\t]*\t(.*)$/.exec(line); if (!head || !people.has(head[1])) continue;
  const field = head[2].split("\t"), own = head[1];
  for (const item of names(field[1])) if (people.has(item.key)) add(parents, item.key, own, item.marks);
  for (const item of names(field[4])) if (people.has(item.key)) add(parents, own, item.key, item.marks);
  for (const item of names(field[3])) if (people.has(item.key)) { const [a, b] = [own, item.key].sort(); add(partners, a, b, item.marks); }
}
const id = (key: string) => people.get(key)!.id.slice("person:".length);
const links: [string, string, string, string][] = [], couples: [string, string, string, string][] = [], held: [string, string, string, string][] = [];
/** "" stated, "?" the source marks it uncertain, "d" descendants with unnamed generations between. */
const note = (marks: string) => /[da]/.test(marks) ? "d" : marks.includes("?") ? "?" : "";
for (const { a, b, marks } of parents.values()) {
  const verdict = reading(a, b), at = marks.includes("f") || verdict === "hold" ? null : passage(a, b, kin.parent), better = verdict.includes(".");
  if (at) links.push([id(a), id(b), better ? verdict : at, note(marks) || (better ? "" : verdict) || (!better && !at.includes("-") && !child.test(texts.get(at)!) ? "?" : "")]); else held.push(["parent", id(a), id(b), marks.includes("f") ? "founder of a place" : verdict === "hold" ? "read by hand: the passage does not say so" : "no passage names both with a family word"]);
}
for (const { a, b, marks } of partners.values()) {
  const at = passage(a, b, kin.partner);
  if (at) couples.push([id(a), id(b), at, note(marks)]); else held.push(["partner", id(a), id(b), "no passage names both with a family word"]);
}
const line = (rows: unknown[]) => rows.map(row => "  " + JSON.stringify(row)).join(",\n");
writeFileSync("data/research/family-links.json", `{"source":"step","version":${JSON.stringify(catalog.sources.step.version)},\n"parents":[\n${line(links)}\n],\n"partners":[\n${line(couples)}\n],\n"held":[\n${line(held)}\n]}\n`);
console.log(`${links.length} parent links, ${couples.length} couples, ${held.length} held`);

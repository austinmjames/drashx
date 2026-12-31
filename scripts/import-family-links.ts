/** Family links from the pinned STEPBible TIPNR file, the same file as `import-research-entities.ts` (AUS-271).
 * Offline and deterministic: `npx tsx scripts/import-family-links.ts /path/to/pinned-source-files`.
 * A link is kept only when the wording of a passage in the bundled texts plainly states it, or when a person read the passage
 * and recorded what it says in `data/research/family-links-reading.json`. The rest are listed as held, with the reason, and never shown. The raw file is not copied into the repository. */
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
/** What a person found in each passage (`family-links-reading.json`): "hold" keeps a link out, "?" shows it as uncertain. An entry
 * may name a better passage and the words in it that say so. `read` and `couples` list the pairs whose passage states the link in
 * its own way, such as "all these were the sons of Joktan". A pair that is in neither, and not plainly worded, is held. */
type Verdict = [at: string, note: string, words?: string];
const reading = JSON.parse(readFileSync("data/research/family-links-reading.json", "utf8")) as { parents: Record<string, Verdict>; partners: Record<string, Verdict>; read: Record<string, string[]>; couples: Record<string, string[]> };
const escaped = (name: string) => name.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
/** The person's name in the source, or another name the source gives them, as this passage spells it. */
const spelledIn = (text: string, key: string) => [plain(key), people.get(key)!.name, ...people.get(key)!.aliases].map(name => name.replace(/\s*\(.*/, "")).find(name => new RegExp(`(^|[^A-Za-z])${escaped(name)}([^A-Za-z]|$)`, "i").test(text));
/** Wording that leaves no doubt: "B the son of A", "the sons of A: … B" and "A begot B", with no other family word in between. */
function plainly(text: string, a: string, b: string): boolean {
  const found = [a, b].map(key => spelledIn(text, key)); if (!found[0] || !found[1]) return false;
  const [x, y] = found.map(name => escaped(name!)), which = "(?:the |a |an |his |her |my |eldest |only |younger |youngest )*";
  const between = "(?:(?!\\b(?:sons?|daughters?|children|father|mother|brothers?|sisters?|wife|begot|begat|bore|she|dwelt|slew)\\b)[^.;])*?";
  return [`\\b${y},? ${which}(?:son|daughter|sons|first-born|firstborn)(?: also)? of ${x}\\b`, `\\b(?:sons|son|children|daughters) of ${x}(?: were| was|:|,)(?: these)?[:,]? ?${between}\\b${y}\\b`,
    `\\b${x},? (?:begot|begat|became the father of|bore|the father of|the mother of|was the father of) ${between}\\b${y}\\b`, `\\bunto ${x} (?:was|were) born ${between}\\b${y}\\b`].some(pattern => new RegExp(pattern, "i").test(text));
}
/** Someone the source names only by a relative ("father_of_Eunice"), or a group filed as a person. */
const unnamed = (key: string) => /_|^[a-z]/.test(plain(key)) || key.startsWith("Unnamed"), group = (key: string) => people.get(key)!.sourceType === "Group";
const wordsAt = (at: string) => { const [first, last = first] = at.split("-"), from = order.get(first), to = order.get(last); if (from === undefined || to === undefined || to < from) throw Error(`Unknown passage ${at}`); return verseList.slice(from, to + 1).map(osis => texts.get(osis)).join(" "); };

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
/** "" stated, "?" uncertain, "d" descendants with unnamed generations between. */
const note = (marks: string) => /[da]/.test(marks) ? "d" : marks.includes("?") ? "?" : "";
const used = new Set<string>();
for (const [kind, found, kept] of [["parent", parents, links], ["partner", partners, couples]] as const) for (const { a, b, marks } of found.values()) {
  const hold = (why: string) => { held.push([kind, id(a), id(b), why]); }, pair = `${a}>${b}`, verdict = reading[`${kind}s`][pair];
  if (verdict) used.add(kind + pair);
  if (marks.includes("f")) { hold("founder of a place"); continue; }
  if (verdict?.[1] === "hold") { hold("read by hand: the passage does not say so"); continue; }
  if (verdict) {
    if (verdict[2] && !wordsAt(verdict[0]).includes(verdict[2])) throw Error(`${pair}: "${verdict[2]}" is not at ${verdict[0]}`);
    wordsAt(verdict[0]); kept.push([id(a), id(b), verdict[0], verdict[1] === "d" || note(marks) === "d" && !group(b) ? "d" : verdict[1]]); continue;
  }
  if (unnamed(a) || unnamed(b)) { hold("a person the passage does not mention"); continue; }
  if (kind === "parent" && group(a)) { hold("a group, not a person"); continue; }
  const at = passage(a, b, kin[kind]);
  if (!at) { hold("no passage has both with a family word"); continue; }
  const listed = (kind === "parent" ? reading.read : reading.couples)[at]?.includes(pair); if (listed) used.add(kind + pair);
  if (!listed && !(kind === "parent" && plainly(wordsAt(at), a, b))) { hold("not plainly worded, and not read yet"); continue; }
  kept.push([id(a), id(b), at, note(marks)]);
}
for (const [kind, lists] of [["parent", [Object.keys(reading.parents), ...Object.values(reading.read)]], ["partner", [Object.keys(reading.partners), ...Object.values(reading.couples)]]] as const) for (const pair of lists.flat()) if (!used.has(kind + pair)) throw Error(`Nothing uses the reading of ${kind} ${pair}`);
const line = (rows: unknown[]) => rows.map(row => "  " + JSON.stringify(row)).join(",\n");
writeFileSync("data/research/family-links.json", `{"source":"step","version":${JSON.stringify(catalog.sources.step.version)},\n"parents":[\n${line(links)}\n],\n"partners":[\n${line(couples)}\n],\n"held":[\n${line(held)}\n]}\n`);
console.log(`${links.length} parent links, ${couples.length} couples, ${held.length} held`);

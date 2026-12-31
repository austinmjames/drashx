import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import additionsFile from "../data/research/family-tree-additions.json";
import readingFile from "../data/research/family-links-reading.json";
import linksFile from "../data/research/family-links.json";
import { buildFamilyTree, familyByEra, familyEras, familyHref, familyIdPattern, hasFamily, inSources, kinLabel, lineTo, readFamily, readFamilySources, searchFamily, type FamilyAdditions, type FamilyLinksFile } from "../lib/family-tree";
import type { ResearchCatalog } from "../lib/research-entities";

const catalog = JSON.parse(gunzipSync(readFileSync("data/research/entities.json.gz")).toString("utf8")) as ResearchCatalog;
assert.equal(linksFile.version, catalog.sources.step.version, "the links and the entries come from the same source version");
const links = linksFile as unknown as FamilyLinksFile, more = additionsFile as unknown as FamilyAdditions;
const books = (JSON.parse(readFileSync("data/texts/catalog.json", "utf8")) as { books: { work: string; slug: string; osis: string }[] }).books;
const verses = new Map<string, string>(), order: string[] = [];
for (const book of books) for (const verse of (JSON.parse(readFileSync(`data/texts/${book.work}/${book.slug}.json`, "utf8")) as { verses: { osisId: string; translation: string | null }[] }).verses) { verses.set(verse.osisId, verse.translation ?? ""); order.push(verse.osisId); }
const works = new Map(books.map(book => [book.osis, book.work]));
const tree = buildFamilyTree(catalog.entities, links, more, osis => works.get(osis));
const byKey = new Map(catalog.entities.map(entity => [entity.sourceKey, entity.id.slice(7)]));
const key = (value: string) => value.includes("@") ? byKey.get(value) ?? "" : value;
const passage = (at: string) => { const [a, b = a] = at.split("-"), from = order.indexOf(a), to = order.indexOf(b); assert.ok(from >= 0 && to >= from && to - from <= 12, `passage ${at}`); return order.slice(from, to + 1).map(ref => verses.get(ref)).join(" "); };

// Nothing is dropped on the way in, and every link points at people and a held passage.
const placed = [...tree.up.values()].reduce((sum, list) => sum + list.length, 0);
assert.equal(new Set([...links.parents, ...more.parents, ...more.alternatives.map(item => [item.parent, item.child] as const)].map(row => `${key(row[0])} ${key(row[1])}`)).size, placed, "every parent link is placed once");
for (const [from, to, at, note] of [...links.parents, ...links.partners]) { assert.ok(tree.people.has(from) && tree.people.has(to), `${from} ${to}`); assert.ok(["", "?", "d"].includes(note)); passage(at); }
assert.ok(links.held.length > 0 && links.held.every(row => !links.parents.some(link => row[0] === "parent" && link[0] === row[1] && link[1] === row[2])), "held links stay out of the tree");
assert.ok([...tree.people.keys()].every(id => familyIdPattern.test(id)));

// The gate (AUS-271): a recorded reading quotes its passage, and every link of an unnamed person or a group has one.
const sourceOf = new Map(catalog.entities.map(entity => [entity.id.slice(7), entity])), reading = readingFile as unknown as { parents: Record<string, string[]>; partners: Record<string, string[]>; read: Record<string, string[]>; couples: Record<string, string[]> };
for (const kind of ["parents", "partners"] as const) {
  const kept = new Map(links[kind].map(([from, to, at, note]) => [`${sourceOf.get(from)!.sourceKey}>${sourceOf.get(to)!.sourceKey}`, [at, note]]));
  for (const [pair, [at, verdict, words]] of Object.entries(reading[kind])) {
    if (verdict === "hold") assert.ok(!kept.has(pair), `${pair} is held`); else { assert.equal(kept.get(pair)?.[0], at, pair); if (verdict === "?") assert.equal(kept.get(pair)![1], "?", `${pair} is marked`); }
    if (words) assert.ok(passage(at).includes(words), `${pair}: ${words} at ${at}`);
  }
  for (const pair of kept.keys()) { const [from] = pair.split(">"); if (/(^|>)([a-z]|[^>@]*_)/.test(pair) || kind === "parents" && catalog.entities.find(entity => entity.sourceKey === from)!.sourceType === "Group") assert.ok(reading[kind][pair]?.[2], `${pair} quotes its passage`); }
}
const starts = (value: string) => [...byKey].find(([source]) => source.startsWith(value))?.[1] ?? "", hasLink = (from: string, to: string) => (tree.up.get(starts(to)) ?? []).some(link => link.from === starts(from));
for (const [from, to] of [["father_of_Lazarus@", "Martha@"], ["father_of_Eunice@", "Eunice@"], ["husband_of_Mary@", "Mark@"], ["Jerusalem_wives@", "Eliada@2Sa"], ["husband_of_Zeruiah@", "Joab@1Sa"], ["a_wife_of_Simeon@", "Jamin@Gen"], ["Caleb@1Ch.2.9", "Regem@"], ["Ashhur@", "Koz@1Ch"]]) assert.ok(starts(from) && starts(to) && !hasLink(from, to), `${from} > ${to} is not shown`);
for (const gone of ["father_of_Lazarus@", "Jerusalem_wives@", "husband_of_Mary@"]) assert.ok(!tree.people.has(starts(gone)), `${gone} is not listed`);
assert.ok(hasLink("daughter_of_Putiel@", "Phinehas@Exo"), "a person the passage mentions stays");
// Dot's counterexample: a named group shows its own links, but nobody becomes a sibling or gains a line through it, whatever the note. A named person still does both.
for (const kind of ["Group", "Male"]) for (const note of ["", "?", "d", "o"]) {
  const [adam, g, a, b, c] = ["1", "2", "3", "4", "5"].map(digit => digit.repeat(24)), entity = (id: string, name: string, sourceType = "Male") => ({ ...catalog.entities.find(item => item.kind === "person")!, id: `person:${id}`, sourceKey: `${name}@Gen.1.1`, name, sourceType });
  const row = (from: string, to: string, how = note) => [from, to, "Gen.1.1", how] as const, other = note === "o", person = kind === "Male" && !other;
  const small = buildFamilyTree([entity(adam, "Adam"), entity(g, "Gath", kind), entity(a, "Abba"), entity(b, "Beor"), entity(c, "Cush")] as unknown as ResearchCatalog["entities"], { parents: [row(adam, g, ""), ...(other ? [] : [row(g, a), row(g, b)])], partners: [], held: [] }, { people: [], parents: [], partners: [], siblings: [row(a, c, "")], alternatives: other ? [a, b].map(child => ({ child, parent: g, ref: "Gen.1.1", text: "Another account" })) : [], notes: [], called: {}, individuals: {}, named: {} }, () => "tanakh");
  const family = readFamily(small, a)!, label = `${kind} "${note}"`;
  assert.deepEqual(family.line.map(step => step.person.name), person ? ["Adam", "Gath", "Abba"] : ["Abba"], `line, ${label}`);
  assert.equal(small.linked.has(a), person, `linked, ${label}`);
  assert.deepEqual(family.siblings.map(item => item.person.name), person && note !== "d" ? ["Cush", "Beor"] : ["Cush"], `siblings, ${label}`);
  assert.deepEqual([...family.parents, ...family.others].map(item => item.person.name), ["Gath"], `the link itself is shown, ${label}`); assert.equal(readFamily(small, g)!.children.length, 2, label);
}
// The source files one man as a people. A correction quotes the passage that names one person.
for (const [source, item] of Object.entries(more.individuals)) { assert.equal(sourceOf.get(key(source))?.sourceType, "Group", source); assert.ok(passage(item.ref).includes(item.text), source); assert.equal(tree.people.get(key(source))!.group, false); }
for (const id of tree.people.keys()) { const steps = lineTo(tree, id); assert.ok(steps.slice(0, -1).every(step => !step.person.unnamed), `the line to ${id} runs through named people`); }
// Brothers and sisters a passage names as such, without a parent. An uncertain parent makes them uncertain.
const martha = readFamily(tree, starts("Martha@"))!; assert.equal(martha.parents.length, 0); assert.deepEqual(martha.siblings.map(item => item.person.name).sort(), ["Lazarus", "Mary"]); assert.ok(martha.stated.every(item => passage(item.at)));
for (const [a, b, at] of more.siblings) assert.ok(passage(at) && [a, b].some(name => passage(at).includes(name.split("@")[0])) && /brother|sister/.test(passage(at)), `${a} and ${b}`);
const eleasah = readFamily(tree, starts("Eleasah@1Ch.8.37"))!; assert.ok(eleasah.siblings.length > 0 && eleasah.siblings.every(item => item.note === "?"));

// Added people and links are written in the texts we hold.
const nameOf = (id: string) => more.people.find(item => item.id === id)?.name;
for (const item of more.people) assert.ok(passage(item.ref).includes(item.name), `${item.id} is named at ${item.ref}`);
for (const [from, to, at] of [...more.parents, ...more.partners]) {
  const text = passage(at); assert.ok(tree.people.has(key(from)) && tree.people.has(key(to)), `${from} ${to}`);
  // A writer who speaks in the first person ("my father") is not named again in the verse.
  assert.ok([from, to].some(id => text.includes(nameOf(id) ?? id.split("@")[0])), `${from} > ${to} at ${at}`);
}
for (const item of more.alternatives) assert.ok(passage(item.ref) && tree.people.has(key(item.parent)) && tree.people.has(key(item.child)), item.text);
for (const note of more.notes) { assert.ok(tree.people.has(key(note.person))); note.refs.forEach(passage); }
// The source files Jacob under Israel.
for (const list of Object.values(more.named)) for (const [person, ref, word] of list) { assert.ok(byKey.has(person), person); assert.ok(passage(ref).includes(word), `${person} at ${ref}`); assert.equal(word, person.startsWith("Israel@Gen.25.26") ? "Jacob" : person.split("@")[0]); }

// No one is their own ancestor, by any account.
const state = new Map<string, 1 | 2>();
const walk = (id: string, trail: string[]): void => { if (state.get(id) === 2) return; assert.notEqual(state.get(id), 1, `loop: ${[...trail, id].map(one => tree.people.get(one)!.name).join(" > ")}`); state.set(id, 1); for (const link of tree.down.get(id) ?? []) walk(link.to, [...trail, id]); state.set(id, 2); };
for (const id of tree.people.keys()) walk(id, []);

const person = (start: string) => [...byKey].find(([source]) => source.startsWith(start))?.[1] ?? "", names = (id: string) => lineTo(tree, id).map(step => step.person.name);
const adam = tree.root, david = person("David@"), read = (id: string) => readFamily(tree, id)!;
assert.equal(tree.people.get(adam)!.name, "Adam");
assert.ok(david, "David"); assert.equal(names(david)[0], "Adam"); assert.ok(["Noah", "Abraham", "Judah", "Boaz", "Jesse"].every(name => names(david).includes(name)), names(david).join(" "));
assert.ok(read(david).children.some(item => item.person.name === "Solomon") && read(david).siblings.some(item => item.person.name === "Eliab"));
assert.ok(!read(david).siblings.some(item => item.person.id === david));
// The source lists Nahash as a parent of David; the passage does not say so.
assert.deepEqual(read(david).parents.map(item => item.person.name), ["Jesse"]);
assert.ok(![...tree.people.values()].some(item => item.name.startsWith("Unnamed")), "no placeholder people");
// Descendants keep their gap, and count as neither brothers nor sisters.
assert.ok(names("nephi").includes("Manasseh") && names("nephi")[0] === "Adam"); assert.equal(lineTo(tree, "lehi").at(-1)!.note, "d");
assert.ok(!read("lehi").siblings.length); assert.deepEqual(names("moroni").slice(-4), ["Nephi", "Mormon", "Mormon", "Moroni"]);
// Differing accounts are shown beside the parents and never carry the line.
const abraham = [...tree.people.values()].find(item => item.name === "Abraham")!.id, family = read(abraham);
assert.deepEqual(family.parents.map(item => item.person.name), ["Terah"]); assert.deepEqual(family.others.map(item => item.person.name), ["Azar"]); assert.ok(!names(abraham).includes("Azar"));
const joseph = more.alternatives.find(item => item.child.startsWith("Joseph@"))!; assert.deepEqual(read(key(joseph.child)).others.map(item => item.person.name), ["Heli"]);
// Sources and the filter.
assert.deepEqual(tree.people.get(abraham)!.sources, ["tanakh", "nt", "quran", "book-of-mormon"]); assert.deepEqual(tree.people.get("nephi")!.sources, ["book-of-mormon"]);
assert.deepEqual(readFamilySources("quran,tanakh,x"), ["tanakh", "quran"]); assert.deepEqual(readFamilySources("tanakh,nt,quran,book-of-mormon"), []); assert.deepEqual(readFamilySources(["nt"]), []);
assert.ok(inSources(tree.people.get("nephi")!, []) && !inSources(tree.people.get("nephi")!, ["quran"]));
assert.equal(familyHref(adam, [], adam), "/research/family-tree"); assert.equal(familyHref("nephi", ["nt", "quran"], adam), "/research/family-tree?person=nephi&in=nt,quran");
// Search tells people of one name apart, finds Hebrew, and has no answer for nothing.
assert.equal(searchFamily(tree, "david").items[0].id, david); assert.equal(searchFamily(tree, "דוד").items[0].id, david); assert.equal(searchFamily(tree, " ").total, 0);
const nephis = searchFamily(tree, "Nephi").items.filter(item => item.name === "Nephi"); assert.equal(nephis.length, 4); assert.ok(new Set(nephis.map(item => kinLabel(tree, item))).size === 4);
assert.equal(kinLabel(tree, tree.people.get(david)!), "son of Jesse"); assert.equal(readFamily(tree, "nobody"), null);
// The periods are the source's own words. Everyone stands in one period at most, once, and the unlinked are never attached.
const groups = familyByEra(tree, david, []); assert.deepEqual(groups.map(group => group.era), familyEras.map(([era]) => era));
const everyone = groups.flatMap(group => [...group.line, ...group.linked, ...group.unlinked]); assert.equal(new Set(everyone).size, everyone.length); assert.equal(everyone.length, [...tree.people.values()].filter(item => item.era).length);
assert.ok(everyone.length > 3000, String(everyone.length)); assert.deepEqual(groups[0].line.slice(0, 2).map(item => item.name), ["Adam", "Seth"]); assert.ok(groups.find(group => group.era === "united")!.line.some(item => item.id === david));
for (const group of groups) for (const item of group.unlinked) assert.notEqual(lineTo(tree, item.id)[0].person.id, adam, item.name);
const elijah = [...tree.people.values()].find(item => item.name === "Elijah" && item.sources.includes("quran"))!; assert.ok(!hasFamily(tree, elijah.id) && groups.find(group => group.era === "divided")!.unlinked.includes(elijah)); assert.ok(hasFamily(tree, david));
const quranOnly = familyByEra(tree, adam, ["quran"]); assert.ok(quranOnly.every(group => [...group.linked, ...group.unlinked].every(item => item.sources.includes("quran")))); assert.ok(quranOnly.some(group => group.hidden > 0));
assert.equal(familyHref(david, [], adam, { view: "timeline", era: "united", page: 2 }), `/research/family-tree?view=timeline&era=united&page=2&person=${david}`);
const fromAdam = [...tree.people.keys()].filter(id => lineTo(tree, id)[0].person.id === adam).length;
console.log(`Family tree passed: ${tree.people.size} people, ${placed} parent links, ${fromAdam} with a line from Adam.`);

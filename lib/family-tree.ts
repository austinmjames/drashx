import { normalizeResearchDisplayQuery, researchNameLabel } from "./research-display";
import type { ResearchEntity } from "./research-entities";

/** The bundled texts that name a person. A badge says where a name is written, not who a person belongs to. */
export const familySources = [["tanakh", "Hebrew Bible"], ["nt", "New Testament"], ["quran", "Quran"], ["book-of-mormon", "Book of Mormon"]] as const;
export type FamilySource = typeof familySources[number][0];
export const familySourceLabel = new Map<FamilySource, string>(familySources);
/** The periods the source files people under, in order. They are its own words for when someone lived; no years are worked out. */
export const familyEras = [["flood", "Before the Flood"], ["patriarchs", "Patriarchs"], ["egypt", "Egypt and the wilderness"], ["judges", "Conquest and judges"], ["united", "United monarchy"], ["divided", "Divided monarchy"], ["exile", "Exile and return"], ["testament", "New Testament times"]] as const;
export type FamilyEra = typeof familyEras[number][0];
const eraWords: [RegExp, FamilyEra][] = [[/before the Flood/, "flood"], [/time of the Patriarchs/, "patriarchs"], [/time of Egypt and Wilderness/, "egypt"], [/time of Conquest|before Israel's Monarchy/, "judges"], [/time of United Monarchy/, "united"], [/time of Divided Monarchy/, "divided"], [/time of Exile and Return/, "exile"], [/time of the New Testament/, "testament"]];
/** "" as written, "?" uncertain, "d" a descendant with unnamed generations between, "o" another account. */
export type LinkNote = "" | "?" | "d" | "o";
export type FamilyPerson = { id: string; name: string; about: string; female: boolean; group: boolean; /** Known only through a relative, as "a daughter of Putiel". */ unnamed: boolean; sources: FamilySource[]; /** The encyclopedia entry. */ entity: string | null; first: string | null; era: FamilyEra | null; /** Verses that name them. */ verses: number };
type Link = { from: string; to: string; at: string; note: LinkNote; text?: string };
type Row = readonly [string, string, string, string];
export type FamilyLinksFile = { parents: Row[]; partners: Row[]; held: Row[] };
export type FamilyAdditions = {
  people: { id: string; name: string; about: string; sex: string; in: string; ref: string }[]; parents: Row[]; partners: Row[];
  /** Brothers and sisters a passage names as such, where it does not name the parent. */ siblings: Row[];
  alternatives: { child: string; parent: string; ref: string; text: string }[]; notes: { person: string; text: string; refs: string[] }[];
  called: Record<string, string>; /** One person the source files as a people, with the words that show it. */ individuals: Record<string, { about: string; ref: string; text: string }>; named: Record<string, Row[] | string[][]>;
};
export type FamilyTree = { people: Map<string, FamilyPerson>; up: Map<string, Link[]>; down: Map<string, Link[]>; beside: Map<string, Link[]>; /** Brothers and sisters a passage names as such. */ kin: Map<string, Link[]>; notes: FamilyAdditions["notes"]; search: { person: FamilyPerson; names: string[] }[]; root: string; /** Everyone with a written line from the root. */ linked: Set<string> };
export const familyIdPattern = /^(?:[0-9a-f]{24}|[a-z]+(?:-\d)?)$/;

const push = (map: Map<string, Link[]>, key: string, link: Link) => { const list = map.get(key); if (list) list.push(link); else map.set(key, [link]); };

/** The source files some people under a relative's name, as "father_of_Eunice". */
const unnamed = (entity: ResearchEntity) => /_|^[a-z]|^Unnamed/.test(entity.sourceKey.slice(0, entity.sourceKey.indexOf("@")));
/** Lines and siblings are worked out only through one named person: not a group, an unnamed person or another account. */
const carries = (people: FamilyTree["people"], link: Link) => { const from = people.get(link.from)!; return link.note !== "o" && !from.unnamed && !from.group; };

export function buildFamilyTree(entities: readonly ResearchEntity[], links: FamilyLinksFile, more: FamilyAdditions, workOf: (osisBook: string) => string | undefined): FamilyTree {
  const known = entities.filter(entity => entity.kind === "person"), bySource = new Map(known.map(entity => [entity.sourceKey, entity.id.slice(7)])), byId = new Map(known.map(entity => [entity.id.slice(7), entity]));
  const id = (value: string) => value.includes("@") ? bySource.get(value) ?? "" : value;
  const people = new Map<string, FamilyPerson>(), up: FamilyTree["up"] = new Map(), down: FamilyTree["down"] = new Map(), beside: FamilyTree["beside"] = new Map(), kin: FamilyTree["kin"] = new Map();
  const named = new Map<string, FamilySource[]>();
  for (const source of ["quran", "book-of-mormon"] as const) for (const [person] of more.named[source] ?? []) named.set(id(person), [...named.get(id(person)) ?? [], source]);
  const called = new Map(Object.entries(more.called).map(([key, name]) => [id(key), name])), individuals = new Map(Object.entries(more.individuals).map(([key, item]) => [id(key), item]));
  for (const item of more.people) people.set(item.id, { id: item.id, name: item.name, about: item.about, female: item.sex === "Female", group: false, unnamed: false, sources: [item.in as FamilySource], entity: null, first: item.ref, era: null, verses: 0 });
  const person = (key: string) => {
    const found = people.get(key), entity = byId.get(key);
    if (found || !entity) return found;
    const works = new Set(entity.references.map(([, osis]) => workOf(osis.slice(0, osis.indexOf(".")))));
    const made: FamilyPerson = { id: key, name: called.get(key) ?? researchNameLabel(entity.name), about: individuals.get(key)?.about ?? entity.description ?? "", female: entity.sourceType === "Female", group: entity.sourceType === "Group" && !individuals.has(key), unnamed: unnamed(entity), entity: entity.id, first: entity.references[0]?.[1] ?? null, era: eraWords.find(([words]) => words.test(entity.description ?? ""))?.[1] ?? null, verses: entity.references.length,
      sources: [...(works.has("tanakh") ? ["tanakh" as const] : []), ...(works.has("nt") ? ["nt" as const] : []), ...(named.get(key) ?? [])] };
    people.set(key, made);
    return made;
  };
  const other = new Map(more.alternatives.map(item => [id(item.parent) + " " + id(item.child), item])), seen = new Set<string>();
  const connect = (from: string, to: string, at: string, note: LinkNote, text?: string) => {
    if (seen.has(from + " " + to) || !person(from) || !person(to)) return;
    seen.add(from + " " + to);
    const link: Link = { from, to, at, note, ...(text ? { text } : {}) };
    push(up, to, link); push(down, from, link);
  };
  for (const [from, to, at, note] of [...links.parents, ...more.parents]) { const a = id(from), b = id(to), apart = other.get(a + " " + b); connect(a, b, at, apart ? "o" : note as LinkNote, apart?.text); }
  for (const item of more.alternatives) connect(id(item.parent), id(item.child), item.ref, "o", item.text);
  for (const [a, b, at, note] of [...links.partners, ...more.partners]) if (person(id(a)) && person(id(b))) { const link: Link = { from: id(a), to: id(b), at, note: note as LinkNote }; push(beside, id(a), link); push(beside, id(b), link); }
  for (const [a, b, at, note] of more.siblings) if (person(id(a)) && person(id(b))) { const link: Link = { from: id(a), to: id(b), at, note: note as LinkNote }; push(kin, id(a), link); push(kin, id(b), link); }
  // People with no family written still belong to a period and can be looked up. People known only through a relative are here when a link that a passage states brings them in.
  for (const [key, entity] of byId) if (!unnamed(entity)) person(key);
  const root = [...people.keys()].find(key => byId.get(key)?.sourceKey.startsWith("Adam@Gen"))!, linked = new Set([root]);
  for (const from of linked) for (const link of down.get(from) ?? []) if (carries(people, link)) linked.add(link.to);
  const search = [...people.values()].map(item => ({ person: item, names: [item.name, ...(byId.get(item.id)?.aliases ?? []), ...(byId.get(item.id)?.forms.map(form => form.text) ?? []), byId.get(item.id)?.name ?? ""].map(normalizeResearchDisplayQuery).filter(Boolean) }));
  return { people, up, down, beside, kin, notes: more.notes.map(note => ({ ...note, person: id(note.person) })), search, root, linked };
}

export type Relative = { person: FamilyPerson; at: string; note: LinkNote; text?: string; /** How many children this person has here. */ children: number };
export type Family = { person: FamilyPerson; parents: Relative[]; others: Relative[]; partners: Relative[]; siblings: Relative[]; /** The brothers and sisters whose passage says so. */ stated: Relative[]; children: Relative[]; notes: { text: string; refs: string[] }[]; line: LineStep[]; fromRoot: boolean };
export type LineStep = { person: FamilyPerson; /** The link down to this person, absent on the first. */ note: LinkNote; at: string | null };

/** The way up through the parents the texts name, fathers first, to the earliest person. It never crosses into another account. */
export function lineTo(tree: FamilyTree, id: string): LineStep[] {
  const seen = new Set([id]), queue: { id: string; steps: LineStep[] }[] = [{ id, steps: [] }];
  let longest: LineStep[] = [];
  while (queue.length) {
    const now = queue.shift()!, links = (tree.up.get(now.id) ?? []).filter(link => carries(tree.people, link)).sort((a, b) => Number(tree.people.get(a.from)!.female) - Number(tree.people.get(b.from)!.female));
    const person = tree.people.get(now.id)!;
    if (!links.length) { const steps = [{ person, note: "" as const, at: null }, ...now.steps]; if (now.id === tree.root) return steps; if (steps.length > longest.length) longest = steps; continue; }
    for (const link of links) if (!seen.has(link.from)) { seen.add(link.from); queue.push({ id: link.from, steps: [{ person, note: link.note, at: link.at }, ...now.steps] }); }
  }
  return longest.length ? longest : [{ person: tree.people.get(id)!, note: "", at: null }];
}

export function readFamily(tree: FamilyTree, id: string): Family | null {
  const person = tree.people.get(id); if (!person) return null;
  const relative = (key: string, link: Link): Relative => ({ person: tree.people.get(key)!, at: link.at, note: link.note, ...(link.text ? { text: link.text } : {}), children: tree.down.get(key)?.length ?? 0 });
  const up = (tree.up.get(id) ?? []).map(link => relative(link.from, link)).sort((a, b) => Number(a.person.female) - Number(b.person.female));
  const siblings = new Map<string, Relative>();
  for (const link of tree.kin.get(id) ?? []) siblings.set(link.from === id ? link.to : link.from, relative(link.from === id ? link.to : link.from, link));
  // Otherwise only children the same account gives to one named parent count as brothers and sisters. One uncertain link makes it uncertain.
  for (const parent of tree.up.get(id) ?? []) if (parent.note !== "d" && carries(tree.people, parent)) for (const link of tree.down.get(parent.from) ?? []) if (link.to !== id && (link.note === "" || link.note === "?") && !(siblings.get(link.to)?.note === "")) siblings.set(link.to, relative(link.to, parent.note === "?" ? { ...link, note: "?" } : link));
  const line = lineTo(tree, id);
  return { person, parents: up.filter(item => item.note !== "o"), others: up.filter(item => item.note === "o"), siblings: [...siblings.values()], stated: (tree.kin.get(id) ?? []).map(link => relative(link.from === id ? link.to : link.from, link)),
    partners: (tree.beside.get(id) ?? []).map(link => relative(link.from === id ? link.to : link.from, link)), children: (tree.down.get(id) ?? []).map(link => relative(link.to, link)),
    notes: tree.notes.filter(note => note.person === id), line, fromRoot: line[0].person.id === tree.root };
}

export function searchFamily(tree: FamilyTree, raw: string, limit = 24): { total: number; items: FamilyPerson[] } {
  const query = normalizeResearchDisplayQuery(raw); if (!query) return { total: 0, items: [] };
  const rank = (names: string[]) => names[0] === query ? 0 : names.includes(query) ? 1 : names.some(name => name.startsWith(query)) ? 2 : names.some(name => name.split(" ").some(word => word.startsWith(query))) ? 3 : 9;
  const found = tree.search.map(item => ({ person: item.person, rank: rank(item.names), kin: (tree.down.get(item.person.id)?.length ?? 0) + (tree.up.get(item.person.id)?.length ?? 0) + item.person.sources.length * 3 })).filter(item => item.rank < 9).sort((a, b) => a.rank - b.rank || b.kin - a.kin);
  return { total: found.length, items: found.slice(0, limit).map(item => item.person) };
}
/** "son of Jesse", to tell people of the same name apart. */
export function kinLabel(tree: FamilyTree, person: FamilyPerson): string {
  const link = (tree.up.get(person.id) ?? []).filter(item => item.note !== "o").sort((a, b) => Number(tree.people.get(a.from)!.female) - Number(tree.people.get(b.from)!.female))[0];
  return link ? `${link.note === "?" ? "possibly " : ""}${link.note === "d" ? "descendant" : person.group ? "people" : person.female ? "daughter" : "son"} of ${tree.people.get(link.from)!.name}` : person.about;
}
/** Chosen sources from the address, in their usual order. None chosen means all. */
export function readFamilySources(value: unknown): FamilySource[] {
  const wanted = typeof value === "string" ? value.split(",") : [];
  const chosen = familySources.flatMap(([key]) => wanted.includes(key) ? [key] : []);
  return chosen.length === familySources.length ? [] : chosen;
}
export const inSources = (person: FamilyPerson, chosen: readonly FamilySource[]) => !chosen.length || person.sources.some(source => chosen.includes(source));
export type FamilyView = { view?: "timeline"; era?: FamilyEra; page?: number };
export function familyHref(id: string | null, chosen: readonly FamilySource[] = [], root = "", { view, era, page }: FamilyView = {}) {
  const query = new URLSearchParams({ ...(view ? { view } : {}), ...(era ? { era } : {}), ...(page && page > 1 ? { page: String(page) } : {}), ...(id && id !== root ? { person: id } : {}), ...(chosen.length ? { in: chosen.join(",") } : {}) }).toString().replaceAll("%2C", ",");
  return "/research/family-tree" + (query ? "?" + query : "");
}
export type EraGroup = { era: FamilyEra; label: string; /** The open person's own line in this period, eldest first. */ line: FamilyPerson[]; linked: FamilyPerson[]; unlinked: FamilyPerson[]; hidden: number };
/** Everyone by period, those named most often first. People with no line from Adam are kept apart, never attached. */
export function familyByEra(tree: FamilyTree, id: string, chosen: readonly FamilySource[]): EraGroup[] {
  const line = lineTo(tree, id).map(step => step.person), own = new Set(line);
  const rows = new Map<FamilyEra, EraGroup>(familyEras.map(([era, label]) => [era, { era, label, line: line.filter(person => person.era === era), linked: [], unlinked: [], hidden: 0 }]));
  for (const person of [...tree.people.values()].sort((a, b) => b.verses - a.verses)) {
    const row = person.era && rows.get(person.era); if (!row || own.has(person)) continue;
    if (!inSources(person, chosen)) row.hidden++; else row[tree.linked.has(person.id) ? "linked" : "unlinked"].push(person);
  }
  return [...rows.values()];
}
export const hasFamily = (tree: FamilyTree, id: string) => [tree.up, tree.down, tree.beside, tree.kin].some(map => map.has(id));

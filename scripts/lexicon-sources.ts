import { XMLParser } from "fast-xml-parser";

type OrderedNode = Record<string, unknown>;

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  // Keep the spaces that sit against inline <def> tags. trimValues would
  // turn "the <def>first</def>" into "thefirst". clean() collapses whitespace.
  trimValues: false,
  parseTagValue: false,
  parseAttributeValue: false,
  removeNSPrefix: true,
});

export type HebrewLexeme = {
  id: string;
  lemma: string | null;
  gloss: string | null;
  root: string | null;
  transliteration?: string;
  usage?: string;
};

export type HebrewLexicon = Map<string, HebrewLexeme>;

export type GreekGloss = {
  id: string;
  gloss: string;
};

export type GreekLexicon = {
  lookup(lemma: string): GreekGloss | null;
};

function asNodes(value: unknown): OrderedNode[] {
  if (!Array.isArray(value)) return [];
  return value.filter((item): item is OrderedNode => typeof item === "object" && item !== null);
}

function attr(node: OrderedNode, name: string): string | undefined {
  const attrs = node[":@"];
  if (typeof attrs !== "object" || attrs === null) return undefined;
  const value = (attrs as Record<string, unknown>)[`@_${name}`];
  return typeof value === "string" ? value : undefined;
}

function flatten(value: unknown): string {
  if (typeof value === "string") return value;
  if (!Array.isArray(value)) return "";
  let text = "";
  for (const node of asNodes(value)) {
    for (const [key, child] of Object.entries(node)) {
      if (key === ":@") continue;
      if (key === "#text" && typeof child === "string") text += child;
      else text += flatten(child);
    }
  }
  return text;
}

function clean(value: string): string | null {
  const text = value.replace(/\s+/g, " ").trim();
  return text.length > 0 ? text : null;
}

function entryChildren(node: OrderedNode): OrderedNode[] {
  return asNodes(node.entry);
}

function sectionText(node: OrderedNode, tag: string): string {
  const child = entryChildren(node).find((item) => tag in item);
  if (!child) return "";
  return flatten(child[tag]);
}

function sourceIds(node: OrderedNode): string[] {
  const source = entryChildren(node).find((item) => "source" in item);
  if (!source) return [];
  const ids: string[] = [];
  const visit = (value: unknown) => {
    for (const child of asNodes(value)) {
      if ("w" in child) {
        const src = attr(child, "src");
        if (src) ids.push(src.replace(/^H0+(?=\d)/, "H"));
      }
      for (const [key, nested] of Object.entries(child)) {
        if (key === ":@" || key === "#text") continue;
        visit(nested);
      }
    }
  };
  visit(source.source);
  return ids;
}

function rootFromSource(node: OrderedNode, ownLemma: string | null, lemmas: Map<string, string | null>): string | null {
  const text = (clean(sectionText(node, "source")) ?? "").toLowerCase();
  const ids = sourceIds(node);
  if (/primitive root/.test(text) && !text.startsWith("from")) return ownLemma;
  if (ids.length === 1 && text.startsWith("from")) return lemmas.get(ids[0]) ?? null;
  return null;
}

export function parseHebrewStrongXml(xml: string): HebrewLexicon {
  const root = asNodes(parser.parse(xml));
  const entries: OrderedNode[] = [];
  const visit = (nodes: OrderedNode[]) => {
    for (const node of nodes) {
      if ("entry" in node && attr(node, "id")?.startsWith("H")) entries.push(node);
      for (const [key, value] of Object.entries(node)) {
        if (key === ":@" || key === "#text") continue;
        if (Array.isArray(value)) visit(asNodes(value));
      }
    }
  };
  visit(root);

  const lemmas = new Map<string, string | null>();
  const glosses = new Map<string, string | null>();
  for (const entry of entries) {
    const id = attr(entry, "id");
    if (!id) continue;
    lemmas.set(id, clean(sectionText(entry, "w")));
    const meaning = clean(sectionText(entry, "meaning"));
    glosses.set(id, meaning ?? clean(sectionText(entry, "usage")));
  }

  const lexicon: HebrewLexicon = new Map();
  for (const entry of entries) {
    const id = attr(entry, "id");
    if (!id) continue;
    const lemma = lemmas.get(id) ?? null;
    lexicon.set(id, {
      id,
      lemma,
      gloss: glosses.get(id) ?? null,
      root: rootFromSource(entry, lemma, lemmas),
      ...(attr(entryChildren(entry).find(item => "w" in item) ?? {}, "xlit") ? {transliteration: attr(entryChildren(entry).find(item => "w" in item) ?? {}, "xlit")} : {}),
      ...(clean(sectionText(entry,"usage")) ? {usage: clean(sectionText(entry,"usage"))!} : {}),
    });
  }
  return lexicon;
}

export function foldGreek(input: string): string {
  return input.normalize("NFD").replace(/\p{M}/gu, "").normalize("NFC").toLowerCase();
}

type GlossSlot = GreekGloss | "ambiguous";

function put(map: Map<string, GlossSlot>, key: string, gloss: GreekGloss) {
  const previous = map.get(key);
  if (!previous) {
    map.set(key, gloss);
    return;
  }
  if (previous === "ambiguous" || previous.id !== gloss.id) map.set(key, "ambiguous");
}

export function parseDodsonEntries(xml: string): Array<GreekGloss & {lemma: string;definition: string}> {
  const root = asNodes(parser.parse(xml));
  const entries: Array<GreekGloss & {lemma: string;definition: string}> = [];
  const visit = (nodes: OrderedNode[]) => {
    for (const node of nodes) {
      if ("entry" in node) {
        const label = attr(node, "n") ?? "";
        const [lemmaRaw, idRaw] = label.split("|").map((part) => part.trim());
        const number = Number(idRaw);
        const brief = asNodes(node.entry).find((child) => "def" in child && attr(child, "role") === "brief");
        const gloss = brief ? clean(flatten(brief.def)) : null;
        if (lemmaRaw && Number.isInteger(number) && number > 0 && gloss) {
          const full=asNodes(node.entry).find(child=>"def" in child&&attr(child,"role")==="full");
          entries.push({id: `G${number}`, gloss, lemma: lemmaRaw.normalize("NFC"),definition:full?clean(flatten(full.def))??"":""});
        }
      }
      for (const [key, value] of Object.entries(node)) {
        if (key === ":@" || key === "#text") continue;
        if (Array.isArray(value)) visit(asNodes(value));
      }
    }
  };
  visit(root);
  return entries;
}

export function parseDodsonXml(xml: string): GreekLexicon {
  const exact = new Map<string, GlossSlot>();
  const folded = new Map<string, GlossSlot>();
  for (const {lemma,id,gloss} of parseDodsonEntries(xml)) {
    const entry = {id,gloss};
    put(exact,lemma,entry);
    put(folded,foldGreek(lemma),entry);
  }
  return {
    lookup(lemma: string): GreekGloss | null {
      const normalized = lemma.trim().normalize("NFC");
      if (!normalized) return null;
      const direct = exact.get(normalized);
      if (direct === "ambiguous") return null;
      if (direct) return direct;
      const loose = folded.get(foldGreek(normalized));
      if (!loose || loose === "ambiguous") return null;
      return loose;
    },
  };
}

export function emptyGreekLexicon(): GreekLexicon {
  return { lookup: () => null };
}

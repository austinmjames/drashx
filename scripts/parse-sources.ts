import { XMLParser } from "fast-xml-parser";

type OrderedNode = Record<string, unknown>;

const SIGLA = /[\u2E00-\u2E7F\u27E6\u27E7]/g;

const parser = new XMLParser({
  preserveOrder: true,
  ignoreAttributes: false,
  attributeNamePrefix: "@_",
  textNodeName: "#text",
  trimValues: true,
  parseTagValue: false,
  parseAttributeValue: false,
});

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

function elementText(node: OrderedNode, tag: string): string {
  let text = "";
  for (const child of asNodes(node[tag])) {
    const value = child["#text"];
    if (typeof value === "string") text += value;
  }
  return text;
}

export type HebrewMorpheme = {
  /** Pointed text, still containing "/" between morphemes. */
  text: string;
  lemma: string | null;
  morph: string | null;
};

export type HebrewReadingWord = {
  surface: string;
  morphemes: HebrewMorpheme[];
};

/**
 * Reading text of one OSHB verse: qere instead of ketiv, prefixes joined, maqqef kept.
 * `words` are the same pieces `text` is built from, in order.
 */
export function hebrewVerseReading(verseNode: OrderedNode): {
  text: string;
  words: HebrewReadingWord[];
} {
  const words: HebrewReadingWord[] = [];
  let glue = false;

  const emit = (raw: string, lemma: string | null, morph: string | null) => {
    const clean = raw.replaceAll("/", "").trim();
    if (!clean) return;
    const morpheme: HebrewMorpheme = { text: raw.trim(), lemma, morph };
    if (glue && words.length > 0) {
      const last = words[words.length - 1];
      last.surface += clean;
      last.morphemes.push(morpheme);
    } else {
      words.push({ surface: clean, morphemes: [morpheme] });
    }
    glue = false;
  };

  const walk = (nodes: OrderedNode[]) => {
    for (const node of nodes) {
      if ("w" in node) {
        if (attr(node, "type") === "x-ketiv") continue;
        emit(elementText(node, "w"), attr(node, "lemma") ?? null, attr(node, "morph") ?? null);
        continue;
      }
      if ("seg" in node) {
        const segType = attr(node, "type");
        const segText = elementText(node, "seg");
        if (segType === "x-maqqef") {
          if (words.length > 0) words[words.length - 1].surface += "־";
          glue = true;
        } else if ((segType === "x-sof-pasuq" || segType === "x-paseq") && segText) {
          if (words.length > 0) words[words.length - 1].surface += segText;
        } else if (segText) {
          emit(segText, null, null);
        }
        continue;
      }
      if ("note" in node && attr(node, "type") === "variant") {
        for (const child of asNodes(node.note)) {
          if ("rdg" in child && attr(child, "type") === "x-qere") {
            walk(asNodes(child.rdg));
          }
        }
      }
    }
  };

  walk(asNodes(verseNode.verse));
  return {
    text: words.map((word) => word.surface).join(" ").replace(/\s+/g, " ").trim(),
    words,
  };
}

export function hebrewVerseText(verseNode: OrderedNode): string {
  return hebrewVerseReading(verseNode).text;
}

export function parseOshbReadings(xml: string, osis: string): Map<string, HebrewReadingWord[]> {
  const root = asNodes(parser.parse(xml));
  const verses = new Map<string, HebrewReadingWord[]>();

  const visit = (nodes: OrderedNode[]) => {
    for (const node of nodes) {
      if ("verse" in node) {
        const id = attr(node, "osisID");
        if (id?.startsWith(`${osis}.`)) {
          const key = id.slice(osis.length + 1);
          const reading = hebrewVerseReading(node);
          if (!reading.text) throw new Error(`Empty Hebrew verse ${id}`);
          if (verses.has(key)) throw new Error(`Duplicate Hebrew verse ${id}`);
          verses.set(key, reading.words);
        }
      }
      for (const [key, value] of Object.entries(node)) {
        if (key === ":@" || key === "#text") continue;
        if (Array.isArray(value)) visit(asNodes(value));
      }
    }
  };

  visit(root);
  if (verses.size === 0) throw new Error(`No verses parsed from OSHB ${osis}`);
  return verses;
}

export function parseOshbVerses(xml: string, osis: string): Map<string, string> {
  const readings = parseOshbReadings(xml, osis);
  const verses = new Map<string, string>();
  for (const [key, words] of readings) {
    verses.set(key, words.map((word) => word.surface).join(" ").replace(/\s+/g, " ").trim());
  }
  return verses;
}

export function parseSblgnt(text: string): Map<string, string> {
  const verses = new Map<string, string>();
  for (const line of text.split(/\r?\n/)) {
    const match = /^(\S+)\s+(\d+):(\d+)\s+(.*)$/.exec(line.trim());
    if (!match) continue;
    const key = `${match[2]}.${match[3]}`;
    const body = match[4].replace(SIGLA, "").replace(/\s+/g, " ").trim();
    if (verses.has(key)) throw new Error(`Duplicate SBLGNT verse ${key}`);
    verses.set(key, body);
  }
  if (verses.size === 0) throw new Error("No verses parsed from SBLGNT");
  return verses;
}

type WebEvent = {
  type?: string;
  chapterNumber?: number;
  verseNumber?: number;
  value?: string;
};

export function parseWebJson(raw: string): Map<string, string> {
  const events: WebEvent[] = JSON.parse(raw) as WebEvent[];
  const parts = new Map<string, string[]>();
  for (const event of events) {
    if (event.type !== "paragraph text" && event.type !== "line text") continue;
    if (!event.chapterNumber || !event.verseNumber || !event.value) continue;
    const key = `${event.chapterNumber}.${event.verseNumber}`;
    const list = parts.get(key) ?? [];
    list.push(event.value);
    parts.set(key, list);
  }
  const verses = new Map<string, string>();
  for (const [key, chunks] of parts) {
    verses.set(key, chunks.join(" ").replace(/\s+/g, " ").trim());
  }
  if (verses.size === 0) throw new Error("No verses parsed from WEB JSON");
  return verses;
}

export function cleanEnglish(input: string): string {
  return input
    .replace(/<sup\b[^>]*>[\s\S]*?<\/sup>/gi, "")
    .replace(/<i\b[^>]*class="footnote"[^>]*>[\s\S]*?<\/i>/gi, "")
    .replace(/<[^>]+>/g, "")
    .replace(/&nbsp;|&#160;|&thinsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&#\d+;/g, "")
    .replace(/\{[פס]\}/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

/** Sefaria returns a chapter (string[]) or a book (string[][]). Verse 1 is index 0. */
export function sefariaChapters(text: unknown): string[][] {
  if (typeof text === "string") return [[cleanEnglish(text)]];
  if (!Array.isArray(text)) return [];
  if (text.length === 0) return [];

  const verse = (value: unknown): string => {
    if (typeof value === "string") return cleanEnglish(value);
    if (Array.isArray(value)) {
      return cleanEnglish(value.filter((item) => typeof item === "string").join(" "));
    }
    return "";
  };

  if (typeof text[0] === "string" || text[0] == null || Array.isArray(text[0]) === false) {
    // A single chapter, unless the first item is itself a chapter array.
    if (!Array.isArray(text[0])) return [text.map(verse)];
  }
  return text.map((chapter) => (Array.isArray(chapter) ? chapter.map(verse) : []));
}

import { footnoteLimit, footnoteNode, readFootnoteBody } from "./manuscript-footnotes";

export type IntroNode = {
  type: string;
  text?: string;
  attrs?: { number?: number; body?: string; level?: number; start?: number; listStyle?: "decimal" | "lower-alpha" | "upper-alpha" };
  marks?: { type: string }[];
  content?: IntroNode[];
};

const blocks = ["paragraph", "heading", "bulletList", "orderedList"] as const;
const marks = new Set(["bold", "italic", "underline"]);

export function normalizeIntroDocument(raw: string): { document: IntroNode; body: string } | null {
  if (raw.length > 150_000) return null;
  let count = 0;
  let noteNumber = 0;
  function read(input: unknown, parent: string, depth = 0): IntroNode {
    if (!input || typeof input !== "object" || depth > 10 || ++count > 6000) throw new Error("Invalid document");
    const node = input as IntroNode;
    const expected: readonly string[] = parent === "" ? ["doc"] : parent === "doc" ? blocks
      : parent === "orderedList" || parent === "bulletList" ? ["listItem"]
      : parent === "listItem" ? ["paragraph", "orderedList", "bulletList"]
      : ["text", "hardBreak", footnoteNode];
    if (!expected.includes(node.type)) throw new Error("Invalid block");
    if (node.type === footnoteNode) {
      const body = readFootnoteBody(node.attrs?.body);
      if (!body || ++noteNumber > footnoteLimit) throw new Error("Invalid article footnote");
      return { type:footnoteNode, attrs:{number:noteNumber,body} };
    }
    if (node.type === "text") {
      if (typeof node.text !== "string" || !node.text) throw new Error("Invalid text");
      return {type:"text",text:node.text,...(Array.isArray(node.marks) ? {marks:node.marks.filter(m=>m && marks.has(m.type)).map(({type})=>({type}))}: {})};
    }
    const children = Array.isArray(node.content) ? node.content.map(n=>read(n,node.type,depth+1)) : [];
    if ((node.type === "bulletList" || node.type === "orderedList") && !children.length) throw new Error("Empty list");
    if (node.type === "listItem" && children[0]?.type !== "paragraph") throw new Error("Invalid list item");
    const attrs = node.type === "heading" ? {level: node.attrs?.level === 3 ? 3 : 2} : node.type === "orderedList" ? {
      listStyle: node.attrs?.listStyle === "lower-alpha" || node.attrs?.listStyle === "upper-alpha" ? node.attrs.listStyle : "decimal" as const,
      start: typeof node.attrs?.start === "number" && Number.isInteger(node.attrs.start) && node.attrs.start > 0 && node.attrs.start < 10000 ? node.attrs.start : 1,
    } : undefined;
    return {type:node.type,...(attrs ? {attrs}:{}),...(children.length ? {content:children}:{})};
  }
  const plain = (n: IntroNode): string => n.type === "text" ? n.text ?? "" : n.type === "hardBreak" ? "\n" :
    (n.content ?? []).map(plain).join(n.type === "paragraph" || n.type === "heading" ? "" : "\n");
  try {
    const document = read(JSON.parse(raw), "");
    const body = plain(document).trim();
    return body && body.length <= 20_000 ? {document,body}:null;
  } catch { return null; }
}

export function introFootnotes(document?: IntroNode | null) {
  const notes: { number: number; body: string }[] = [];
  const walk = (node: IntroNode) => {
    if (node.type === footnoteNode) {
      const body = readFootnoteBody(node.attrs?.body);
      if (body) notes.push({number:notes.length+1,body});
    } else node.content?.forEach(walk);
  };
  if (document) walk(document);
  return notes;
}

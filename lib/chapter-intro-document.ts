import { ARTICLE_DOCUMENT_BYTES,PRO_ARTICLE_LIMIT,articleCharacterCount } from "./article-length";
import { validTable } from "./article-table";
import { parseArticleReference } from "./article-reference";
import { footnoteLimit, footnoteNode, readFootnoteBody } from "./manuscript-footnotes";

export type IntroNode = {
  type: string;
  text?: string;
  attrs?: { articleId?: number; label?: string; number?: number; body?: string; level?: number; start?: number; listStyle?: "decimal" | "lower-alpha" | "upper-alpha" };
  marks?: { type: string }[];
  content?: IntroNode[];
};

const blocks = ["paragraph", "heading", "bulletList", "orderedList", "table"] as const;
const marks = new Set(["bold", "italic", "underline"]);

export type IntroDocumentResult={ok:true;document:IntroNode;body:string;count:number}|{ok:false;reason:"payload"|"invalid"|"empty"|"length"};
export function introDocumentText(n:IntroNode):string {
 return n.type==="text"?n.text??"":n.type==="articleReference"?n.attrs?.label??"":n.type==="hardBreak"?"\n":(n.content??[]).map(introDocumentText).join(n.type==="paragraph"||n.type==="heading"?"":"\n");
}
function inspectIntroDocumentInternal(raw: string, allowDraft=false):IntroDocumentResult {
  if (raw.length > ARTICLE_DOCUMENT_BYTES||new TextEncoder().encode(raw).byteLength>ARTICLE_DOCUMENT_BYTES) return {ok:false,reason:"payload"};
  let count = 0;
  let noteNumber = 0;
  function read(input: unknown, parent: string, depth = 0): IntroNode {
    if (!input || typeof input !== "object" || depth > 10 || ++count > 6000) throw new Error("Invalid document");
    const node = input as IntroNode;
    const expected: readonly string[] = parent === "" ? ["doc"] : parent === "doc" ? blocks
      : parent === "orderedList" || parent === "bulletList" ? ["listItem"]
      : parent === "listItem" ? ["paragraph", "orderedList", "bulletList"]
      : parent === "table" ? ["tableRow"]
      : parent === "tableRow" ? ["tableHeader", "tableCell"]
      : parent === "tableHeader" || parent === "tableCell" ? ["paragraph"]
      : ["text", "hardBreak", footnoteNode, "articleReference"];
    if (!expected.includes(node.type)) throw new Error("Invalid block");
    if (node.type === footnoteNode) {
      const body = readFootnoteBody(node.attrs?.body);
      if (!body || ++noteNumber > footnoteLimit) throw new Error("Invalid article footnote");
      return { type:footnoteNode, attrs:{number:noteNumber,body} };
    }
    if (node.type === "articleReference") {
      const attrs = parseArticleReference(node.attrs);
      if (!attrs) throw new Error("Invalid article reference");
      return { type: "articleReference", attrs };
    }
    if (node.type === "text") {
      if (typeof node.text !== "string" || !node.text) throw new Error("Invalid text");
      return {type:"text",text:node.text,...(Array.isArray(node.marks) ? {marks:node.marks.filter(m=>m && marks.has(m.type)).map(({type})=>({type}))}: {})};
    }
    const children = Array.isArray(node.content) ? node.content.map(n=>read(n,node.type,depth+1)) : [];
    if ((node.type === "bulletList" || node.type === "orderedList") && !children.length) throw new Error("Empty list");
    if (node.type === "listItem" && children[0]?.type !== "paragraph") throw new Error("Invalid list item");
    if (node.type === "table") {
      if (!validTable(children)) throw new Error("Invalid table");
      // Only a first row can hold column headings, and then all of it does.
      const headed = children[0].content![0].type === "tableHeader";
      children.forEach((row, index) => row.content!.forEach(cell => { cell.type = headed && index === 0 ? "tableHeader" : "tableCell"; }));
    }
    if ((node.type === "tableHeader" || node.type === "tableCell") && !children.length) children.push({ type: "paragraph" });
    const attrs = node.type === "heading" ? {level: node.attrs?.level === 3 ? 3 : 2} : node.type === "orderedList" ? {
      listStyle: node.attrs?.listStyle === "lower-alpha" || node.attrs?.listStyle === "upper-alpha" ? node.attrs.listStyle : "decimal" as const,
      start: typeof node.attrs?.start === "number" && Number.isInteger(node.attrs.start) && node.attrs.start > 0 && node.attrs.start < 10000 ? node.attrs.start : 1,
    } : undefined;
    return {type:node.type,...(attrs ? {attrs}:{}),...(children.length ? {content:children}:{})};
  }
  try {
    const document = read(JSON.parse(raw), "");
    const body = introDocumentText(document).trim();
    const count=articleCharacterCount(body);
    if(!allowDraft&&!count)return {ok:false,reason:"empty"};
    if(!allowDraft&&count>PRO_ARTICLE_LIMIT)return {ok:false,reason:"length"};
    return {ok:true,document,body,count};
  } catch { return {ok:false,reason:"invalid"}; }
}
export function inspectIntroDocument(raw:string):IntroDocumentResult{return inspectIntroDocumentInternal(raw);}
/** A local draft may temporarily be empty or exceed the current plan. Keep
 * the same structural/payload/footnote safety checks; never use this for saves. */
export function inspectIntroDraftDocument(raw:string):IntroDocumentResult{return inspectIntroDocumentInternal(raw,true);}
export function normalizeIntroDocument(raw:string):{document:IntroNode;body:string}|null{
 const result=inspectIntroDocument(raw);
 return result.ok?{document:result.document,body:result.body}:null;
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

import { parseArticleReference } from "./article-reference";
import type { CommentaryNode } from "./commentary-document";

export type StudioFootnote = { sort_order: number; body: string };
const marker = /\{\{fn:([1-9]\d{0,3})\}\}/g;
const allowedMarks = new Set(["bold", "italic", "underline"]);

export function normalizeStudioDocument(raw: string): { document: CommentaryNode; body: string } | null {
  if (raw.length > 150_000) return null;
  try {
    function clean(value: unknown, depth: number, parent?: string): CommentaryNode {
      if (!value || typeof value !== "object" || depth > 10) throw Error("Invalid node");
      const node = value as Record<string, unknown>;
      if (node.type === "articleReference") {
        const attrs = parseArticleReference(node.attrs);
        if (parent !== "paragraph" || !attrs) throw Error("Invalid article reference");
        return { type: "articleReference", attrs };
      }
      if (node.type === "footnoteReference") {
        if (parent !== "paragraph") throw Error("Invalid footnote placement");
        const attrs = node.attrs as { number?: unknown } | undefined;
        const n = Number(attrs?.number);
        if (!Number.isInteger(n) || n < 1 || n > 9999) throw Error("Invalid footnote");
        return { type: "text", text: `{{fn:${n}}}` };
      }
      if (node.type === "text") {
        if (parent !== "paragraph" || typeof node.text !== "string" || !node.text) throw Error("Invalid text");
        const marks = Array.isArray(node.marks) ? node.marks
          .filter((m): m is { type: "bold" | "italic" | "underline" } => m && allowedMarks.has(m.type))
          .map(({ type }) => ({ type })) : [];
        return { type: "text", text: node.text, ...(marks.length ? { marks } : {}) };
      }
      const type = node.type;
      if (!["doc", "paragraph", "bulletList", "listItem"].includes(String(type))) throw Error("Invalid format");
      if ((!parent && type !== "doc") ||
          ((parent === "doc" || parent === "listItem") && type !== "paragraph" && type !== "bulletList") ||
          (parent === "bulletList" && type !== "listItem") || parent === "paragraph") throw Error("Invalid nesting");
      const children = Array.isArray(node.content) ? node.content.map((child) => clean(child, depth + 1, String(type))) : [];
      return { type: String(type), ...(children.length ? { content: children } : {}) };
    }
    const document = clean(JSON.parse(raw), 0);
    function plain(node: CommentaryNode): string {
      if (node.type === "text") return node.text ?? "";
      if (node.type === "articleReference") return node.attrs?.label ?? "";
      if (node.type === "paragraph") return node.content?.map(plain).join("") ?? "";
      if (node.type === "listItem") return "- " + (node.content?.map(plain).join("\n") ?? "");
      return node.content?.map(plain).join("\n") ?? "";
    }
    const body = plain(document).trim();
    const spoken = (n: CommentaryNode): string => n.type === "text" ? (n.text ?? "").replace(marker, "") : n.type === "articleReference" ? n.attrs?.label ?? "" : (n.content ?? []).map(spoken).join("");
    if (!body || body.length > 20_000 || !spoken(document).trim()) return null;
    return { document, body };
  } catch { return null; }
}

export function studioEditorDocument(node: CommentaryNode, notes?: StudioFootnote[]): object {
  return unpackStudioEditorDocument(node, notes).document;
}

export function unpackStudioEditorDocument(node: CommentaryNode, notes?: StudioFootnote[]) {
  const rows = new Map(notes?.map(note => [note.sort_order, note.body]));
  const used = new Set<number>();
  let occurrence = 0;
  function expand(value: CommentaryNode): object[] {
    if (value.type !== "text") return [{ ...value, ...(value.content ? { content: value.content.flatMap(expand) } : {}) }];
    const input = value.text ?? "";
    let cursor = 0;
    const parts: object[] = [];
    for (const m of input.matchAll(marker)) {
      if (m.index > cursor) parts.push({ ...value, text: input.slice(cursor, m.index) });
      const original = Number(m[1]);
      if (notes === undefined) parts.push({ type: "footnoteReference", attrs: { number: original } });
      else if (rows.has(original)) {
        used.add(original);
        const number = ++occurrence;
        parts.push({ type: "footnoteReference", attrs: { number, key: `saved-${number}`, body: rows.get(original) } });
      } else parts.push({ ...value, text: `{${original}}` });
      cursor = m.index + m[0].length;
    }
    if (cursor < input.length) parts.push({ ...value, text: input.slice(cursor) });
    return parts;
  }
  const document = expand(node)[0];
  return { document, unlinked: (notes ?? []).filter(note=>!used.has(note.sort_order)).sort((a,b)=>a.sort_order-b.sort_order) };
}

export function studioFootnotes(raw: FormDataEntryValue | null): StudioFootnote[] | null {
  if (typeof raw !== "string" || raw.length > 250_000) return null;
  try {
    const value: unknown = JSON.parse(raw);
    if (!Array.isArray(value) || value.length > 100) return null;
    const seen = new Set<number>();
    const notes: StudioFootnote[] = [];
    for (const n of value) {
      if (!n || !Number.isInteger(n.sort_order) || n.sort_order < 1 || n.sort_order > 9999 ||
          typeof n.body !== "string" || !n.body.trim() || n.body.length > 12_000 || seen.has(n.sort_order)) return null;
      seen.add(n.sort_order);
      notes.push({ sort_order: n.sort_order, body: n.body.trim() });
    }
    return notes;
  } catch { return null; }
}
